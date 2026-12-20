// Vietnamese phone normalization (+84 / 84 / 0 -> 10-digit 0xxxxxxxxx)
export function normalizeVietnamPhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s.\-()]/g, '');
  let normalized = cleaned;
  if (normalized.startsWith('+84')) {
    normalized = '0' + normalized.slice(3);
  } else if (normalized.startsWith('84') && normalized.length === 11) {
    normalized = '0' + normalized.slice(2);
  }
  if (!/^0[35789]\d{8}$/.test(normalized) && !/^0900000\d{3}$/.test(normalized)) {
    return null;
  }
  return normalized;
}

export function maskPhoneVN(phone: string): string {
  if (!phone || phone.length < 7) return '***';
  return `${phone.slice(0, 3)}***${phone.slice(-4)}`;
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Lightweight in-isolate rate limiter (per IP, sliding window)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

export function mapPgError(rawMessage: string): { status: number; code: string; message: string; data?: Record<string, unknown> } {
  if (rawMessage.includes('SERVICE_MAINTENANCE')) {
    const detail =
      rawMessage.split('SERVICE_MAINTENANCE:')[1]?.trim() ||
      'Hệ thống đang bảo trì ngắn để nâng cấp đối soát đơn hàng. Vui lòng thử lại sau 2 phút hoặc nhắn trực tiếp shop kèm mã đơn và ảnh biên lai để được ghi nhận đúng thời điểm.';
    return { status: 503, code: 'SERVICE_MAINTENANCE', message: detail };
  }
  if (rawMessage.includes('IDEMPOTENCY_CONFLICT')) {
    return { status: 409, code: 'IDEMPOTENCY_CONFLICT', message: 'Khóa yêu cầu đặt hàng bị trùng với nội dung đơn khác. Vui lòng tải lại trang và thử lại.' };
  }
  if (rawMessage.includes('PRICE_CHANGED:')) {
    const match = rawMessage.match(/PRICE_CHANGED:(\d+)/);
    return {
      status: 409,
      code: 'PRICE_CHANGED',
      message: 'Giá sản phẩm vừa được shop cập nhật. Vui lòng kiểm tra lại tổng tiền mới trước khi xác nhận đặt hàng.',
      data: { new_subtotal_vnd: match ? Number(match[1]) : undefined },
    };
  }
  if (rawMessage.includes('OUT_OF_STOCK:')) {
    const detail = rawMessage.split('OUT_OF_STOCK:')[1]?.trim() || 'Sản phẩm trong giỏ vừa hết hàng.';
    return { status: 409, code: 'OUT_OF_STOCK', message: detail };
  }
  if (rawMessage.includes('PRODUCT_UNAVAILABLE:')) {
    return { status: 409, code: 'PRODUCT_UNAVAILABLE', message: 'Một sản phẩm trong giỏ hiện đã ngừng bán.' };
  }
  if (rawMessage.includes('HOLD_LIMIT_EXCEEDED:')) {
    const detail = rawMessage.split('HOLD_LIMIT_EXCEEDED:')[1]?.trim() || 'Số điện thoại này đang có quá nhiều đơn chờ xác nhận.';
    return { status: 429, code: 'HOLD_LIMIT_EXCEEDED', message: detail };
  }
  if (rawMessage.includes('COUPON_INVALID:')) {
    return { status: 400, code: 'COUPON_INVALID', message: 'Mã giảm giá không hợp lệ hoặc chưa đủ điều kiện áp dụng.' };
  }
  if (rawMessage.includes('STOCK_BELOW_RESERVED:')) {
    return { status: 400, code: 'STOCK_BELOW_RESERVED', message: rawMessage.split('STOCK_BELOW_RESERVED:')[1]?.trim() || 'Không thể chỉnh tồn vật lý thấp hơn lượng đang giữ.' };
  }
  if (rawMessage.includes('REFUND_EXCEEDS_PAID:')) {
    return { status: 400, code: 'REFUND_EXCEEDS_PAID', message: rawMessage.split('REFUND_EXCEEDS_PAID:')[1]?.trim() || 'Tổng tiền hoàn vượt quá số tiền thực nhận.' };
  }
  if (rawMessage.includes('uq_payment_tx_bank_ref')) {
    return { status: 409, code: 'DUPLICATE_BANK_TX', message: 'Mã giao dịch ngân hàng này đã được ghi nhận trước đó. Vui lòng kiểm tra lại để tránh gán trùng.' };
  }
  if (rawMessage.includes('RETURN_QTY_EXCEEDED:')) {
    return { status: 400, code: 'RETURN_QTY_EXCEEDED', message: rawMessage.split('RETURN_QTY_EXCEEDED:')[1]?.trim() || 'Số lượng kiểm nhận hoàn vượt quá số lượng đã bán.' };
  }
  if (rawMessage.includes('ALREADY_CANCELLED:')) {
    return { status: 409, code: 'ALREADY_CANCELLED', message: 'Đơn hàng này đã được hủy trước đó.' };
  }
  if (rawMessage.includes('ORDER_CANCELLED:')) {
    return { status: 409, code: 'ORDER_CANCELLED', message: rawMessage.split('ORDER_CANCELLED:')[1]?.trim() || 'Đơn hàng đã bị hủy.' };
  }
  if (rawMessage.includes('ORDER_ALREADY_SHIPPED:')) {
    return { status: 400, code: 'ORDER_ALREADY_SHIPPED', message: 'Đơn đã bàn giao vận chuyển, vui lòng xử lý theo quy trình hoàn hàng.' };
  }
  if (rawMessage.includes('UNPAID_ORDER:')) {
    return { status: 400, code: 'UNPAID_ORDER', message: 'Không thể hoàn thành đơn khi chưa xác nhận đã thanh toán.' };
  }
  if (rawMessage.includes('FORBIDDEN')) {
    return { status: 403, code: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện thao tác này.' };
  }
  return { status: 400, code: 'BAD_REQUEST', message: 'Không thể hoàn tất yêu cầu. Vui lòng kiểm tra lại thông tin.' };
}
