# BÁO CÁO TỰ KIỂM ĐỊNH THỰC NGHIỆM BƯỚC 2 — LINH STUDIO

## 1. Thông tin chung & Môi trường kiểm thử

- **Dự án:** Website thương mại điện tử thời trang nữ **LINH STUDIO** (`real01-fashion-store`)
- **Ngày kiểm thử & phát hành:** 20/12/2026 (giờ Việt Nam, `Asia/Ho_Chi_Minh`)
- **Phiên bản phát hành đã triển khai đồng bộ:**
  - Commit mã nguồn ứng dụng & migration: `3a60d6d175ff17b9071843878d344b8176c8f2f3` (tích hợp `fix/qa-01-hold-expiry` @ `a05792c` + `feature/linh-studio-visual-upgrade` @ `6b1d125`)
  - Cloudflare Worker Version ID: `d77283e5-5166-422b-885b-bee259825153` (Cron Trigger `*/5 * * * *`, 13/13 ảnh `.webp` hoạt động)
  - Supabase Production: `fdojlngarziihzmzpkti` (đã áp dụng đầy đủ `0001` → `0006_fix_qa01_hold_expiry.sql`, 21 RLS policies, 4 danh mục, 12 sản phẩm, 72 biến thể)
- **Môi trường Production đã triển khai:**
  - Website cửa hàng: `https://linh-studio.auraclinic-buiyen06.workers.dev/`
  - Trang quản trị: `https://linh-studio.auraclinic-buiyen06.workers.dev/admin`
  - Cơ sở dữ liệu: Supabase Free (Project `fdojlngarziihzmzpkti` thuộc Organization `LINH STUDIO`, PostgreSQL 17, tách biệt hoàn toàn với dự án AuraClinic)
  - Hạ tầng Worker: Cloudflare Workers Free (`linh-studio`, Cron Trigger `*/5 * * * *`)
- **Ghi chú về tên miền `*.workers.dev`:** Cloudflare Workers chỉ cấp 1 subdomain `*.workers.dev` dùng chung cho toàn tài khoản (`auraclinic-buiyen06.workers.dev`). Để không làm hỏng các dự án cũ (AuraClinic / Phase 5) và không phát sinh chi phí mua tên miền riêng, dự án giữ nguyên đường dẫn `linh-studio.auraclinic-buiyen06.workers.dev`.
- **Bộ kiểm thử thực thi:** `node tests/api.test.mjs` (gọi trực tiếp API production & Supabase thật) + kiểm thử trình duyệt thật ở khung nhìn di động `390×844`.
- **Bảo mật dữ liệu kiểm thử:** Toàn bộ giao dịch dùng dữ liệu mẫu tổng hợp, không chuyển khoản thật, không lưu mật khẩu hay khóa bí mật trong tài liệu này.

---

## 2. Kết quả 6 kịch bản bắt buộc của Mentor

