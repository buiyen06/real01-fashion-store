import { useEffect, useState } from 'react';
import { LogOut, PackageCheck, RefreshCw, Truck } from 'lucide-react';
import { apiRequest, type StaffProfile } from '../lib/api';
import { formatVnDateTime, ORDER_STATUS_LABELS, orderStatusBadgeClass } from '../lib/format';

interface PackerOrder {
  order_id: string;
  order_code: string;
  order_status: string;
  created_at: string;
  customer_name: string;
  customer_phone_display: string;
  shipping_address_display: string;
  customer_note: string;
  tracking_code: string | null;
  items: { product_name: string; color_name: string; size: string; sku: string; quantity: number }[];
}

interface Props {
  user: StaffProfile;
  onLogout: () => void;
}

export function PackerDashboard({ user, onLogout }: Props) {
  const [orders, setOrders] = useState<PackerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [trackingInputs, setTrackingInputs] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState('');

  const loadOrders = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ orders: PackerOrder[] }>('/api/packer/orders', {}, true);
      setOrders(res.orders || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách đơn cần đóng gói.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleMarkShipping = async (orderId: string, orderCode: string) => {
    setBusyId(orderId);
    setNotice('');
    setError('');
    try {
      await apiRequest(
        `/api/packer/orders/${orderId}/ship`,
        {
          method: 'POST',
          body: JSON.stringify({ tracking_code: trackingInputs[orderId] || '' }),
        },
        true,
      );
      setNotice(`Đã bàn giao đơn ${orderCode} sang Đang giao hàng và xuất kho thành công.`);
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái đơn.');
    } finally {
      setBusyId('');
    }
  };

  const pendingPack = orders.filter((o) => o.order_status === 'confirmed');
  const handedOver = orders.filter((o) => o.order_status === 'shipping');

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] overflow-x-hidden">
      <header className="sticky top-0 z-20 bg-[#FAF8F5]/95 backdrop-blur border-b border-[#E7E2DA]">
        <div className="max-w-4xl mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-serif-brand text-lg sm:text-xl font-semibold leading-tight whitespace-nowrap">LINH STUDIO</p>
            <p className="text-[11px] text-[#9A7B56] font-medium truncate">Đóng gói · {user.full_name}</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={loadOrders}
              className="h-9 px-2.5 sm:px-3 rounded-lg border border-[#E7E2DA] bg-white text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Làm mới
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="h-9 px-2.5 sm:px-3 rounded-lg border border-[#E7E2DA] bg-white text-xs font-medium inline-flex items-center gap-1 text-rose-700 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Thoát
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-5 space-y-5">
        <div className="rounded-xl border border-[#E7E2DA] bg-white p-3.5 text-xs text-[#57534E]">
          Tài khoản <strong>Nhân viên đóng gói</strong> chỉ hiển thị các đơn đã được Chủ shop duyệt đóng gói. Thông tin giá bán, doanh thu và danh sách khách hàng cũ được ẩn theo phân quyền bảo mật.
        </div>

        {notice && <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-900">{notice}</div>}
        {error && <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">{error}</div>}

        {/* Confirmed orders ready to pack */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-1.5">
              <PackageCheck className="w-4 h-4 text-[#9A7B56]" />
              Đơn chờ đóng gói ({pendingPack.length})
            </h2>
          </div>

          {loading ? (
            <div className="rounded-xl border border-[#E7E2DA] bg-white p-6 text-center text-xs text-[#78716C]">Đang tải...</div>
          ) : pendingPack.length === 0 ? (
            <div className="rounded-xl border border-[#E7E2DA] bg-white p-6 text-center text-xs text-[#78716C]">
              Hiện chưa có đơn nào ở trạng thái Đã xác nhận cần đóng gói.
            </div>
          ) : (
            pendingPack.map((o) => (
              <article key={o.order_id} className="rounded-2xl border border-[#E7E2DA] bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E7E2DA]">
                  <div>
                    <p className="text-sm font-semibold text-[#1C1917]">{o.order_code}</p>
                    <p className="text-[11px] text-[#78716C]">{formatVnDateTime(o.created_at)}</p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full border text-[11px] font-medium ${orderStatusBadgeClass(o.order_status)}`}>
                    {ORDER_STATUS_LABELS[o.order_status] || o.order_status}
                  </span>
                </div>

                <div className="text-xs space-y-1">
                  <p>
                    <span className="text-[#78716C]">Người nhận: </span>
                    <strong>{o.customer_name}</strong> — {o.customer_phone_display}
                  </p>
                  <p>
                    <span className="text-[#78716C]">Địa chỉ giao: </span>
                    {o.shipping_address_display}
                  </p>
                  {o.customer_note && (
                    <p className="text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-1">
                      Ghi chú đóng gói: {o.customer_note}
                    </p>
                  )}
                </div>

                <div className="rounded-xl bg-[#FAF8F5] border border-[#E7E2DA] p-3 space-y-1.5 text-xs">
                  <p className="font-semibold text-[#1C1917]">Danh sách soạn hàng:</p>
                  {o.items.map((it, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2">
                      <span>
                        {it.product_name} · <strong>{it.color_name}</strong> · Size <strong>{it.size}</strong>
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#1C1917] text-[#FAF8F5] font-semibold">SL: {it.quantity}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    type="text"
                    value={trackingInputs[o.order_id] || ''}
                    onChange={(e) => setTrackingInputs((prev) => ({ ...prev, [o.order_id]: e.target.value }))}
                    placeholder="Mã vận đơn (không bắt buộc)"
                    className="flex-1 h-11 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] text-xs"
                  />
                  <button
                    type="button"
                    disabled={busyId === o.order_id}
                    onClick={() => handleMarkShipping(o.order_id, o.order_code)}
                    className="h-11 px-4 rounded-xl bg-[#1C1917] text-[#FAF8F5] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#9A7B56] transition disabled:opacity-50"
                  >
                    <Truck className="w-4 h-4" />
                    {busyId === o.order_id ? 'Đang cập nhật...' : 'Chuyển Đang giao hàng'}
                  </button>
                </div>
              </article>
            ))
          )}
        </section>

        {/* Recently handed over orders (phone & address automatically masked by DB RPC) */}
        <section className="space-y-3 pt-2">
          <h2 className="text-sm font-semibold text-[#57534E]">Đã bàn giao vận chuyển gần đây ({handedOver.length})</h2>
          {handedOver.map((o) => (
            <article key={o.order_id} className="rounded-xl border border-[#E7E2DA] bg-white/80 p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#1C1917]">{o.order_code}</span>
                <span className={`px-2 py-0.5 rounded-full border text-[11px] ${orderStatusBadgeClass(o.order_status)}`}>
                  {ORDER_STATUS_LABELS[o.order_status]}
                </span>
              </div>
              <p className="text-[#57534E]">
                {o.customer_name} ({o.customer_phone_display}) · {o.shipping_address_display}
              </p>
              {o.tracking_code && <p className="text-indigo-700">Mã vận đơn: {o.tracking_code}</p>}
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
