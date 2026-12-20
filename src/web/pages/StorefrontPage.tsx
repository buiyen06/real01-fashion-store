import { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, Ruler, Search, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import {
  apiRequest,
  generateIdempotencyKey,
  type CartItem,
  type Category,
  type Product,
  type ProductVariant,
  type SizeChartRow,
  type StoreSettings,
  type VietQrInfo,
} from '../lib/api';
import { formatVnd } from '../lib/format';
import { SizeChartModal } from '../components/SizeChartModal';
import { ProductDetailModal } from '../components/ProductDetailModal';
import { OrderSuccessView } from '../components/OrderSuccessView';

interface StorefrontResponse {
  settings: StoreSettings;
  categories: Category[];
  size_charts: SizeChartRow[];
  products: Product[];
}

export function StorefrontPage() {
  const [data, setData] = useState<StorefrontResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [priceRange, setPriceRange] = useState('all');
  const [sizeFilter, setSizeFilter] = useState<'all' | 'S' | 'M' | 'L'>('all');

  // Modals
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [sizeChartOpen, setSizeChartOpen] = useState(false);

  // Cart & One-Page Checkout
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingDistrict, setShippingDistrict] = useState('');
  const [shippingProvince, setShippingProvince] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'vietqr' | 'cod'>('vietqr');

  // Coupon
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount_vnd: number; description: string } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  // Order submission + Idempotency + Price Change detection
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => generateIdempotencyKey());
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [priceChangedNotice, setPriceChangedNotice] = useState<number | null>(null);
  const [orderResult, setOrderResult] = useState<{
    order: {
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
    };
    vietqr: VietQrInfo | null;
  } | null>(null);

  const fetchStorefront = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await apiRequest<StorefrontResponse>('/api/storefront');
      setData(res);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Không thể tải dữ liệu cửa hàng.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStorefront();
  }, []);

  const filteredProducts = useMemo(() => {
    if (!data) return [];
    return data.products.filter((p) => {
      if (categoryId !== 'all' && p.category_id !== categoryId) return false;
      if (searchQuery.trim() && !p.name.toLowerCase().includes(searchQuery.trim().toLowerCase())) return false;
      if (priceRange === 'under400' && p.price_vnd >= 400000) return false;
      if (priceRange === '400to700' && (p.price_vnd < 400000 || p.price_vnd > 700000)) return false;
      if (priceRange === 'over700' && p.price_vnd <= 700000) return false;
      if (sizeFilter !== 'all') {
        const hasSizeInStock = p.variants.some((v) => v.size === sizeFilter && v.available_stock > 0);
        if (!hasSizeInStock) return false;
      }
      return true;
    });
  }, [data, categoryId, searchQuery, priceRange, sizeFilter]);

  const addToCart = (product: Product, variant: ProductVariant, quantity: number) => {
    const unitPrice = variant.price_override_vnd ?? product.price_vnd;
    const imgUrl = product.images.find((i) => i.is_primary)?.image_url || product.images[0]?.image_url || '';
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.variant_id === variant.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          quantity: Math.min(variant.available_stock, updated[idx].quantity + quantity),
          max_stock: variant.available_stock,
          unit_price_vnd: unitPrice,
        };
        return updated;
      }
      return [
        ...prev,
        {
          variant_id: variant.id,
          product_id: product.id,
          product_name: product.name,
          color_name: variant.color_name,
          size: variant.size,
          unit_price_vnd: unitPrice,
          quantity,
          max_stock: variant.available_stock,
          image_url: imgUrl,
        },
      ];
    });
    setAppliedCoupon(null);
    setIdempotencyKey(generateIdempotencyKey());
    setCheckoutError('');
    setPriceChangedNotice(null);
  };

  const updateCartQty = (variantId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.variant_id === variantId
            ? { ...item, quantity: Math.min(item.max_stock, Math.max(0, item.quantity + delta)) }
            : item,
        )
        .filter((i) => i.quantity > 0),
    );
    setAppliedCoupon(null);
    setIdempotencyKey(generateIdempotencyKey());
  };

  const subtotalVnd = cart.reduce((sum, i) => sum + i.unit_price_vnd * i.quantity, 0);
  const discountVnd = appliedCoupon?.discount_vnd || 0;
  const freeThreshold = data?.settings?.free_shipping_threshold_vnd ?? 499000;
  const baseShipping = data?.settings?.shipping_fee_vnd ?? 30000;
  const shippingFeeVnd = cart.length === 0 ? 0 : subtotalVnd - discountVnd >= freeThreshold ? 0 : baseShipping;
  const totalVnd = Math.max(0, subtotalVnd - discountVnd + shippingFeeVnd);

  const handleApplyCoupon = async () => {
    if (!couponInput.trim() || cart.length === 0) return;
    setCheckingCoupon(true);
    setCouponError('');
    try {
      const res = await apiRequest<{ valid: boolean; code: string; discount_vnd: number; description: string }>('/api/coupons/preview', {
        method: 'POST',
        body: JSON.stringify({
          code: couponInput.trim(),
          phone: customerPhone.trim(),
          items: cart.map((c) => ({ variant_id: c.variant_id, quantity: c.quantity })),
        }),
      });
      setAppliedCoupon({ code: res.code, discount_vnd: res.discount_vnd, description: res.description });
      setIdempotencyKey(generateIdempotencyKey());
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof Error ? err.message : 'Mã giảm giá không hợp lệ.');
    } finally {
      setCheckingCoupon(false);
    }
  };

  const submitOrder = async (skipPriceCheck = false) => {
    if (cart.length === 0 || submitting) return;
    setSubmitting(true);
    setCheckoutError('');
    try {
      const res = await apiRequest<{
        order: {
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
        };
        vietqr: VietQrInfo | null;
      }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          idempotency_key: idempotencyKey,
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          shipping_address: shippingAddress.trim(),
          shipping_district: shippingDistrict.trim(),
          shipping_province: shippingProvince.trim(),
          customer_note: customerNote.trim(),
          payment_method: paymentMethod,
          coupon_code: appliedCoupon?.code || undefined,
          expected_subtotal_vnd: skipPriceCheck ? undefined : subtotalVnd,
          items: cart.map((c) => ({ variant_id: c.variant_id, quantity: c.quantity })),
        }),
      });

      setOrderResult(res);
      setCart([]);
      setAppliedCoupon(null);
      setPriceChangedNotice(null);
      setIdempotencyKey(generateIdempotencyKey());
      fetchStorefront();
    } catch (err) {
      const e = err as Error & { code?: string; payload?: { new_subtotal_vnd?: number } };
      if (e.code === 'PRICE_CHANGED') {
        setPriceChangedNotice(e.payload?.new_subtotal_vnd ?? null);
        setCheckoutError(e.message);
        fetchStorefront();
      } else {
        setCheckoutError(e.message || 'Không thể đặt hàng. Vui lòng thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] overflow-x-hidden">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur border-b border-[#E7E2DA]">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <a href="/" className="font-serif-brand text-2xl font-semibold tracking-[0.08em] text-[#1C1917]">
            LINH STUDIO
          </a>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSizeChartOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 h-9 rounded-full border border-[#E7E2DA] text-xs font-medium text-[#1C1917] hover:border-[#9A7B56]"
            >
              <Ruler className="w-3.5 h-3.5 text-[#9A7B56]" />
              <span>Bảng Size</span>
            </button>
            <a
              href="#checkout"
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-full bg-[#1C1917] text-[#FAF8F5] text-xs font-medium hover:bg-[#9A7B56] transition"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Giỏ ({cartCount})</span>
            </a>
          </div>
        </div>
      </header>

      {/* Editorial Lookbook Hero */}
      <section className="max-w-6xl mx-auto px-4 pt-6 pb-4">
        <div className="rounded-2xl border border-[#E7E2DA] bg-white overflow-hidden grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#9A7B56] font-medium">
              Bộ Sưu Tập Tối Giản 2026
            </p>
            <h1 className="mt-2 font-serif-brand text-3xl sm:text-5xl font-semibold text-[#1C1917] leading-[1.12]">
              Thanh lịch trong từng đường cắt tinh gọn
            </h1>
            <p className="mt-3 text-xs sm:text-sm text-[#57534E] leading-relaxed max-w-md">
              Chọn mẫu yêu thích, kiểm tra số đo size chuẩn và đặt hàng trực tiếp trên một trang duy nhất — không cần đăng nhập. Miễn phí giao hàng cho đơn từ {formatVnd(freeThreshold)}.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <a
                href="#lookbook"
                className="inline-flex items-center justify-center px-5 h-11 rounded-xl bg-[#1C1917] text-[#FAF8F5] text-xs font-medium hover:bg-[#9A7B56] transition"
              >
                Khám phá 12 thiết kế
              </a>
              <button
                type="button"
                onClick={() => setSizeChartOpen(true)}
                className="inline-flex items-center justify-center px-4 h-11 rounded-xl border border-[#E7E2DA] text-xs font-medium text-[#1C1917] hover:border-[#9A7B56]"
              >
                Xem Bảng Size S/M/L
              </button>
            </div>
            <p className="mt-4 text-[11px] text-[#78716C]">
              Lưu ý: Bộ ảnh thời trang mẫu phục vụ giai đoạn chạy thử, chờ thay bằng ảnh chụp chính thức của LINH STUDIO.
            </p>
          </div>
          <div className="md:col-span-5 grid grid-cols-2 gap-1.5 bg-[#FAF8F5] p-1.5">
            <img src="/images/products/ls-vd01.jpg" alt="Lookbook LINH STUDIO 1" className="w-full h-48 sm:h-full object-cover rounded-xl" />
            <img src="/images/products/ls-sb01.jpg" alt="Lookbook LINH STUDIO 2" className="w-full h-48 sm:h-full object-cover rounded-xl" />
          </div>
        </div>
      </section>

      {/* Search & Filters */}
      <section id="lookbook" className="max-w-6xl mx-auto px-4 py-4">
        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-3.5 sm:p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên mẫu (ví dụ: Đầm lụa, Sơ mi, Set vest)..."
              className="w-full h-11 pl-10 pr-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#9A7B56]"
            />
          </div>

          {/* Category pills */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setCategoryId('all')}
              className={`px-3.5 h-9 rounded-full text-xs font-medium whitespace-nowrap border transition ${
                categoryId === 'all'
                  ? 'bg-[#1C1917] text-[#FAF8F5] border-[#1C1917]'
                  : 'bg-[#FAF8F5] text-[#1C1917] border-[#E7E2DA]'
              }`}
            >
              Tất cả ({data?.products.length || 0})
            </button>
            {(data?.categories || []).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryId(cat.id)}
                className={`px-3.5 h-9 rounded-full text-xs font-medium whitespace-nowrap border transition ${
                  categoryId === cat.id
                    ? 'bg-[#1C1917] text-[#FAF8F5] border-[#1C1917]'
                    : 'bg-[#FAF8F5] text-[#1C1917] border-[#E7E2DA]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Price & Size filters */}
          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={priceRange}
              onChange={(e) => setPriceRange(e.target.value)}
              aria-label="Lọc khoảng giá"
              className="h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] text-xs text-[#1C1917] focus:outline-none focus:border-[#9A7B56]"
            >
              <option value="all">Mọi khoảng giá</option>
              <option value="under400">Dưới 400.000đ</option>
              <option value="400to700">400.000đ – 700.000đ</option>
              <option value="over700">Trên 700.000đ</option>
            </select>

            <select
              value={sizeFilter}
              onChange={(e) => setSizeFilter(e.target.value as 'all' | 'S' | 'M' | 'L')}
              aria-label="Lọc kích cỡ còn hàng"
              className="h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] text-xs text-[#1C1917] focus:outline-none focus:border-[#9A7B56]"
            >
              <option value="all">Mọi kích cỡ</option>
              <option value="S">Còn Size S</option>
              <option value="M">Còn Size M</option>
              <option value="L">Còn Size L</option>
            </select>
          </div>
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 mt-5">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="rounded-2xl border border-[#E7E2DA] bg-white p-2.5 animate-pulse">
                <div className="aspect-[3/4] rounded-xl bg-[#EFECE6]" />
                <div className="h-4 bg-[#EFECE6] rounded mt-3 w-4/5" />
                <div className="h-3 bg-[#EFECE6] rounded mt-2 w-1/2" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-800">
            <p>{loadError}</p>
            <button
              type="button"
              onClick={fetchStorefront}
              className="mt-3 px-4 py-2 rounded-lg bg-[#1C1917] text-white text-xs font-medium"
            >
              Tải lại
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-[#E7E2DA] bg-white p-8 text-center">
            <p className="text-sm text-[#57534E]">Không tìm thấy mẫu trang phục phù hợp với bộ lọc hiện tại.</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCategoryId('all');
                setPriceRange('all');
                setSizeFilter('all');
              }}
              className="mt-3 px-4 py-2 rounded-lg border border-[#E7E2DA] text-xs font-medium text-[#1C1917]"
            >
              Xóa bộ lọc
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 mt-5">
            {filteredProducts.map((product) => {
              const totalAvailable = product.variants.reduce((sum, v) => sum + v.available_stock, 0);
              const imgUrl = product.images.find((i) => i.is_primary)?.image_url || product.images[0]?.image_url || '';
              const uniqueColors = Array.from(new Map(product.variants.map((v) => [v.color_name, v.color_hex])).entries());

              return (
                <article
                  key={product.id}
                  onClick={() => setSelectedProduct(product)}
                  className="group cursor-pointer rounded-2xl border border-[#E7E2DA] bg-white overflow-hidden flex flex-col hover:border-[#9A7B56] transition"
                >
                  <div className="relative aspect-[3/4] bg-[#EFECE6] overflow-hidden">
                    {imgUrl && (
                      <img
                        src={imgUrl}
                        alt={product.name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-500"
                      />
                    )}
                    {totalAvailable <= 0 && (
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-[#1C1917]/85 text-[#FAF8F5] text-[10px] font-medium">
                        Tạm hết hàng
                      </span>
                    )}
                  </div>
                  <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 mb-1.5">
                        {uniqueColors.map(([cName, hex]) => (
                          <span
                            key={cName}
                            title={cName}
                            className="w-3 h-3 rounded-full border border-black/20"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      <h3 className="text-xs sm:text-sm font-medium text-[#1C1917] leading-snug line-clamp-2">
                        {product.name}
                      </h3>
                    </div>
                    <div className="flex items-center justify-between gap-1 pt-1">
                      <span className="text-xs sm:text-sm font-semibold text-[#9A7B56]">{formatVnd(product.price_vnd)}</span>
                      <span className="text-[11px] font-medium text-[#1C1917] underline underline-offset-4">Chọn size</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Integrated One-Page Checkout */}
      <section id="checkout" className="max-w-4xl mx-auto px-4 py-8">
        <div className="mb-4">
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#9A7B56] font-medium">Đặt hàng 1 trang</p>
          <h2 className="font-serif-brand text-3xl font-semibold text-[#1C1917]">Giỏ Hàng & Thanh Toán</h2>
        </div>

        {orderResult ? (
          <OrderSuccessView
            order={orderResult.order}
            vietqr={orderResult.vietqr}
            onContinueShopping={() => setOrderResult(null)}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Cart Items & Coupon */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4">
                <h3 className="text-sm font-semibold text-[#1C1917] pb-3 border-b border-[#E7E2DA]">
                  Sản phẩm đã chọn ({cartCount})
                </h3>

                {cart.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#78716C]">
                    Giỏ hàng đang trống. Hãy chọn một thiết kế ở phía trên để đặt hàng nhanh.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E7E2DA]">
                    {cart.map((item) => (
                      <div key={item.variant_id} className="py-3 flex gap-3">
                        <img
                          src={item.image_url}
                          alt={item.product_name}
                          className="w-16 h-20 rounded-lg object-cover border border-[#E7E2DA] shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-[#1C1917] truncate">{item.product_name}</p>
                          <p className="text-[11px] text-[#78716C] mt-0.5">
                            {item.color_name} · Size {item.size}
                          </p>
                          <p className="text-xs font-semibold text-[#9A7B56] mt-1">{formatVnd(item.unit_price_vnd)}</p>
                          <div className="mt-2 flex items-center justify-between">
                            <div className="inline-flex items-center rounded-lg border border-[#E7E2DA]">
                              <button
                                type="button"
                                onClick={() => updateCartQty(item.variant_id, -1)}
                                className="h-7 w-7 flex items-center justify-center"
                                aria-label="Giảm"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="w-7 text-center text-xs font-medium">{item.quantity}</span>
                              <button
                                type="button"
                                onClick={() => updateCartQty(item.variant_id, 1)}
                                className="h-7 w-7 flex items-center justify-center"
                                aria-label="Tăng"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.variant_id, -item.quantity)}
                              className="text-[#78716C] hover:text-rose-700 p-1"
                              aria-label="Xóa sản phẩm"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Coupon */}
                <div className="mt-4 pt-4 border-t border-[#E7E2DA]">
                  <label className="text-xs font-medium text-[#1C1917] flex items-center gap-1.5 mb-2">
                    <Tag className="w-3.5 h-3.5 text-[#9A7B56]" />
                    Mã giảm giá (nếu có)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Nhập mã (VD: CHAOQUYKHACH)"
                      className="flex-1 min-w-0 h-10 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] text-xs uppercase focus:outline-none focus:border-[#9A7B56]"
                    />
                    <button
                      type="button"
                      disabled={checkingCoupon || cart.length === 0}
                      onClick={handleApplyCoupon}
                      className="px-4 h-10 rounded-xl bg-[#1C1917] text-[#FAF8F5] text-xs font-medium hover:bg-[#9A7B56] transition disabled:opacity-50 shrink-0"
                    >
                      {checkingCoupon ? '...' : 'Áp dụng'}
                    </button>
                  </div>
                  {couponError && <p className="mt-1.5 text-xs text-rose-700">{couponError}</p>}
                  {appliedCoupon && (
                    <p className="mt-1.5 text-xs text-emerald-700">
                      Đã áp dụng <strong>{appliedCoupon.code}</strong> (-{formatVnd(appliedCoupon.discount_vnd)})
                    </p>
                  )}
                </div>

                {/* Totals */}
                <div className="mt-4 pt-4 border-t border-[#E7E2DA] space-y-1.5 text-xs text-[#57534E]">
                  <div className="flex justify-between">
                    <span>Tiền hàng</span>
                    <span className="text-[#1C1917] font-medium">{formatVnd(subtotalVnd)}</span>
                  </div>
                  {discountVnd > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Giảm giá</span>
                      <span>-{formatVnd(discountVnd)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Phí giao hàng (miễn phí từ {formatVnd(freeThreshold)})</span>
                    <span className="text-[#1C1917]">
                      {cart.length === 0 ? '—' : shippingFeeVnd === 0 ? 'Miễn phí' : formatVnd(shippingFeeVnd)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#E7E2DA] text-sm font-semibold text-[#1C1917]">
                    <span>Tổng thanh toán</span>
                    <span className="text-[#9A7B56]">{formatVnd(totalVnd)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Shipping & Payment Form */}
            <div className="lg:col-span-7">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitOrder(false);
                }}
                className="rounded-2xl border border-[#E7E2DA] bg-white p-4 sm:p-6 space-y-4"
              >
                <h3 className="text-sm font-semibold text-[#1C1917] pb-3 border-b border-[#E7E2DA]">
                  Thông tin giao hàng (không cần đăng nhập)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#1C1917] mb-1">Họ và tên *</label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Nguyễn Minh Anh"
                      className="w-full h-11 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#9A7B56]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1C1917] mb-1">Số điện thoại *</label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0901234567 hoặc +84901234567"
                      className="w-full h-11 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#9A7B56]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#1C1917] mb-1">Tỉnh / Thành phố *</label>
                    <input
                      type="text"
                      required
                      value={shippingProvince}
                      onChange={(e) => setShippingProvince(e.target.value)}
                      placeholder="TP. Hồ Chí Minh / Hà Nội"
                      className="w-full h-11 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#9A7B56]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1C1917] mb-1">Quận / Huyện *</label>
                    <input
                      type="text"
                      required
                      value={shippingDistrict}
                      onChange={(e) => setShippingDistrict(e.target.value)}
                      placeholder="Quận 1 / Quận Hoàn Kiếm"
                      className="w-full h-11 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#9A7B56]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1C1917] mb-1">Địa chỉ chi tiết (số nhà, đường, phường/xã) *</label>
                  <input
                    type="text"
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Số nhà, tên đường, phường/xã..."
                    className="w-full h-11 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#9A7B56]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1C1917] mb-1">Ghi chú đóng gói / giao hàng (không bắt buộc)</label>
                  <input
                    type="text"
                    value={customerNote}
                    onChange={(e) => setCustomerNote(e.target.value)}
                    placeholder="Ví dụ: Giao giờ hành chính, gọi trước khi giao..."
                    className="w-full h-11 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#9A7B56]"
                  />
                </div>

                {/* Payment Method */}
                <div className="pt-2">
                  <p className="text-xs font-medium text-[#1C1917] mb-2">Phương thức thanh toán</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('vietqr')}
                      className={`text-left p-3.5 rounded-xl border transition ${
                        paymentMethod === 'vietqr'
                          ? 'border-[#1C1917] bg-[#FAF8F5]'
                          : 'border-[#E7E2DA] bg-white hover:border-[#9A7B56]'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#1C1917]">Chuyển khoản VietQR động</p>
                      <p className="text-[11px] text-[#78716C] mt-0.5">Tự điền sẵn số tiền và mã đơn hàng</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cod')}
                      className={`text-left p-3.5 rounded-xl border transition ${
                        paymentMethod === 'cod'
                          ? 'border-[#1C1917] bg-[#FAF8F5]'
                          : 'border-[#E7E2DA] bg-white hover:border-[#9A7B56]'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#1C1917]">Thanh toán khi nhận hàng (COD)</p>
                      <p className="text-[11px] text-[#78716C] mt-0.5">Kiểm tra hàng và thanh toán cho shipper</p>
                    </button>
                  </div>
                </div>

                {checkoutError && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
                    <p>{checkoutError}</p>
                    {priceChangedNotice !== null && (
                      <button
                        type="button"
                        onClick={() => submitOrder(true)}
                        className="mt-2 px-3 py-1.5 rounded-lg bg-[#1C1917] text-white text-xs font-medium"
                      >
                        Xác nhận đặt theo giá mới ({formatVnd(priceChangedNotice)})
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || cart.length === 0}
                  className="w-full h-12 rounded-xl bg-[#1C1917] text-[#FAF8F5] text-sm font-medium hover:bg-[#9A7B56] transition disabled:bg-[#D6D3D1] disabled:text-[#78716C] disabled:cursor-not-allowed"
                >
                  {submitting ? 'Đang xử lý đơn hàng...' : `Đặt hàng ngay (${formatVnd(totalVnd)})`}
                </button>
              </form>
            </div>
          </div>
        )}
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E7E2DA] bg-white mt-10">
        <div className="max-w-6xl mx-auto px-4 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#78716C]">
          <p className="font-serif-brand text-lg font-semibold text-[#1C1917]">LINH STUDIO</p>
          <p>Đổi size/màu trong 7 ngày · Miễn phí giao hàng đơn từ {formatVnd(freeThreshold)}</p>
          <a href="/admin" className="text-[#9A7B56] hover:underline">
            Trang quản trị
          </a>
        </div>
      </footer>

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onOpenSizeChart={() => setSizeChartOpen(true)}
        onAddToCart={addToCart}
      />
      <SizeChartModal open={sizeChartOpen} onClose={() => setSizeChartOpen(false)} rows={data?.size_charts || []} />
    </div>
  );
}
