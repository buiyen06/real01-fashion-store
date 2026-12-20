-- 0001_init_schema.sql
-- LINH STUDIO — Core E-commerce Schema (PostgreSQL / Supabase)
-- Re-runnable safe migration using IF NOT EXISTS where applicable.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 0. Store Settings (singleton row id = 1)
CREATE TABLE IF NOT EXISTS public.store_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  store_name TEXT NOT NULL DEFAULT 'LINH STUDIO',
  bank_name TEXT NOT NULL DEFAULT 'MB Bank',
  bank_bin TEXT NOT NULL DEFAULT '970422',
  bank_account_no TEXT NOT NULL DEFAULT '0988123456',
  bank_account_name TEXT NOT NULL DEFAULT 'LINH STUDIO',
  is_demo_bank BOOLEAN NOT NULL DEFAULT TRUE,
  shipping_fee_vnd INTEGER NOT NULL DEFAULT 30000 CHECK (shipping_fee_vnd >= 0),
  free_shipping_threshold_vnd INTEGER NOT NULL DEFAULT 499000 CHECK (free_shipping_threshold_vnd >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 1. Categories
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Products
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  code TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  material_desc TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  price_vnd INTEGER NOT NULL CHECK (price_vnd >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'hidden', 'discontinued')),
  price_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_category_status ON public.products(category_id, status);

-- 3. Product Variants (3-counter stock engine)
CREATE TABLE IF NOT EXISTS public.product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  sku TEXT NOT NULL UNIQUE,
  color_name TEXT NOT NULL,
  color_hex TEXT NOT NULL DEFAULT '#1C1917',
  size TEXT NOT NULL CHECK (size IN ('S', 'M', 'L')),
  price_override_vnd INTEGER CHECK (price_override_vnd IS NULL OR price_override_vnd >= 0),
  physical_stock INTEGER NOT NULL DEFAULT 0 CHECK (physical_stock >= 0),
  reserved_stock INTEGER NOT NULL DEFAULT 0 CHECK (reserved_stock >= 0),
  available_stock INTEGER GENERATED ALWAYS AS (physical_stock - reserved_stock) STORED,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_physical_gte_reserved CHECK (physical_stock >= reserved_stock),
  CONSTRAINT uq_product_color_size UNIQUE (product_id, color_name, size)
);

CREATE INDEX IF NOT EXISTS idx_variants_product_active ON public.product_variants(product_id, is_active);
CREATE INDEX IF NOT EXISTS idx_variants_size_available ON public.product_variants(size, available_stock);

-- 4. Product Images & Official Size Charts
CREATE TABLE IF NOT EXISTS public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  color_name TEXT,
  image_url TEXT NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_product_images_product ON public.product_images(product_id, sort_order);

CREATE TABLE IF NOT EXISTS public.size_charts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  size TEXT NOT NULL UNIQUE CHECK (size IN ('S', 'M', 'L')),
  height_range TEXT NOT NULL,
  weight_range TEXT NOT NULL,
  bust_range TEXT NOT NULL,
  waist_range TEXT NOT NULL,
  hip_range TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 5. Customers (phone-based identity, no login required)
CREATE TABLE IF NOT EXISTS public.customers (
  phone_normalized TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  last_address TEXT NOT NULL DEFAULT '',
  last_district TEXT NOT NULL DEFAULT '',
  last_province TEXT NOT NULL DEFAULT '',
  completed_orders_count INTEGER NOT NULL DEFAULT 0 CHECK (completed_orders_count >= 0),
  fake_transfer_strikes INTEGER NOT NULL DEFAULT 0 CHECK (fake_transfer_strikes >= 0),
  hold_restricted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Coupons
CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value INTEGER NOT NULL CHECK (discount_value > 0),
  max_discount_vnd INTEGER CHECK (max_discount_vnd IS NULL OR max_discount_vnd >= 0),
  min_order_vnd INTEGER NOT NULL DEFAULT 0 CHECK (min_order_vnd >= 0),
  starts_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ends_at TIMESTAMPTZ,
  max_uses INTEGER CHECK (max_uses IS NULL OR max_uses > 0),
  max_uses_per_customer INTEGER NOT NULL DEFAULT 1 CHECK (max_uses_per_customer > 0),
  returning_only BOOLEAN NOT NULL DEFAULT FALSE,
  used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_coupon_used_lte_max CHECK (max_uses IS NULL OR used_count <= max_uses)
);

