import { useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  CheckCircle2,
  Download,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  Settings,
  ShoppingBag,
  Tag,
  Upload,
} from 'lucide-react';
import {
  apiRequest,
  compressImageOnBrowser,
  getAuthToken,
  type Category,
  type Product,
  type StaffProfile,
  type StoreSettings,
} from '../lib/api';
import {
  formatVnd,
  formatVnDateTime,
  ORDER_STATUS_LABELS,
  orderStatusBadgeClass,
  PAYMENT_STATUS_LABELS,
  paymentStatusBadgeClass,
  toDisplayImageUrl,
} from '../lib/format';

interface OrderItemRow {
  id: string;
  product_name: string;
  color_name: string;
  size: string;
  sku: string;
  unit_price_vnd: number;
  quantity: number;
  line_total_vnd: number;
  returned_restocked_qty: number;
  returned_damaged_qty: number;
}

interface PaymentTxRow {
  id: string;
  tx_type: string;
  method: string;
  bank_tx_ref: string | null;
  actual_vnd: number;
  note: string;
  created_at: string;
}

interface AdminOrder {
  id: string;
  order_code: string;
  customer_name: string;
  customer_phone: string;
  shipping_address: string;
  shipping_district: string;
  shipping_province: string;
  customer_note: string;
  payment_method: 'cod' | 'vietqr';
  order_status: string;
  payment_status: string;
  subtotal_vnd: number;
  discount_vnd: number;
  shipping_fee_vnd: number;
  total_vnd: number;
  coupon_code: string | null;
  reconcile_overdue: boolean;
  tracking_code: string | null;
  created_at: string;
  items: OrderItemRow[];
  transactions: PaymentTxRow[];
  total_paid_vnd: number;
  total_refunded_vnd: number;
}

interface CouponRow {
  id: string;
  code: string;
  description: string;
  discount_type: 'percent' | 'fixed';
  discount_value: number;
  max_discount_vnd: number | null;
  min_order_vnd: number;
  max_uses: number | null;
  used_count: number;
  returning_only: boolean;
  is_active: boolean;
}

interface TelegramLogRow {
  id: string;
  channel: 'owner' | 'packer';
  event_type: string;
  dedupe_key: string;
  status: string;
  attempts: number;
  last_error: string | null;
  sent_at: string | null;
  created_at: string;
}

interface FinancialReport {
  sales_revenue: {
    completed_orders_count: number;
    gross_merchandise_vnd: number;
    discount_vnd: number;
    gross_after_discount_vnd: number;
    return_deduction_vnd: number;
    cross_month_return_deduction_vnd: number;
    net_sales_revenue_vnd: number;
    shipping_collected_vnd: number;
  };
  cashflow: {
    vietqr_received_vnd: number;
    cod_received_vnd: number;
    total_received_vnd: number;
    overpayment_received_vnd: number;
    refund_cancel_vnd: number;
    refund_return_vnd: number;
    refund_overpayment_vnd: number;
    total_refunded_vnd: number;
    net_cashflow_vnd: number;
  };
  in_progress: {
    orders_count: number;
    orders_value_vnd: number;
  };
}

type TabKey = 'orders' | 'products' | 'coupons' | 'reports' | 'settings';

