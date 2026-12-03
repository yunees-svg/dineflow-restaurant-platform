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
