-- 0005_grants.sql
-- Explicit table & sequence privileges for Supabase Postgres 17 roles (RLS remains enforced on all tables)

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Public storefront read tables (RLS restricts to active rows only)
GRANT SELECT ON
  public.store_settings,
  public.categories,
  public.products,
  public.product_variants,
  public.product_images,
  public.size_charts
TO anon, authenticated;

-- Authenticated role (RLS strictly limits sensitive tables to is_active_owner() ONLY;
-- packer has zero rows on orders/order_items/customers/payment_transactions and must use get_packer_orders RPC)
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.store_settings,
  public.categories,
  public.products,
  public.product_variants,
  public.product_images,
  public.size_charts,
  public.customers,
  public.coupons,
  public.coupon_usages,
  public.orders,
  public.order_items,
  public.inventory_logs,
  public.payment_transactions,
  public.staff_profiles,
  public.telegram_notifications
TO authenticated;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