export function OwnerDashboard({ user, onLogout }: { user: StaffProfile; onLogout: () => void }) {
  const [tab, setTab] = useState<TabKey>('orders');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Orders state
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [expandedOrderId, setExpandedOrderId] = useState<string>('');
  const [payAmount, setPayAmount] = useState<Record<string, string>>({});
  const [payRef, setPayRef] = useState<Record<string, string>>({});
  const [refundAmount, setRefundAmount] = useState<Record<string, string>>({});
  const [refundType, setRefundType] = useState<Record<string, 'refund_cancel' | 'refund_return' | 'refund_overpayment'>>({});
  const [refundNote, setRefundNote] = useState<Record<string, string>>({});

  // Products & Stock state
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [stockInputs, setStockInputs] = useState<Record<string, string>>({});
  const [showNewProduct, setShowNewProduct] = useState(false);
  const [newProd, setNewProd] = useState({
    category_id: '',
    code: '',
    name: '',
    price_vnd: '450000',
    material_desc: '',
    description: '',
    image_url: '',
    color1: 'Đen',
    color2: 'Kem',
  });
  const [uploadingImg, setUploadingImg] = useState(false);

  // Coupons state
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    description: '',
    discount_type: 'fixed' as 'fixed' | 'percent',
    discount_value: '30000',
    max_discount_vnd: '',
    min_order_vnd: '300000',
    max_uses: '50',
    returning_only: false,
  });

  // Reports state
  const [reportRange, setReportRange] = useState<'day' | 'week' | 'month'>('month');
  const [report, setReport] = useState<FinancialReport | null>(null);

  // Settings, Staff, Telegram state
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [staffList, setStaffList] = useState<StaffProfile[]>([]);
  const [telegramLogs, setTelegramLogs] = useState<TelegramLogRow[]>([]);

  const showToast = (msg: string) => {
    setError('');
    setNotice(msg);
  };

  const loadOrders = async (status = orderStatusFilter) => {
    const res = await apiRequest<{ orders: AdminOrder[] }>(`/api/admin/orders?status=${encodeURIComponent(status)}`, {}, true);
    setOrders(res.orders || []);
  };

  const loadProducts = async () => {
    const res = await apiRequest<{ categories: Category[]; products: Product[] }>('/api/admin/products', {}, true);
    setCategories(res.categories || []);
    setProducts(res.products || []);
    if (!newProd.category_id && res.categories?.[0]) {
      setNewProd((p) => ({ ...p, category_id: res.categories[0].id }));
    }
  };

  const loadCoupons = async () => {
    const res = await apiRequest<{ coupons: CouponRow[] }>('/api/admin/coupons', {}, true);
    setCoupons(res.coupons || []);
  };

  const loadReport = async (range = reportRange) => {
    const res = await apiRequest<{ report: FinancialReport }>(`/api/admin/reports?range=${range}`, {}, true);
    setReport(res.report);
  };

  const loadSettingsAndLogs = async () => {
    const [sRes, stRes, tgRes] = await Promise.all([
      apiRequest<{ settings: StoreSettings }>('/api/admin/settings', {}, true),
      apiRequest<{ staff: StaffProfile[] }>('/api/admin/staff', {}, true),
      apiRequest<{ logs: TelegramLogRow[] }>('/api/admin/telegram-logs', {}, true),
    ]);
    setSettings(sRes.settings);
    setStaffList(stRes.staff || []);
    setTelegramLogs(tgRes.logs || []);
  };

  useEffect(() => {
    // Always load real KPI datasets (orders, products, monthly report) on initial mount
    Promise.all([loadOrders('all'), loadProducts(), loadReport('month')]).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    setError('');
    if (tab === 'orders') loadOrders().catch((e) => setError(e.message));
    if (tab === 'products') loadProducts().catch((e) => setError(e.message));
    if (tab === 'coupons') loadCoupons().catch((e) => setError(e.message));
    if (tab === 'reports') loadReport().catch((e) => setError(e.message));
    if (tab === 'settings') loadSettingsAndLogs().catch((e) => setError(e.message));
  }, [tab]);

  const runAction = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thao tác thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const downloadCsv = async (path: string, filename: string) => {
    const res = await fetch(path, { headers: { Authorization: `Bearer ${getAuthToken()}` } });
    if (!res.ok) {
      setError('Không thể xuất tệp CSV.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    setError('');
    try {
      const compressed = await compressImageOnBrowser(file, 1000, 0.8);
      const fd = new FormData();
      fd.append('file', compressed);
      const res = await apiRequest<{ url: string }>('/api/admin/upload-image', { method: 'POST', body: fd }, true);
      setNewProd((p) => ({ ...p, image_url: res.url }));
      showToast(`Đã nén ảnh xuống ${Math.round(compressed.size / 1024)} KB và tải lên thành công.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải ảnh.');
    } finally {
      setUploadingImg(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] overflow-x-hidden pb-10">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-[#FAF8F5]/95 backdrop-blur border-b border-[#E7E2DA]">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div>
            <p className="font-serif-brand text-xl font-semibold leading-none">LINH STUDIO</p>
            <p className="text-[11px] text-[#9A7B56] font-medium">Chủ shop · {user.full_name}</p>
          </div>
          <div className="flex items-center gap-2">
            <a href="/" className="h-9 px-3 rounded-lg border border-[#E7E2DA] bg-white text-xs font-medium inline-flex items-center">
              Cửa hàng
            </a>
            <button
              type="button"
              onClick={onLogout}
              className="h-9 px-3 rounded-lg border border-[#E7E2DA] bg-white text-xs font-medium inline-flex items-center gap-1 text-rose-700"
            >
              <LogOut className="w-3.5 h-3.5" />
              Thoát
            </button>
          </div>
        </div>

        {/* Mobile-friendly Tabs */}
        <div className="max-w-6xl mx-auto px-4 py-2 flex gap-2 overflow-x-auto no-scrollbar border-t border-[#E7E2DA]/60">
          {(
            [
              ['orders', 'Đơn hàng', ShoppingBag],
              ['products', 'Sản phẩm & Kho', Package],
              ['coupons', 'Mã giảm giá', Tag],
              ['reports', 'Báo cáo & CSV', BarChart3],
              ['settings', 'Telegram & Cấu hình', Settings],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`h-9 px-3.5 rounded-full text-xs font-medium whitespace-nowrap inline-flex items-center gap-1.5 border transition ${
                tab === key
                  ? 'bg-[#1C1917] text-[#FAF8F5] border-[#1C1917]'
                  : 'bg-white text-[#1C1917] border-[#E7E2DA]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-5 space-y-5">
        {/* Real-Data Executive KPI Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => setTab('reports')}
            className="text-left border border-[#E7E2DA] bg-white p-4 hover:border-[#9A7B56] transition"
          >
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#78716C]">Doanh thu thuần (tháng)</p>
            <p className="mt-1.5 font-serif-brand text-2xl sm:text-3xl font-semibold text-[#1C1917]">
              {report ? formatVnd(report.sales_revenue.net_sales_revenue_vnd) : '—'}
            </p>
            <p className="mt-1 text-[11px] text-[#78716C]">
              {report ? `${report.sales_revenue.completed_orders_count} đơn hoàn thành` : 'Đang tải...'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setTab('reports')}
            className="text-left border border-[#E7E2DA] bg-white p-4 hover:border-[#9A7B56] transition"
          >
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#78716C]">Dòng tiền thực thu ròng</p>
            <p className="mt-1.5 font-serif-brand text-2xl sm:text-3xl font-semibold text-[#9A7B56]">
              {report ? formatVnd(report.cashflow.net_cashflow_vnd) : '—'}
            </p>
            <p className="mt-1 text-[11px] text-[#78716C]">
              {report ? `Nhận ${formatVnd(report.cashflow.total_received_vnd)}` : 'Đang tải...'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab('orders');
              setOrderStatusFilter('pending_confirmation');
              loadOrders('pending_confirmation');
            }}
            className="text-left border border-[#E7E2DA] bg-white p-4 hover:border-[#9A7B56] transition"
          >
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#78716C]">Đơn chờ xác nhận</p>
            <p className="mt-1.5 font-serif-brand text-2xl sm:text-3xl font-semibold text-[#1C1917]">
              {orders.filter((o) => o.order_status === 'pending_confirmation').length}
            </p>
            <p className="mt-1 text-[11px] text-amber-800">
              {orders.filter((o) => o.reconcile_overdue).length > 0
                ? `${orders.filter((o) => o.reconcile_overdue).length} đơn quá hạn đối soát 24h`
                : 'Không có đơn quá hạn 24h'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setTab('products')}
            className="text-left border border-[#E7E2DA] bg-white p-4 hover:border-[#9A7B56] transition"
          >
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#78716C]">Cảnh báo tồn kho thấp</p>
            <p className="mt-1.5 font-serif-brand text-2xl sm:text-3xl font-semibold text-rose-700">
              {products.flatMap((p) => p.variants).filter((v) => v.available_stock <= 1).length}
            </p>
            <p className="mt-1 text-[11px] text-[#78716C]">
              Biến thể còn &le; 1 sản phẩm khả dụng
            </p>
          </button>
        </section>

        {notice && <div className="bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-900">{notice}</div>}
        {error && <div className="bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">{error}</div>}

        {/* ================= TAB 1: ORDERS ================= */}
        {tab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                {[
                  ['all', 'Tất cả'],
                  ['pending_confirmation', 'Chờ xác nhận'],
                  ['confirmed', 'Đã xác nhận'],
                  ['shipping', 'Đang giao'],
                  ['completed', 'Hoàn thành'],
                  ['cancelled', 'Đã hủy'],
                  ['failed_return', 'Hoàn hàng'],
                ].map(([st, lbl]) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setOrderStatusFilter(st);
                      loadOrders(st);
                    }}
                    className={`px-3 h-8 rounded-full text-xs border whitespace-nowrap ${
                      orderStatusFilter === st ? 'bg-[#9A7B56] text-white border-[#9A7B56]' : 'bg-white border-[#E7E2DA]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Tìm mã đơn, tên hoặc SĐT..."
                  className="flex-1 sm:w-52 h-8 px-3 border border-[#E7E2DA] bg-white text-xs focus:outline-none focus:border-[#9A7B56]"
                />
                <button
                  type="button"
                  onClick={() => loadOrders(orderStatusFilter)}
                  className="h-8 px-3 border border-[#E7E2DA] bg-white text-xs inline-flex items-center gap-1 shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Làm mới
                </button>
              </div>
            </div>

            {orders.filter((o) => {
              const q = orderSearch.trim().toLowerCase();
              if (!q) return true;
              return (
                o.order_code.toLowerCase().includes(q) ||
                o.customer_name.toLowerCase().includes(q) ||
                o.customer_phone.toLowerCase().includes(q)
              );
            }).length === 0 ? (
              <div className="border border-[#E7E2DA] bg-white p-8 text-center text-xs text-[#78716C]">
                Không có đơn hàng nào khớp bộ lọc hiện tại.
              </div>
            ) : (
              <div className="space-y-3">
                {orders
                  .filter((o) => {
                    const q = orderSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      o.order_code.toLowerCase().includes(q) ||
                      o.customer_name.toLowerCase().includes(q) ||
                      o.customer_phone.toLowerCase().includes(q)
                    );
                  })
                  .map((o) => {
                  const expanded = expandedOrderId === o.id;
                  return (
                    <article key={o.id} className="rounded-2xl border border-[#E7E2DA] bg-white p-4 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold">{o.order_code}</span>
                            <span className="text-[11px] uppercase px-2 py-0.5 rounded bg-[#FAF8F5] border border-[#E7E2DA] font-medium">
                              {o.payment_method === 'vietqr' ? 'VietQR' : 'COD'}
                            </span>
                            {o.reconcile_overdue && (
                              <span className="text-[11px] px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-medium">
                                Quá hạn đối soát 24h
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#57534E] mt-0.5">
                            {o.customer_name} · {o.customer_phone} · {formatVnDateTime(o.created_at)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold text-[#9A7B56]">{formatVnd(o.total_vnd)}</p>
                          <div className="flex gap-1.5 justify-end mt-1 flex-wrap">
                            <span className={`px-2 py-0.5 rounded-full border text-[10px] font-medium ${orderStatusBadgeClass(o.order_status)}`}>
                              {ORDER_STATUS_LABELS[o.order_status]}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full border text-[10px] font-medium ${paymentStatusBadgeClass(o.payment_status)}`}>
                              {PAYMENT_STATUS_LABELS[o.payment_status]}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* 1-TAP PRIMARY ACTIONS */}
                      <div className="flex flex-wrap gap-2 pt-1">
                        {o.order_status === 'pending_confirmation' && o.payment_method === 'vietqr' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(async () => {
                                const amt = Number(payAmount[o.id] || Math.max(0, o.total_vnd - o.total_paid_vnd) || o.total_vnd);
                                await apiRequest(
                                  `/api/admin/orders/${o.id}/payment`,
                                  {
                                    method: 'POST',
                                    body: JSON.stringify({
                                      actual_vnd: amt,
                                      bank_tx_ref: payRef[o.id] || '',
                                      note: 'Xác nhận 1 chạm trên /admin',
                                      auto_confirm: true,
                                    }),
                                  },
                                  true,
                                );
                                showToast(`Đã xác nhận thanh toán & duyệt đóng gói đơn ${o.order_code}.`);
                                await loadOrders();
                              })
                            }
                            className="h-10 px-3.5 rounded-xl bg-emerald-700 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-emerald-800 disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Đã nhận đủ tiền & Duyệt đóng gói
                          </button>
                        )}

                        {o.order_status === 'pending_confirmation' && o.payment_method === 'cod' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(async () => {
                                await apiRequest(`/api/admin/orders/${o.id}/confirm-cod`, { method: 'POST' }, true);
                                showToast(`Đã duyệt đóng gói đơn COD ${o.order_code}.`);
                                await loadOrders();
                              })
                            }
                            className="h-10 px-3.5 rounded-xl bg-[#1C1917] text-white text-xs font-medium hover:bg-[#9A7B56] disabled:opacity-50"
                          >
                            Duyệt đóng gói COD
                          </button>
                        )}

                        {o.order_status === 'shipping' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(async () => {
                                await apiRequest(`/api/admin/orders/${o.id}/complete`, { method: 'POST', body: JSON.stringify({}) }, true);
                                showToast(`Đã hoàn thành đơn ${o.order_code}.`);
                                await loadOrders();
                              })
                            }
                            className="h-10 px-3.5 rounded-xl bg-emerald-700 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-emerald-800 disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {o.payment_method === 'cod' ? 'Đã thu hộ COD & Hoàn thành' : 'Hoàn thành đơn'}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setExpandedOrderId(expanded ? '' : o.id)}
                          className="h-10 px-3 rounded-xl border border-[#E7E2DA] text-xs font-medium text-[#1C1917]"
                        >
                          {expanded ? 'Thu gọn chi tiết' : 'Chi tiết / Đối soát / Hoàn'}
                        </button>
                      </div>

                      {expanded && (
                        <div className="pt-3 border-t border-[#E7E2DA] space-y-4 text-xs">
                          <div className="rounded-xl bg-[#FAF8F5] p-3 space-y-1">
                            <p>
                              <strong>Địa chỉ:</strong> {o.shipping_address}, {o.shipping_district}, {o.shipping_province}
                            </p>
                            {o.customer_note && <p><strong>Ghi chú:</strong> {o.customer_note}</p>}
                            <p>
                              <strong>Tiền hàng:</strong> {formatVnd(o.subtotal_vnd)} · <strong>Giảm:</strong> {formatVnd(o.discount_vnd)} ·{' '}
                              <strong>Ship:</strong> {formatVnd(o.shipping_fee_vnd)} · <strong>Thực nhận:</strong> {formatVnd(o.total_paid_vnd)} ·{' '}
                              <strong>Đã hoàn:</strong> {formatVnd(o.total_refunded_vnd)}
                            </p>
                          </div>

                          {/* Items & Return Inspection */}
                          <div className="space-y-2">
                            <p className="font-semibold">Sản phẩm trong đơn:</p>
                            {o.items.map((it) => (
                              <div key={it.id} className="rounded-xl border border-[#E7E2DA] p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div>
                                  <p className="font-medium">
                                    {it.product_name} ({it.color_name} / {it.size}) × {it.quantity} — {formatVnd(it.line_total_vnd)}
                                  </p>
                                  {(it.returned_restocked_qty > 0 || it.returned_damaged_qty > 0) && (
                                    <p className="text-[11px] text-[#78716C]">
                                      Đã kiểm hoàn: {it.returned_restocked_qty} đạt chuẩn, {it.returned_damaged_qty} hàng lỗi
                                    </p>
                                  )}
                                </div>
                                {['shipping', 'completed', 'failed_return'].includes(o.order_status) &&
                                  it.returned_restocked_qty + it.returned_damaged_qty < it.quantity && (
                                    <div className="flex gap-1.5">
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() =>
                                          runAction(async () => {
                                            await apiRequest(
                                              `/api/admin/order-items/${it.id}/inspect-return`,
                                              { method: 'POST', body: JSON.stringify({ qty: 1, condition: 'resellable', note: 'Kiểm nhận đạt chuẩn bán lại' }) },
                                              true,
                                            );
                                            showToast('Đã nhập lại 1 sản phẩm đạt chuẩn vào tồn kho vật lý.');
                                            await loadOrders();
                                          })
                                        }
                                        className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-medium"
                                      >
                                        +1 Hoàn đạt chuẩn
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() =>
                                          runAction(async () => {
                                            await apiRequest(
                                              `/api/admin/order-items/${it.id}/inspect-return`,
                                              { method: 'POST', body: JSON.stringify({ qty: 1, condition: 'damaged', note: 'Hàng lỗi không cộng kho' }) },
                                              true,
                                            );
                                            showToast('Đã ghi nhận 1 hàng lỗi (không cộng tồn kho bán).');
                                            await loadOrders();
                                          })
                                        }
                                        className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-medium"
                                      >
                                        Ghi nhận hàng lỗi
                                      </button>
                                    </div>
                                  )}
                              </div>
                            ))}
                          </div>

                          {/* Custom Payment Reconciliation (partial / overpayment / bank_tx_ref) */}
                          {['pending_confirmation', 'confirmed'].includes(o.order_status) && (
                            <div className="rounded-xl border border-[#E7E2DA] p-3 space-y-2">
                              <p className="font-semibold">Ghi nhận chuyển khoản chi tiết (thiếu / thừa / mã giao dịch)</p>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <input
                                  type="number"
                                  placeholder={`Số tiền (VD: ${o.total_vnd})`}
                                  value={payAmount[o.id] ?? String(Math.max(0, o.total_vnd - o.total_paid_vnd) || o.total_vnd)}
                                  onChange={(e) => setPayAmount((p) => ({ ...p, [o.id]: e.target.value }))}
                                  className="h-9 px-2.5 rounded-lg border border-[#E7E2DA] bg-[#FAF8F5]"
                                />
                                <input
                                  type="text"
                                  placeholder="Mã giao dịch NH (chống trùng)"
                                  value={payRef[o.id] || ''}
                                  onChange={(e) => setPayRef((p) => ({ ...p, [o.id]: e.target.value }))}
                                  className="h-9 px-2.5 rounded-lg border border-[#E7E2DA] bg-[#FAF8F5]"
                                />
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    runAction(async () => {
                                      await apiRequest(
                                        `/api/admin/orders/${o.id}/payment`,
                                        {
                                          method: 'POST',
                                          body: JSON.stringify({
                                            actual_vnd: Number(payAmount[o.id] || o.total_vnd),
                                            bank_tx_ref: payRef[o.id] || '',
                                            auto_confirm: true,
                                          }),
                                        },
                                        true,
                                      );
                                      showToast(`Đã ghi nhận thanh toán cho đơn ${o.order_code}.`);
                                      await loadOrders();
                                    })
                                  }
                                  className="h-9 rounded-lg bg-[#9A7B56] text-white font-medium"
                                >
                                  Lưu giao dịch
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Refund Section */}
                          {o.total_paid_vnd > o.total_refunded_vnd && (
                            <div className="rounded-xl border border-[#E7E2DA] p-3 space-y-2">
                              <p className="font-semibold">Ghi nhận hoàn tiền (tối đa còn lại: {formatVnd(o.total_paid_vnd - o.total_refunded_vnd)})</p>
                              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                                <select
                                  value={refundType[o.id] || 'refund_return'}
                                  onChange={(e) =>
                                    setRefundType((p) => ({
                                      ...p,
                                      [o.id]: e.target.value as 'refund_cancel' | 'refund_return' | 'refund_overpayment',
                                    }))
                                  }
                                  className="h-9 px-2 rounded-lg border border-[#E7E2DA] bg-[#FAF8F5]"
                                >
                                  <option value="refund_return">Hoàn trả hàng</option>
                                  <option value="refund_cancel">Hoàn hủy trước giao</option>
                                  <option value="refund_overpayment">Hoàn chuyển thừa</option>
                                </select>
                                <input
                                  type="number"
                                  placeholder="Số tiền hoàn (VND)"
                                  value={refundAmount[o.id] || ''}
                                  onChange={(e) => setRefundAmount((p) => ({ ...p, [o.id]: e.target.value }))}
                                  className="h-9 px-2.5 rounded-lg border border-[#E7E2DA] bg-[#FAF8F5]"
                                />
                                <input
                                  type="text"
                                  placeholder="Ghi chú hoàn tiền"
                                  value={refundNote[o.id] || ''}
                                  onChange={(e) => setRefundNote((p) => ({ ...p, [o.id]: e.target.value }))}
                                  className="h-9 px-2.5 rounded-lg border border-[#E7E2DA] bg-[#FAF8F5]"
                                />
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    runAction(async () => {
                                      const amt = Number(refundAmount[o.id]);
                                      const t = refundType[o.id] || 'refund_return';
                                      await apiRequest(
                                        `/api/admin/orders/${o.id}/refund`,
                                        {
                                          method: 'POST',
                                          body: JSON.stringify({
                                            tx_type: t,
                                            actual_vnd: amt,
                                            merchandise_refund_vnd: t === 'refund_return' ? amt : 0,
                                            note: refundNote[o.id] || '',
                                          }),
                                        },
                                        true,
                                      );
                                      showToast(`Đã ghi nhận hoàn tiền ${formatVnd(amt)} cho đơn ${o.order_code}.`);
                                      await loadOrders();
                                    })
                                  }
                                  className="h-9 rounded-lg bg-rose-700 text-white font-medium"
                                >
                                  Lưu hoàn tiền
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Cancel / Failed Return actions */}
                          <div className="flex flex-wrap gap-2">
                            {['pending_confirmation', 'confirmed'].includes(o.order_status) && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  const warn =
                                    o.order_status === 'confirmed'
                                      ? 'Đơn đã chuyển sang bộ phận đóng gói, hãy báo nhân viên dừng đóng hàng trước khi hủy. Xác nhận hủy?'
                                      : `Xác nhận hủy đơn ${o.order_code} và giải phóng tồn kho đang giữ?`;
                                  if (!window.confirm(warn)) return;
                                  runAction(async () => {
                                    await apiRequest(
                                      `/api/admin/orders/${o.id}/cancel`,
                                      { method: 'POST', body: JSON.stringify({ reason: 'Chủ shop hủy đơn' }) },
                                      true,
                                    );
                                    showToast(`Đã hủy đơn ${o.order_code} và giải phóng tồn đang giữ.`);
                                    await loadOrders();
                                  });
                                }}
                                className="px-3 h-9 rounded-lg border border-rose-200 bg-rose-50 text-rose-800 font-medium"
                              >
                                Hủy đơn (tự hoàn kho)
                              </button>
                            )}
                            {o.order_status === 'shipping' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  runAction(async () => {
                                    await apiRequest(
                                      `/api/admin/orders/${o.id}/failed-return`,
                                      { method: 'POST', body: JSON.stringify({ reason: 'Khách từ chối nhận COD / Hoàn hàng' }) },
                                      true,
                                    );
                                    showToast(`Đã chuyển đơn ${o.order_code} sang Giao thất bại / Hoàn hàng (chưa cộng kho).`);
                                    await loadOrders();
                                  })
                                }
                                className="px-3 h-9 rounded-lg border border-rose-200 bg-rose-50 text-rose-800 font-medium"
                              >
                                Đánh dấu Hoàn hàng / Từ chối COD
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 2: PRODUCTS & STOCK ================= */}
        {tab === 'products' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Danh mục sản phẩm & Tồn kho 3 chỉ số ({products.length} mẫu)</h2>
              <button
                type="button"
                onClick={() => setShowNewProduct((v) => !v)}
                className="h-9 px-3.5 rounded-xl bg-[#1C1917] text-white text-xs font-medium inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm mẫu mới
              </button>
            </div>

            {showNewProduct && (
              <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4 space-y-3 text-xs">
                <p className="font-semibold text-sm">Thêm sản phẩm mới (tự động nén ảnh trên trình duyệt)</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select
                    value={newProd.category_id}
                    onChange={(e) => setNewProd((p) => ({ ...p, category_id: e.target.value }))}
                    className="h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Mã mẫu (VD: LS-VD04)"
                    value={newProd.code}
                    onChange={(e) => setNewProd((p) => ({ ...p, code: e.target.value }))}
                    className="h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]"
                  />
                  <input
                    type="number"
                    placeholder="Giá bán (VND)"
                    value={newProd.price_vnd}
                    onChange={(e) => setNewProd((p) => ({ ...p, price_vnd: e.target.value }))}
                    className="h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Tên mẫu sản phẩm"
                  value={newProd.name}
                  onChange={(e) => setNewProd((p) => ({ ...p, name: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <label className="h-10 px-3.5 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer font-medium">
                    <Upload className="w-3.5 h-3.5 text-[#9A7B56]" />
                    {uploadingImg ? 'Đang nén & tải ảnh...' : 'Tải ảnh từ điện thoại'}
                    <input type="file" accept="image/*" onChange={handleImageFile} className="hidden" />
                  </label>
                  {newProd.image_url && <span className="text-emerald-700 truncate max-w-xs">Đã tải ảnh lên Storage</span>}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(async () => {
                      await apiRequest(
                        '/api/admin/products',
                        {
                          method: 'POST',
                          body: JSON.stringify({
                            category_id: newProd.category_id,
                            code: newProd.code,
                            name: newProd.name,
                            price_vnd: Number(newProd.price_vnd),
                            material_desc: newProd.material_desc,
                            description: newProd.description,
                            image_url: newProd.image_url || '/images/products/ls-vd01.jpg',
                            colors: [
                              { color_name: newProd.color1, color_hex: '#1C1917', stocks: { S: 5, M: 5, L: 3 } },
                              { color_name: newProd.color2, color_hex: '#EFE8DC', stocks: { S: 5, M: 5, L: 3 } },
                            ],
                          }),
                        },
                        true,
                      );
                      setShowNewProduct(false);
                      showToast('Đã tạo sản phẩm mới cùng 6 biến thể màu/size.');
                      await loadProducts();
                    })
                  }
                  className="h-10 px-5 rounded-xl bg-[#9A7B56] text-white font-medium"
                >
                  Lưu sản phẩm mới
                </button>
              </div>
            )}

            <div className="space-y-3">
              {products.map((p) => {
                const thumb = toDisplayImageUrl(p.images.find((i) => i.is_primary)?.image_url || p.images[0]?.image_url || '');
                const lowCount = p.variants.filter((v) => v.available_stock <= 1).length;
                return (
                <article key={p.id} className="border border-[#E7E2DA] bg-white p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      {thumb && (
                        <img
                          src={thumb}
                          alt={p.name}
                          className="w-14 h-[74px] object-cover border border-[#E7E2DA] shrink-0 bg-[#EFECE6]"
                        />
                      )}
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-[11px] uppercase tracking-wider text-[#9A7B56] font-medium">{p.code}</p>
                          {lowCount > 0 && (
                            <span className="px-2 py-0.5 bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-medium">
                              {lowCount} biến thể tồn thấp
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-semibold mt-0.5">{p.name}</h3>
                        <p className="text-xs font-semibold text-[#1C1917] mt-0.5">{formatVnd(p.price_vnd)}</p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 border border-[#E7E2DA] bg-[#FAF8F5] text-[11px] shrink-0">{p.status}</span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#E7E2DA] text-[#78716C]">
                          <th className="py-1.5 pr-2">Biến thể</th>
                          <th className="py-1.5 px-2">Vật lý</th>
                          <th className="py-1.5 px-2">Đang giữ</th>
                          <th className="py-1.5 px-2">Khả dụng</th>
                          <th className="py-1.5 pl-2">Kiểm kê tồn vật lý</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7E2DA]/60">
                        {p.variants.map((v) => (
                          <tr key={v.id}>
                            <td className="py-2 pr-2 whitespace-nowrap font-medium">
                              {v.color_name} · {v.size}
                            </td>
                            <td className="py-2 px-2">{v.physical_stock ?? 0}</td>
                            <td className="py-2 px-2 text-amber-700">{v.reserved_stock ?? 0}</td>
                            <td className="py-2 px-2 font-semibold text-emerald-700">{v.available_stock}</td>
                            <td className="py-2 pl-2">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  value={stockInputs[v.id] ?? String(v.physical_stock ?? 0)}
                                  onChange={(e) => setStockInputs((prev) => ({ ...prev, [v.id]: e.target.value }))}
                                  className="w-16 h-8 px-2 rounded-lg border border-[#E7E2DA] bg-[#FAF8F5] text-xs"
                                />
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    runAction(async () => {
                                      await apiRequest(
                                        `/api/admin/variants/${v.id}/stocktake`,
                                        {
                                          method: 'POST',
                                          body: JSON.stringify({
                                            new_physical_stock: Number(stockInputs[v.id] ?? v.physical_stock ?? 0),
                                            note: 'Kiểm kê trên /admin',
                                          }),
                                        },
                                        true,
                                      );
                                      showToast(`Đã cập nhật tồn kho vật lý cho ${v.sku}.`);
                                      await loadProducts();
                                    })
                                  }
                                  className="h-8 px-2.5 rounded-lg bg-[#1C1917] text-white text-[11px]"
                                >
                                  Lưu
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              );})}
            </div>
          </div>
        )}

        {/* ================= TAB 3: COUPONS ================= */}
        {tab === 'coupons' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4 space-y-3 text-xs">
              <p className="font-semibold text-sm">Tạo mã giảm giá mới</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  placeholder="Mã (VD: SALE50K)"
                  value={newCoupon.code}
                  onChange={(e) => setNewCoupon((c) => ({ ...c, code: e.target.value.toUpperCase() }))}
                  className="h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]"
                />
                <select
                  value={newCoupon.discount_type}
                  onChange={(e) => setNewCoupon((c) => ({ ...c, discount_type: e.target.value as 'fixed' | 'percent' }))}
                  className="h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]"
                >
                  <option value="fixed">Giảm tiền mặt (VND)</option>
                  <option value="percent">Giảm phần trăm (%)</option>
                </select>
                <input
                  type="number"
                  placeholder="Giá trị giảm"
                  value={newCoupon.discount_value}
                  onChange={(e) => setNewCoupon((c) => ({ ...c, discount_value: e.target.value }))}
                  className="h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="number"
                  placeholder="Đơn tối thiểu (VND)"
                  value={newCoupon.min_order_vnd}
                  onChange={(e) => setNewCoupon((c) => ({ ...c, min_order_vnd: e.target.value }))}
                  className="h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]"
                />
                <input
                  type="number"
                  placeholder="Trần giảm tối đa (nếu %)"
                  value={newCoupon.max_discount_vnd}
                  onChange={(e) => setNewCoupon((c) => ({ ...c, max_discount_vnd: e.target.value }))}
                  className="h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]"
                />
                <input
                  type="number"
                  placeholder="Tổng lượt dùng tối đa"
                  value={newCoupon.max_uses}
                  onChange={(e) => setNewCoupon((c) => ({ ...c, max_uses: e.target.value }))}
                  className="h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]"
                />
              </div>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={newCoupon.returning_only}
                  onChange={(e) => setNewCoupon((c) => ({ ...c, returning_only: e.target.checked }))}
                />
                Chỉ dành cho khách hàng quay lại (SĐT đã có ít nhất 1 đơn Hoàn thành)
              </label>
              <div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(async () => {
                      await apiRequest(
                        '/api/admin/coupons',
                        {
                          method: 'POST',
                          body: JSON.stringify({
                            ...newCoupon,
                            discount_value: Number(newCoupon.discount_value),
                            max_discount_vnd: newCoupon.max_discount_vnd ? Number(newCoupon.max_discount_vnd) : null,
                            min_order_vnd: Number(newCoupon.min_order_vnd || 0),
                            max_uses: newCoupon.max_uses ? Number(newCoupon.max_uses) : null,
                          }),
                        },
                        true,
                      );
                      setNewCoupon((c) => ({ ...c, code: '' }));
                      showToast('Đã tạo mã giảm giá mới.');
                      await loadCoupons();
                    })
                  }
                  className="h-10 px-5 rounded-xl bg-[#1C1917] text-white font-medium"
                >
                  Tạo mã
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {coupons.map((cp) => (
                <div key={cp.id} className="rounded-xl border border-[#E7E2DA] bg-white p-3.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-sm">
                      {cp.code}{' '}
                      {cp.returning_only && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800">
                          Khách quen
                        </span>
                      )}
                    </p>
                    <p className="text-[#57534E] mt-0.5">
                      Giảm {cp.discount_type === 'percent' ? `${cp.discount_value}%` : formatVnd(cp.discount_value)} · Đơn tối thiểu{' '}
                      {formatVnd(cp.min_order_vnd)} · Đã dùng {cp.used_count}/{cp.max_uses ?? '∞'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      runAction(async () => {
                        await apiRequest(`/api/admin/coupons/${cp.id}`, { method: 'PATCH', body: JSON.stringify({ is_active: !cp.is_active }) }, true);
                        await loadCoupons();
                      })
                    }
                    className={`px-3 h-9 rounded-lg border font-medium ${
                      cp.is_active ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-stone-100 border-stone-200 text-stone-600'
                    }`}
                  >
                    {cp.is_active ? 'Đang bật' : 'Đang tắt'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= TAB 4: FINANCIAL REPORTS & CSV ================= */}
        {tab === 'reports' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                {(
                  [
                    ['day', 'Hôm nay'],
                    ['week', 'Tuần này'],
                    ['month', 'Tháng này'],
                  ] as const
                ).map(([r, lbl]) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setReportRange(r);
                      loadReport(r);
                    }}
                    className={`px-3.5 h-9 rounded-full text-xs font-medium border ${
                      reportRange === r ? 'bg-[#1C1917] text-white border-[#1C1917]' : 'bg-white border-[#E7E2DA]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => downloadCsv('/api/admin/reports/export.csv', 'linh-studio-don-hang.csv')}
                  className="h-9 px-3 rounded-xl border border-[#E7E2DA] bg-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#9A7B56]" />
                  Xuất CSV Đơn hàng
                </button>
                <button
                  type="button"
                  onClick={() => downloadCsv('/api/admin/customers/export.csv', 'linh-studio-khach-hang.csv')}
                  className="h-9 px-3 rounded-xl border border-[#E7E2DA] bg-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#9A7B56]" />
                  Xuất CSV Khách hàng
                </button>
              </div>
            </div>

            {report && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[#E7E2DA] bg-white p-5 space-y-2.5 text-xs">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#9A7B56] font-medium">Báo cáo 1</p>
                  <h3 className="font-serif-brand text-2xl font-semibold">Doanh Thu Bán Hàng</h3>
                  <div className="space-y-2 pt-2 border-t border-[#E7E2DA]">
                    <div className="flex justify-between">
                      <span>Số đơn đã hoàn thành</span>
                      <strong>{report.sales_revenue.completed_orders_count} đơn</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Doanh thu tiền hàng gộp</span>
                      <span>{formatVnd(report.sales_revenue.gross_merchandise_vnd)}</span>
                    </div>
                    <div className="flex justify-between text-amber-800">
                      <span>Giảm giá khuyến mãi</span>
                      <span>-{formatVnd(report.sales_revenue.discount_vnd)}</span>
                    </div>
                    <div className="flex justify-between text-rose-700">
                      <span>Giảm trừ trả hàng sau hoàn thành</span>
                      <span>-{formatVnd(report.sales_revenue.return_deduction_vnd)}</span>
                    </div>
                    {report.sales_revenue.cross_month_return_deduction_vnd > 0 && (
                      <div className="flex justify-between text-[11px] text-[#78716C] pl-3">
                        <span>(Trong đó: giảm trừ từ đơn tháng trước)</span>
                        <span>-{formatVnd(report.sales_revenue.cross_month_return_deduction_vnd)}</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-2 border-t border-[#E7E2DA] text-sm font-semibold text-emerald-800">
                      <span>Doanh thu bán hàng thuần</span>
                      <span>{formatVnd(report.sales_revenue.net_sales_revenue_vnd)}</span>
                    </div>
                    <div className="flex justify-between text-[#57534E] pt-1">
                      <span>Phí vận chuyển thu khách (tách riêng)</span>
                      <span>{formatVnd(report.sales_revenue.shipping_collected_vnd)}</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#E7E2DA] bg-white p-5 space-y-2.5 text-xs">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#9A7B56] font-medium">Báo cáo 2</p>
                  <h3 className="font-serif-brand text-2xl font-semibold">Dòng Tiền Thực Thu</h3>
                  <div className="space-y-2 pt-2 border-t border-[#E7E2DA]">
                    <div className="flex justify-between">
                      <span>Chuyển khoản VietQR đã nhận</span>
                      <span>{formatVnd(report.cashflow.vietqr_received_vnd)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Thu hộ COD đã đối soát</span>
                      <span>{formatVnd(report.cashflow.cod_received_vnd)}</span>
                    </div>
                    <div className="flex justify-between font-medium">
                      <span>Tổng tiền thực nhận</span>
                      <span>{formatVnd(report.cashflow.total_received_vnd)}</span>
                    </div>
                    <div className="flex justify-between text-rose-700">
                      <span>Hoàn hủy trước giao / Trả hàng / Chuyển thừa</span>
                      <span>-{formatVnd(report.cashflow.total_refunded_vnd)}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-[#E7E2DA] text-sm font-semibold text-[#9A7B56]">
                      <span>Tổng tiền thực thu ròng</span>
                      <span>{formatVnd(report.cashflow.net_cashflow_vnd)}</span>
                    </div>
                    <div className="flex justify-between text-[#78716C] pt-1">
                      <span>Đơn đang xử lý (không cộng doanh thu)</span>
                      <span>
                        {report.in_progress.orders_count} đơn ({formatVnd(report.in_progress.orders_value_vnd)})
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 5: TELEGRAM, SETTINGS & STAFF ================= */}
        {tab === 'settings' && (
          <div className="space-y-5">
            {/* VietQR & Shipping Settings */}
            {settings && (
              <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4 space-y-3 text-xs">
                <h3 className="text-sm font-semibold">Cấu hình VietQR & Phí vận chuyển</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={settings.bank_name}
                    onChange={(e) => setSettings({ ...settings, bank_name: e.target.value })}
                    placeholder="Tên ngân hàng"
                    className="h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]"
                  />
                  <input
                    type="text"
                    value={settings.bank_bin}
                    onChange={(e) => setSettings({ ...settings, bank_bin: e.target.value })}
                    placeholder="Mã BIN"
                    className="h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]"
                  />
                  <input
                    type="text"
                    value={settings.bank_account_no}
                    onChange={(e) => setSettings({ ...settings, bank_account_no: e.target.value })}
                    placeholder="Số tài khoản"
                    className="h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]"
                  />
                  <input
                    type="text"
                    value={settings.bank_account_name}
                    onChange={(e) => setSettings({ ...settings, bank_account_name: e.target.value })}
                    placeholder="Tên chủ tài khoản"
                    className="h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]"
                  />
                  <input
                    type="number"
                    value={settings.shipping_fee_vnd}
                    onChange={(e) => setSettings({ ...settings, shipping_fee_vnd: Number(e.target.value) })}
                    placeholder="Phí ship đồng giá"
                    className="h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]"
                  />
                  <input
                    type="number"
                    value={settings.free_shipping_threshold_vnd}
                    onChange={(e) => setSettings({ ...settings, free_shipping_threshold_vnd: Number(e.target.value) })}
                    placeholder="Ngưỡng miễn phí ship"
                    className="h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]"
                  />
                </div>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={settings.is_demo_bank}
                    onChange={(e) => setSettings({ ...settings, is_demo_bank: e.target.checked })}
                  />
                  Hiển thị nhãn "Tài khoản minh họa — không chuyển tiền thật"
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(async () => {
                        await apiRequest('/api/admin/settings', { method: 'PATCH', body: JSON.stringify(settings) }, true);
                        showToast('Đã lưu cấu hình VietQR và phí vận chuyển.');
                      })
                    }
                    className="h-10 px-4 rounded-xl bg-[#1C1917] text-white font-medium"
                  >
                    Lưu cấu hình
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(async () => {
                        const res = await apiRequest<{ released_orders: number; overdue_flagged: number; telegram: { sent: number; failed: number } }>(
                          '/api/admin/maintenance/run',
                          { method: 'POST' },
                          true,
                        );
                        showToast(
                          `Tác vụ định kỳ xong: giải phóng ${res.released_orders} đơn hết hạn, cảnh báo ${res.overdue_flagged} đơn quá 24h, gửi Telegram ${res.telegram.sent} thành công / ${res.telegram.failed} lỗi.`,
                        );
                        await loadSettingsAndLogs();
                      })
                    }
                    className="h-10 px-4 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] font-medium"
                  >
                    Chạy tác vụ hết hạn & Telegram ngay
                  </button>
                </div>
              </div>
            )}

            {/* Staff accounts */}
            <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4 space-y-2.5 text-xs">
              <h3 className="text-sm font-semibold">Tài khoản quản trị & Nhân viên ({staffList.length})</h3>
              {staffList.map((st) => (
                <div key={st.user_id} className="flex items-center justify-between py-2 border-b border-[#E7E2DA]/60 last:border-0">
                  <div>
                    <p className="font-medium">{st.full_name} ({st.email})</p>
                    <p className="text-[#78716C]">Vai trò: {st.role === 'owner' ? 'Chủ shop' : 'Nhân viên đóng gói'}</p>
                  </div>
                  {st.user_id !== user.user_id && (
                    <button
                      type="button"
                      onClick={() =>
                        runAction(async () => {
                          await apiRequest(`/api/admin/staff/${st.user_id}`, { method: 'PATCH', body: JSON.stringify({ is_active: !st.is_active }) }, true);
                          await loadSettingsAndLogs();
                        })
                      }
                      className={`px-3 h-8 rounded-lg border font-medium ${st.is_active ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}
                    >
                      {st.is_active ? 'Đang hoạt động' : 'Đã khóa'}
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Telegram Outbox Logs */}
            <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4 space-y-2.5 text-xs">
              <h3 className="text-sm font-semibold flex items-center gap-1.5">
                <Bell className="w-4 h-4 text-[#9A7B56]" />
                Nhật ký hộp thư đi Telegram ({telegramLogs.length})
              </h3>
              <div className="space-y-2">
                {telegramLogs.map((log) => (
                  <div key={log.id} className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium">
                        [{log.channel === 'owner' ? 'Chủ shop' : 'Đóng gói'}] {log.dedupe_key} — <strong>{log.status}</strong> (lần thử: {log.attempts})
                      </p>
                      <p className="text-[11px] text-[#78716C]">{formatVnDateTime(log.created_at)}</p>
                      {log.last_error && <p className="text-[11px] text-rose-700 mt-0.5 break-all">{log.last_error}</p>}
                    </div>
                    {log.status !== 'sent' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(async () => {
                            await apiRequest(`/api/admin/telegram-logs/${log.id}/retry`, { method: 'POST' }, true);
                            showToast('Đã kích hoạt gửi lại thông báo Telegram.');
                            await loadSettingsAndLogs();
                          })
                        }
                        className="h-8 px-3 rounded-lg bg-[#9A7B56] text-white font-medium shrink-0"
                      >
                        Gửi lại thông báo
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
