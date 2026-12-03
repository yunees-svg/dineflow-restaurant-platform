-- =============================================================================
-- Restaurant Digital Ordering & Management Platform
-- Migration 001: Core Schema, Constraints, Indexes & Triggers
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- Utility Trigger: updated_at
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. restaurants
-- -----------------------------------------------------------------------------
CREATE TABLE public.restaurants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  logo_url TEXT,
  cover_image_url TEXT,
  phone TEXT,
  email TEXT,
  address_line1 TEXT,
  address_line2 TEXT,
  city TEXT,
  state TEXT,
  postal_code TEXT,
  country TEXT NOT NULL DEFAULT 'India',
  opening_hours JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_open BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT restaurants_slug_format CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

CREATE INDEX idx_restaurants_slug ON public.restaurants (slug);
CREATE INDEX idx_restaurants_active ON public.restaurants (is_active);

CREATE TRIGGER trg_restaurants_updated_at
  BEFORE UPDATE ON public.restaurants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. profiles (linked to auth.users)
-- -----------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  email TEXT,
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Automatically create profile when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 3. restaurant_members (RBAC per restaurant)
-- -----------------------------------------------------------------------------
CREATE TABLE public.restaurant_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'staff', 'kitchen')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (restaurant_id, user_id)
);

CREATE INDEX idx_restaurant_members_user ON public.restaurant_members (user_id, is_active);
CREATE INDEX idx_restaurant_members_restaurant ON public.restaurant_members (restaurant_id, role);

CREATE TRIGGER trg_restaurant_members_updated_at
  BEFORE UPDATE ON public.restaurant_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. categories
-- -----------------------------------------------------------------------------
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_categories_restaurant ON public.categories (restaurant_id, display_order);

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. products
-- -----------------------------------------------------------------------------
CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  description TEXT,
  base_price NUMERIC(12, 2) NOT NULL CHECK (base_price >= 0),
  dietary_type TEXT NOT NULL DEFAULT 'veg' CHECK (dietary_type IN ('veg', 'non_veg', 'egg', 'vegan')),
  sku TEXT,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_products_restaurant ON public.products (restaurant_id, category_id, display_order);
CREATE INDEX idx_products_featured ON public.products (restaurant_id, is_featured) WHERE is_featured = TRUE;

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. product_images
-- -----------------------------------------------------------------------------
CREATE TABLE public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  image_url TEXT NOT NULL,
  alt_text TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_product_images_product ON public.product_images (product_id, display_order);

CREATE TRIGGER trg_product_images_updated_at
  BEFORE UPDATE ON public.product_images
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. product_variants
-- -----------------------------------------------------------------------------
CREATE TABLE public.product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price_delta NUMERIC(12, 2) NOT NULL DEFAULT 0,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_product_variants_product ON public.product_variants (product_id, display_order);

CREATE TRIGGER trg_product_variants_updated_at
  BEFORE UPDATE ON public.product_variants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 8. modifier_groups
-- -----------------------------------------------------------------------------
CREATE TABLE public.modifier_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  selection_type TEXT NOT NULL CHECK (selection_type IN ('single', 'multiple')),
  is_required BOOLEAN NOT NULL DEFAULT FALSE,
  min_selections INTEGER NOT NULL DEFAULT 0 CHECK (min_selections >= 0),
  max_selections INTEGER NOT NULL DEFAULT 1 CHECK (max_selections >= 1),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT modifier_groups_min_max CHECK (min_selections <= max_selections)
);

CREATE INDEX idx_modifier_groups_restaurant ON public.modifier_groups (restaurant_id, display_order);

CREATE TRIGGER trg_modifier_groups_updated_at
  BEFORE UPDATE ON public.modifier_groups
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 9. modifier_options
-- -----------------------------------------------------------------------------
CREATE TABLE public.modifier_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  modifier_group_id UUID NOT NULL REFERENCES public.modifier_groups(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price_delta NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (price_delta >= 0),
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_modifier_options_group ON public.modifier_options (modifier_group_id, display_order);

CREATE TRIGGER trg_modifier_options_updated_at
  BEFORE UPDATE ON public.modifier_options
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 10. product_modifier_groups (many-to-many assignment)
-- -----------------------------------------------------------------------------
CREATE TABLE public.product_modifier_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  modifier_group_id UUID NOT NULL REFERENCES public.modifier_groups(id) ON DELETE CASCADE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, modifier_group_id)
);

