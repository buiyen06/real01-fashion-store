-- 0006_fix_qa01_hold_expiry.sql
-- Expand-Contract Fix for QA-01:
-- 1. Hardens internal_release_order_hold & release_expired_orders with post-lock FOR UPDATE re-verification.
-- 2. Adds versioned RPC public.report_bank_transfer_v2(TEXT) for New Worker (atomic release + late_transfer_reported alert
--    both before and after Cron/lazy-release).
-- 3. Keeps public.report_bank_transfer(TEXT) (v1) strictly backward-compatible for Old Worker:
--    raises ORDER_CANCELLED (HTTP 409 on Old Worker — NEVER misleading HTTP 200, NEVER extends hold to 24h).

BEGIN;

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

  IF v_order.order_status NOT IN ('pending_confirmation', 'confirmed') OR v_order.stock_released = TRUE THEN
    RETURN FALSE;
  END IF;

  IF v_order.stock_shipped = TRUE THEN
    RAISE EXCEPTION 'ORDER_ALREADY_SHIPPED: Không thể hủy đơn đã bàn giao vận chuyển';
  END IF;

  -- Race-condition guard under FOR UPDATE lock for automatic expiration
  IF p_change_type = 'release_expire' THEN
    IF v_order.order_status <> 'pending_confirmation'
       OR v_order.payment_method <> 'vietqr'
       OR v_order.payment_status <> 'unpaid'
       OR v_order.hold_expires_at IS NULL
       OR v_order.hold_expires_at > clock_timestamp() THEN
      RETURN FALSE;
    END IF;
  END IF;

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
      AND o.hold_expires_at <= clock_timestamp()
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

-- V2 RPC (called by New Worker): Atomic release + deduped late_transfer_reported alert (before OR after Cron/lazy-release)
CREATE OR REPLACE FUNCTION public.report_bank_transfer_v2(p_lookup_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_customer public.customers%ROWTYPE;
  v_reconcile_due TIMESTAMPTZ;
  v_now TIMESTAMPTZ;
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

  -- Case A: Cron or lazy release already cancelled this unpaid VietQR order due to expiration
  IF v_order.order_status = 'cancelled'
     AND v_order.payment_status = 'unpaid'
     AND EXISTS (
       SELECT 1 FROM public.inventory_logs il
       WHERE il.order_id = v_order.id
         AND il.change_type = 'release_expire'
     ) THEN
    INSERT INTO public.telegram_notifications (order_id, channel, event_type, dedupe_key, message_text)
    VALUES (
      v_order.id,
      'owner',
      'late_transfer_reported',
      v_order.order_code || ':late_transfer_reported',
      '[CẢNH BÁO BÁO CHUYỂN KHOẢN SAU KHI HẾT HẠN 30P]' || E'\n' ||
      'Mã đơn (đã hủy tự động): ' || v_order.order_code || E'\n' ||
      'Khách: ' || v_order.customer_name || ' (' || public.mask_phone_vn(v_order.customer_phone) || ')' || E'\n' ||
      'Số tiền đơn cũ: ' || public.format_vnd(v_order.total_vnd) || E'\n' ||
      'Tồn kho đã được giải phóng. Nếu sao kê ngân hàng có tiền thật từ khách, vui lòng kiểm tra tồn kho để tạo đơn mới liên kết mã đơn cũ hoặc hoàn tiền 100%.'
    ) ON CONFLICT (dedupe_key) DO NOTHING;

    RETURN jsonb_build_object(
      'order_code', v_order.order_code,
      'order_status', 'cancelled',
      'payment_status', 'unpaid',
      'already_reported', FALSE,
      'expired', TRUE
    );
  END IF;

  IF v_order.order_status <> 'pending_confirmation' THEN
    RAISE EXCEPTION 'ORDER_CLOSED: Đơn hàng đã thay đổi trạng thái (%)', v_order.order_status;
  END IF;

  IF v_order.payment_status = 'pending_reconciliation' OR v_order.transfer_report_count >= 1 THEN
    RETURN jsonb_build_object(
      'order_code', v_order.order_code,
      'order_status', v_order.order_status,
      'payment_status', v_order.payment_status,
      'reconcile_due_at', v_order.reconcile_due_at,
      'already_reported', TRUE,
      'expired', FALSE
    );
  END IF;

  IF v_order.payment_status <> 'unpaid' THEN
    RETURN jsonb_build_object(
      'order_code', v_order.order_code,
      'order_status', v_order.order_status,
      'payment_status', v_order.payment_status,
      'already_reported', TRUE,
      'expired', FALSE
    );
  END IF;

  -- Case B: Hold expired before Cron/lazy-release ran -> release atomically + queue owner alert
  v_now := clock_timestamp();
  IF v_order.hold_expires_at IS NOT NULL AND v_order.hold_expires_at <= v_now THEN
    PERFORM public.internal_release_order_hold(
      v_order.id,
      'Tự động hủy do quá thời hạn 30 phút chưa báo chuyển khoản',
      'release_expire',
      NULL
    );

    INSERT INTO public.telegram_notifications (order_id, channel, event_type, dedupe_key, message_text)
    VALUES (
      v_order.id,
      'owner',
      'late_transfer_reported',
      v_order.order_code || ':late_transfer_reported',
      '[CẢNH BÁO BÁO CHUYỂN KHOẢN SAU KHI HẾT HẠN 30P]' || E'\n' ||
      'Mã đơn (đã hủy tự động): ' || v_order.order_code || E'\n' ||
      'Khách: ' || v_order.customer_name || ' (' || public.mask_phone_vn(v_order.customer_phone) || ')' || E'\n' ||
      'Số tiền đơn cũ: ' || public.format_vnd(v_order.total_vnd) || E'\n' ||
      'Tồn kho đã được giải phóng. Nếu sao kê ngân hàng có tiền thật từ khách, vui lòng kiểm tra tồn kho để tạo đơn mới liên kết mã đơn cũ hoặc hoàn tiền 100%.'
    ) ON CONFLICT (dedupe_key) DO NOTHING;

    RETURN jsonb_build_object(
      'order_code', v_order.order_code,
      'order_status', 'cancelled',
      'payment_status', 'unpaid',
      'already_reported', FALSE,
      'expired', TRUE
    );
  END IF;

  -- Valid transfer report before 30-min hold expiry
  SELECT * INTO v_customer FROM public.customers WHERE phone_normalized = v_order.customer_phone;
  IF v_customer.hold_restricted = TRUE THEN
    v_reconcile_due := COALESCE(v_order.hold_expires_at, v_now + INTERVAL '30 minutes');
  ELSE
    v_reconcile_due := v_now + INTERVAL '24 hours';
  END IF;

  UPDATE public.orders
  SET payment_status = 'pending_reconciliation',
      transfer_reported_at = v_now,
      transfer_report_count = transfer_report_count + 1,
      reconcile_due_at = v_reconcile_due,
      updated_at = v_now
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
    'order_status', 'pending_confirmation',
    'payment_status', 'pending_reconciliation',
    'reconcile_due_at', v_reconcile_due,
    'already_reported', FALSE,
    'expired', FALSE
  );
