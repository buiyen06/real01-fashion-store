# LINH STUDIO — Website Thương Mại Điện Tử Thời Trang Nữ

Hệ thống bán hàng thời trang nữ **LINH STUDIO** (Dự án Thực chiến #01 — Bước 2), vận hành trên hạ tầng miễn phí:
- **Cơ sở dữ liệu & Xác thực:** Supabase Free (PostgreSQL + RLS + RPC + Storage + Auth)
- **Website & API & Cron:** Cloudflare Workers Free (Hono + React 19 + Tailwind CSS v4 + Static Assets + Cron Trigger 5 phút)
- **Thông báo tự động:** Telegram Bot API (2 kênh riêng biệt: Chủ shop & Nhân viên đóng gói, mô hình Outbox)

## Cấu trúc thư mục

- `SPEC.md` — Đặc tả nghiệp vụ Bước 1 đã được Mentor & Chị Linh phê duyệt (9.6/10).
- `SELF_AUDIT_STEP2.md` — Báo cáo tự kiểm định thực nghiệm Bước 2 kèm bằng chứng.
- `supabase/migrations/` — 4 tệp migration PostgreSQL (schema 12 nhóm dữ liệu, RLS + RPC đóng gói tách dòng/cột, động cơ giao dịch tồn kho/thanh toán/báo cáo, và dữ liệu mẫu 12 sản phẩm / 72 biến thể).
- `src/worker/` — API máy chủ Cloudflare Workers (Hono), tích hợp Supabase REST/RPC, VietQR động, Outbox Telegram và Cron Trigger.
- `src/web/` — Giao diện cửa hàng `/` (Mobile-First 390×844), tra cứu đơn bảo mật `/order/:token`, và trang quản trị `/admin` (Chủ shop & Nhân viên đóng gói).
- `public/images/products/` — Bộ 12 ảnh Lookbook mẫu (ghi rõ là ảnh mẫu chờ thay bằng ảnh chụp thật của shop).
- `tests/api.test.mjs` — Bộ kiểm thử tự động các kịch bản sống còn (tranh mua, idempotency, phân quyền RLS, hết hạn VietQR, phí ship 499k, mã khách quen, kiểm kê, chống trùng giao dịch).

## Hướng dẫn triển khai

### 1. Khởi tạo Supabase
1. Chạy lần lượt các tệp trong `supabase/migrations/` (`0001` → `0004`) trên dự án Supabase.
2. Tạo Storage bucket công khai tên `product-images` để lưu ảnh sản phẩm tải lên từ `/admin`.
3. Tạo 2 tài khoản Supabase Auth (`owner` và `packer`) và thêm bản ghi tương ứng vào bảng `staff_profiles`.

### 2. Cấu hình Cloudflare Workers Secrets
Tuyệt đối **không** commit khóa bí mật vào GitHub. Cấu hình bằng lệnh `wrangler secret put`:

```bash
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_ANON_KEY
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_OWNER_CHAT_ID
npx wrangler secret put TELEGRAM_PACKER_CHAT_ID
```

### 3. Build và Deploy

```bash
npm install
npm run typecheck
npm run deploy
```

### 4. Chạy bộ kiểm thử tự động

```bash
node tests/api.test.mjs
```
