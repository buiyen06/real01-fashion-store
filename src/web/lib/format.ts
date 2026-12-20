export function formatVnd(amount: number | string | null | undefined): string {
  const num = Number(amount || 0);
  return `${Math.round(num).toLocaleString('vi-VN')}đ`;
}

export function toDisplayImageUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (url.startsWith('/images/') && url.endsWith('.jpg')) {
    return `${url.slice(0, -4)}.webp`;
  }
  return url;
}

export function formatVnDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending_confirmation: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao hàng',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
  failed_return: 'Giao thất bại / Hoàn hàng',
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  unpaid: 'Chưa thanh toán',
  pending_reconciliation: 'Chờ đối soát',
  partial_paid: 'Thanh toán một phần',
  paid: 'Đã thanh toán',
  pending_refund: 'Chờ hoàn tiền',
  partial_refunded: 'Hoàn tiền một phần',
  refunded: 'Đã hoàn tiền',
};

export function orderStatusBadgeClass(status: string): string {
  switch (status) {
    case 'pending_confirmation':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'confirmed':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'shipping':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'completed':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'cancelled':
      return 'bg-stone-100 text-stone-600 border-stone-200';
    case 'failed_return':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    default:
      return 'bg-stone-100 text-stone-700 border-stone-200';
  }
}

export function paymentStatusBadgeClass(status: string): string {
  switch (status) {
    case 'paid':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'pending_reconciliation':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'partial_paid':
      return 'bg-orange-50 text-orange-800 border-orange-200';
    case 'refunded':
    case 'partial_refunded':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    default:
      return 'bg-stone-100 text-stone-600 border-stone-200';
  }
}