CREATE INDEX idx_product_modifier_groups_product ON public.product_modifier_groups (product_id, display_order);
CREATE INDEX idx_product_modifier_groups_group ON public.product_modifier_groups (modifier_group_id);

CREATE TRIGGER trg_product_modifier_groups_updated_at
  BEFORE UPDATE ON public.product_modifier_groups
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 11. restaurant_tables
-- -----------------------------------------------------------------------------
CREATE TABLE public.restaurant_tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_number TEXT NOT NULL,
  table_code TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(8), 'hex'),
  capacity INTEGER NOT NULL DEFAULT 4 CHECK (capacity > 0),
  floor_section TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (restaurant_id, table_number)
);

CREATE INDEX idx_restaurant_tables_restaurant ON public.restaurant_tables (restaurant_id, is_active);
CREATE INDEX idx_restaurant_tables_code ON public.restaurant_tables (table_code);

CREATE TRIGGER trg_restaurant_tables_updated_at
  BEFORE UPDATE ON public.restaurant_tables
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 12. customers
-- -----------------------------------------------------------------------------
CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  default_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_customers_restaurant_phone ON public.customers (restaurant_id, phone);

CREATE TRIGGER trg_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 13. orders
-- -----------------------------------------------------------------------------
CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  table_id UUID REFERENCES public.restaurant_tables(id) ON DELETE SET NULL,
  order_number TEXT NOT NULL,
  idempotency_key TEXT,
  order_type TEXT NOT NULL CHECK (order_type IN ('dine_in', 'takeaway', 'delivery')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'preparing', 'ready', 'completed', 'cancelled')),
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'paid', 'refunded')),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('pay_at_counter', 'cash_on_delivery')),
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT,
  delivery_address TEXT,
  table_number_snapshot TEXT,
  special_instructions TEXT,
  subtotal NUMERIC(12, 2) NOT NULL CHECK (subtotal >= 0),
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  service_charge_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (service_charge_amount >= 0),
  delivery_charge_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (delivery_charge_amount >= 0),
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  grand_total NUMERIC(12, 2) NOT NULL CHECK (grand_total >= 0),
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (restaurant_id, order_number)
);

CREATE UNIQUE INDEX idx_orders_idempotency ON public.orders (restaurant_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX idx_orders_restaurant_status ON public.orders (restaurant_id, status, created_at DESC);
CREATE INDEX idx_orders_restaurant_created ON public.orders (restaurant_id, created_at DESC);
CREATE INDEX idx_orders_table ON public.orders (table_id) WHERE table_id IS NOT NULL;

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 14. order_items (price & name snapshots)
-- -----------------------------------------------------------------------------
CREATE TABLE public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name_snapshot TEXT NOT NULL,
  variant_name_snapshot TEXT,
  base_price_snapshot NUMERIC(12, 2) NOT NULL CHECK (base_price_snapshot >= 0),
  variant_price_snapshot NUMERIC(12, 2) NOT NULL DEFAULT 0,
  modifiers_total_snapshot NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (modifiers_total_snapshot >= 0),
  unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0),
  special_instructions TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_order_items_order ON public.order_items (order_id);
CREATE INDEX idx_order_items_restaurant_product ON public.order_items (restaurant_id, product_id);

CREATE TRIGGER trg_order_items_updated_at
  BEFORE UPDATE ON public.order_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 15. order_item_modifiers (modifier snapshots)