| Mã | Kịch bản kiểm thử | Dữ liệu đầu vào | Kết quả mong đợi | Kết quả thực tế & Bằng chứng | Trạng thái |
|---|---|---|---|---|---|
| **M1** | 2 yêu cầu đặt đồng thời biến thể tồn khả dụng = 1 | Gửi song song (`Promise.all`) 2 yêu cầu `POST /api/orders` cho biến thể `LS-VD01-DEN-M` (Đầm Midi Lụa Cổ Vuông — Đen, Size M, `available_stock = 1`) | Chỉ 1 đơn thành công (`201`), 1 đơn báo hết hàng (`409 OUT_OF_STOCK`), `available_stock = 0`, không âm kho | `success=1, out_of_stock=1, available_after=0` (đã xác minh trực tiếp bằng truy vấn bảng `product_variants`) | **PASS** |
| **M2** | Đặt trùng cùng `idempotency_key` & từ chối dùng lại khóa cho payload khác | Gửi 2 lần liên tiếp cùng `idempotency_key` + cùng payload (`LS-CV01-DEN-S`), sau đó gửi lần 3 cùng khóa nhưng đổi tên khách | Lần 1 `201`, lần 2 `200` trả đúng `order_id` cũ (`idempotent_replay=true`), lần 3 bị chặn `409 IDEMPOTENCY_CONFLICT` | `first=201, replay=200(sameId=true), conflict=409` | **PASS** |
| **M3** | Nhân viên đóng gói gọi thẳng API doanh thu, khách hàng, đơn quản trị & Supabase REST trực tiếp | Dùng JWT thật của tài khoản `packer.sandbox@linhstudio.vn` gọi `/api/admin/reports`, `/api/admin/customers`, `/api/admin/orders`, gọi thẳng Supabase `/rest/v1/orders`, `/rest/v1/customers` và `/api/packer/orders` | Mọi endpoint quản trị trả `403`; Supabase REST trực tiếp trả `0` dòng (RLS chặn); `/api/packer/orders` không chứa bất kỳ cột giá/tiền nào | `reports=403, customers=403, adminOrders=403, directOrdersRows=0, directCustRows=0, leaksPrice=false` | **PASS** |
| **M4** | Đơn VietQR bỏ dở hết hạn tự hoàn kho & hoàn lượt mã giảm giá đúng 1 lần | Tạo đơn VietQR có mã `CHAOQUYKHACH` cho `LS-VD01-DEN-S`, lùi `hold_expires_at` về quá khứ 1 phút, kích hoạt tác vụ giải phóng 2 lần liên tiếp | Đơn chuyển `cancelled`, `stock_released=true`, `coupon_restored=true`, lượt dùng mã quay về số cũ, lần chạy thứ 2 trả `released_orders=0` | `status=cancelled, couponBefore=0/after=0, rel1=1, rel2=0`, tồn đang giữ quay về nguyên trạng | **PASS** |
| **M5** | Kiểm tra hiển thị đa màn hình: Mobile `390×844`, Tablet `768×1024`, Desktop `1440×900` (Cửa hàng `/` + `/admin` Chủ shop & Nhân viên) | Mở trình duyệt thật ở cả 3 kích thước, kiểm tra tràn ngang, Hero Lookbook, 4 danh mục hình ảnh, 12 sản phẩm, 17 ảnh, Bảng Size, 4 thẻ KPI dữ liệu thật, tìm kiếm đơn, ảnh thu nhỏ sản phẩm, và tài khoản Nhân viên đóng gói | 0 lỗi console, 0 ảnh vỡ, 0 tràn ngang trên cả 3 kích thước; Nhân viên đóng gói không thấy giá/doanh thu | `console_errors=0`, `17/17` ảnh (Hero + 4 danh mục + 12 sản phẩm) tải sạch, `0px` tràn ngang trên Mobile `390×844`, Tablet `768×1024` (lưới 3 cột) và Desktop `1440×900` (lưới 4 cột); 4 KPI dữ liệu thật & tìm kiếm đơn hoạt động; Nhân viên đóng gói 0 giá/doanh thu | **PASS** |
| **M6** | Thông báo Telegram bắn thật sang 2 kênh (Chủ shop vs Nhân viên ẩn giá, che SĐT) | Tạo đơn VietQR mẫu `DH2612200015` (420.000đ, SĐT mẫu `0901234567`, địa chỉ `Số 99 Đường Minh Họa, Quận Hoàn Kiếm, Hà Nội`) → bấm "Tôi đã chuyển khoản" → Chủ shop duyệt 1 chạm | Cả 2 nhóm Telegram (`LINH STUDIO - Chủ shop` và `LINH STUDIO - Đóng gói`) nhận tin thật (`status=sent`); kênh Nhân viên không có giá tiền, che SĐT `090***4567`, không hiện số nhà chi tiết | **3/3 sự kiện gửi thật thành công qua `@linhstudio_buiyen_bot`:**<br>- `order_created` (`owner`): `status=sent` (`2026-12-20T01:55:07Z`), `HasPrice=True`, `MaskedPhone=True`, `FullPhone=False`, `HouseAddr=False`<br>- `transfer_reported` (`owner`): `status=sent` (`2026-12-20T01:55:09Z`), `HasPrice=True`, `MaskedPhone=True`<br>- `order_confirmed_packing` (`packer`): `status=sent` (`2026-12-20T01:55:12Z`), **`HasPrice=False`**, **`FullPhone=False`**, **`MaskedPhone=True`**, **`HouseAddr=False`** | **PASS** |

### Bằng chứng trích xuất thực tế từ bảng Outbox `telegram_notifications` (đơn `DH2612200015`)

