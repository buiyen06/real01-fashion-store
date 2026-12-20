import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Minus, Plus, Ruler, Search, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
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
import { formatVnd, toDisplayImageUrl } from '../lib/format';
import { SizeChartModal } from '../components/SizeChartModal';
import { ProductDetailModal } from '../components/ProductDetailModal';
import { OrderSuccessView } from '../components/OrderSuccessView';

interface StorefrontResponse {
  settings: StoreSettings;
  categories: Category[];
  size_charts: SizeChartRow[];
  products: Product[];
}

const CATEGORY_PREVIEW_IMAGE: Record<string, string> = {
  'vay-dam': '/images/products/ls-vd01.webp',
  ao: '/images/products/ls-ao01.webp',
  'chan-vay': '/images/products/ls-cv02.webp',
  'set-bo': '/images/products/ls-sb01.webp',
};

export function StorefrontPage() {
  const [data, setData] = useState<StorefrontResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Filters
  const [searchOpen, setSearchOpen] = useState(false);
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
      setLoadError(err instanceof Error ? err.message : 'Không thể tải danh mục sản phẩm.');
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
    const imgUrl = toDisplayImageUrl(product.images.find((i) => i.is_primary)?.image_url || product.images[0]?.image_url || '');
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
  const afterDiscount = Math.max(0, subtotalVnd - discountVnd);
  const shippingFeeVnd = cart.length === 0 ? 0 : afterDiscount >= freeThreshold ? 0 : baseShipping;
  const totalVnd = afterDiscount + shippingFeeVnd;
  const missingForFreeship = Math.max(0, freeThreshold - afterDiscount);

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
      setCouponError(err instanceof Error ? err.message : 'Mã giảm giá không hợp lệ hoặc chưa đủ điều kiện áp dụng.');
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
      {/* Subtle Top Policy Strip */}
      <div className="bg-[#1C1917] text-[#FAF8F5] text-[11px] tracking-wide text-center py-2 px-4">
        Miễn phí giao hàng cho đơn từ {formatVnd(freeThreshold)} · Đổi size/màu trong 7 ngày
      </div>

      {/* Editorial Sticky Header */}
      <header className="sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur border-b border-[#E7E2DA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="/" className="font-serif-brand text-xl sm:text-[28px] font-semibold tracking-[0.12em] sm:tracking-[0.14em] text-[#1C1917] whitespace-nowrap shrink-0">
            LINH STUDIO
          </a>

          <nav className="hidden md:flex items-center gap-7 text-xs uppercase tracking-[0.14em] text-[#57534E]">
            <a href="#categories" className="hover:text-[#1C1917] transition">Danh mục</a>
            <a href="#collection" className="hover:text-[#1C1917] transition">Bộ sưu tập</a>
            <button type="button" onClick={() => setSizeChartOpen(true)} className="uppercase tracking-[0.14em] hover:text-[#1C1917] transition">
              Bảng Size
            </button>
            <a href="#checkout" className="hover:text-[#1C1917] transition">Đặt hàng</a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Tìm kiếm"
              className="h-9 w-9 rounded-full border border-[#E7E2DA] flex items-center justify-center text-[#1C1917] hover:border-[#9A7B56] transition"
            >
              {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setSizeChartOpen(true)}
              className="md:hidden h-9 px-2.5 rounded-full border border-[#E7E2DA] text-xs font-medium inline-flex items-center gap-1 text-[#1C1917]"
            >
              <Ruler className="w-3.5 h-3.5 text-[#9A7B56]" />
              <span>Size</span>
            </button>
            <a
              href="#checkout"
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full bg-[#1C1917] text-[#FAF8F5] text-xs font-medium hover:bg-[#9A7B56] transition"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Giỏ ({cartCount})</span>
            </a>
          </div>
        </div>

        {searchOpen && (
          <div className="border-t border-[#E7E2DA] bg-white px-4 py-3">
            <div className="max-w-2xl mx-auto relative">
              <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo tên thiết kế (Đầm lụa, Sơ mi tơ, Chân váy midi, Set vest...)"
                className="w-full h-10 pl-10 pr-4 rounded-lg border border-[#E7E2DA] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#9A7B56]"
              />
            </div>
          </div>
        )}
      </header>

      {/* Editorial Hero Campaign Banner */}
      <section className="relative w-full border-b border-[#E7E2DA] bg-[#EFEBE3]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 px-5 sm:px-8 lg:px-10 py-10 sm:py-14 lg:py-20 flex flex-col justify-center order-2 lg:order-1 bg-[#FAF8F5]">
            <p className="text-[11px] uppercase tracking-[0.26em] text-[#9A7B56] font-medium">
              Lookbook Thu — Đông
            </p>
            <h1 className="mt-3 font-serif-brand text-4xl sm:text-5xl lg:text-[54px] font-semibold text-[#1C1917] leading-[1.08]">
              Tối giản tinh tế cho phong thái mỗi ngày
            </h1>
            <p className="mt-4 text-xs sm:text-sm text-[#57534E] leading-relaxed max-w-md">
              Mười hai thiết kế chọn lọc từ chất liệu lụa, linen và tuysi đứng phom. Chọn màu, kiểm tra bảng size chuẩn và đặt hàng trực tiếp trên một trang duy nhất.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="#collection"
                className="inline-flex items-center gap-2 px-6 h-12 bg-[#1C1917] text-[#FAF8F5] text-xs uppercase tracking-[0.14em] font-medium hover:bg-[#9A7B56] transition"
              >
                <span>Khám phá bộ sưu tập</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setSizeChartOpen(true)}
                className="inline-flex items-center gap-1.5 px-5 h-12 border border-[#1C1917]/30 text-[#1C1917] text-xs uppercase tracking-[0.12em] font-medium hover:border-[#1C1917] transition"
              >
                Bảng Size S/M/L
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 relative min-h-[280px] sm:min-h-[380px] lg:min-h-[520px] order-1 lg:order-2 overflow-hidden bg-[#E7E2DA]">
            <img
              src="/images/hero-lookbook.webp"
              alt="LINH STUDIO Lookbook Campaign"
              className="w-full h-full object-cover object-center"
            />
          </div>
        </div>
      </section>

      {/* Visual 4-Category Showcase */}
      <section id="categories" className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-6">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#9A7B56] font-medium">Danh mục</p>
            <h2 className="font-serif-brand text-3xl sm:text-4xl font-semibold text-[#1C1917] mt-1">
              Khám phá theo phom dáng
            </h2>
          </div>
          {categoryId !== 'all' && (
            <button
              type="button"
              onClick={() => setCategoryId('all')}
              className="text-xs text-[#9A7B56] underline underline-offset-4 hover:text-[#1C1917]"
            >
              Xem tất cả
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
          {(data?.categories || []).map((cat) => {
            const count = (data?.products || []).filter((p) => p.category_id === cat.id).length;
            const active = categoryId === cat.id;
            const previewImg = CATEGORY_PREVIEW_IMAGE[cat.slug] || '/images/products/ls-vd01.jpg';
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategoryId(active ? 'all' : cat.id);
                  document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`group text-left overflow-hidden border transition ${
                  active ? 'border-[#1C1917]' : 'border-[#E7E2DA] hover:border-[#9A7B56]'
                } bg-white`}
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#EFECE6]">
                  <img
                    src={previewImg}
                    alt={cat.name}
                    loading="lazy"
                    className="w-full h-full object-cover object-top group-hover:scale-[1.04] transition duration-500"
                  />
                </div>
                <div className="px-3.5 py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-[#1C1917]">{cat.name}</p>
                    <p className="text-[11px] text-[#78716C]">{count} thiết kế</p>
                  </div>
                  <ArrowRight className={`w-3.5 h-3.5 transition ${active ? 'text-[#1C1917]' : 'text-[#9A7B56]'}`} />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Collection & Filters */}
      <section id="collection" className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#E7E2DA]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#9A7B56] font-medium">Bộ sưu tập</p>
            <h2 className="font-serif-brand text-3xl sm:text-4xl font-semibold text-[#1C1917] mt-1">
              Thiết kế LINH STUDIO ({filteredProducts.length})
            </h2>
          </div>

          {/* Compact Filter Bar */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <div className="col-span-2 sm:w-52 relative">
              <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên sản phẩm..."
                className="w-full h-10 pl-8 pr-3 border border-[#E7E2DA] bg-white text-xs focus:outline-none focus:border-[#9A7B56]"
              />
            </div>

            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              aria-label="Lọc danh mục"
              className="h-10 px-3 border border-[#E7E2DA] bg-white text-xs text-[#1C1917] focus:outline-none focus:border-[#9A7B56]"
            >
              <option value="all">Tất cả danh mục</option>
              {(data?.categories || []).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>

            <select
              value={priceRange}
              onChange={(e) => setPriceRange(e.target.value)}
              aria-label="Lọc khoảng giá"
              className="h-10 px-3 border border-[#E7E2DA] bg-white text-xs text-[#1C1917] focus:outline-none focus:border-[#9A7B56]"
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
              className="col-span-2 sm:col-span-1 h-10 px-3 border border-[#E7E2DA] bg-white text-xs text-[#1C1917] focus:outline-none focus:border-[#9A7B56]"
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
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8 mt-8">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="animate-pulse">
                <div className="aspect-[3/4] bg-[#EFECE6]" />
                <div className="h-4 bg-[#EFECE6] mt-3 w-4/5" />
                <div className="h-3 bg-[#EFECE6] mt-2 w-1/3" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="mt-8 border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-800">
            <p>{loadError}</p>
            <button
              type="button"
              onClick={fetchStorefront}
              className="mt-3 px-5 h-10 bg-[#1C1917] text-white text-xs uppercase tracking-wider font-medium"
            >
              Tải lại danh mục
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-8 border border-[#E7E2DA] bg-white p-10 text-center">
            <p className="text-sm text-[#57534E]">Không tìm thấy thiết kế phù hợp với bộ lọc hiện tại.</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCategoryId('all');
                setPriceRange('all');
                setSizeFilter('all');
              }}
              className="mt-4 px-5 h-10 border border-[#1C1917] text-xs uppercase tracking-wider font-medium text-[#1C1917]"
            >
              Đặt lại bộ lọc
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3.5 sm:gap-x-6 gap-y-8 sm:gap-y-10 mt-8">
            {filteredProducts.map((product) => {
              const totalAvailable = product.variants.reduce((sum, v) => sum + v.available_stock, 0);
              const hasLastOne = product.variants.some((v) => v.available_stock === 1);
              const imgUrl = toDisplayImageUrl(product.images.find((i) => i.is_primary)?.image_url || product.images[0]?.image_url || '');
              const uniqueColors = Array.from(new Map(product.variants.map((v) => [v.color_name, v.color_hex])).entries());

              return (
                <article
                  key={product.id}
                  onClick={() => setSelectedProduct(product)}
                  className="group cursor-pointer flex flex-col"
                >
                  <div className="relative aspect-[3/4] bg-[#EFECE6] overflow-hidden border border-[#E7E2DA]/70">
                    {imgUrl && (
                      <img
                        src={imgUrl}
                        alt={product.name}
                        loading="lazy"
                        className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition duration-700"
                      />
                    )}
                    {totalAvailable <= 0 ? (
                      <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#1C1917]/90 text-[#FAF8F5] text-[10px] uppercase tracking-wider">
                        Tạm hết hàng
                      </span>
                    ) : hasLastOne ? (
                      <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#FAF8F5]/95 border border-[#E7E2DA] text-[#9A7B56] text-[10px] uppercase tracking-wider font-medium">
                        Còn 1 cuối
                      </span>
                    ) : null}
                  </div>

                  <div className="pt-3 flex-1 flex flex-col justify-between gap-1.5">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[10px] uppercase tracking-[0.14em] text-[#78716C]">{product.code}</span>
                        <div className="flex items-center gap-1.5">
                          {uniqueColors.map(([cName, hex]) => (
                            <span
                              key={cName}
                              title={cName}
                              className="w-3 h-3 rounded-full border border-black/20"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </div>
                      <h3 className="text-xs sm:text-[14px] font-medium text-[#1C1917] leading-snug line-clamp-2 group-hover:text-[#9A7B56] transition">
                        {product.name}
                      </h3>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-xs sm:text-sm font-semibold text-[#1C1917]">{formatVnd(product.price_vnd)}</span>
                      <span className="text-[11px] text-[#9A7B56] underline underline-offset-4">Chọn size</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Integrated One-Page Checkout */}
      <section id="checkout" className="max-w-5xl mx-auto px-4 sm:px-6 py-12 border-t border-[#E7E2DA]">
        <div className="mb-6">
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#9A7B56] font-medium">Thanh toán nhanh</p>
          <h2 className="font-serif-brand text-3xl sm:text-4xl font-semibold text-[#1C1917] mt-1">
            Giỏ Hàng & Đặt Hàng Một Trang
          </h2>
        </div>

        {orderResult ? (
          <OrderSuccessView
            order={orderResult.order}
            vietqr={orderResult.vietqr}
            onContinueShopping={() => setOrderResult(null)}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Cart Summary */}
            <div className="lg:col-span-5 space-y-4">
              <div className="border border-[#E7E2DA] bg-white p-5">
                <div className="flex items-center justify-between pb-3 border-b border-[#E7E2DA]">
                  <h3 className="text-xs uppercase tracking-[0.14em] font-semibold text-[#1C1917]">
                    Sản phẩm đã chọn ({cartCount})
                  </h3>
                  {cart.length > 0 && missingForFreeship > 0 ? (
                    <span className="text-[11px] text-[#9A7B56]">
                      Thêm {formatVnd(missingForFreeship)} để miễn ship
                    </span>
                  ) : cart.length > 0 ? (
                    <span className="text-[11px] text-emerald-700 font-medium">Đã đạt miễn phí giao hàng</span>
                  ) : null}
                </div>

                {cart.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#78716C]">
                    Giỏ hàng đang trống. Chọn thiết kế phía trên để thêm vào giỏ.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E7E2DA]">
                    {cart.map((item) => (
                      <div key={item.variant_id} className="py-3.5 flex gap-3">
                        <img
                          src={item.image_url}
                          alt={item.product_name}
                          className="w-16 h-20 object-cover border border-[#E7E2DA] shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-[#1C1917] truncate">{item.product_name}</p>
                          <p className="text-[11px] text-[#78716C] mt-0.5">
                            {item.color_name} · Size {item.size}
                          </p>
                          <p className="text-xs font-semibold text-[#9A7B56] mt-1">{formatVnd(item.unit_price_vnd)}</p>
                          <div className="mt-2 flex items-center justify-between">
                            <div className="inline-flex items-center border border-[#E7E2DA]">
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
                    Mã giảm giá
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Nhập mã ưu đãi..."
                      className="flex-1 min-w-0 h-10 px-3 border border-[#E7E2DA] bg-[#FAF8F5] text-xs uppercase focus:outline-none focus:border-[#9A7B56]"
                    />
                    <button
                      type="button"
                      disabled={checkingCoupon || cart.length === 0}
                      onClick={handleApplyCoupon}
                      className="px-4 h-10 bg-[#1C1917] text-[#FAF8F5] text-xs font-medium hover:bg-[#9A7B56] transition disabled:opacity-40 shrink-0"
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

                {/* Price Breakdown */}
                <div className="mt-4 pt-4 border-t border-[#E7E2DA] space-y-2 text-xs text-[#57534E]">
                  <div className="flex justify-between">
                    <span>Tạm tính tiền hàng</span>
                    <span className="text-[#1C1917] font-medium">{formatVnd(subtotalVnd)}</span>
                  </div>
                  {discountVnd > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Giảm giá</span>
                      <span>-{formatVnd(discountVnd)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Phí vận chuyển</span>
                    <span className="text-[#1C1917]">
                      {cart.length === 0 ? '—' : shippingFeeVnd === 0 ? 'Miễn phí' : formatVnd(shippingFeeVnd)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-3 border-t border-[#E7E2DA] text-sm font-semibold text-[#1C1917]">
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
                className="border border-[#E7E2DA] bg-white p-5 sm:p-6 space-y-4"
              >
                <h3 className="text-xs uppercase tracking-[0.14em] font-semibold text-[#1C1917] pb-3 border-b border-[#E7E2DA]">
                  Thông tin người nhận (không cần tài khoản)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-[#1C1917] mb-1">Họ và tên *</label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Nhập họ và tên người nhận"
                      className="w-full h-11 px-3 border border-[#E7E2DA] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#9A7B56]"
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
                      className="w-full h-11 px-3 border border-[#E7E2DA] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#9A7B56]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-[#1C1917] mb-1">Tỉnh / Thành phố *</label>
                    <input
                      type="text"
                      required
                      value={shippingProvince}
                      onChange={(e) => setShippingProvince(e.target.value)}
                      placeholder="TP. Hồ Chí Minh / Hà Nội"
                      className="w-full h-11 px-3 border border-[#E7E2DA] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#9A7B56]"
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
                      className="w-full h-11 px-3 border border-[#E7E2DA] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#9A7B56]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1C1917] mb-1">Địa chỉ chi tiết *</label>
                  <input
                    type="text"
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Số nhà, tên đường, phường/xã..."
                    className="w-full h-11 px-3 border border-[#E7E2DA] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#9A7B56]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1C1917] mb-1">Ghi chú đóng gói / giao hàng</label>
                  <input
                    type="text"
                    value={customerNote}
                    onChange={(e) => setCustomerNote(e.target.value)}
                    placeholder="Giao giờ hành chính, gọi trước khi giao..."
                    className="w-full h-11 px-3 border border-[#E7E2DA] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#9A7B56]"
                  />
                </div>

                <div className="pt-2">
                  <p className="text-xs font-medium text-[#1C1917] mb-2">Hình thức thanh toán</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('vietqr')}
                      className={`text-left p-3.5 border transition ${
                        paymentMethod === 'vietqr'
                          ? 'border-[#1C1917] bg-[#FAF8F5]'
                          : 'border-[#E7E2DA] bg-white hover:border-[#9A7B56]'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#1C1917]">Chuyển khoản VietQR động</p>
                      <p className="text-[11px] text-[#78716C] mt-0.5">Tự điền đúng số tiền và mã đơn hàng</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cod')}
                      className={`text-left p-3.5 border transition ${
                        paymentMethod === 'cod'
                          ? 'border-[#1C1917] bg-[#FAF8F5]'
                          : 'border-[#E7E2DA] bg-white hover:border-[#9A7B56]'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#1C1917]">Thanh toán khi nhận hàng (COD)</p>
                      <p className="text-[11px] text-[#78716C] mt-0.5">Thanh toán trực tiếp cho đơn vị vận chuyển</p>
                    </button>
                  </div>
                </div>

                {checkoutError && (
                  <div className="bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
                    <p>{checkoutError}</p>
                    {priceChangedNotice !== null && (
                      <button
                        type="button"
                        onClick={() => submitOrder(true)}
                        className="mt-2 px-3 py-1.5 bg-[#1C1917] text-white text-xs font-medium"
                      >
                        Xác nhận đặt theo giá mới ({formatVnd(priceChangedNotice)})
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || cart.length === 0}
                  className="w-full h-12 bg-[#1C1917] text-[#FAF8F5] text-xs uppercase tracking-[0.14em] font-medium hover:bg-[#9A7B56] transition disabled:bg-[#D6D3D1] disabled:text-[#78716C] disabled:cursor-not-allowed"
                >
                  {submitting ? 'Đang tạo đơn hàng...' : `Đặt hàng ngay · ${formatVnd(totalVnd)}`}
                </button>
              </form>
            </div>
          </div>
        )}
      </section>

      {/* Editorial Footer */}
      <footer className="border-t border-[#E7E2DA] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-3 gap-8 text-xs text-[#57534E]">
          <div>
            <p className="font-serif-brand text-2xl font-semibold tracking-[0.12em] text-[#1C1917]">LINH STUDIO</p>
            <p className="mt-2 leading-relaxed max-w-xs">
              Local Brand thời trang nữ tối giản, tập trung vào phom dáng thanh lịch và chất liệu thoáng nhẹ.
            </p>
            <p className="mt-3 text-[11px] text-[#78716C]">
              Hình ảnh minh họa AI phục vụ giai đoạn chạy thử, chờ thay bằng ảnh chụp chính thức của LINH STUDIO.
            </p>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.16em] font-semibold text-[#1C1917] mb-2">Chính sách mua hàng</p>
            <p>Phí giao hàng đồng giá {formatVnd(baseShipping)} toàn quốc.</p>
            <p>Miễn phí giao hàng cho đơn từ {formatVnd(freeThreshold)}.</p>
            <p>Hỗ trợ đổi size / màu trong 7 ngày với sản phẩm nguyên tem mác.</p>
            <p>Thanh toán COD hoặc chuyển khoản VietQR động.</p>
          </div>

          <div className="space-y-2 md:text-right">
            <p className="text-[11px] uppercase tracking-[0.16em] font-semibold text-[#1C1917] mb-2">Điều hướng</p>
            <div className="flex flex-col md:items-end gap-1.5">
              <a href="#collection" className="hover:text-[#1C1917]">Bộ sưu tập 12 thiết kế</a>
              <button type="button" onClick={() => setSizeChartOpen(true)} className="text-left md:text-right hover:text-[#1C1917]">
                Bảng hướng dẫn chọn Size
              </button>
              <a href="/admin" className="text-[#9A7B56] hover:underline">
                Đăng nhập quản trị
              </a>
            </div>
          </div>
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