END;
$$;

-- V1 RPC (backward-compatible contract for Old Worker / rollback safety):
-- Never returns misleading HTTP 200 on expired orders and never allows 24h extension after expiry.
-- Raises ORDER_CANCELLED (which Old Worker's mapPgError maps directly to HTTP 409!).
CREATE OR REPLACE FUNCTION public.report_bank_transfer(p_lookup_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_res JSONB;
BEGIN
  v_res := public.report_bank_transfer_v2(p_lookup_token);
  IF COALESCE((v_res->>'expired')::BOOLEAN, FALSE) = TRUE THEN
    RAISE EXCEPTION 'ORDER_CANCELLED: Thời hạn giữ hàng 30 phút đã kết thúc. Vui lòng liên hệ LINH STUDIO kèm mã đơn % và ảnh biên lai để được hỗ trợ.',
      COALESCE(v_res->>'order_code', '');
  END IF;
  RETURN v_res;
END;
$$;

-- 4. Hardens Telegram Outbox to prevent duplicate auto-resends on post-send DB write failures or worker crashes:
--    - Adds nullable telegram_message_id BIGINT to record Telegram's accepted message_id.
--    - Expands status CHECK to include 'uncertain' (never auto-retried; requires Owner verification in /admin).
--    - Updates claim_telegram_notifications so stale 'processing' (>2 min) transitions to 'uncertain' instead of 'failed'.
ALTER TABLE public.telegram_notifications
  ADD COLUMN IF NOT EXISTS telegram_message_id BIGINT;

DO $$
DECLARE
  v_conname TEXT;
BEGIN
  FOR v_conname IN
    SELECT c.conname
    FROM pg_constraint c
    WHERE c.conrelid = 'public.telegram_notifications'::regclass
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) LIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE public.telegram_notifications DROP CONSTRAINT %I', v_conname);
  END LOOP;

  ALTER TABLE public.telegram_notifications
    ADD CONSTRAINT telegram_notifications_status_check
    CHECK (status IN ('pending', 'processing', 'sent', 'failed', 'uncertain'));
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_telegram_notifications(p_limit INTEGER DEFAULT 10)
RETURNS SETOF public.telegram_notifications
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Stale 'processing' (> 2 minutes) indicates a worker crash or DB persistence failure mid-dispatch.
  -- Transition to 'uncertain' (NOT 'failed') so Cron/dispatcher never auto-resends an unconfirmed message.
  UPDATE public.telegram_notifications
  SET status = 'uncertain',
      locked_at = NULL,
      last_error = COALESCE(
        last_error,
        '[CHƯA XÁC NHẬN GIAO TIN - KHÔNG TỰ GỬI LẠI] Phiên gửi trước bị gián đoạn khi đang xử lý; vui lòng kiểm tra nhóm Telegram trước khi bấm gửi lại thủ công.'
      ),
      updated_at = now()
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

REVOKE ALL ON FUNCTION public.internal_release_order_hold(UUID, TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.internal_release_order_hold(UUID, TEXT, TEXT, UUID) TO service_role;

REVOKE ALL ON FUNCTION public.release_expired_orders(UUID[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_expired_orders(UUID[]) TO service_role;

REVOKE ALL ON FUNCTION public.report_bank_transfer_v2(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.report_bank_transfer_v2(TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.report_bank_transfer(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.report_bank_transfer(TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.claim_telegram_notifications(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_telegram_notifications(INTEGER) TO service_role;

COMMIT;