```text
1) Key: DH2612200015:order_created | Channel: owner | Status: sent | Attempts: 1 | SentAt: 2026-12-20T01:55:07.673+00:00
[ĐƠN HÀNG MỚI — LINH STUDIO]
Mã đơn: DH2612200015
Thời gian: 20/12/2026 08:55
Khách: Khách Kiểm Thử Telegram (090***4567)
Khu vực: Quận Hoàn Kiếm, Hà Nội
Sản phẩm:
- Áo Sơ Mi Tơ Lụa Cổ Đức (Kem sữa / M) x1
Thanh toán: Chuyển khoản VietQR (Chưa thanh toán)
Tổng cộng: 420,000đ

2) Key: DH2612200015:transfer_reported | Channel: owner | Status: sent | Attempts: 1 | SentAt: 2026-12-20T01:55:09.47+00:00
[KHÁCH BÁO ĐÃ CHUYỂN KHOẢN — CHỜ ĐỐI SOÁT]
Mã đơn: DH2612200015
Khách: Khách Kiểm Thử Telegram (090***4567)
Số tiền cần đối soát: 420,000đ
Vui lòng kiểm tra biến động số dư ngân hàng rồi duyệt 1 chạm trên /admin.

3) Key: DH2612200015:packer_packing | Channel: packer | Status: sent | Attempts: 1 | SentAt: 2026-12-20T01:55:12.241+00:00
[ĐƠN CẦN ĐÓNG GÓI — ĐÃ DUYỆT]
Mã đơn: DH2612200015
Người nhận: Khách Kiểm Thử Telegram (090***4567)
Khu vực giao: Quận Hoàn Kiếm, Hà Nội
Danh sách đóng gói:
- Áo Sơ Mi Tơ Lụa Cổ Đức | Màu: Kem sữa | Size: M | SL: 1
Ghi chú: Giao giờ hành chính (M6 test)
Vui lòng vào /admin để xem chi tiết giao hàng và chuyển Đang giao hàng sau khi bàn giao.
```

---

## 3. Kết quả kiểm thử nghiệp vụ bổ sung (Nhóm B)

| Mã | Kịch bản kiểm thử | Kết quả thực tế | Trạng thái |
|---|---|---|---|
| **B1** | Mốc phí vận chuyển `498.000đ` (+30.000đ) vs `499.000đ` (0đ) | `498k -> ship=30000`, `499k -> ship=0` | **PASS** |
| **B2** | Mã khách quen `KHACHQUEN10` chặn SĐT mới & chấp nhận SĐT mẫu `0900000001` | `newStatus=400`, `returningStatus=200`, `discount=58000` | **PASS** |
| **B3** | Giỏ hàng nhiều món có 1 món hết hàng (`LS-VD01-KEM-L`, tồn = 0) | `status=409`, `reservedBefore=0, reservedAfter=0` (rollback trọn giỏ) | **PASS** |
| **B4** | Chủ shop kiểm kê tồn vật lý thấp hơn tồn đang giữ | `status=400, code=STOCK_BELOW_RESERVED` | **PASS** |
| **B5** | Thanh toán một phần + Chặn trùng mã giao dịch NH + Chặn hoàn tiền vượt thực nhận | `partial=partial_paid`, `dupRefStatus=409`, `overRefundStatus=400` | **PASS** |
| **B6** | Phát hiện đổi giá lúc đặt + Chặn `/admin` chưa đăng nhập + Chặn tra cứu bằng mã đơn tuần tự | `priceWarn=409(PRICE_CHANGED)`, `unauth=401`, `badLookup=404` | **PASS** |

---

## 4. Những lỗi đã phát hiện trong quá trình triển khai và đã sửa

1. **Lỗi thiếu quyền `GRANT` cho `service_role` và `authenticated` trên PostgreSQL 17:** Khi chạy migration qua Supabase CLI, các bảng mới trong schema `public` chưa tự cấp quyền cho `service_role`/`authenticated`, gây lỗi `42501 permission denied` ở `/api/storefront`. Đã bổ sung [0005_grants.sql](supabase/migrations/0005_grants.sql), áp dụng lên database thật và xác minh `/api/storefront` trả đủ 4 danh mục, 12 sản phẩm, 72 biến thể.
2. **Tinh chỉnh rớt dòng trên thanh tiêu đề Mobile `390×844`:** Khi kiểm thử trình duyệt thật ở `390px`, chữ thương hiệu `LINH STUDIO` ở header cửa hàng và nút `Làm mới` ở header Nhân viên đóng gói bị xuống 2 dòng. Đã bổ sung `whitespace-nowrap` và cân chỉnh khoảng đệm, build & deploy lại sạch sẽ.

