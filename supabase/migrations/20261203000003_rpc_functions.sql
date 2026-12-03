-- =============================================================================
-- Restaurant Digital Ordering & Management Platform
-- Migration 003: Transactional RPC Functions
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Bootstrap a new restaurant and assign current user as owner
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bootstrap_restaurant(
  p_name TEXT,
  p_slug TEXT,
  p_phone TEXT DEFAULT NULL,
  p_email TEXT DEFAULT NULL,
  p_address_line1 TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_restaurant_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.restaurants (name, slug, phone, email, address_line1, city)
  VALUES (trim(p_name), lower(trim(p_slug)), p_phone, p_email, p_address_line1, p_city)
  RETURNING id INTO v_restaurant_id;

  INSERT INTO public.restaurant_members (restaurant_id, user_id, role, is_active)
  VALUES (v_restaurant_id, v_user_id, 'owner', TRUE);

  RETURN v_restaurant_id;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. Transactional Order Creation (Server-side Price & Modifier Validation)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_restaurant_order(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_restaurant_id UUID;
  v_restaurant RECORD;
  v_settings RECORD;
  v_idempotency_key TEXT;
  v_existing_order RECORD;
  v_order_type TEXT;
  v_payment_method TEXT;
  v_table_id UUID;
  v_table_number TEXT;
  v_customer_id UUID;
  v_customer_name TEXT;
  v_customer_phone TEXT;
  v_customer_email TEXT;
  v_delivery_address TEXT;
  v_special_instructions TEXT;
  v_items JSONB;
  v_item JSONB;
  v_product RECORD;
  v_variant RECORD;
  v_group RECORD;
  v_option RECORD;
  v_selected_options JSONB;
  v_opt_id UUID;
  v_group_selected_count INTEGER;
  v_modifiers_total NUMERIC(12, 2);
  v_unit_price NUMERIC(12, 2);
  v_line_total NUMERIC(12, 2);
  v_qty INTEGER;
  v_subtotal NUMERIC(12, 2) := 0;
  v_tax_amount NUMERIC(12, 2) := 0;
  v_service_charge NUMERIC(12, 2) := 0;
  v_delivery_charge NUMERIC(12, 2) := 0;
  v_grand_total NUMERIC(12, 2) := 0;
  v_order_id UUID;
  v_order_number TEXT;
  v_order_item_id UUID;
  v_initial_status TEXT := 'pending';
  v_valid_option_ids UUID[];
BEGIN
  v_restaurant_id := (p_payload->>'restaurant_id')::UUID;
  v_idempotency_key := NULLIF(trim(COALESCE(p_payload->>'idempotency_key', '')), '');
  v_order_type := p_payload->>'order_type';
  v_payment_method := p_payload->>'payment_method';
  v_customer_name := trim(COALESCE(p_payload->>'customer_name', ''));
  v_customer_phone := trim(COALESCE(p_payload->>'customer_phone', ''));
  v_customer_email := NULLIF(trim(COALESCE(p_payload->>'customer_email', '')), '');
  v_delivery_address := NULLIF(trim(COALESCE(p_payload->>'delivery_address', '')), '');
  v_special_instructions := NULLIF(trim(COALESCE(p_payload->>'special_instructions', '')), '');
  v_items := p_payload->'items';

  IF v_restaurant_id IS NULL THEN
    RAISE EXCEPTION 'restaurant_id is required';
  END IF;

  -- Duplicate order prevention via idempotency key
  IF v_idempotency_key IS NOT NULL THEN
    SELECT id, order_number, status, grand_total
    INTO v_existing_order
    FROM public.orders
    WHERE restaurant_id = v_restaurant_id AND idempotency_key = v_idempotency_key;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'order_id', v_existing_order.id,
        'order_number', v_existing_order.order_number,
        'status', v_existing_order.status,
        'grand_total', v_existing_order.grand_total,
        'duplicate', TRUE
      );
    END IF;
  END IF;

  -- Load restaurant & settings
  SELECT * INTO v_restaurant FROM public.restaurants WHERE id = v_restaurant_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Restaurant not found or inactive';
  END IF;
  IF NOT v_restaurant.is_open THEN
    RAISE EXCEPTION 'Restaurant is currently closed and not accepting orders';
  END IF;

  SELECT * INTO v_settings FROM public.restaurant_settings WHERE restaurant_id = v_restaurant_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Restaurant settings not configured';
  END IF;

  -- Validate order type & payment method
  IF v_order_type NOT IN ('dine_in', 'takeaway', 'delivery') THEN
    RAISE EXCEPTION 'Invalid order_type';
  END IF;
  IF v_order_type = 'dine_in' AND NOT v_settings.dine_in_enabled THEN
    RAISE EXCEPTION 'Dine-in ordering is disabled for this restaurant';
  END IF;
  IF v_order_type = 'takeaway' AND NOT v_settings.takeaway_enabled THEN
    RAISE EXCEPTION 'Takeaway ordering is disabled for this restaurant';
  END IF;
  IF v_order_type = 'delivery' AND NOT v_settings.delivery_enabled THEN
    RAISE EXCEPTION 'Delivery ordering is disabled for this restaurant';
  END IF;

  IF v_payment_method NOT IN ('pay_at_counter', 'cash_on_delivery') THEN
    RAISE EXCEPTION 'Invalid payment_method';
  END IF;
  IF v_payment_method = 'cash_on_delivery' AND v_order_type <> 'delivery' THEN
    RAISE EXCEPTION 'Cash on Delivery is only available for delivery orders';
  END IF;

  IF v_customer_name = '' OR v_customer_phone = '' THEN
    RAISE EXCEPTION 'Customer name and phone are required';
  END IF;

  -- Validate table for dine_in
  IF v_order_type = 'dine_in' THEN
    IF NULLIF(p_payload->>'table_id', '') IS NOT NULL THEN
      SELECT id, table_number INTO v_table_id, v_table_number
      FROM public.restaurant_tables
      WHERE id = (p_payload->>'table_id')::UUID
        AND restaurant_id = v_restaurant_id
        AND is_active = TRUE;
    ELSIF NULLIF(p_payload->>'table_code', '') IS NOT NULL THEN
      SELECT id, table_number INTO v_table_id, v_table_number
      FROM public.restaurant_tables
      WHERE table_code = p_payload->>'table_code'
        AND restaurant_id = v_restaurant_id
        AND is_active = TRUE;
    END IF;

    IF v_table_id IS NULL THEN
      RAISE EXCEPTION 'Valid active table is required for dine-in orders';
    END IF;
  END IF;

  IF v_order_type = 'delivery' AND v_delivery_address IS NULL THEN
    RAISE EXCEPTION 'Delivery address is required for delivery orders';
  END IF;

  IF v_items IS NULL OR jsonb_typeof(v_items) <> 'array' OR jsonb_array_length(v_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item';
  END IF;

  -- First pass: validate all items & compute subtotal
  FOR v_item IN SELECT * FROM jsonb_array_elements(v_items)
  LOOP
    v_qty := COALESCE((v_item->>'quantity')::INTEGER, 0);
    IF v_qty <= 0 OR v_qty > 100 THEN
      RAISE EXCEPTION 'Invalid item quantity';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item->>'product_id')::UUID
      AND restaurant_id = v_restaurant_id
      AND is_available = TRUE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product not found or currently unavailable';
    END IF;

    v_unit_price := v_product.base_price;

    -- Variant validation
    IF NULLIF(v_item->>'variant_id', '') IS NOT NULL THEN
      SELECT * INTO v_variant
      FROM public.product_variants
      WHERE id = (v_item->>'variant_id')::UUID
        AND product_id = v_product.id
        AND restaurant_id = v_restaurant_id
        AND is_available = TRUE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Selected variant is not available for %', v_product.name;
      END IF;
      v_unit_price := v_unit_price + v_variant.price_delta;
    END IF;

    -- Selected modifier option IDs array
    v_selected_options := COALESCE(v_item->'modifier_option_ids', '[]'::jsonb);
    SELECT ARRAY(SELECT jsonb_array_elements_text(v_selected_options)::UUID) INTO v_valid_option_ids;

    -- Validate each modifier group linked to this product
    v_modifiers_total := 0;
    FOR v_group IN
      SELECT mg.*
      FROM public.modifier_groups mg
      JOIN public.product_modifier_groups pmg ON pmg.modifier_group_id = mg.id
      WHERE pmg.product_id = v_product.id
        AND mg.restaurant_id = v_restaurant_id
        AND mg.is_active = TRUE
    LOOP
      SELECT COUNT(*), COALESCE(SUM(mo.price_delta), 0)
      INTO v_group_selected_count, v_line_total
      FROM public.modifier_options mo
      WHERE mo.modifier_group_id = v_group.id
        AND mo.id = ANY(v_valid_option_ids)
        AND mo.is_available = TRUE;

      IF v_group.is_required AND v_group_selected_count < GREATEST(v_group.min_selections, 1) THEN
        RAISE EXCEPTION 'Selection required for % on %', v_group.name, v_product.name;
      END IF;

      IF v_group_selected_count < v_group.min_selections THEN
        RAISE EXCEPTION 'Minimum % selection(s) required for % on %', v_group.min_selections, v_group.name, v_product.name;
      END IF;

      IF v_group.selection_type = 'single' AND v_group_selected_count > 1 THEN
        RAISE EXCEPTION 'Only 1 selection allowed for % on %', v_group.name, v_product.name;
      END IF;

      IF v_group_selected_count > v_group.max_selections THEN
        RAISE EXCEPTION 'Maximum % selection(s) allowed for % on %', v_group.max_selections, v_group.name, v_product.name;
      END IF;

      v_modifiers_total := v_modifiers_total + v_line_total;
    END LOOP;

    -- Ensure no invalid/unavailable/unlinked modifier option IDs were submitted
    IF array_length(v_valid_option_ids, 1) IS NOT NULL THEN
      IF EXISTS (
        SELECT 1
        FROM unnest(v_valid_option_ids) AS submitted_id
        WHERE NOT EXISTS (
          SELECT 1
          FROM public.modifier_options mo
          JOIN public.modifier_groups mg ON mg.id = mo.modifier_group_id
          JOIN public.product_modifier_groups pmg ON pmg.modifier_group_id = mg.id
          WHERE mo.id = submitted_id
            AND pmg.product_id = v_product.id
            AND mg.is_active = TRUE
            AND mo.is_available = TRUE
        )
      ) THEN
        RAISE EXCEPTION 'One or more selected customizations are invalid or unavailable for %', v_product.name;
      END IF;
    END IF;

    v_unit_price := v_unit_price + v_modifiers_total;
    v_subtotal := v_subtotal + ROUND(v_unit_price * v_qty, 2);
  END LOOP;

  -- Check min delivery order amount
  IF v_order_type = 'delivery' AND v_subtotal < v_settings.min_delivery_order_amount THEN
    RAISE EXCEPTION 'Minimum order amount for delivery is %', v_settings.min_delivery_order_amount;
  END IF;

  -- Compute taxes and charges
  v_tax_amount := ROUND(v_subtotal * (v_settings.tax_rate_percent / 100.0), 2);
  IF v_order_type = 'dine_in' THEN
    v_service_charge := ROUND(v_subtotal * (v_settings.service_charge_percent / 100.0), 2);
  END IF;
  IF v_order_type = 'delivery' THEN
    v_delivery_charge := v_settings.delivery_charge;
  END IF;

  v_grand_total := v_subtotal + v_tax_amount + v_service_charge + v_delivery_charge;

  IF v_settings.auto_accept_orders THEN
    v_initial_status := 'accepted';
  END IF;

  -- Upsert customer record
  SELECT id INTO v_customer_id
  FROM public.customers
  WHERE restaurant_id = v_restaurant_id AND phone = v_customer_phone
  LIMIT 1;

  IF v_customer_id IS NULL THEN
    INSERT INTO public.customers (restaurant_id, name, phone, email, default_address)
    VALUES (v_restaurant_id, v_customer_name, v_customer_phone, v_customer_email, v_delivery_address)
    RETURNING id INTO v_customer_id;
  ELSE
    UPDATE public.customers
    SET name = v_customer_name,
        email = COALESCE(v_customer_email, email),
        default_address = COALESCE(v_delivery_address, default_address)
    WHERE id = v_customer_id;
  END IF;

  -- Generate order number
  v_order_number := v_settings.order_prefix || '-' || to_char(NOW(), 'YYMMDD') || '-' || upper(substr(encode(gen_random_bytes(3), 'hex'), 1, 5));

  -- Insert order
  INSERT INTO public.orders (
    restaurant_id, customer_id, table_id, order_number, idempotency_key,
    order_type, status, payment_status, payment_method,
    customer_name, customer_phone, customer_email, delivery_address,
    table_number_snapshot, special_instructions,
    subtotal, tax_amount, service_charge_amount, delivery_charge_amount, discount_amount, grand_total
  ) VALUES (
    v_restaurant_id, v_customer_id, v_table_id, v_order_number, v_idempotency_key,
    v_order_type, v_initial_status, 'unpaid', v_payment_method,
    v_customer_name, v_customer_phone, v_customer_email, v_delivery_address,
    v_table_number, v_special_instructions,
    v_subtotal, v_tax_amount, v_service_charge, v_delivery_charge, 0, v_grand_total
  )
  RETURNING id INTO v_order_id;

  -- Insert order items & modifier snapshots
  FOR v_item IN SELECT * FROM jsonb_array_elements(v_items)
  LOOP
    v_qty := (v_item->>'quantity')::INTEGER;
    SELECT * INTO v_product FROM public.products WHERE id = (v_item->>'product_id')::UUID;

    v_variant := NULL;
    IF NULLIF(v_item->>'variant_id', '') IS NOT NULL THEN
      SELECT * INTO v_variant FROM public.product_variants WHERE id = (v_item->>'variant_id')::UUID;
    END IF;

    v_selected_options := COALESCE(v_item->'modifier_option_ids', '[]'::jsonb);
    SELECT ARRAY(SELECT jsonb_array_elements_text(v_selected_options)::UUID) INTO v_valid_option_ids;

    SELECT COALESCE(SUM(price_delta), 0) INTO v_modifiers_total
    FROM public.modifier_options
    WHERE id = ANY(v_valid_option_ids);

    v_unit_price := v_product.base_price + COALESCE(v_variant.price_delta, 0) + v_modifiers_total;
    v_line_total := ROUND(v_unit_price * v_qty, 2);

    INSERT INTO public.order_items (
      restaurant_id, order_id, product_id, variant_id,
      product_name_snapshot, variant_name_snapshot,
      base_price_snapshot, variant_price_snapshot, modifiers_total_snapshot,
      unit_price, quantity, line_total, special_instructions
    ) VALUES (
      v_restaurant_id, v_order_id, v_product.id, v_variant.id,
      v_product.name, v_variant.name,
      v_product.base_price, COALESCE(v_variant.price_delta, 0), v_modifiers_total,
      v_unit_price, v_qty, v_line_total, NULLIF(trim(COALESCE(v_item->>'special_instructions', '')), '')
    )
    RETURNING id INTO v_order_item_id;

    IF array_length(v_valid_option_ids, 1) IS NOT NULL THEN
      INSERT INTO public.order_item_modifiers (
        restaurant_id, order_item_id, modifier_group_id, modifier_option_id,
        group_name_snapshot, option_name_snapshot, price_delta_snapshot
      )
      SELECT
        v_restaurant_id, v_order_item_id, mg.id, mo.id,
        mg.name, mo.name, mo.price_delta
      FROM public.modifier_options mo
      JOIN public.modifier_groups mg ON mg.id = mo.modifier_group_id
      WHERE mo.id = ANY(v_valid_option_ids);
    END IF;
  END LOOP;

  -- Create initial unpaid payment record
  INSERT INTO public.payments (
    restaurant_id, order_id, amount, payment_method, payment_status, provider, notes
  ) VALUES (
    v_restaurant_id, v_order_id, v_grand_total, v_payment_method, 'unpaid', 'manual', 'Initial order payment record'
  );

  -- Record initial status history
  INSERT INTO public.order_status_history (
    restaurant_id, order_id, from_status, to_status, note
  ) VALUES (
    v_restaurant_id, v_order_id, NULL, v_initial_status, 'Order placed by customer'
  );

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'status', v_initial_status,
    'grand_total', v_grand_total,
    'duplicate', FALSE
  );
END;
$$;