-- -----------------------------------------------------------------------------
CREATE TABLE public.order_item_modifiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  order_item_id UUID NOT NULL REFERENCES public.order_items(id) ON DELETE CASCADE,
  modifier_group_id UUID REFERENCES public.modifier_groups(id) ON DELETE SET NULL,
  modifier_option_id UUID REFERENCES public.modifier_options(id) ON DELETE SET NULL,
  group_name_snapshot TEXT NOT NULL,
  option_name_snapshot TEXT NOT NULL,
  price_delta_snapshot NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (price_delta_snapshot >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_order_item_modifiers_item ON public.order_item_modifiers (order_item_id);

CREATE TRIGGER trg_order_item_modifiers_updated_at
  BEFORE UPDATE ON public.order_item_modifiers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 16. payments (modular for future online gateways)
-- -----------------------------------------------------------------------------
CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('pay_at_counter', 'cash_on_delivery', 'cash', 'card_counter', 'upi_counter')),
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'paid', 'refunded')),
  provider TEXT NOT NULL DEFAULT 'manual',
  transaction_reference TEXT,
  notes TEXT,
  recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payments_restaurant ON public.payments (restaurant_id, created_at DESC);
CREATE INDEX idx_payments_order ON public.payments (order_id);

CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 17. invoices
-- -----------------------------------------------------------------------------
CREATE TABLE public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  invoice_number TEXT NOT NULL,
  gstin_snapshot TEXT,
  restaurant_name_snapshot TEXT NOT NULL,
  restaurant_address_snapshot TEXT,
  customer_name_snapshot TEXT NOT NULL,
  customer_phone_snapshot TEXT,
  subtotal NUMERIC(12, 2) NOT NULL CHECK (subtotal >= 0),
  tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  service_charge_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (service_charge_amount >= 0),
  delivery_charge_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (delivery_charge_amount >= 0),
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  grand_total NUMERIC(12, 2) NOT NULL CHECK (grand_total >= 0),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (restaurant_id, invoice_number)
);

CREATE INDEX idx_invoices_restaurant ON public.invoices (restaurant_id, issued_at DESC);

CREATE TRIGGER trg_invoices_updated_at
  BEFORE UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 18. order_status_history
-- -----------------------------------------------------------------------------
CREATE TABLE public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL CHECK (to_status IN ('pending', 'accepted', 'rejected', 'preparing', 'ready', 'completed', 'cancelled')),
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_order_status_history_order ON public.order_status_history (order_id, created_at ASC);

CREATE TRIGGER trg_order_status_history_updated_at
  BEFORE UPDATE ON public.order_status_history
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 19. restaurant_settings
-- -----------------------------------------------------------------------------
CREATE TABLE public.restaurant_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL UNIQUE REFERENCES public.restaurants(id) ON DELETE CASCADE,
  currency_code TEXT NOT NULL DEFAULT 'INR',
  currency_symbol TEXT NOT NULL DEFAULT 'â‚¹',
  gstin TEXT,
  tax_rate_percent NUMERIC(5, 2) NOT NULL DEFAULT 5.00 CHECK (tax_rate_percent >= 0 AND tax_rate_percent <= 100),
  service_charge_percent NUMERIC(5, 2) NOT NULL DEFAULT 0.00 CHECK (service_charge_percent >= 0 AND service_charge_percent <= 100),
  delivery_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  delivery_charge NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (delivery_charge >= 0),
  min_delivery_order_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (min_delivery_order_amount >= 0),
  dine_in_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  takeaway_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  auto_accept_orders BOOLEAN NOT NULL DEFAULT FALSE,
  invoice_prefix TEXT NOT NULL DEFAULT 'INV',
  order_prefix TEXT NOT NULL DEFAULT 'ORD',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_restaurant_settings_updated_at
  BEFORE UPDATE ON public.restaurant_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Automatically create default settings when a restaurant is created