3. **Đợt hoàn thiện phát hành `3a60d6d` (QA-01A/B, MAJOR 03 Telegram Retry, BLOCKER 01/02 & Nâng cấp 13 ảnh WebP):**
   - **QA-01A & QA-01B:** Khắc phục triệt để lỗi báo chuyển khoản sau hạn 30 phút bằng `report_bank_transfer_v2` nguyên tử dưới khóa `FOR UPDATE` + `clock_timestamp()` (trả `409 HOLD_EXPIRED`, hoàn tồn/coupon 1 lần, ghi cảnh báo `late_transfer_reported` cả trước và sau Cron/lazy-release) và sửa đồng hồ đếm ngược biên dưới 1 giây (`OrderSuccessView.tsx`).
   - **Transaction đồng thời (PostgreSQL native 19.0, 3 phiên độc lập, `pg_blocking_pids`):** **8/8 PASS** (`PayFull→Cron`, `Cron→PayFull`, `LateReport→Cron`, `Cron→LateReport`, `DoubleLate`, `PartialPay→Cron`, `DoubleCron`, vượt hạn khi chờ khóa).
   - **Telegram Outbox Retry (MAJOR 03):** Tách lỗi gửi với lỗi lưu DB, bổ sung `telegram_message_id` và trạng thái `uncertain` (không tự gửi trùng khi lỗi ghi `sent`/timeout/crash; vẫn tự retry khi Telegram từ chối rõ ràng `429`). **8/8 ca PASS**.
   - **Triển khai Production an toàn (Zero-corruption rollout):** Khóa cổng DB độc lập (`REVOKE EXECUTE` 12 write RPC) → deploy Worker bảo trì (`MAINTENANCE_MODE=1`, xác minh `HTTP 503`) → xác minh drain (`active_non_idle_tx = 0`) → chạy nguyên tử `0006` (`ACCESS EXCLUSIVE`) → xác minh 5 RPC ACL (`service_role=true, anon=false, auth=false`) & 21 RLS policies → mở lại Worker `d77283e5-5166-422b-885b-bee259825153`.
   - **Smoke test & M6 Telegram thật sau phát hành `3a60d6d`:**
     - `GET /api/health` = `true`; `/api/storefront` = `4` danh mục, `12` sản phẩm, `72` biến thể; `hero-lookbook.webp` = `200`, `ls-ao01.webp` = `200`.
     - RBAC: Owner `/api/admin/reports` = `200`, Packer `/api/admin/reports` = `403`, `/api/packer/orders` không lộ trường giá (`PackerLeaksPrice=False`).
     - Đơn mẫu `DH2612200018` (dữ liệu tổng hợp, không chuyển tiền thật): 3/3 tin Telegram thật `status=sent` (`telegram_message_id` = `24`, `25`, `26`); kênh đóng gói `has_price=false, full_phone=false, has_street=false, masked_phone=true`.
     - Đơn quá hạn mẫu `DH2612200019` (QA-01A live): trả `HTTP 409`, cảnh báo `late_transfer_reported` gửi thật `status=sent` (`telegram_message_id` = `28`).

---

## 5. Giới hạn V1 đã chốt

- Chưa hỗ trợ phân bổ 1 giao dịch ngân hàng gộp cho nhiều đơn.
- Chưa tự động tính ngược lại toàn bộ khuyến mãi khi trả lẻ sản phẩm (Chủ shop nhập số tiền hoàn tay + ghi chú, hệ thống chặn `<= tổng thực nhận`).
- Nhận diện khách quay lại theo SĐT có đơn `Hoàn thành` (không thu phí OTP SMS).
- Telegram Bot API `sendMessage` không hỗ trợ idempotency key phía Telegram; hệ thống giảm gửi trùng bằng trạng thái `uncertain` và kiểm soát thủ công trên `/admin` (không tuyên bố `exactly-once` tuyệt đối).
- Tên miền sử dụng subdomain `auraclinic-buiyen06.workers.dev` hiện có của tài khoản Cloudflare Free để không ảnh hưởng các dự án trước.

---

## 6. Kết luận nghiệm thu hiện tại

**GO — READY TO SUBMIT** (về toàn bộ hệ thống kỹ thuật, mã nguồn GitHub `main`, Cloudflare Worker `d77283e5-5166-422b-885b-bee259825153`, Supabase `0001–0006` và M1–M6 / B1–B6 / 8/8 transaction đồng thời trên production thật). Video demo đã được xử lý che hoàn toàn thông tin cá nhân (`120s`, `1920×1080`) và chờ đính kèm link chia sẻ Google Drive `Training` khi gửi Mentor.
