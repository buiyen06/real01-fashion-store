import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { apiRequest, type VietQrInfo } from '../lib/api';
import { formatVnd, formatVnDateTime, ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from '../lib/format';
import { OrderSuccessView } from '../components/OrderSuccessView';

interface LookupResponse {
  order: {
    order_code: string;
    lookup_token: string;
    customer_name: string;
    customer_phone_masked: string;
    shipping_area: string;
    payment_method: 'cod' | 'vietqr';
    order_status: string;
    payment_status: string;
    subtotal_vnd: number;
    discount_vnd: number;
    shipping_fee_vnd: number;
    total_vnd: number;
    hold_expires_at: string | null;
    tracking_code: string | null;
    created_at: string;
    items: { product_name: string; color_name: string; size: string; quantity: number; line_total_vnd: number }[];
  };
  vietqr: VietQrInfo | null;
}

export function OrderLookupPage({ token }: { token: string }) {
  const [data, setData] = useState<LookupResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<LookupResponse>(`/api/orders/lookup/${encodeURIComponent(token)}`)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Không tìm thấy đơn hàng.'))
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] px-4 py-6">
      <div className="max-w-2xl mx-auto">
        <a href="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9A7B56] hover:text-[#1C1917] mb-4">
          <ArrowLeft className="w-4 h-4" />
          Quay lại cửa hàng LINH STUDIO
        </a>

        {loading ? (
          <div className="rounded-2xl border border-[#E7E2DA] bg-white p-8 text-center text-sm text-[#78716C]">
            Đang tải thông tin đơn hàng...
          </div>
        ) : error || !data ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-800">
            {error || 'Không tìm thấy đơn hàng.'}
          </div>
        ) : data.order.order_status === 'pending_confirmation' && data.order.payment_method === 'vietqr' ? (
          <OrderSuccessView
            order={data.order}
            vietqr={data.vietqr}
            onContinueShopping={() => {
              window.location.href = '/';
            }}
          />
        ) : (
          <div className="rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3 pb-4 border-b border-[#E7E2DA]">
              <CheckCircle2 className="w-6 h-6 text-[#9A7B56] shrink-0" />
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#9A7B56]">Tra cứu đơn hàng</p>
                <h1 className="font-serif-brand text-2xl font-semibold">Mã đơn: {data.order.order_code}</h1>
                <p className="text-xs text-[#78716C] mt-0.5">Đặt lúc: {formatVnDateTime(data.order.created_at)}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#FAF8F5] border border-[#E7E2DA] p-3">
                <p className="text-[#78716C]">Trạng thái đơn hàng</p>
                <p className="font-semibold text-[#1C1917] mt-0.5">{ORDER_STATUS_LABELS[data.order.order_status] || data.order.order_status}</p>
              </div>
              <div className="rounded-xl bg-[#FAF8F5] border border-[#E7E2DA] p-3">
                <p className="text-[#78716C]">Trạng thái thanh toán</p>
                <p className="font-semibold text-[#1C1917] mt-0.5">{PAYMENT_STATUS_LABELS[data.order.payment_status] || data.order.payment_status}</p>
              </div>
              <div className="rounded-xl bg-[#FAF8F5] border border-[#E7E2DA] p-3">
                <p className="text-[#78716C]">Người nhận (đã che bảo mật)</p>
                <p className="font-medium text-[#1C1917] mt-0.5">
                  {data.order.customer_name} · {data.order.customer_phone_masked}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF8F5] border border-[#E7E2DA] p-3">
                <p className="text-[#78716C]">Khu vực giao</p>
                <p className="font-medium text-[#1C1917] mt-0.5">{data.order.shipping_area || '—'}</p>
              </div>
            </div>

            {data.order.tracking_code && (
              <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-3.5 py-2.5 text-xs text-indigo-900">
                Mã vận đơn: <strong>{data.order.tracking_code}</strong>
              </div>
            )}

            <div className="border-t border-[#E7E2DA] pt-3 space-y-2 text-xs">
              {data.order.items.map((it, idx) => (
                <div key={idx} className="flex justify-between gap-2">
                  <span>
                    {it.product_name} ({it.color_name} / {it.size}) × {it.quantity}
                  </span>
                  <span className="font-medium">{formatVnd(it.line_total_vnd)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 border-t border-[#E7E2DA] text-sm font-semibold">
                <span>Tổng thanh toán</span>
                <span className="text-[#9A7B56]">{formatVnd(data.order.total_vnd)}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
