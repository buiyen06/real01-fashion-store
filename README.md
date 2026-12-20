# LINH STUDIO — Website Thương Mại Điện Tử Thời Trang Nữ

Hệ thống bán hàng thời trang nữ **LINH STUDIO** (Dự án Thực chiến #01 — Bước 2), vận hành trên hạ tầng miễn phí:
- **Cơ sở dữ liệu & Xác thực:** Supabase Free (PostgreSQL + RLS + RPC + Storage + Auth)
- **Website & API & Cron:** Cloudflare Workers Free (Hono + React 19 + Tailwind CSS v4 + Static Assets + Cron Trigger 5 phút)
- **Thông báo tự động:** Telegram Bot API (2 kênh riêng biệt: Chủ shop & Nhân viên đóng gói, mô hình Outbox)

## Cấu trúc thư mục

- `SPEC.md` — Đặc tả nghiệp vụ Bước 1 đã được Mentor & Chị Linh phê duyệt (9.6/10).
- `SELF_AUDIT_STEP2.md` — Báo cáo tự kiểm định thực nghiệm Bước 2 kèm bằng chứng.
- `supabase/migrations/` — Các tệp migration PostgreSQL (`0001` → `0006`: schema 12 nhóm dữ liệu, RLS + RPC đóng gói tách dòng/cột, động cơ giao dịch tồn kho/thanh toán/báo cáo, dữ liệu mẫu 12 sản phẩm / 72 biến thể, phân quyền Postgres 17 và cơ chế xử lý hết hạn giữ hàng VietQR).
- `src/worker/` — API máy chủ Cloudflare Workers (Hono), tích hợp Supabase REST/RPC, VietQR động, Outbox Telegram và Cron Trigger.
- `src/web/` — Giao diện cửa hàng `/` (Mobile-First 390×844), tra cứu đơn bảo mật `/order/:token`, và trang quản trị `/admin` (Chủ shop & Nhân viên đóng gói).
- `public/images/products/` — Bộ 12 ảnh Lookbook mẫu (ghi rõ là ảnh mẫu chờ thay bằng ảnh chụp thật của shop).
- `tests/api.test.mjs` — Bộ kiểm thử tự động các kịch bản sống còn (tranh mua, idempotency, phân quyền RLS, hết hạn VietQR, phí ship 499k, mã khách quen, kiểm kê, chống trùng giao dịch).

## Hướng dẫn triển khai

### 1. Khởi tạo Supabase
1. Chạy lần lượt các tệp trong `supabase/migrations/` (`0001` → `0006`) trên dự án Supabase.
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

### 4. Hướng dẫn chuẩn bị môi trường kiểm thử & Xác minh hệ thống

#### a) Biến môi trường cần thiết cho bộ kiểm thử E2E (`tests/api.test.mjs`)
Sử dụng dự án/môi trường thử nghiệm (không dùng dữ liệu thật của khách hàng và không commit giá trị thật vào Git):

```powershell
$env:BASE_URL = "https://<ten-worker>.workers.dev"
$env:SUPABASE_URL = "https://<project-ref>.supabase.co"
$env:SUPABASE_ANON_KEY = "<supabase-anon-key>"
$env:SUPABASE_SERVICE_ROLE_KEY = "<supabase-service-role-key>"
$env:OWNER_EMAIL = "<sandbox-owner-email>"
$env:OWNER_PASSWORD = "<sandbox-owner-password>"
$env:PACKER_EMAIL = "<sandbox-packer-email>"
$env:PACKER_PASSWORD = "<sandbox-packer-password>"

node tests/api.test.mjs
```

#### b) Danh mục xác minh bắt buộc (M1–M6)
1. **M1 (Tranh mua chiếc cuối):** 2 yêu cầu đồng thời vào biến thể `LS-VD01-DEN-M` (`available_stock = 1`) → chỉ 1 đơn `201`, 1 đơn `409 OUT_OF_STOCK`, `available_stock = 0`.
2. **M2 (Chống tạo đơn trùng):** Gửi lặp cùng `idempotency_key` + cùng payload → trả đúng 1 `order_id`; dùng lại khóa với payload khác → bị chặn `409 IDEMPOTENCY_CONFLICT`.
3. **M3 (Phân quyền Nhân viên đóng gói):** Gọi `/api/admin/*` bằng JWT nhân viên → `403`; gọi thẳng Supabase REST `/rest/v1/orders` & `customers` → `0` dòng; `/api/packer/orders` không chứa trường giá/tổng tiền.
4. **M4 (Hết hạn VietQR 30 phút & QA-01):** Đơn quá hạn chưa báo chuyển khoản bị tự giải phóng tồn kho & hoàn lượt mã đúng 1 lần; báo chuyển khoản sau hạn bị từ chối gia hạn 24 giờ, giải phóng hàng và tạo cảnh báo muộn cho Chủ shop.
5. **M5 (Hiển thị Mobile `390×844`):** Kiểm tra 0 tràn ngang, 0 lỗi console, ảnh tải đủ trên `/` và `/admin`.
6. **M6 (Telegram thật 2 kênh):** Xác minh bảng `telegram_notifications` có `status = 'sent'` cho `owner` (đơn mới, báo chuyển khoản) và `packer` (đơn đã duyệt đóng gói, không lộ giá và che SĐT `090***1234`).

#### c) Kiểm thử PostgreSQL cách ly (không chạm production)
Mọi kiểm thử SQL trực tiếp (transaction, khóa `FOR UPDATE`, hết hạn giữ hàng, báo cáo tài chính) cần chạy trên một cụm PostgreSQL cục bộ/tạm (ví dụ PGlite in-memory hoặc Docker `postgres:16` không nối mạng) kèm `BEGIN; ... ROLLBACK;`. Tuyệt đối không chạy script kiểm thử phá hủy dữ liệu lên database production.
