import { useMemo, useState } from 'react';
import { Minus, Plus, Ruler, ShoppingBag, X } from 'lucide-react';
import type { Product, ProductVariant } from '../lib/api';
import { formatVnd, toDisplayImageUrl } from '../lib/format';

interface Props {
  product: Product | null;
  onClose: () => void;
  onOpenSizeChart: () => void;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
}

export function ProductDetailModal({ product, onClose, onOpenSizeChart, onAddToCart }: Props) {
  const colors = useMemo(() => {
    if (!product) return [];
    const seen = new Map<string, { color_name: string; color_hex: string }>();
    for (const v of product.variants) {
      if (!seen.has(v.color_name)) {
        seen.set(v.color_name, { color_name: v.color_name, color_hex: v.color_hex });
      }
    }
    return Array.from(seen.values());
  }, [product]);

  const [selectedColor, setSelectedColor] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<'S' | 'M' | 'L' | ''>('');
  const [quantity, setQuantity] = useState(1);

  if (!product) return null;

  const activeColor = selectedColor && colors.some((c) => c.color_name === selectedColor) ? selectedColor : colors[0]?.color_name || '';
  const variantsForColor = product.variants.filter((v) => v.color_name === activeColor);
  const currentVariant =
    variantsForColor.find((v) => v.size === selectedSize && v.available_stock > 0) ||
    variantsForColor.find((v) => v.size === selectedSize) ||
    variantsForColor.find((v) => v.available_stock > 0) ||
    variantsForColor[0];

  const activeSize = currentVariant?.size || '';
  const unitPrice = currentVariant?.price_override_vnd ?? product.price_vnd;
  const maxStock = currentVariant?.available_stock ?? 0;
  const isOutOfStock = maxStock <= 0;

  const primaryImage = toDisplayImageUrl(
    product.images.find((i) => i.color_name === activeColor)?.image_url ||
      product.images.find((i) => i.is_primary)?.image_url ||
      product.images[0]?.image_url ||
      '',
  );

  const handleAdd = () => {
    if (!currentVariant || isOutOfStock) return;
    onAddToCart(product, currentVariant, Math.min(quantity, maxStock));
    setQuantity(1);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-[#1C1917]/50 backdrop-blur-[2px] p-0 sm:p-4" onClick={onClose}>
      <div
        className="w-full max-w-2xl rounded-t-2xl sm:rounded-2xl bg-[#FAF8F5] border border-[#E7E2DA] shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-4 py-3 bg-[#FAF8F5]/95 backdrop-blur border-b border-[#E7E2DA]">
          <span className="text-[11px] uppercase tracking-[0.18em] text-[#9A7B56] font-medium">{product.code}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết sản phẩm"
            className="h-9 w-9 rounded-full border border-[#E7E2DA] flex items-center justify-center text-[#1C1917] hover:bg-[#E7E2DA]/40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 p-4 sm:p-6">
          <div className="aspect-[3/4] w-full overflow-hidden rounded-xl bg-[#EFECE6] border border-[#E7E2DA]">
            {primaryImage && (
              <img src={primaryImage} alt={product.name} className="w-full h-full object-cover" />
            )}
          </div>

          <div className="flex flex-col justify-between gap-4">
            <div>
              <h2 className="font-serif-brand text-2xl sm:text-3xl font-semibold text-[#1C1917] leading-tight">
                {product.name}
              </h2>
              <p className="mt-1.5 text-lg font-semibold text-[#9A7B56]">{formatVnd(unitPrice)}</p>

              {product.material_desc && (
                <p className="mt-3 text-xs text-[#57534E] leading-relaxed">
                  <span className="font-medium text-[#1C1917]">Chất liệu: </span>
                  {product.material_desc}
                </p>
              )}
              {product.description && (
                <p className="mt-2 text-xs text-[#57534E] leading-relaxed">{product.description}</p>
              )}

              {/* Color Selector */}
              <div className="mt-4">
                <p className="text-xs font-medium text-[#1C1917] mb-2">
                  Màu sắc: <span className="text-[#9A7B56]">{activeColor}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {colors.map((c) => {
                    const selected = c.color_name === activeColor;
                    return (
                      <button
                        key={c.color_name}
                        type="button"
                        onClick={() => {
                          setSelectedColor(c.color_name);
                          setQuantity(1);
                        }}
                        className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs transition ${
                          selected
                            ? 'border-[#1C1917] bg-[#1C1917] text-[#FAF8F5]'
                            : 'border-[#E7E2DA] bg-white text-[#1C1917] hover:border-[#9A7B56]'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: c.color_hex }}
                        />
                        <span>{c.color_name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Size Selector + Size Chart trigger */}
              <div className="mt-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-medium text-[#1C1917]">
                    Kích cỡ: <span className="text-[#9A7B56]">{activeSize || '—'}</span>
                  </p>
                  <button
                    type="button"
                    onClick={onOpenSizeChart}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#9A7B56] underline underline-offset-4 hover:text-[#1C1917]"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    Bảng Size
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(['S', 'M', 'L'] as const).map((sz) => {
                    const v = variantsForColor.find((item) => item.size === sz);
                    const stock = v?.available_stock ?? 0;
                    const disabled = !v || stock <= 0;
                    const selected = activeSize === sz;

                    return (
                      <button
                        key={sz}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          setSelectedSize(sz);
                          setQuantity(1);
                        }}
                        className={`relative h-11 rounded-lg border text-sm font-medium transition ${
                          disabled
                            ? 'border-[#E7E2DA] bg-[#EFECE6]/70 text-[#A8A29E] line-through cursor-not-allowed'
                            : selected
                            ? 'border-[#1C1917] bg-[#1C1917] text-[#FAF8F5]'
                            : 'border-[#E7E2DA] bg-white text-[#1C1917] hover:border-[#9A7B56]'
                        }`}
                      >
                        {sz}
                        {disabled && <span className="block text-[9px] no-underline font-normal leading-none">Hết hàng</span>}
                      </button>
                    );
                  })}
                </div>

                {currentVariant && (
                  <p className="mt-2 text-xs text-[#57534E]">
                    {isOutOfStock ? (
                      <span className="text-rose-700 font-medium">Biến thể này hiện tạm hết hàng.</span>
                    ) : maxStock === 1 ? (
                      <span className="text-amber-700 font-medium">Chỉ còn đúng 1 sản phẩm cuối cùng.</span>
                    ) : (
                      <span>Còn {maxStock} sản phẩm khả dụng ({currentVariant.sku})</span>
                    )}
                  </p>
                )}
              </div>

              {/* Quantity */}
              {!isOutOfStock && (
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#1C1917]">Số lượng</span>
                  <div className="inline-flex items-center rounded-lg border border-[#E7E2DA] bg-white">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="h-10 w-10 flex items-center justify-center text-[#1C1917] hover:bg-[#FAF8F5]"
                      aria-label="Giảm số lượng"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-10 text-center text-sm font-medium">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                      className="h-10 w-10 flex items-center justify-center text-[#1C1917] hover:bg-[#FAF8F5]"
                      aria-label="Tăng số lượng"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={handleAdd}
              className="w-full h-12 rounded-xl bg-[#1C1917] text-[#FAF8F5] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#9A7B56] transition disabled:bg-[#D6D3D1] disabled:text-[#78716C] disabled:cursor-not-allowed"
            >
              <ShoppingBag className="w-4 h-4" />
              {isOutOfStock ? 'Tạm hết hàng' : 'Thêm vào giỏ hàng'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