CREATE OR REPLACE FUNCTION public.handle_new_restaurant()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.restaurant_settings (restaurant_id)
  VALUES (NEW.id)
  ON CONFLICT (restaurant_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_restaurant_create_settings
  AFTER INSERT ON public.restaurants
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_restaurant();

-- =============================================================================
-- Restaurant Digital Ordering & Management Platform
-- Migration 002: Row Level Security, Storage Bucket & Realtime
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Helper: Check restaurant membership and optional roles
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_restaurant_member(
  p_restaurant_id UUID,
  p_roles TEXT[] DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.restaurant_members rm
    WHERE rm.restaurant_id = p_restaurant_id
      AND rm.user_id = auth.uid()
      AND rm.is_active = TRUE
      AND (p_roles IS NULL OR rm.role = ANY(p_roles))
  );
$$;

-- -----------------------------------------------------------------------------
-- Enable RLS on all 19 tables
-- -----------------------------------------------------------------------------
ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modifier_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modifier_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_modifier_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_item_modifiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_settings ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 1. restaurants
-- -----------------------------------------------------------------------------
CREATE POLICY "Public can view active restaurants"
  ON public.restaurants FOR SELECT
  USING (is_active = TRUE OR public.is_restaurant_member(id));

CREATE POLICY "Owners and managers can update their restaurant"
  ON public.restaurants FOR UPDATE
  USING (public.is_restaurant_member(id, ARRAY['owner', 'manager']))
  WITH CHECK (public.is_restaurant_member(id, ARRAY['owner', 'manager']));

CREATE POLICY "Authenticated users can create a restaurant"
  ON public.restaurants FOR INSERT
  TO authenticated
  WITH CHECK (TRUE);

-- -----------------------------------------------------------------------------
-- 2. profiles
-- -----------------------------------------------------------------------------
CREATE POLICY "Users can view own profile or fellow restaurant members"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.restaurant_members rm1
      JOIN public.restaurant_members rm2 ON rm1.restaurant_id = rm2.restaurant_id
      WHERE rm1.user_id = auth.uid() AND rm2.user_id = profiles.id
    )
  );

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- -----------------------------------------------------------------------------
-- 3. restaurant_members
-- -----------------------------------------------------------------------------
CREATE POLICY "Members can view restaurant team"
  ON public.restaurant_members FOR SELECT
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id));

CREATE POLICY "Owners can manage restaurant team"
  ON public.restaurant_members FOR ALL
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id, ARRAY['owner']))
  WITH CHECK (public.is_restaurant_member(restaurant_id, ARRAY['owner']));

-- -----------------------------------------------------------------------------
-- 4. restaurant_settings
-- -----------------------------------------------------------------------------
CREATE POLICY "Public can read settings of active restaurants"
  ON public.restaurant_settings FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.restaurants r WHERE r.id = restaurant_id AND r.is_active = TRUE)
    OR public.is_restaurant_member(restaurant_id)
  );

CREATE POLICY "Owners and managers can update settings"
  ON public.restaurant_settings FOR UPDATE
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager']))
  WITH CHECK (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager']));

-- -----------------------------------------------------------------------------
-- 5. categories, products, images, variants, modifiers (Menu Catalog)
-- -----------------------------------------------------------------------------
CREATE POLICY "Public can view active categories"
  ON public.categories FOR SELECT
  USING (is_active = TRUE OR public.is_restaurant_member(restaurant_id));

CREATE POLICY "Managers can manage categories"
  ON public.categories FOR ALL
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager']))
  WITH CHECK (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager']));

CREATE POLICY "Public can view products of active restaurants"
  ON public.products FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.restaurants r WHERE r.id = restaurant_id AND r.is_active = TRUE)
    OR public.is_restaurant_member(restaurant_id)
  );

