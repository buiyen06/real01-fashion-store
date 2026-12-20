import { useEffect, useState } from 'react';
import { Check, CheckCircle2, Clock, Copy, ExternalLink } from 'lucide-react';
import type { VietQrInfo } from '../lib/api';
import { apiRequest } from '../lib/api';
import { formatVnd, ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from '../lib/format';

interface OrderResult {
  order_code: string;
  lookup_token: string;
  payment_method: 'cod' | 'vietqr';
  order_status: string;
  payment_status: string;
  subtotal_vnd: number;
  discount_vnd: number;
  shipping_fee_vnd: number;
  total_vnd: number;
  hold_expires_at?: string | null;
}

interface Props {
  order: OrderResult;
  vietqr: VietQrInfo | null;
  onContinueShopping: () => void;
}

export function OrderSuccessView({ order, vietqr, onContinueShopping }: Props) {
  const [orderStatus, setOrderStatus] = useState(order.order_status);
  const [paymentStatus, setPaymentStatus] = useState(order.payment_status);
  const [reporting, setReporting] = useState(false);
  const [reportError, setReportError] = useState('');
  const [copiedField, setCopiedField] = useState<string>('');
  const [msLeft, setMsLeft] = useState<number>(() => {
    if (!order.hold_expires_at) return 0;
    return Math.max(0, new Date(order.hold_expires_at).getTime() - Date.now());
  });
  const isHoldExpired = Boolean(order.hold_expires_at) && paymentStatus === 'unpaid' && msLeft <= 0;
  const secondsLeft = msLeft > 0 ? Math.ceil(msLeft / 1000) : 0;

  useEffect(() => {
    if (!order.hold_expires_at || paymentStatus !== 'unpaid') return;
    const timer = setInterval(() => {
      const diffMs = Math.max(0, new Date(order.hold_expires_at!).getTime() - Date.now());
      setMsLeft(diffMs);
    }, 500);
    return () => clearInterval(timer);
  }, [order.hold_expires_at, paymentStatus]);

  const copyText = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(label);
      setTimeout(() => setCopiedField(''), 2000);
    } catch {
      setCopiedField('');
    }
  };

  const handleReportTransfer = async () => {
    if (isHoldExpired) return;
    setReporting(true);
    setReportError('');
    try {
      const res = await apiRequest<{ payment_status: string; order_status?: string; expired?: boolean }>(
        `/api/orders/lookup/${encodeURIComponent(order.lookup_token)}/report-transfer`,
        { method: 'POST' },
      );
      if (res.expired) {
        setOrderStatus('cancelled');
        setMsLeft(0);
        setReportError(
          'Thời hạn giữ hàng 30 phút đã kết thúc và tồn kho đã được giải phóng. Nếu bạn đã chuyển khoản sau khi hết hạn, shop đã ghi nhận cảnh báo để kiểm tra sao kê và hỗ trợ tạo đơn mới (nếu còn hàng) hoặc hoàn tiền 100%.',
        );
        return;
      }
      setPaymentStatus(res.payment_status || 'pending_reconciliation');
      if (res.order_status) setOrderStatus(res.order_status);
    } catch (err) {
      const e = err as Error & { code?: string };
      if (e.code === 'HOLD_EXPIRED') {
        setOrderStatus('cancelled');
        setMsLeft(0);
      }
      setReportError(e.message || 'Không thể gửi báo chuyển khoản.');
    } finally {
      setReporting(false);
    }
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const lookupUrl = `${window.location.origin}/order/${order.lookup_token}`;

  return (
    <section className="rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-6 shadow-sm">
      <div className="flex items-start gap-3 pb-4 border-b border-[#E7E2DA]">
        <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#9A7B56] font-medium">Đặt hàng thành công</p>
          <h3 className="font-serif-brand text-2xl font-semibold text-[#1C1917]">Mã đơn: {order.order_code}</h3>
          <p className="text-xs text-[#57534E] mt-1">
            Trạng thái đơn: <span className="font-medium text-[#1C1917]">{ORDER_STATUS_LABELS[orderStatus] || orderStatus}</span> · Thanh toán:{' '}
            <span className="font-medium text-[#1C1917]">{PAYMENT_STATUS_LABELS[paymentStatus] || paymentStatus}</span>
          </p>
        </div>
      </div>

      {/* Price Summary */}
      <div className="mt-4 space-y-1.5 text-xs text-[#57534E] pb-4 border-b border-[#E7E2DA]">
        <div className="flex justify-between">
          <span>Tạm tính tiền hàng</span>
          <span className="text-[#1C1917] font-medium">{formatVnd(order.subtotal_vnd)}</span>
        </div>
        {order.discount_vnd > 0 && (
          <div className="flex justify-between text-emerald-700">
            <span>Giảm giá</span>
            <span>-{formatVnd(order.discount_vnd)}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>Phí vận chuyển</span>
          <span className="text-[#1C1917]">{order.shipping_fee_vnd === 0 ? 'Miễn phí' : formatVnd(order.shipping_fee_vnd)}</span>
        </div>
        <div className="flex justify-between pt-2 border-t border-[#E7E2DA] text-sm font-semibold text-[#1C1917]">
          <span>Tổng thanh toán</span>
          <span className="text-[#9A7B56]">{formatVnd(order.total_vnd)}</span>
        </div>
      </div>

      {/* VietQR Section */}
      {order.payment_method === 'vietqr' && vietqr && (
        <div className="mt-5 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h4 className="text-sm font-semibold text-[#1C1917]">Chuyển khoản VietQR động</h4>
            {paymentStatus === 'unpaid' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
                <Clock className="w-3.5 h-3.5" />
                Giữ hàng còn {mm}:{ss}
              </span>
            )}
          </div>

          {vietqr.is_demo_bank && (
            <div className="mb-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900 font-medium">
              Tài khoản minh họa — không chuyển tiền thật
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-4 items-center">
            <div className="w-52 sm:w-48 shrink-0 rounded-xl bg-white border border-[#E7E2DA] p-2">
              <img src={vietqr.qr_url} alt={`VietQR ${order.order_code}`} className="w-full h-auto rounded-lg" />
            </div>

            <div className="w-full space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2 bg-white rounded-lg border border-[#E7E2DA] px-3 py-2">
                <div>
                  <p className="text-[11px] text-[#78716C]">Ngân hàng / Chủ TK</p>
                  <p className="font-semibold text-[#1C1917]">{vietqr.bank_name} — {vietqr.account_name}</p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 bg-white rounded-lg border border-[#E7E2DA] px-3 py-2">
                <div>
                  <p className="text-[11px] text-[#78716C]">Số tài khoản</p>
                  <p className="font-semibold text-[#1C1917]">{vietqr.account_no}</p>
                </div>
                <button
                  type="button"
                  onClick={() => copyText('account', vietqr.account_no)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E7E2DA] text-[11px] font-medium hover:bg-[#FAF8F5]"
                >
                  {copiedField === 'account' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedField === 'account' ? 'Đã chép' : 'Sao chép'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 bg-white rounded-lg border border-[#E7E2DA] px-3 py-2">
                <div>
                  <p className="text-[11px] text-[#78716C]">Số tiền chính xác</p>
                  <p className="font-semibold text-[#9A7B56]">{formatVnd(vietqr.amount_vnd)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => copyText('amount', String(vietqr.amount_vnd))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E7E2DA] text-[11px] font-medium hover:bg-[#FAF8F5]"
                >
                  {copiedField === 'amount' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedField === 'amount' ? 'Đã chép' : 'Sao chép'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 bg-white rounded-lg border border-[#E7E2DA] px-3 py-2">
                <div>
                  <p className="text-[11px] text-[#78716C]">Nội dung chuyển khoản</p>
                  <p className="font-semibold text-[#1C1917]">{vietqr.transfer_content}</p>
                </div>
                <button
                  type="button"
                  onClick={() => copyText('content', vietqr.transfer_content)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E7E2DA] text-[11px] font-medium hover:bg-[#FAF8F5]"
                >
                  {copiedField === 'content' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedField === 'content' ? 'Đã chép' : 'Sao chép'}
                </button>
              </div>
            </div>
          </div>

          {reportError && <p className="mt-3 text-xs text-rose-700">{reportError}</p>}

          {paymentStatus === 'unpaid' && !isHoldExpired && orderStatus === 'pending_confirmation' ? (
            <button
              type="button"
              disabled={reporting}
              onClick={handleReportTransfer}
              className="mt-4 w-full h-12 rounded-xl bg-[#9A7B56] text-white text-sm font-medium hover:bg-[#1C1917] transition disabled:opacity-60"
            >
              {reporting ? 'Đang gửi thông báo đối soát...' : 'Tôi đã chuyển khoản'}
            </button>
          ) : paymentStatus === 'unpaid' && (isHoldExpired || orderStatus === 'cancelled') ? (
            <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-3 text-xs text-rose-900">
              Thời hạn giữ hàng 30 phút đã kết thúc. Nếu bạn đã lỡ chuyển khoản sau khi hết hạn, vui lòng liên hệ LINH STUDIO kèm mã đơn <strong>{order.order_code}</strong> và ảnh biên lai để shop kiểm tra tồn kho tạo đơn mới hoặc hoàn tiền 100%.
            </div>
          ) : (
            <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-3 text-xs text-emerald-900">
              Shop đã nhận thông báo chuyển khoản của bạn. Đơn đang ở trạng thái <strong>Chờ đối soát</strong> và được giữ hàng an toàn để Chủ shop kiểm tra biến động số dư và duyệt đóng gói.
            </div>
          )}
        </div>
      )}

      {order.payment_method === 'cod' && (
        <div className="mt-4 rounded-xl bg-[#FAF8F5] border border-[#E7E2DA] p-4 text-xs text-[#57534E] leading-relaxed">
          Đơn hàng thanh toán khi nhận hàng (COD) đã được ghi nhận và giữ tồn kho. LINH STUDIO sẽ xác nhận đơn và bàn giao vận chuyển trong thời gian sớm nhất.
        </div>
      )}

      {/* Secure Lookup Link */}
      <div className="mt-4 rounded-xl border border-[#E7E2DA] bg-white p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium text-[#1C1917]">Đường dẫn tra cứu đơn bảo mật</p>
          <p className="text-[11px] text-[#78716C] truncate">{lookupUrl}</p>
        </div>
        <a
          href={`/order/${order.lookup_token}`}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#E7E2DA] text-xs font-medium text-[#1C1917] hover:bg-[#FAF8F5] shrink-0"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Xem trạng thái đơn
        </a>
      </div>

      <button
        type="button"
        onClick={onContinueShopping}
        className="mt-4 w-full h-11 rounded-xl border border-[#1C1917] text-[#1C1917] text-sm font-medium hover:bg-[#1C1917] hover:text-[#FAF8F5] transition"
      >
        Tiếp tục xem Lookbook
      </button>
    </section>
  );
}
