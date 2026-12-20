export interface StoreSettings {
  store_name: string;
  bank_name: string;
  bank_bin: string;
  bank_account_no: string;
  bank_account_name: string;
  is_demo_bank: boolean;
  shipping_fee_vnd: number;
  free_shipping_threshold_vnd: number;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  sort_order: number;
}

export interface SizeChartRow {
  size: 'S' | 'M' | 'L';
  height_range: string;
  weight_range: string;
  bust_range: string;
  waist_range: string;
  hip_range: string;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  sku: string;
  color_name: string;
  color_hex: string;
  size: 'S' | 'M' | 'L';
  price_override_vnd: number | null;
  available_stock: number;
  physical_stock?: number;
  reserved_stock?: number;
  is_active: boolean;
}

export interface ProductImage {
  id: string;
  product_id: string;
  color_name: string | null;
  image_url: string;
  is_primary: boolean;
  sort_order: number;
}

export interface Product {
  id: string;
  category_id: string;
  code: string;
  slug: string;
  name: string;
  material_desc: string;
  description: string;
  price_vnd: number;
  status: 'active' | 'hidden' | 'discontinued';
  variants: ProductVariant[];
  images: ProductImage[];
}

export interface CartItem {
  variant_id: string;
  product_id: string;
  product_name: string;
  color_name: string;
  size: 'S' | 'M' | 'L';
  unit_price_vnd: number;
  quantity: number;
  max_stock: number;
  image_url: string;
}

export interface VietQrInfo {
  bank_name: string;
  bank_bin: string;
  account_no: string;
  account_name: string;
  is_demo_bank: boolean;
  amount_vnd: number;
  transfer_content: string;
  qr_url: string;
}

export interface StaffProfile {
  user_id: string;
  email: string;
  full_name: string;
  role: 'owner' | 'packer';
  is_active: boolean;
}

const AUTH_STORAGE_KEY = 'linh_studio_admin_token';

export function getAuthToken(): string {
  return sessionStorage.getItem(AUTH_STORAGE_KEY) || '';
}

export function setAuthToken(token: string) {
  if (token) sessionStorage.setItem(AUTH_STORAGE_KEY, token);
  else sessionStorage.removeItem(AUTH_STORAGE_KEY);
}

export async function apiRequest<T>(path: string, options: RequestInit = {}, auth = false): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth) {
    const token = getAuthToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(String((data as { error?: string }).error || 'Đã có lỗi xảy ra.')) as Error & {
      code?: string;
      status?: number;
      payload?: Record<string, unknown>;
    };
    err.code = (data as { code?: string }).code;
    err.status = res.status;
    err.payload = data as Record<string, unknown>;
    throw err;
  }
  return data as T;
}

// Client-side browser image compression (< 180KB target) before uploading to Supabase Storage
export async function compressImageOnBrowser(file: File, maxWidth = 1000, quality = 0.8): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / bitmap.width);
  const targetW = Math.round(bitmap.width * scale);
  const targetH = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ nén ảnh.');
  ctx.drawImage(bitmap, 0, 0, targetW, targetH);

  const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
  if (!blob) throw new Error('Không thể nén ảnh.');
  return new File([blob], `product-${Date.now()}.webp`, { type: 'image/webp' });
}

export function generateIdempotencyKey(): string {
  const arr = new Uint8Array(12);
  crypto.getRandomValues(arr);
  return 'ord-' + Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}
