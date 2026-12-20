-- 0002_rls_and_security.sql
-- Row Level Security + Column/Field-Level Isolation for Packer Role

-- Helper functions for RLS (SECURITY DEFINER with fixed search_path)
CREATE OR REPLACE FUNCTION public.is_active_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_profiles
    WHERE user_id = auth.uid()
      AND role = 'owner'
      AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_profiles
    WHERE user_id = auth.uid()
      AND role IN ('owner', 'packer')
      AND is_active = TRUE
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_owner() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_owner() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_active_staff() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_staff() TO authenticated, service_role;

-- Masking helper for phone & address (used by Packer RPC and Telegram)
CREATE OR REPLACE FUNCTION public.mask_phone_vn(p_phone TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_len INT;
BEGIN
  IF p_phone IS NULL THEN RETURN ''; END IF;
  v_len := length(p_phone);
  IF v_len < 7 THEN RETURN '***'; END IF;
  RETURN left(p_phone, 3) || '***' || right(p_phone, 4);
END;
$$;

-- Enable RLS on ALL tables
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.size_charts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_usages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_notifications ENABLE ROW LEVEL SECURITY;

-- Public catalog read policies (storefront)
DROP POLICY IF EXISTS "public_read_store_settings" ON public.store_settings;
CREATE POLICY "public_read_store_settings" ON public.store_settings
  FOR SELECT TO anon, authenticated USING (TRUE);

DROP POLICY IF EXISTS "owner_manage_store_settings" ON public.store_settings;
CREATE POLICY "owner_manage_store_settings" ON public.store_settings
  FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "public_read_categories" ON public.categories;
CREATE POLICY "public_read_categories" ON public.categories
  FOR SELECT TO anon, authenticated USING (is_active = TRUE OR public.is_active_owner());

DROP POLICY IF EXISTS "owner_manage_categories" ON public.categories;
CREATE POLICY "owner_manage_categories" ON public.categories
  FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "public_read_products" ON public.products;
CREATE POLICY "public_read_products" ON public.products
  FOR SELECT TO anon, authenticated USING (status = 'active' OR public.is_active_owner());

DROP POLICY IF EXISTS "owner_manage_products" ON public.products;
CREATE POLICY "owner_manage_products" ON public.products
  FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "public_read_variants" ON public.product_variants;
CREATE POLICY "public_read_variants" ON public.product_variants
  FOR SELECT TO anon, authenticated USING (is_active = TRUE OR public.is_active_owner());

DROP POLICY IF EXISTS "owner_manage_variants" ON public.product_variants;
CREATE POLICY "owner_manage_variants" ON public.product_variants
  FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "public_read_images" ON public.product_images;
CREATE POLICY "public_read_images" ON public.product_images
  FOR SELECT TO anon, authenticated USING (TRUE);

DROP POLICY IF EXISTS "owner_manage_images" ON public.product_images;
CREATE POLICY "owner_manage_images" ON public.product_images
  FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "public_read_size_charts" ON public.size_charts;
CREATE POLICY "public_read_size_charts" ON public.size_charts
  FOR SELECT TO anon, authenticated USING (TRUE);

-- Sensitive tables: OWNER ONLY (Packer has ZERO direct table access to orders, order_items, customers, payments, coupons, logs)
DROP POLICY IF EXISTS "owner_only_customers" ON public.customers;
CREATE POLICY "owner_only_customers" ON public.customers
  FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "owner_only_coupons" ON public.coupons;
CREATE POLICY "owner_only_coupons" ON public.coupons
  FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "owner_only_coupon_usages" ON public.coupon_usages;
CREATE POLICY "owner_only_coupon_usages" ON public.coupon_usages
  FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "owner_only_orders" ON public.orders;
CREATE POLICY "owner_only_orders" ON public.orders
  FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "owner_only_order_items" ON public.order_items;
CREATE POLICY "owner_only_order_items" ON public.order_items
  FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "owner_only_inventory_logs" ON public.inventory_logs;
CREATE POLICY "owner_only_inventory_logs" ON public.inventory_logs
  FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "owner_only_payment_tx" ON public.payment_transactions;
CREATE POLICY "owner_only_payment_tx" ON public.payment_transactions
  FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

DROP POLICY IF EXISTS "owner_only_telegram_notifications" ON public.telegram_notifications;
CREATE POLICY "owner_only_telegram_notifications" ON public.telegram_notifications
  FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

-- Staff profiles: user can read own profile; owner manages all
DROP POLICY IF EXISTS "staff_read_own_profile" ON public.staff_profiles;
CREATE POLICY "staff_read_own_profile" ON public.staff_profiles
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_active_owner());

DROP POLICY IF EXISTS "owner_manage_staff_profiles" ON public.staff_profiles;
CREATE POLICY "owner_manage_staff_profiles" ON public.staff_profiles
  FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());

-- Dedicated Packer RPC: strictly enforces row AND column isolation (NO prices, NO totals, NO discounts, NO payment info)
CREATE OR REPLACE FUNCTION public.get_packer_orders()
RETURNS TABLE (
  order_id UUID,
  order_code TEXT,
  order_status TEXT,
  created_at TIMESTAMPTZ,
  customer_name TEXT,
  customer_phone_display TEXT,
  shipping_address_display TEXT,
  customer_note TEXT,
  tracking_code TEXT,
  items JSONB
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_active_staff() THEN
    RAISE EXCEPTION 'FORBIDDEN: Không có quyền truy cập danh sách đóng gói' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    o.id AS order_id,
    o.order_code,
    o.order_status,
    o.created_at,
    o.customer_name,
    CASE
      WHEN o.order_status = 'confirmed' THEN o.customer_phone
      ELSE public.mask_phone_vn(o.customer_phone)
    END AS customer_phone_display,
    CASE
      WHEN o.order_status = 'confirmed' THEN
        trim(both ', ' FROM concat_ws(', ', NULLIF(o.shipping_address, ''), NULLIF(o.shipping_district, ''), NULLIF(o.shipping_province, '')))
      ELSE
        trim(both ', ' FROM concat_ws(', ', NULLIF(o.shipping_district, ''), NULLIF(o.shipping_province, '')))
    END AS shipping_address_display,
    o.customer_note,
    o.tracking_code,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'product_name', oi.product_name,
            'color_name', oi.color_name,
            'size', oi.size,
            'sku', oi.sku,
            'quantity', oi.quantity
          )
          ORDER BY oi.sku
        )
        FROM public.order_items oi
        WHERE oi.order_id = o.id
      ),
      '[]'::jsonb
    ) AS items
  FROM public.orders o
  WHERE o.order_status = 'confirmed'
     OR (o.order_status = 'shipping' AND o.updated_at >= now() - INTERVAL '7 days')
  ORDER BY
    CASE WHEN o.order_status = 'confirmed' THEN 0 ELSE 1 END,
    o.created_at ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_packer_orders() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_packer_orders() TO authenticated, service_role;