CREATE POLICY "Managers can manage products"
  ON public.products FOR ALL
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager']))
  WITH CHECK (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager']));

CREATE POLICY "Public can view product images"
  ON public.product_images FOR SELECT
  USING (TRUE);

CREATE POLICY "Managers can manage product images"
  ON public.product_images FOR ALL
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager']))
  WITH CHECK (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager']));

CREATE POLICY "Public can view product variants"
  ON public.product_variants FOR SELECT
  USING (TRUE);

CREATE POLICY "Managers can manage product variants"
  ON public.product_variants FOR ALL
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager']))
  WITH CHECK (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager']));

CREATE POLICY "Public can view active modifier groups"
  ON public.modifier_groups FOR SELECT
  USING (is_active = TRUE OR public.is_restaurant_member(restaurant_id));

CREATE POLICY "Managers can manage modifier groups"
  ON public.modifier_groups FOR ALL
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager']))
  WITH CHECK (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager']));

CREATE POLICY "Public can view modifier options"
  ON public.modifier_options FOR SELECT
  USING (TRUE);

CREATE POLICY "Managers can manage modifier options"
  ON public.modifier_options FOR ALL
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager']))
  WITH CHECK (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager']));

CREATE POLICY "Public can view product modifier links"
  ON public.product_modifier_groups FOR SELECT
  USING (TRUE);

CREATE POLICY "Managers can manage product modifier links"
  ON public.product_modifier_groups FOR ALL
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager']))
  WITH CHECK (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager']));

-- -----------------------------------------------------------------------------
-- 6. restaurant_tables
-- -----------------------------------------------------------------------------
CREATE POLICY "Public can verify active tables"
  ON public.restaurant_tables FOR SELECT
  USING (is_active = TRUE OR public.is_restaurant_member(restaurant_id));

CREATE POLICY "Managers can manage tables"
  ON public.restaurant_tables FOR ALL
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager']))
  WITH CHECK (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager']));

-- -----------------------------------------------------------------------------
-- 7. customers, orders, order_items, order_item_modifiers, payments, invoices, history
--    Strictly isolated to restaurant members!
--    Public order placement uses SECURITY DEFINER RPC; public tracking uses server API.
-- -----------------------------------------------------------------------------
CREATE POLICY "Members can view and manage customers"
  ON public.customers FOR ALL
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager', 'staff']))
  WITH CHECK (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager', 'staff']));

CREATE POLICY "Members can view restaurant orders"
  ON public.orders FOR SELECT
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id));

CREATE POLICY "Members can update restaurant orders"
  ON public.orders FOR UPDATE
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id))
  WITH CHECK (public.is_restaurant_member(restaurant_id));

CREATE POLICY "Members can view order items"
  ON public.order_items FOR SELECT
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id));

CREATE POLICY "Members can view order item modifiers"
  ON public.order_item_modifiers FOR SELECT
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id));

CREATE POLICY "Staff can view and manage payments"
  ON public.payments FOR ALL
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager', 'staff']))
  WITH CHECK (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager', 'staff']));

CREATE POLICY "Staff can view and create invoices"
  ON public.invoices FOR ALL
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager', 'staff']))
  WITH CHECK (public.is_restaurant_member(restaurant_id, ARRAY['owner', 'manager', 'staff']));

CREATE POLICY "Members can view and insert order status history"
  ON public.order_status_history FOR SELECT
  TO authenticated
  USING (public.is_restaurant_member(restaurant_id));

CREATE POLICY "Members can insert order status history"
  ON public.order_status_history FOR INSERT
  TO authenticated
  WITH CHECK (public.is_restaurant_member(restaurant_id));

-- -----------------------------------------------------------------------------
-- 8. Storage Bucket: restaurant-media
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('restaurant-media', 'restaurant-media', TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read access for restaurant-media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'restaurant-media');

CREATE POLICY "Restaurant managers can upload media"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'restaurant-media'
    AND public.is_restaurant_member(
      (split_part(name, '/', 1))::uuid,
      ARRAY['owner', 'manager']
    )
  );

CREATE POLICY "Restaurant managers can update media"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'restaurant-media'
    AND public.is_restaurant_member(
      (split_part(name, '/', 1))::uuid,
      ARRAY['owner', 'manager']
    )
  );

CREATE POLICY "Restaurant managers can delete media"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'restaurant-media'
    AND public.is_restaurant_member(
      (split_part(name, '/', 1))::uuid,
      ARRAY['owner', 'manager']
    )
  );

-- -----------------------------------------------------------------------------
-- 9. Realtime Publication for Live Orders & Kitchen Display
-- -----------------------------------------------------------------------------
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.order_status_history;

-- -----------------------------------------------------------------------------
-- 10. Table & Function Grants (RLS still enforces row-level isolation)
-- -----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;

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

INSERT INTO public.profiles (id, full_name, email)
SELECT id, COALESCE(raw_user_meta_data->>'full_name', split_part(email, '@', 1)), email
FROM auth.users
ON CONFLICT (id) DO NOTHING;

UPDATE auth.users
SET email_confirmed_at = NOW()
WHERE email = 'yunees@gmail.com' AND email_confirmed_at IS NULL;
