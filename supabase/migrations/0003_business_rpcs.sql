-- 0003_business_rpcs.sql
-- LINH STUDIO — Transactional PostgreSQL RPCs (Inventory, Orders, Payments, Returns, Outbox, Reports)

-- Helper: Generate daily order code DHYYMMDD### in Asia/Ho_Chi_Minh timezone
CREATE OR REPLACE FUNCTION public.generate_order_code()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_date_part TEXT;
  v_seq BIGINT;
BEGIN
  v_date_part := to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYMMDD');
  v_seq := nextval('public.order_code_seq');
  RETURN 'DH' || v_date_part || lpad((v_seq % 10000)::TEXT, 4, '0');
END;
$$;

-- Helper: Format VND integer cleanly for Telegram messages
CREATE OR REPLACE FUNCTION public.format_vnd(p_amount INTEGER)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT trim(to_char(COALESCE(p_amount, 0), '999,999,999,999')) || 'đ';
$$;

-- Internal helper: Release held stock & restore coupon usage ONCE for a cancelled/expired order
CREATE OR REPLACE FUNCTION public.internal_release_order_hold(
  p_order_id UUID,
  p_reason TEXT,
  p_change_type TEXT,
  p_actor_id UUID DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_item RECORD;
  v_var public.product_variants%ROWTYPE;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND';
  END IF;

  -- Already cancelled or shipped: idempotently reject double release
  IF v_order.order_status NOT IN ('pending_confirmation', 'confirmed') OR v_order.stock_released = TRUE THEN
    RETURN FALSE;
  END IF;

  IF v_order.stock_shipped = TRUE THEN
    RAISE EXCEPTION 'ORDER_ALREADY_SHIPPED: Không thể hủy đơn đã bàn giao vận chuyển';
  END IF;

  -- Release reserved_stock in deterministic variant_id order to avoid deadlocks
  FOR v_item IN
    SELECT oi.variant_id, SUM(oi.quantity)::INTEGER AS qty
    FROM public.order_items oi
    WHERE oi.order_id = v_order.id
    GROUP BY oi.variant_id
    ORDER BY oi.variant_id ASC
  LOOP
    SELECT * INTO v_var
    FROM public.product_variants
    WHERE id = v_item.variant_id
    FOR UPDATE;

    UPDATE public.product_variants
    SET reserved_stock = reserved_stock - v_item.qty,
        updated_at = now()
    WHERE id = v_var.id;

    INSERT INTO public.inventory_logs (
      variant_id, order_id, change_type,
      delta_physical, delta_reserved,
      physical_before, physical_after,
      reserved_before, reserved_after,
      actor_id, note
    ) VALUES (
      v_var.id, v_order.id, p_change_type,
      0, -v_item.qty,
      v_var.physical_stock, v_var.physical_stock,
      v_var.reserved_stock, v_var.reserved_stock - v_item.qty,
      p_actor_id, COALESCE(p_reason, 'Giải phóng tồn đang giữ')
    );
  END LOOP;

  -- Restore coupon usage ONCE if applicable
  IF v_order.coupon_id IS NOT NULL AND v_order.coupon_restored = FALSE THEN
    PERFORM 1 FROM public.coupons WHERE id = v_order.coupon_id FOR UPDATE;
    UPDATE public.coupons
    SET used_count = GREATEST(used_count - 1, 0),
        updated_at = now()
    WHERE id = v_order.coupon_id;

    UPDATE public.coupon_usages
    SET status = 'restored',
        updated_at = now()
    WHERE order_id = v_order.id AND status <> 'restored';
  END IF;

  UPDATE public.orders
  SET order_status = 'cancelled',
      cancelled_at = now(),
      cancel_reason = p_reason,
      stock_released = TRUE,
      coupon_restored = TRUE,
      updated_at = now()
  WHERE id = v_order.id;

  RETURN TRUE;
END;
$$;

-- Release expired abandoned VietQR orders (supports both Cron global scan and Lazy Release on specific variant IDs)
CREATE OR REPLACE FUNCTION public.release_expired_orders(p_variant_ids UUID[] DEFAULT NULL)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rec RECORD;
  v_count INTEGER := 0;
  v_released BOOLEAN;
BEGIN
  FOR v_rec IN
    SELECT o.id
    FROM public.orders o
    WHERE o.order_status = 'pending_confirmation'
      AND o.payment_method = 'vietqr'
      AND o.payment_status = 'unpaid'
      AND o.hold_expires_at IS NOT NULL
      AND o.hold_expires_at <= now()
      AND o.stock_released = FALSE
      AND (
        p_variant_ids IS NULL
        OR EXISTS (
          SELECT 1 FROM public.order_items oi
          WHERE oi.order_id = o.id AND oi.variant_id = ANY(p_variant_ids)
        )
      )
    ORDER BY o.created_at ASC
  LOOP
    v_released := public.internal_release_order_hold(
      v_rec.id,
      'Tự động hủy do quá thời hạn 30 phút chưa báo chuyển khoản',
      'release_expire',
      NULL
    );
    IF v_released THEN
      v_count := v_count + 1;
    END IF;
  END LOOP;

  RETURN v_count;
END;
$$;

-- Flag overdue pending_reconciliation orders (>24h) WITHOUT cancelling them
CREATE OR REPLACE FUNCTION public.flag_overdue_reconciliations()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rec RECORD;
  v_count INTEGER := 0;
BEGIN
  FOR v_rec IN
    SELECT o.id, o.order_code, o.total_vnd, o.customer_name, o.customer_phone
    FROM public.orders o
    WHERE o.order_status = 'pending_confirmation'
      AND o.payment_status = 'pending_reconciliation'
      AND o.reconcile_due_at IS NOT NULL
      AND o.reconcile_due_at <= now()
      AND o.reconcile_overdue_alerted = FALSE
    FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.orders
    SET reconcile_overdue = TRUE,
        reconcile_overdue_alerted = TRUE,
        updated_at = now()
    WHERE id = v_rec.id;

    INSERT INTO public.telegram_notifications (
      order_id, channel, event_type, dedupe_key, message_text
    ) VALUES (
      v_rec.id,
      'owner',
      'reconcile_overdue',
      v_rec.order_code || ':reconcile_overdue',
      '[CẢNH BÁO QUÁ HẠN ĐỐI SOÁT 24H]' || E'\n' ||
      'Mã đơn: ' || v_rec.order_code || E'\n' ||
      'Khách hàng: ' || v_rec.customer_name || ' (' || public.mask_phone_vn(v_rec.customer_phone) || ')' || E'\n' ||
      'Tổng tiền: ' || public.format_vnd(v_rec.total_vnd) || E'\n' ||
      'Hệ thống KHÔNG tự hủy đơn này. Vui lòng kiểm tra sao kê ngân hàng để xác nhận hoặc hủy thủ công trên /admin.'
    ) ON CONFLICT (dedupe_key) DO NOTHING;

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

-- Core atomic create_order RPC: Idempotency + Lazy Release + FOR UPDATE + Server Pricing + Outbox
CREATE OR REPLACE FUNCTION public.create_order(
  p_idempotency_key TEXT,
  p_payload_hash TEXT,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_shipping_address TEXT,
  p_shipping_district TEXT,
  p_shipping_province TEXT,
  p_customer_note TEXT,
  p_payment_method TEXT,
  p_items JSONB, -- [{"variant_id": "uuid", "quantity": 1}]
  p_coupon_code TEXT DEFAULT NULL,
  p_expected_subtotal_vnd INTEGER DEFAULT NULL,
  p_linked_order_code TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing public.orders%ROWTYPE;
  v_settings public.store_settings%ROWTYPE;
  v_variant_ids UUID[];
  v_item RECORD;
  v_var RECORD;
  v_pending_count INTEGER;
  v_subtotal INTEGER := 0;
  v_discount INTEGER := 0;
  v_shipping INTEGER := 0;
  v_total INTEGER := 0;
  v_coupon public.coupons%ROWTYPE;
  v_coupon_id UUID := NULL;
  v_coupon_code_clean TEXT := NULL;
  v_customer public.customers%ROWTYPE;
  v_cust_coupon_uses INTEGER;
  v_order_id UUID;
  v_order_code TEXT;
  v_lookup_token TEXT;
  v_hold_expires TIMESTAMPTZ := NULL;
  v_items_summary TEXT := '';
  v_owner_msg TEXT;
BEGIN
  IF p_idempotency_key IS NULL OR trim(p_idempotency_key) = '' THEN
    RAISE EXCEPTION 'INVALID_IDEMPOTENCY_KEY';
  END IF;

  -- 1. Check idempotency
  SELECT * INTO v_existing
  FROM public.orders
  WHERE idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_existing.payload_hash <> p_payload_hash THEN
      RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT: Khóa yêu cầu đã được sử dụng cho nội dung đơn hàng khác';
    END IF;
    RETURN jsonb_build_object(
      'idempotent_replay', TRUE,
      'order_id', v_existing.id,
      'order_code', v_existing.order_code,
      'lookup_token', v_existing.lookup_token,
      'payment_method', v_existing.payment_method,
      'order_status', v_existing.order_status,
      'payment_status', v_existing.payment_status,
      'subtotal_vnd', v_existing.subtotal_vnd,
      'discount_vnd', v_existing.discount_vnd,
      'shipping_fee_vnd', v_existing.shipping_fee_vnd,
      'total_vnd', v_existing.total_vnd,
      'hold_expires_at', v_existing.hold_expires_at
    );
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'EMPTY_CART: Giỏ hàng đang trống';
  END IF;

  IF p_payment_method NOT IN ('cod', 'vietqr') THEN
    RAISE EXCEPTION 'INVALID_PAYMENT_METHOD';
  END IF;

  -- Extract distinct variant IDs
  SELECT array_agg(DISTINCT (elem->>'variant_id')::UUID)
  INTO v_variant_ids
  FROM jsonb_array_elements(p_items) elem;

  -- 2. LAZY RELEASE ON DEMAND: release expired abandoned VietQR orders for these variants BEFORE checking stock!
  PERFORM public.release_expired_orders(v_variant_ids);

  -- 3. Check pending hold limit per phone (max 2 pending_confirmation orders)
  SELECT COUNT(*) INTO v_pending_count
  FROM public.orders
  WHERE customer_phone = p_customer_phone
    AND order_status = 'pending_confirmation';

  IF v_pending_count >= 2 THEN
    RAISE EXCEPTION 'HOLD_LIMIT_EXCEEDED: Số điện thoại này hiện đã có 2 đơn đang chờ xác nhận. Vui lòng hoàn tất hoặc liên hệ shop trước khi đặt thêm.';
  END IF;

  -- 4. Upsert customer record (and lock to serialize per-customer checks)
  INSERT INTO public.customers (phone_normalized, full_name, last_address, last_district, last_province)
  VALUES (p_customer_phone, p_customer_name, p_shipping_address, COALESCE(p_shipping_district, ''), COALESCE(p_shipping_province, ''))
  ON CONFLICT (phone_normalized) DO UPDATE
  SET full_name = EXCLUDED.full_name,
      last_address = EXCLUDED.last_address,
      last_district = EXCLUDED.last_district,
      last_province = EXCLUDED.last_province,
      updated_at = now()
  RETURNING * INTO v_customer;

  -- 5. Lock all requested variants in deterministic order (ORDER BY variant_id ASC) & compute server-side subtotal
  FOR v_item IN
    SELECT
      (elem->>'variant_id')::UUID AS variant_id,
      SUM((elem->>'quantity')::INTEGER)::INTEGER AS quantity
    FROM jsonb_array_elements(p_items) elem
    GROUP BY (elem->>'variant_id')::UUID
    ORDER BY (elem->>'variant_id')::UUID ASC
  LOOP
    IF v_item.quantity <= 0 OR v_item.quantity > 20 THEN
      RAISE EXCEPTION 'INVALID_QUANTITY: Số lượng mỗi sản phẩm không hợp lệ';
    END IF;

    SELECT
      pv.id, pv.sku, pv.color_name, pv.size, pv.physical_stock, pv.reserved_stock,
      (pv.physical_stock - pv.reserved_stock) AS available_stock,
      pv.is_active AS variant_active,
      p.name AS product_name, p.status AS product_status,
      COALESCE(pv.price_override_vnd, p.price_vnd) AS unit_price_vnd
    INTO v_var
    FROM public.product_variants pv
    JOIN public.products p ON p.id = pv.product_id
    WHERE pv.id = v_item.variant_id
    FOR UPDATE OF pv;

    IF NOT FOUND OR v_var.variant_active = FALSE OR v_var.product_status <> 'active' THEN
      RAISE EXCEPTION 'PRODUCT_UNAVAILABLE: Một sản phẩm trong giỏ hàng hiện đã ngừng bán';
    END IF;

    IF v_var.available_stock < v_item.quantity THEN
      RAISE EXCEPTION 'OUT_OF_STOCK: % (% - Size %) chỉ còn % sản phẩm khả dụng',
        v_var.product_name, v_var.color_name, v_var.size, v_var.available_stock;
    END IF;

    v_subtotal := v_subtotal + (v_var.unit_price_vnd * v_item.quantity);
    v_items_summary := v_items_summary || '- ' || v_var.product_name || ' (' || v_var.color_name || ' / ' || v_var.size || ') x' || v_item.quantity || E'\n';
  END LOOP;

  -- 6. Price change detection (server NEVER trusts client price; only compares to warn customer)
  IF p_expected_subtotal_vnd IS NOT NULL AND p_expected_subtotal_vnd <> v_subtotal THEN
    RAISE EXCEPTION 'PRICE_CHANGED:%', v_subtotal;
  END IF;

  -- 7. Validate & lock coupon if provided
  IF p_coupon_code IS NOT NULL AND trim(p_coupon_code) <> '' THEN
    v_coupon_code_clean := upper(trim(p_coupon_code));
    SELECT * INTO v_coupon
    FROM public.coupons
    WHERE upper(code) = v_coupon_code_clean
    FOR UPDATE;

    IF NOT FOUND
      OR v_coupon.is_active = FALSE
      OR v_coupon.starts_at > now()
      OR (v_coupon.ends_at IS NOT NULL AND v_coupon.ends_at < now())
      OR v_subtotal < v_coupon.min_order_vnd
      OR (v_coupon.max_uses IS NOT NULL AND v_coupon.used_count >= v_coupon.max_uses)
    THEN
      RAISE EXCEPTION 'COUPON_INVALID: Mã giảm giá không hợp lệ hoặc chưa đủ điều kiện áp dụng';
    END IF;

    IF v_coupon.returning_only = TRUE AND v_customer.completed_orders_count < 1 THEN
      RAISE EXCEPTION 'COUPON_INVALID: Mã giảm giá không hợp lệ hoặc chưa đủ điều kiện áp dụng';
    END IF;

    SELECT COUNT(*) INTO v_cust_coupon_uses
    FROM public.coupon_usages
    WHERE coupon_id = v_coupon.id
      AND phone_normalized = p_customer_phone
      AND status IN ('reserved', 'confirmed');

    IF v_cust_coupon_uses >= v_coupon.max_uses_per_customer THEN
      RAISE EXCEPTION 'COUPON_INVALID: Mã giảm giá không hợp lệ hoặc chưa đủ điều kiện áp dụng';
    END IF;

    IF v_coupon.discount_type = 'percent' THEN
      v_discount := (v_subtotal * v_coupon.discount_value) / 100;
      IF v_coupon.max_discount_vnd IS NOT NULL AND v_discount > v_coupon.max_discount_vnd THEN
        v_discount := v_coupon.max_discount_vnd;
      END IF;
    ELSE
      v_discount := v_coupon.discount_value;
    END IF;

    IF v_discount > v_subtotal THEN
      v_discount := v_subtotal;
    END IF;

    UPDATE public.coupons
    SET used_count = used_count + 1,
        updated_at = now()
    WHERE id = v_coupon.id;

    v_coupon_id := v_coupon.id;
  END IF;

  -- 8. Compute shipping fee from store_settings (499,000đ threshold -> free ship)
  SELECT * INTO v_settings FROM public.store_settings WHERE id = 1;
  IF (v_subtotal - v_discount) >= COALESCE(v_settings.free_shipping_threshold_vnd, 499000) THEN
    v_shipping := 0;
  ELSE
    v_shipping := COALESCE(v_settings.shipping_fee_vnd, 30000);
  END IF;

  v_total := (v_subtotal - v_discount) + v_shipping;

  -- 9. Create order
  v_order_code := public.generate_order_code();
  IF p_payment_method = 'vietqr' THEN
    v_hold_expires := now() + INTERVAL '30 minutes';
  END IF;

  INSERT INTO public.orders (
    order_code, idempotency_key, payload_hash,
    customer_phone, customer_name, shipping_address, shipping_district, shipping_province, customer_note,
    payment_method, order_status, payment_status,
    subtotal_vnd, discount_vnd, shipping_fee_vnd, total_vnd,
    coupon_id, coupon_code, hold_expires_at, linked_order_code
  ) VALUES (
    v_order_code, p_idempotency_key, p_payload_hash,
    p_customer_phone, p_customer_name, p_shipping_address, COALESCE(p_shipping_district, ''), COALESCE(p_shipping_province, ''), COALESCE(p_customer_note, ''),
    p_payment_method, 'pending_confirmation', 'unpaid',
    v_subtotal, v_discount, v_shipping, v_total,
    v_coupon_id, v_coupon_code_clean, v_hold_expires, p_linked_order_code
  ) RETURNING id, lookup_token INTO v_order_id, v_lookup_token;

  -- 10. Insert immutable order_items & reserve stock + inventory_logs
  FOR v_item IN
    SELECT
      (elem->>'variant_id')::UUID AS variant_id,
      SUM((elem->>'quantity')::INTEGER)::INTEGER AS quantity
    FROM jsonb_array_elements(p_items) elem
    GROUP BY (elem->>'variant_id')::UUID
    ORDER BY (elem->>'variant_id')::UUID ASC
  LOOP
    SELECT
      pv.id, pv.sku, pv.color_name, pv.size, pv.physical_stock, pv.reserved_stock,
      p.name AS product_name,
      COALESCE(pv.price_override_vnd, p.price_vnd) AS unit_price_vnd
    INTO v_var
    FROM public.product_variants pv
    JOIN public.products p ON p.id = pv.product_id
    WHERE pv.id = v_item.variant_id;

    INSERT INTO public.order_items (
      order_id, variant_id, product_name, color_name, size, sku, unit_price_vnd, quantity, line_total_vnd
    ) VALUES (
      v_order_id, v_var.id, v_var.product_name, v_var.color_name, v_var.size, v_var.sku,
      v_var.unit_price_vnd, v_item.quantity, v_var.unit_price_vnd * v_item.quantity
    );

    UPDATE public.product_variants
    SET reserved_stock = reserved_stock + v_item.quantity,
        updated_at = now()
    WHERE id = v_var.id;

    INSERT INTO public.inventory_logs (
      variant_id, order_id, change_type,
      delta_physical, delta_reserved,
      physical_before, physical_after,
      reserved_before, reserved_after,
      note
    ) VALUES (
      v_var.id, v_order_id, 'reserve',
      0, v_item.quantity,
      v_var.physical_stock, v_var.physical_stock,
      v_var.reserved_stock, v_var.reserved_stock + v_item.quantity,
      'Giữ hàng cho đơn ' || v_order_code
    );
  END LOOP;

  -- 11. Record coupon usage
  IF v_coupon_id IS NOT NULL THEN
    INSERT INTO public.coupon_usages (coupon_id, order_id, phone_normalized, status)
    VALUES (v_coupon_id, v_order_id, p_customer_phone, 'reserved');
  END IF;

  -- 12. Transactional Outbox: Owner Telegram notification
  v_owner_msg :=
    '[ĐƠN HÀNG MỚI — LINH STUDIO]' || E'\n' ||
    'Mã đơn: ' || v_order_code || E'\n' ||
    'Thời gian: ' || to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI') || E'\n' ||
    'Khách: ' || p_customer_name || ' (' || public.mask_phone_vn(p_customer_phone) || ')' || E'\n' ||
    'Khu vực: ' || trim(both ', ' FROM concat_ws(', ', NULLIF(p_shipping_district, ''), NULLIF(p_shipping_province, ''))) || E'\n' ||
    'Sản phẩm:' || E'\n' || v_items_summary ||
    'Thanh toán: ' || CASE WHEN p_payment_method = 'vietqr' THEN 'Chuyển khoản VietQR (Chưa thanh toán)' ELSE 'COD (Chờ duyệt)' END || E'\n' ||
    'Tổng cộng: ' || public.format_vnd(v_total);

  INSERT INTO public.telegram_notifications (order_id, channel, event_type, dedupe_key, message_text)
  VALUES (v_order_id, 'owner', 'order_created', v_order_code || ':order_created', v_owner_msg);

  RETURN jsonb_build_object(
    'idempotent_replay', FALSE,
    'order_id', v_order_id,
    'order_code', v_order_code,
    'lookup_token', v_lookup_token,
    'payment_method', p_payment_method,
    'order_status', 'pending_confirmation',
    'payment_status', 'unpaid',
    'subtotal_vnd', v_subtotal,
    'discount_vnd', v_discount,
    'shipping_fee_vnd', v_shipping,
    'total_vnd', v_total,
    'hold_expires_at', v_hold_expires
  );
END;
$$;

-- Customer reports bank transfer ("Tôi đã chuyển khoản") — prevents infinite hold extension
CREATE OR REPLACE FUNCTION public.report_bank_transfer(p_lookup_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_customer public.customers%ROWTYPE;
  v_reconcile_due TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE lookup_token = p_lookup_token
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND: Không tìm thấy đơn hàng';
  END IF;

  IF v_order.payment_method <> 'vietqr' THEN
    RAISE EXCEPTION 'INVALID_METHOD: Đơn hàng này không dùng phương thức chuyển khoản';
  END IF;

  IF v_order.order_status <> 'pending_confirmation' THEN
    RAISE EXCEPTION 'ORDER_CLOSED: Đơn hàng đã thay đổi trạng thái (%)', v_order.order_status;
  END IF;

  -- Already reported once: return idempotently WITHOUT extending reconcile_due_at
  IF v_order.payment_status = 'pending_reconciliation' OR v_order.transfer_report_count >= 1 THEN
    RETURN jsonb_build_object(
      'order_code', v_order.order_code,
      'payment_status', v_order.payment_status,
      'reconcile_due_at', v_order.reconcile_due_at,
      'already_reported', TRUE
    );
  END IF;

  IF v_order.payment_status <> 'unpaid' THEN
    RETURN jsonb_build_object(
      'order_code', v_order.order_code,
      'payment_status', v_order.payment_status,
      'already_reported', TRUE
    );
  END IF;

  SELECT * INTO v_customer FROM public.customers WHERE phone_normalized = v_order.customer_phone;
  IF v_customer.hold_restricted = TRUE THEN
    v_reconcile_due := COALESCE(v_order.hold_expires_at, now() + INTERVAL '30 minutes');
  ELSE
    v_reconcile_due := now() + INTERVAL '24 hours';
  END IF;

  UPDATE public.orders
  SET payment_status = 'pending_reconciliation',
      transfer_reported_at = now(),
      transfer_report_count = transfer_report_count + 1,
      reconcile_due_at = v_reconcile_due,
      updated_at = now()
  WHERE id = v_order.id;

  INSERT INTO public.telegram_notifications (order_id, channel, event_type, dedupe_key, message_text)
  VALUES (
    v_order.id,
    'owner',
    'transfer_reported',
    v_order.order_code || ':transfer_reported',
    '[KHÁCH BÁO ĐÃ CHUYỂN KHOẢN — CHỜ ĐỐI SOÁT]' || E'\n' ||
    'Mã đơn: ' || v_order.order_code || E'\n' ||
    'Khách: ' || v_order.customer_name || ' (' || public.mask_phone_vn(v_order.customer_phone) || ')' || E'\n' ||
    'Số tiền cần đối soát: ' || public.format_vnd(v_order.total_vnd) || E'\n' ||
    'Vui lòng kiểm tra biến động số dư ngân hàng rồi duyệt 1 chạm trên /admin.'
  ) ON CONFLICT (dedupe_key) DO NOTHING;

  RETURN jsonb_build_object(
    'order_code', v_order.order_code,
    'payment_status', 'pending_reconciliation',
    'reconcile_due_at', v_reconcile_due,
    'already_reported', FALSE
  );
END;
$$;

-- Helper: Queue Packer Telegram notification (NO price, masked phone, district + province only)
CREATE OR REPLACE FUNCTION public.internal_queue_packer_notification(p_order public.orders)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_items_text TEXT := '';
  v_item RECORD;
  v_msg TEXT;
BEGIN
  FOR v_item IN
    SELECT product_name, color_name, size, quantity
    FROM public.order_items
    WHERE order_id = p_order.id
    ORDER BY sku
  LOOP
    v_items_text := v_items_text || '- ' || v_item.product_name || ' | Màu: ' || v_item.color_name || ' | Size: ' || v_item.size || ' | SL: ' || v_item.quantity || E'\n';
  END LOOP;

  v_msg :=
    '[ĐƠN CẦN ĐÓNG GÓI — ĐÃ DUYỆT]' || E'\n' ||
    'Mã đơn: ' || p_order.order_code || E'\n' ||
    'Người nhận: ' || p_order.customer_name || ' (' || public.mask_phone_vn(p_order.customer_phone) || ')' || E'\n' ||
    'Khu vực giao: ' || trim(both ', ' FROM concat_ws(', ', NULLIF(p_order.shipping_district, ''), NULLIF(p_order.shipping_province, ''))) || E'\n' ||
    'Danh sách đóng gói:' || E'\n' || v_items_text ||
    CASE WHEN COALESCE(p_order.customer_note, '') <> '' THEN 'Ghi chú: ' || p_order.customer_note || E'\n' ELSE '' END ||
    'Vui lòng vào /admin để xem chi tiết giao hàng và chuyển Đang giao hàng sau khi bàn giao.';

  INSERT INTO public.telegram_notifications (order_id, channel, event_type, dedupe_key, message_text)
  VALUES (p_order.id, 'packer', 'order_confirmed_packing', p_order.order_code || ':packer_packing', v_msg)
  ON CONFLICT (dedupe_key) DO NOTHING;
END;
$$;

-- Owner: 1-tap record VietQR payment & approve packing (also supports partial & overpayment)
CREATE OR REPLACE FUNCTION public.owner_record_payment(
  p_order_id UUID,
  p_actual_vnd INTEGER,
  p_bank_tx_ref TEXT,
  p_note TEXT,
  p_auto_confirm BOOLEAN,
  p_actor_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_total_paid INTEGER;
  v_overpayment INTEGER := 0;
  v_new_payment_status TEXT;
  v_new_order_status TEXT;
BEGIN
  IF p_actual_vnd IS NULL OR p_actual_vnd <= 0 THEN
    RAISE EXCEPTION 'INVALID_AMOUNT: Số tiền thực nhận phải lớn hơn 0';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND';
  END IF;

  IF v_order.order_status = 'cancelled' THEN
    RAISE EXCEPTION 'ORDER_CANCELLED: Đơn hàng này đã hết hạn hoặc bị hủy. Vui lòng kiểm tra tồn kho để tạo đơn mới liên kết mã đơn cũ hoặc hoàn tiền cho khách.';
  END IF;

  INSERT INTO public.payment_transactions (
    order_id, tx_type, method, bank_tx_ref, expected_vnd, actual_vnd, note, recorded_by
  ) VALUES (
    v_order.id, 'payment',
    CASE WHEN v_order.payment_method = 'cod' THEN 'cod' ELSE 'vietqr' END,
    NULLIF(trim(COALESCE(p_bank_tx_ref, '')), ''),
    v_order.total_vnd,
    p_actual_vnd,
    COALESCE(p_note, ''),
    p_actor_id
  );

  SELECT COALESCE(SUM(actual_vnd), 0)::INTEGER INTO v_total_paid
  FROM public.payment_transactions
  WHERE order_id = v_order.id AND tx_type = 'payment';

  IF v_total_paid < v_order.total_vnd THEN
    v_new_payment_status := 'partial_paid';
    v_new_order_status := v_order.order_status;
  ELSE
    v_new_payment_status := 'paid';
    v_overpayment := v_total_paid - v_order.total_vnd;
    IF p_auto_confirm = TRUE AND v_order.order_status = 'pending_confirmation' THEN
      v_new_order_status := 'confirmed';
    ELSE
      v_new_order_status := v_order.order_status;
    END IF;
  END IF;

  UPDATE public.orders
  SET payment_status = v_new_payment_status,
      order_status = v_new_order_status,
      reconcile_overdue = FALSE,
      updated_at = now()
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  IF v_new_order_status = 'confirmed' THEN
    PERFORM public.internal_queue_packer_notification(v_order);
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'order_code', v_order.order_code,
    'order_status', v_order.order_status,
    'payment_status', v_order.payment_status,
    'total_paid_vnd', v_total_paid,
    'overpayment_vnd', v_overpayment
  );
END;
$$;

-- Owner: Approve COD order for packing
CREATE OR REPLACE FUNCTION public.owner_confirm_cod_order(p_order_id UUID, p_actor_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND'; END IF;
  IF v_order.payment_method <> 'cod' THEN
    RAISE EXCEPTION 'NOT_COD: Chỉ áp dụng duyệt nhanh không cần thanh toán trước cho đơn COD';
  END IF;
  IF v_order.order_status <> 'pending_confirmation' THEN
    RAISE EXCEPTION 'INVALID_STATUS: Đơn không ở trạng thái Chờ xác nhận';
  END IF;

  UPDATE public.orders
  SET order_status = 'confirmed', updated_at = now()
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  PERFORM public.internal_queue_packer_notification(v_order);

  RETURN jsonb_build_object('order_id', v_order.id, 'order_code', v_order.order_code, 'order_status', v_order.order_status);
END;
$$;

-- Packer (or Owner): Mark confirmed order as Shipping & deduct physical + reserved stock atomically
CREATE OR REPLACE FUNCTION public.packer_mark_shipping(
  p_order_id UUID,
  p_tracking_code TEXT DEFAULT '',
  p_actor_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_item RECORD;
  v_var public.product_variants%ROWTYPE;
BEGIN
  -- If invoked via authenticated role directly, verify active staff
  IF auth.uid() IS NOT NULL AND NOT public.is_active_staff() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND'; END IF;
  IF v_order.order_status <> 'confirmed' OR v_order.stock_shipped = TRUE THEN
    RAISE EXCEPTION 'INVALID_STATUS: Đơn hàng không ở trạng thái Đã xác nhận để bàn giao';
  END IF;

  FOR v_item IN
    SELECT oi.variant_id, SUM(oi.quantity)::INTEGER AS qty
    FROM public.order_items oi
    WHERE oi.order_id = v_order.id
    GROUP BY oi.variant_id
    ORDER BY oi.variant_id ASC
  LOOP
    SELECT * INTO v_var FROM public.product_variants WHERE id = v_item.variant_id FOR UPDATE;

    UPDATE public.product_variants
    SET physical_stock = physical_stock - v_item.qty,
        reserved_stock = reserved_stock - v_item.qty,
        updated_at = now()
    WHERE id = v_var.id;

    INSERT INTO public.inventory_logs (
      variant_id, order_id, change_type,
      delta_physical, delta_reserved,
      physical_before, physical_after,
      reserved_before, reserved_after,
      actor_id, note
    ) VALUES (
      v_var.id, v_order.id, 'ship_deduct',
      -v_item.qty, -v_item.qty,
      v_var.physical_stock, v_var.physical_stock - v_item.qty,
      v_var.reserved_stock, v_var.reserved_stock - v_item.qty,
      COALESCE(p_actor_id, auth.uid()),
      'Xuất kho bàn giao vận chuyển đơn ' || v_order.order_code
    );
  END LOOP;

  UPDATE public.orders
  SET order_status = 'shipping',
      stock_shipped = TRUE,
      tracking_code = COALESCE(NULLIF(trim(p_tracking_code), ''), tracking_code),
      updated_at = now()
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'order_code', v_order.order_code,
    'order_status', v_order.order_status,
    'tracking_code', v_order.tracking_code
  );
END;
$$;

-- Owner: 1-tap "Đã thu hộ COD & Hoàn thành" (or complete paid VietQR order)
CREATE OR REPLACE FUNCTION public.owner_complete_order(
  p_order_id UUID,
  p_actor_id UUID,
  p_cod_collected_vnd INTEGER DEFAULT NULL,
  p_note TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND'; END IF;
  IF v_order.order_status <> 'shipping' THEN
    RAISE EXCEPTION 'INVALID_STATUS: Chỉ hoàn thành đơn đang ở trạng thái Đang giao hàng';
  END IF;

  IF v_order.payment_method = 'cod' AND v_order.payment_status <> 'paid' THEN
    INSERT INTO public.payment_transactions (
      order_id, tx_type, method, expected_vnd, actual_vnd, note, recorded_by
    ) VALUES (
      v_order.id, 'payment', 'cod', v_order.total_vnd,
      COALESCE(p_cod_collected_vnd, v_order.total_vnd),
      COALESCE(NULLIF(p_note, ''), 'Đối soát thu hộ COD và hoàn thành đơn'),
      p_actor_id
    );
    v_order.payment_status := 'paid';
  END IF;

  IF v_order.payment_status <> 'paid' THEN
    RAISE EXCEPTION 'UNPAID_ORDER: Không thể hoàn thành đơn khi trạng thái thanh toán chưa phải Đã thanh toán';
  END IF;

  UPDATE public.orders
  SET order_status = 'completed',
      payment_status = 'paid',
      ever_completed = TRUE,
      completed_at = COALESCE(completed_at, now()),
      updated_at = now()
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  UPDATE public.coupon_usages
  SET status = 'confirmed', updated_at = now()
  WHERE order_id = v_order.id AND status = 'reserved';

  UPDATE public.customers
  SET completed_orders_count = completed_orders_count + 1,
      updated_at = now()
  WHERE phone_normalized = v_order.customer_phone;

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'order_code', v_order.order_code,
    'order_status', v_order.order_status,
    'payment_status', v_order.payment_status,
    'completed_at', v_order.completed_at
  );
END;
$$;

-- Owner: Cancel order before shipping (releases stock & coupon ONCE)
CREATE OR REPLACE FUNCTION public.owner_cancel_order(
  p_order_id UUID,
  p_reason TEXT,
  p_mark_fake_transfer BOOLEAN DEFAULT FALSE,
  p_actor_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_released BOOLEAN;
  v_order public.orders%ROWTYPE;
BEGIN
  v_released := public.internal_release_order_hold(p_order_id, COALESCE(NULLIF(p_reason, ''), 'Chủ shop hủy đơn'), 'release_cancel', p_actor_id);
  IF NOT v_released THEN
    RAISE EXCEPTION 'ALREADY_CANCELLED: Đơn hàng này đã được hủy trước đó hoặc không thể hủy';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id;

  IF p_mark_fake_transfer = TRUE THEN
    UPDATE public.customers
    SET fake_transfer_strikes = fake_transfer_strikes + 1,
        hold_restricted = CASE WHEN fake_transfer_strikes + 1 >= 2 THEN TRUE ELSE hold_restricted END,
        updated_at = now()
    WHERE phone_normalized = v_order.customer_phone;
  END IF;

  RETURN jsonb_build_object('order_id', v_order.id, 'order_code', v_order.order_code, 'order_status', v_order.order_status, 'stock_released', TRUE);
END;
$$;

-- Owner: Mark COD refusal / failed delivery (does NOT auto-restock!)
CREATE OR REPLACE FUNCTION public.owner_mark_failed_return(
  p_order_id UUID,
  p_reason TEXT,
  p_actor_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND'; END IF;
  IF v_order.order_status NOT IN ('shipping', 'completed') THEN
    RAISE EXCEPTION 'INVALID_STATUS: Chỉ chuyển hoàn hàng cho đơn Đang giao hàng hoặc Hoàn thành';
  END IF;

  UPDATE public.orders
  SET order_status = 'failed_return',
      cancel_reason = COALESCE(NULLIF(p_reason, ''), 'Khách từ chối nhận / Hoàn hàng'),
      updated_at = now()
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  RETURN jsonb_build_object('order_id', v_order.id, 'order_code', v_order.order_code, 'order_status', v_order.order_status);
END;
$$;

-- Owner: Inspect returned item (resellable -> restock physical_stock; damaged -> log only, no restock; blocks over-restocking)
CREATE OR REPLACE FUNCTION public.owner_inspect_return_item(
  p_order_item_id UUID,
  p_qty INTEGER,
  p_condition TEXT, -- 'resellable' | 'damaged'
  p_note TEXT,
  p_actor_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item public.order_items%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_var public.product_variants%ROWTYPE;
BEGIN
  IF p_qty IS NULL OR p_qty <= 0 THEN RAISE EXCEPTION 'INVALID_QTY'; END IF;
  IF p_condition NOT IN ('resellable', 'damaged') THEN RAISE EXCEPTION 'INVALID_CONDITION'; END IF;

  SELECT * INTO v_item FROM public.order_items WHERE id = p_order_item_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_ITEM_NOT_FOUND'; END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = v_item.order_id FOR UPDATE;
  IF v_order.stock_shipped = FALSE THEN
    RAISE EXCEPTION 'NOT_SHIPPED: Đơn chưa xuất kho, hãy dùng chức năng Hủy đơn';
  END IF;

  IF (v_item.returned_restocked_qty + v_item.returned_damaged_qty + p_qty) > v_item.quantity THEN
    RAISE EXCEPTION 'RETURN_QTY_EXCEEDED: Tổng số lượng kiểm nhận hoàn vượt quá số lượng đã bán (%/% chiếc)',
      (v_item.returned_restocked_qty + v_item.returned_damaged_qty + p_qty), v_item.quantity;
  END IF;

  SELECT * INTO v_var FROM public.product_variants WHERE id = v_item.variant_id FOR UPDATE;

  IF p_condition = 'resellable' THEN
    UPDATE public.product_variants
    SET physical_stock = physical_stock + p_qty, updated_at = now()
    WHERE id = v_var.id;

    UPDATE public.order_items
    SET returned_restocked_qty = returned_restocked_qty + p_qty
    WHERE id = v_item.id;

    INSERT INTO public.inventory_logs (
      variant_id, order_id, change_type,
      delta_physical, delta_reserved,
      physical_before, physical_after,
      reserved_before, reserved_after,
      actor_id, note
    ) VALUES (
      v_var.id, v_order.id, 'return_restock',
      p_qty, 0,
      v_var.physical_stock, v_var.physical_stock + p_qty,
      v_var.reserved_stock, v_var.reserved_stock,
      p_actor_id, COALESCE(NULLIF(p_note, ''), 'Nhập lại kho hàng hoàn đạt chuẩn đơn ' || v_order.order_code)
    );
  ELSE
    UPDATE public.order_items
    SET returned_damaged_qty = returned_damaged_qty + p_qty
    WHERE id = v_item.id;

    INSERT INTO public.inventory_logs (
      variant_id, order_id, change_type,
      delta_physical, delta_reserved,
      physical_before, physical_after,
      reserved_before, reserved_after,
      actor_id, note
    ) VALUES (
      v_var.id, v_order.id, 'return_damaged',
      0, 0,
      v_var.physical_stock, v_var.physical_stock,
      v_var.reserved_stock, v_var.reserved_stock,
      p_actor_id, COALESCE(NULLIF(p_note, ''), 'Ghi nhận hàng hoàn lỗi/hư hỏng (không cộng kho) đơn ' || v_order.order_code)
    );
  END IF;

  RETURN jsonb_build_object(
    'order_item_id', v_item.id,
    'condition', p_condition,
    'qty', p_qty,
    'physical_stock_after', CASE WHEN p_condition = 'resellable' THEN v_var.physical_stock + p_qty ELSE v_var.physical_stock END
  );
END;
$$;

-- Owner: Record refund with strict cap <= total actual received
CREATE OR REPLACE FUNCTION public.owner_record_refund(
  p_order_id UUID,
  p_tx_type TEXT, -- 'refund_cancel' | 'refund_return' | 'refund_overpayment'
  p_actual_vnd INTEGER,
  p_merchandise_refund_vnd INTEGER,
  p_shipping_refund_vnd INTEGER,
  p_bank_tx_ref TEXT,
  p_note TEXT,
  p_actor_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_total_paid INTEGER;
  v_total_refunded INTEGER;
  v_new_payment_status TEXT;
BEGIN
  IF p_tx_type NOT IN ('refund_cancel', 'refund_return', 'refund_overpayment') THEN
    RAISE EXCEPTION 'INVALID_REFUND_TYPE';
  END IF;
  IF p_actual_vnd IS NULL OR p_actual_vnd <= 0 THEN
    RAISE EXCEPTION 'INVALID_AMOUNT: Số tiền hoàn phải lớn hơn 0';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND'; END IF;

  SELECT
    COALESCE(SUM(CASE WHEN tx_type = 'payment' THEN actual_vnd ELSE 0 END), 0)::INTEGER,
    COALESCE(SUM(CASE WHEN tx_type <> 'payment' THEN actual_vnd ELSE 0 END), 0)::INTEGER
  INTO v_total_paid, v_total_refunded
  FROM public.payment_transactions
  WHERE order_id = v_order.id;

  IF (v_total_refunded + p_actual_vnd) > v_total_paid THEN
    RAISE EXCEPTION 'REFUND_EXCEEDS_PAID: Tổng tiền hoàn (%đ) vượt quá số tiền thực nhận của đơn (%đ)',
      (v_total_refunded + p_actual_vnd), v_total_paid;
  END IF;

  INSERT INTO public.payment_transactions (
    order_id, tx_type, method, bank_tx_ref,
    expected_vnd, actual_vnd,
    merchandise_refund_vnd, shipping_refund_vnd,
    note, recorded_by
  ) VALUES (
    v_order.id, p_tx_type, 'bank_transfer',
    NULLIF(trim(COALESCE(p_bank_tx_ref, '')), ''),
    p_actual_vnd, p_actual_vnd,
    COALESCE(p_merchandise_refund_vnd, CASE WHEN p_tx_type = 'refund_return' THEN p_actual_vnd ELSE 0 END),
    COALESCE(p_shipping_refund_vnd, 0),
    COALESCE(p_note, ''), p_actor_id
  );

  IF p_tx_type = 'refund_overpayment' THEN
    v_new_payment_status := v_order.payment_status;
  ELSIF (v_total_refunded + p_actual_vnd) >= v_total_paid THEN
    v_new_payment_status := 'refunded';
  ELSE
    v_new_payment_status := 'partial_refunded';
  END IF;

  UPDATE public.orders
  SET payment_status = v_new_payment_status, updated_at = now()
  WHERE id = v_order.id;

  -- Decrement returning customer count if full return refund on a completed order
  IF p_tx_type = 'refund_return' AND v_new_payment_status = 'refunded' AND v_order.ever_completed = TRUE THEN
    UPDATE public.customers
    SET completed_orders_count = GREATEST(completed_orders_count - 1, 0),
        updated_at = now()
    WHERE phone_normalized = v_order.customer_phone;
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'order_code', v_order.order_code,
    'payment_status', v_new_payment_status,
    'total_paid_vnd', v_total_paid,
    'total_refunded_vnd', v_total_refunded + p_actual_vnd
  );
END;
$$;

-- Owner: Stocktake physical_stock (NEVER allowed below reserved_stock)
CREATE OR REPLACE FUNCTION public.owner_adjust_physical_stock(
  p_variant_id UUID,
  p_new_physical_stock INTEGER,
  p_note TEXT,
  p_actor_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_var public.product_variants%ROWTYPE;
BEGIN
  IF p_new_physical_stock IS NULL OR p_new_physical_stock < 0 THEN
    RAISE EXCEPTION 'INVALID_STOCK: Tồn kho vật lý không được âm';
  END IF;

  SELECT * INTO v_var FROM public.product_variants WHERE id = p_variant_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'VARIANT_NOT_FOUND'; END IF;

  IF p_new_physical_stock < v_var.reserved_stock THEN
    RAISE EXCEPTION 'STOCK_BELOW_RESERVED: Không thể chỉnh tồn vật lý (%) thấp hơn số lượng đang giữ cho đơn hàng (%)',
      p_new_physical_stock, v_var.reserved_stock;
  END IF;

  UPDATE public.product_variants
  SET physical_stock = p_new_physical_stock, updated_at = now()
  WHERE id = v_var.id;

  INSERT INTO public.inventory_logs (
    variant_id, change_type,
    delta_physical, delta_reserved,
    physical_before, physical_after,
    reserved_before, reserved_after,
    actor_id, note
  ) VALUES (
    v_var.id, 'stocktake',
    p_new_physical_stock - v_var.physical_stock, 0,
    v_var.physical_stock, p_new_physical_stock,
    v_var.reserved_stock, v_var.reserved_stock,
    p_actor_id, COALESCE(NULLIF(trim(p_note), ''), 'Kiểm kê điều chỉnh tồn kho vật lý')
  );

  RETURN jsonb_build_object(
    'variant_id', v_var.id,
    'sku', v_var.sku,
    'physical_stock', p_new_physical_stock,
    'reserved_stock', v_var.reserved_stock,
    'available_stock', p_new_physical_stock - v_var.reserved_stock
  );
END;
$$;

-- Outbox claim RPC (safe for concurrent dispatchers)
CREATE OR REPLACE FUNCTION public.claim_telegram_notifications(p_limit INTEGER DEFAULT 10)
RETURNS SETOF public.telegram_notifications
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Recover stuck 'processing' rows older than 2 minutes
  UPDATE public.telegram_notifications
  SET status = 'failed', locked_at = NULL, next_retry_at = now(), updated_at = now()
  WHERE status = 'processing' AND locked_at < now() - INTERVAL '2 minutes';

  RETURN QUERY
  WITH claimed AS (
    SELECT id
    FROM public.telegram_notifications
    WHERE status IN ('pending', 'failed')
      AND attempts < max_attempts
      AND next_retry_at <= now()
    ORDER BY created_at ASC
    LIMIT p_limit
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.telegram_notifications tn
  SET status = 'processing',
      locked_at = now(),
      attempts = tn.attempts + 1,
      is_retry = CASE WHEN tn.attempts > 0 THEN TRUE ELSE tn.is_retry END,
      updated_at = now()
  FROM claimed
  WHERE tn.id = claimed.id
  RETURNING tn.*;
END;
$$;

-- Financial Report RPC: Separates Sales Revenue vs Actual Cashflow + Anti-Double-Deduction + Cross-Month Refund tracking
CREATE OR REPLACE FUNCTION public.get_financial_report(
  p_from TIMESTAMPTZ,
  p_to TIMESTAMPTZ
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_gross_merchandise BIGINT := 0;
  v_total_discount BIGINT := 0;
  v_completed_orders_count INTEGER := 0;
  v_return_deduction BIGINT := 0;
  v_cross_month_return_deduction BIGINT := 0;
  v_shipping_collected BIGINT := 0;
  v_cash_vietqr BIGINT := 0;
  v_cash_cod BIGINT := 0;
  v_cash_refund_cancel BIGINT := 0;
  v_cash_refund_return BIGINT := 0;
  v_cash_refund_overpay BIGINT := 0;
  v_overpayment_received BIGINT := 0;
  v_pending_orders_count INTEGER := 0;
  v_pending_orders_value BIGINT := 0;
BEGIN
  -- 1. Sales Revenue (orders that EVER reached completed within [p_from, p_to])
  SELECT
    COUNT(*)::INTEGER,
    COALESCE(SUM(subtotal_vnd), 0)::BIGINT,
    COALESCE(SUM(discount_vnd), 0)::BIGINT,
    COALESCE(SUM(shipping_fee_vnd), 0)::BIGINT
  INTO v_completed_orders_count, v_gross_merchandise, v_total_discount, v_shipping_collected
  FROM public.orders
  WHERE ever_completed = TRUE
    AND completed_at >= p_from
    AND completed_at < p_to;

  -- Return deductions recorded in [p_from, p_to] (for orders that were ever completed)
  SELECT
    COALESCE(SUM(pt.merchandise_refund_vnd), 0)::BIGINT,
    COALESCE(SUM(CASE WHEN o.completed_at < p_from THEN pt.merchandise_refund_vnd ELSE 0 END), 0)::BIGINT
  INTO v_return_deduction, v_cross_month_return_deduction
  FROM public.payment_transactions pt
  JOIN public.orders o ON o.id = pt.order_id
  WHERE pt.tx_type = 'refund_return'
    AND o.ever_completed = TRUE
    AND pt.created_at >= p_from
    AND pt.created_at < p_to;

  -- 2. Actual Cashflow in [p_from, p_to]
  SELECT
    COALESCE(SUM(CASE WHEN tx_type = 'payment' AND method = 'vietqr' THEN actual_vnd ELSE 0 END), 0)::BIGINT,
    COALESCE(SUM(CASE WHEN tx_type = 'payment' AND method = 'cod' THEN actual_vnd ELSE 0 END), 0)::BIGINT,
    COALESCE(SUM(CASE WHEN tx_type = 'refund_cancel' THEN actual_vnd ELSE 0 END), 0)::BIGINT,
    COALESCE(SUM(CASE WHEN tx_type = 'refund_return' THEN actual_vnd ELSE 0 END), 0)::BIGINT,
    COALESCE(SUM(CASE WHEN tx_type = 'refund_overpayment' THEN actual_vnd ELSE 0 END), 0)::BIGINT
  INTO v_cash_vietqr, v_cash_cod, v_cash_refund_cancel, v_cash_refund_return, v_cash_refund_overpay
  FROM public.payment_transactions
  WHERE created_at >= p_from AND created_at < p_to;

  -- Estimate overpayment received in period
  SELECT COALESCE(SUM(GREATEST(paid_sum - o.total_vnd, 0)), 0)::BIGINT
  INTO v_overpayment_received
  FROM (
    SELECT order_id, SUM(actual_vnd) AS paid_sum
    FROM public.payment_transactions
    WHERE tx_type = 'payment' AND created_at >= p_from AND created_at < p_to
    GROUP BY order_id
  ) t
  JOIN public.orders o ON o.id = t.order_id;

  -- 3. In-progress orders (informational only, NOT added to sales revenue)
  SELECT COUNT(*)::INTEGER, COALESCE(SUM(total_vnd), 0)::BIGINT
  INTO v_pending_orders_count, v_pending_orders_value
  FROM public.orders
  WHERE order_status IN ('pending_confirmation', 'confirmed', 'shipping');

  RETURN jsonb_build_object(
    'period_from', p_from,
    'period_to', p_to,
    'sales_revenue', jsonb_build_object(
      'completed_orders_count', v_completed_orders_count,
      'gross_merchandise_vnd', v_gross_merchandise,
      'discount_vnd', v_total_discount,
      'gross_after_discount_vnd', v_gross_merchandise - v_total_discount,
      'return_deduction_vnd', v_return_deduction,
      'cross_month_return_deduction_vnd', v_cross_month_return_deduction,
      'net_sales_revenue_vnd', (v_gross_merchandise - v_total_discount) - v_return_deduction,
      'shipping_collected_vnd', v_shipping_collected
    ),
    'cashflow', jsonb_build_object(
      'vietqr_received_vnd', v_cash_vietqr,
      'cod_received_vnd', v_cash_cod,
      'total_received_vnd', v_cash_vietqr + v_cash_cod,
      'overpayment_received_vnd', v_overpayment_received,
      'refund_cancel_vnd', v_cash_refund_cancel,
      'refund_return_vnd', v_cash_refund_return,
      'refund_overpayment_vnd', v_cash_refund_overpay,
      'total_refunded_vnd', v_cash_refund_cancel + v_cash_refund_return + v_cash_refund_overpay,
      'net_cashflow_vnd', (v_cash_vietqr + v_cash_cod) - (v_cash_refund_cancel + v_cash_refund_return + v_cash_refund_overpay)
    ),
    'in_progress', jsonb_build_object(
      'orders_count', v_pending_orders_count,
      'orders_value_vnd', v_pending_orders_value
    )
  );
END;
$$;

-- Strict GRANT / REVOKE: backend RPCs executable ONLY by service_role (Worker enforces auth & role)
REVOKE ALL ON FUNCTION public.generate_order_code() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_order_code() TO service_role;

REVOKE ALL ON FUNCTION public.internal_release_order_hold(UUID, TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.internal_release_order_hold(UUID, TEXT, TEXT, UUID) TO service_role;

REVOKE ALL ON FUNCTION public.release_expired_orders(UUID[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_expired_orders(UUID[]) TO service_role;

REVOKE ALL ON FUNCTION public.flag_overdue_reconciliations() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.flag_overdue_reconciliations() TO service_role;

REVOKE ALL ON FUNCTION public.create_order(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, INTEGER, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_order(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, INTEGER, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.report_bank_transfer(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.report_bank_transfer(TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.internal_queue_packer_notification(public.orders) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.internal_queue_packer_notification(public.orders) TO service_role;

REVOKE ALL ON FUNCTION public.owner_record_payment(UUID, INTEGER, TEXT, TEXT, BOOLEAN, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.owner_record_payment(UUID, INTEGER, TEXT, TEXT, BOOLEAN, UUID) TO service_role;

REVOKE ALL ON FUNCTION public.owner_confirm_cod_order(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.owner_confirm_cod_order(UUID, UUID) TO service_role;

REVOKE ALL ON FUNCTION public.packer_mark_shipping(UUID, TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.packer_mark_shipping(UUID, TEXT, UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.owner_complete_order(UUID, UUID, INTEGER, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.owner_complete_order(UUID, UUID, INTEGER, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.owner_cancel_order(UUID, TEXT, BOOLEAN, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.owner_cancel_order(UUID, TEXT, BOOLEAN, UUID) TO service_role;

REVOKE ALL ON FUNCTION public.owner_mark_failed_return(UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.owner_mark_failed_return(UUID, TEXT, UUID) TO service_role;

REVOKE ALL ON FUNCTION public.owner_inspect_return_item(UUID, INTEGER, TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.owner_inspect_return_item(UUID, INTEGER, TEXT, TEXT, UUID) TO service_role;

REVOKE ALL ON FUNCTION public.owner_record_refund(UUID, TEXT, INTEGER, INTEGER, INTEGER, TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.owner_record_refund(UUID, TEXT, INTEGER, INTEGER, INTEGER, TEXT, TEXT, UUID) TO service_role;

REVOKE ALL ON FUNCTION public.owner_adjust_physical_stock(UUID, INTEGER, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.owner_adjust_physical_stock(UUID, INTEGER, TEXT, UUID) TO service_role;

REVOKE ALL ON FUNCTION public.claim_telegram_notifications(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_telegram_notifications(INTEGER) TO service_role;

REVOKE ALL ON FUNCTION public.get_financial_report(TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_financial_report(TIMESTAMPTZ, TIMESTAMPTZ) TO service_role;