-- 7. Orders
CREATE SEQUENCE IF NOT EXISTS public.order_code_seq START 1;

CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code TEXT NOT NULL UNIQUE,
  lookup_token TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(16), 'hex'),
  idempotency_key TEXT NOT NULL UNIQUE,
  payload_hash TEXT NOT NULL,
  customer_phone TEXT NOT NULL REFERENCES public.customers(phone_normalized) ON DELETE RESTRICT,
  customer_name TEXT NOT NULL,
  shipping_address TEXT NOT NULL,
  shipping_district TEXT NOT NULL DEFAULT '',
  shipping_province TEXT NOT NULL DEFAULT '',
  customer_note TEXT NOT NULL DEFAULT '',
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cod', 'vietqr')),
  order_status TEXT NOT NULL DEFAULT 'pending_confirmation'
    CHECK (order_status IN ('pending_confirmation', 'confirmed', 'shipping', 'completed', 'cancelled', 'failed_return')),
  payment_status TEXT NOT NULL DEFAULT 'unpaid'
    CHECK (payment_status IN ('unpaid', 'pending_reconciliation', 'partial_paid', 'paid', 'pending_refund', 'partial_refunded', 'refunded')),
  subtotal_vnd INTEGER NOT NULL CHECK (subtotal_vnd >= 0),
  discount_vnd INTEGER NOT NULL DEFAULT 0 CHECK (discount_vnd >= 0),
  shipping_fee_vnd INTEGER NOT NULL DEFAULT 0 CHECK (shipping_fee_vnd >= 0),
  total_vnd INTEGER NOT NULL CHECK (total_vnd >= 0),
  coupon_id UUID REFERENCES public.coupons(id) ON DELETE RESTRICT,
  coupon_code TEXT,
  hold_expires_at TIMESTAMPTZ,
  reconcile_due_at TIMESTAMPTZ,
  reconcile_overdue BOOLEAN NOT NULL DEFAULT FALSE,
  reconcile_overdue_alerted BOOLEAN NOT NULL DEFAULT FALSE,
  transfer_reported_at TIMESTAMPTZ,
  transfer_report_count INTEGER NOT NULL DEFAULT 0,
  ever_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancel_reason TEXT,
  linked_order_code TEXT,
  tracking_code TEXT,
  stock_released BOOLEAN NOT NULL DEFAULT FALSE,
  coupon_restored BOOLEAN NOT NULL DEFAULT FALSE,
  stock_shipped BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_status_created ON public.orders(order_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_customer_status ON public.orders(customer_phone, order_status);
CREATE INDEX IF NOT EXISTS idx_orders_hold_expires ON public.orders(hold_expires_at)
  WHERE order_status = 'pending_confirmation' AND payment_method = 'vietqr' AND payment_status = 'unpaid';
CREATE INDEX IF NOT EXISTS idx_orders_reconcile_due ON public.orders(reconcile_due_at)
  WHERE order_status = 'pending_confirmation' AND payment_status = 'pending_reconciliation' AND reconcile_overdue_alerted = FALSE;
CREATE INDEX IF NOT EXISTS idx_orders_completed_at ON public.orders(completed_at) WHERE ever_completed = TRUE;

-- 8. Order Items (immutable price/product snapshot at purchase time)
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  product_name TEXT NOT NULL,
  color_name TEXT NOT NULL,
  size TEXT NOT NULL,
  sku TEXT NOT NULL,
  unit_price_vnd INTEGER NOT NULL CHECK (unit_price_vnd >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total_vnd INTEGER NOT NULL CHECK (line_total_vnd >= 0),
  returned_restocked_qty INTEGER NOT NULL DEFAULT 0 CHECK (returned_restocked_qty >= 0),
  returned_damaged_qty INTEGER NOT NULL DEFAULT 0 CHECK (returned_damaged_qty >= 0),
  CONSTRAINT chk_returned_lte_qty CHECK (returned_restocked_qty + returned_damaged_qty <= quantity)
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_variant ON public.order_items(variant_id);

-- 9. Inventory Logs (immutable audit trail)
CREATE TABLE IF NOT EXISTS public.inventory_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  order_id UUID REFERENCES public.orders(id) ON DELETE RESTRICT,
  change_type TEXT NOT NULL CHECK (change_type IN (
    'restock', 'reserve', 'ship_deduct', 'release_cancel', 'release_expire',
    'stocktake', 'return_restock', 'return_damaged', 'exchange'
  )),
  delta_physical INTEGER NOT NULL DEFAULT 0,
  delta_reserved INTEGER NOT NULL DEFAULT 0,
  physical_before INTEGER NOT NULL,
  physical_after INTEGER NOT NULL,
  reserved_before INTEGER NOT NULL,
  reserved_after INTEGER NOT NULL,
  actor_id UUID,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inventory_logs_variant_created ON public.inventory_logs(variant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inventory_logs_order ON public.inventory_logs(order_id);

-- 10. Payment & Refund Transactions (append-only ledger)
CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  tx_type TEXT NOT NULL CHECK (tx_type IN ('payment', 'refund_cancel', 'refund_return', 'refund_overpayment')),
  method TEXT NOT NULL CHECK (method IN ('cod', 'vietqr', 'bank_transfer')),
  bank_tx_ref TEXT,
  expected_vnd INTEGER NOT NULL DEFAULT 0 CHECK (expected_vnd >= 0),
  actual_vnd INTEGER NOT NULL CHECK (actual_vnd > 0),
  merchandise_refund_vnd INTEGER NOT NULL DEFAULT 0 CHECK (merchandise_refund_vnd >= 0),
  shipping_refund_vnd INTEGER NOT NULL DEFAULT 0 CHECK (shipping_refund_vnd >= 0),
  note TEXT NOT NULL DEFAULT '',
  recorded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_tx_bank_ref
  ON public.payment_transactions(bank_tx_ref)
  WHERE bank_tx_ref IS NOT NULL AND bank_tx_ref <> '';

CREATE INDEX IF NOT EXISTS idx_payment_tx_order ON public.payment_transactions(order_id, created_at);
CREATE INDEX IF NOT EXISTS idx_payment_tx_created ON public.payment_transactions(created_at);

-- 10b. Coupon Usages
CREATE TABLE IF NOT EXISTS public.coupon_usages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE RESTRICT,
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE RESTRICT,
  phone_normalized TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'confirmed', 'restored')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_coupon_usages_coupon_phone ON public.coupon_usages(coupon_id, phone_normalized, status);

-- 11. Staff Profiles (linked to Supabase Auth users)
CREATE TABLE IF NOT EXISTS public.staff_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'packer')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 12. Telegram Notifications Outbox
CREATE TABLE IF NOT EXISTS public.telegram_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES public.orders(id) ON DELETE RESTRICT,
  channel TEXT NOT NULL CHECK (channel IN ('owner', 'packer')),
  event_type TEXT NOT NULL,
  dedupe_key TEXT NOT NULL UNIQUE,
  message_text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'sent', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts > 0),
  is_retry BOOLEAN NOT NULL DEFAULT FALSE,
  next_retry_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  locked_at TIMESTAMPTZ,
  last_error TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_telegram_outbox_dispatch
  ON public.telegram_notifications(status, next_retry_at)
  WHERE status IN ('pending', 'failed');
