# ĐẶC TẢ NGHIỆP VỤ VÀ THIẾT KẾ GIẢI PHÁP — WEBSITE BÁN HÀNG SHOP THỜI TRANG NỮ (CHỊ LINH)

Phiên bản tài liệu: 1.1 (Bản trình duyệt Bước 1 — Đã kiểm định độc lập, chờ khách hàng xác nhận)
Trạng thái: Chưa triển khai mã nguồn, cơ sở dữ liệu và hạ tầng

---

## 1. Tổng quan dự án và phạm vi

### 1.1. Mục tiêu dự án

Xây dựng website bán hàng thời trang nữ tối ưu cho người mua trên điện thoại, giúp khách hàng xem bộ sưu tập ảnh (Lookbook), chọn kích cỡ và màu sắc, đặt hàng nhanh trên một trang duy nhất mà không cần tạo tài khoản. Đồng thời, hệ thống giúp chị Linh (chủ shop) tự quản lý mẫu mã, tồn kho theo từng kích cỡ và màu sắc, kiểm soát thanh toán chuyển khoản chính xác, theo dõi doanh thu thực ngay trên điện thoại và gửi thông báo tự động về Telegram cho bộ phận đóng gói với chi phí duy trì 0 đồng/tháng trong giai đoạn đầu.

### 1.2. Phân tách rõ nguồn yêu cầu

Để tránh nhầm lẫn giữa những nội dung khách hàng đã chốt và những nội dung đội ngũ kỹ thuật đang đề xuất, toàn bộ yêu cầu được phân tách thành 4 nhóm:

**a) Yêu cầu chị Linh đã trực tiếp đưa ra**
- Bán thử khoảng 10–15 mẫu quần áo thời trang nữ ban đầu.
- Khách vào bằng điện thoại xem ảnh Lookbook đẹp, chọn kích cỡ (S/M/L) và màu sắc, đặt hàng ngay trên một trang mà không cần đăng nhập rườm rà.
- Khắc phục tình trạng bán lố khi sản phẩm chỉ còn đúng 1 chiếc (ví dụ: 1 chiếc váy đen size M) nhưng hai khách bấm mua cùng lúc.
- Khắc phục tình trạng khách chuyển khoản gõ nhầm số tiền hoặc quên ghi mã đơn hàng khiến việc đối soát kế toán mất nhiều thời gian.
- Hỗ trợ chạy mã giảm giá cho khách hàng quen.
- Chủ shop tự dùng điện thoại để thêm mẫu mới, chỉnh tồn kho theo từng kích cỡ/màu sắc và cập nhật trạng thái đơn hàng.
- Có đơn hàng mới báo ngay về Telegram cho nhân viên đóng hàng.
- Tối ưu chi phí duy trì hằng tháng ở mức thấp nhất.

**b) Yêu cầu bắt buộc theo phạm vi dự án**
- **Bước 1 (giai đoạn hiện tại):** Hoàn thiện và chốt tài liệu đặc tả `SPEC.md` trước khi viết mã nguồn hay khởi tạo cơ sở dữ liệu thật.
- **Bước 2 (chỉ mở sau khi chị Linh duyệt `SPEC.md`):** Triển khai website bán hàng chuẩn màn hình điện thoại `390×844`, trang quản trị có đăng nhập xác thực và phân quyền rõ ràng, tích hợp mã chuyển khoản VietQR động, báo cáo doanh thu và thông báo Telegram trên hạ tầng miễn phí (Supabase Free, Cloudflare Workers Free, Telegram Bot API Free, GitHub Free).

**c) Nghiệp vụ chưa được chị Linh xác nhận**
- Thời điểm giữ/trừ tồn kho, cơ chế giữ đơn chuyển khoản khi khách đặt vào ban đêm và điều kiện hoàn tồn kho.
- Cách xử lý khi khách chuyển khoản thiếu tiền, thừa tiền, sai nội dung hoặc chuyển tiền sau khi đơn đã hết hạn; thông tin tài khoản ngân hàng nhận tiền.
- Quy tắc chi tiết cho mã giảm giá (loại giảm, đơn tối thiểu, cách nhận diện khách quay lại khi không có tài khoản, hoàn lượt dùng khi hủy đơn).
- Bộ trạng thái đơn hàng chi tiết và ranh giới thao tác cụ thể của nhân viên đóng gói.
- Chính sách phí vận chuyển, điều kiện hủy đơn, từ chối nhận hàng thu hộ (COD), đổi kích cỡ/màu sắc, trả hàng một phần/toàn phần và hoàn tiền.
- Cấu hình kênh nhận thông báo Telegram và mức độ che giấu số điện thoại, địa chỉ, giá tiền trong tin nhắn.
- Phong cách nhận diện thương hiệu, nguồn ảnh sản phẩm thật, cơ cấu danh mục, bảng thông số kích cỡ chuẩn của shop và thông tin bắt buộc khi đặt hàng.

Toàn bộ các nội dung ở nhóm (c) được trình bày thành 7 câu hỏi ở Mục 2 để chị Linh xem xét và chốt phương án.

**d) Phương án do đội ngũ kỹ thuật đề xuất (chưa mặc định đã được duyệt)**
- Giữ tồn kho ngay khi tạo đơn thành công kèm cơ chế tự giải phóng tồn kho cho đơn chuyển khoản bỏ dở, đồng thời có nút "Tôi đã chuyển khoản" để không hủy nhầm đơn khách chuyển tiền vào ban đêm.
- Dùng mã VietQR động điền sẵn số tiền và mã đơn hàng, nhưng tách bạch hoàn toàn giữa việc "tạo mã chuyển khoản" và "xác nhận đã nhận tiền".
- Tách riêng "Trạng thái xử lý đơn hàng" và "Trạng thái thanh toán" trong hệ thống, đi kèm nút thao tác gộp 1 chạm trên điện thoại để chủ shop thao tác nhanh mà không bị nhầm giữa COD và chuyển khoản.
- Áp dụng bảo mật nhiều lớp (đăng nhập xác thực, kiểm soát quyền tại máy chủ và tại cơ sở dữ liệu) kết hợp tính lại toàn bộ giá trị đơn hàng ở phía máy chủ.
- Lưu đơn hàng thành công trước rồi mới gửi thông báo Telegram độc lập, có nhật ký và chống gửi trùng.

### 1.3. Ranh giới phạm vi

- **Trong phạm vi Bước 1:** Phân tích nghiệp vụ, chốt 7 quyết định với chủ shop, mô tả luồng vận hành, đặc tả các nhóm dữ liệu, quy tắc báo cáo doanh thu, thiết kế phân quyền và bảo mật, phân tích 25 tình huống rủi ro thực tế và phương án hạ tầng miễn phí.
- **Ngoài phạm vi (chưa thực hiện trừ khi chị Linh yêu cầu bổ sung ở giai đoạn sau):** Tạo tài khoản khách hàng đăng nhập, tích hợp cổng thanh toán thẻ/ví điện tử có phí giao dịch, kết nối tự động với hãng vận chuyển để tạo vận đơn, kết nối tự động đọc sao kê ngân hàng để tự xác nhận chuyển khoản, quản lý nhiều chi nhánh hoặc xuất hóa đơn điện tử.

---

## 2. Bảy câu hỏi xác nhận nghiệp vụ gửi chị Linh

Mỗi câu hỏi dưới đây đều đi kèm một phương án khuyến nghị phù hợp với shop thời trang vận hành tinh gọn. Chị Linh chỉ cần chọn **Đồng ý** hoặc ghi chú **Sửa nhẹ** theo thói quen bán hàng thực tế của shop.

### Câu 1. Quản lý tồn kho theo từng kích cỡ và màu sắc

**Vấn đề cần làm rõ:**
- Hệ thống nên giữ (trừ) tồn kho vào thời điểm nào: ngay khi khách bấm đặt hàng thành công, khi shop xác nhận đơn, hay khi khách đã thanh toán?
- Nếu hai khách cùng bấm mua chiếc váy đen size M cuối cùng trong cùng một giây thì xử lý thế nào?
- Khi hủy đơn, đơn chuyển khoản quá hạn (kể cả trường hợp khách đặt và chuyển tiền vào ban đêm) hoặc khách trả lại hàng thì khi nào được cộng lại vào tồn kho?

**Phương án khuyến nghị:**
- **Thời điểm giữ tồn kho:** Trừ (giữ) tồn kho ngay tại thời điểm đơn hàng được tạo thành công.
- **Thời hạn giữ hàng với đơn chuyển khoản (tránh hủy nhầm đơn chuyển tiền ban đêm):**
  - Nếu khách tạo đơn VietQR nhưng **chưa bấm nút "Tôi đã chuyển khoản"** trên màn hình thanh toán (bỏ dở giỏ hàng): hệ thống giữ hàng trong **30 phút**. Quá 30 phút sẽ tự động hủy đơn và hoàn tồn kho để khách khác mua.
  - Nếu khách đã quét mã và **bấm nút "Tôi đã chuyển khoản"**: trạng thái thanh toán chuyển sang `Chờ đối soát` và thời hạn giữ hàng được nới lên **24 giờ** để chị Linh yên tâm đối soát vào sáng hôm sau mà không lo hệ thống tự hủy đơn khách đã trả tiền. Để tránh lạm dụng, mỗi số điện thoại chỉ được giữ tối đa 2 đơn đang chờ đối soát cùng lúc.
- **Hai khách mua chiếc cuối cùng đồng thời:** Hệ thống xử lý khóa tạm tuần tự ngay tại cơ sở dữ liệu; chỉ 1 khách đặt hàng thành công, khách còn lại nhận thông báo ngay trên màn hình rằng màu/size này vừa hết hàng. Tồn kho không bao giờ bị âm.
- **Điều kiện hoàn tồn kho:**
  - Hủy đơn trước khi xuất kho hoặc đơn chuyển khoản quá hạn thanh toán: tự động hoàn tồn kho đúng 1 lần.
  - Khách từ chối nhận hàng COD hoặc trả hàng sau khi đã giao đi: **không tự động cộng lại tồn kho**. Chủ shop chỉ cộng lại tồn kho sau khi nhận lại hàng thực tế và kiểm tra sản phẩm còn nguyên vẹn, đủ điều kiện bán tiếp.

**Lý do lựa chọn phương án:**
- Trừ kho ngay khi tạo đơn giúp chấm dứt triệt để tình trạng bán lố khi còn 1 sản phẩm.
- Tách rõ 30 phút cho đơn bỏ dở và 24 giờ cho đơn khách đã báo chuyển khoản vừa ngăn tình trạng giam hàng, vừa bảo vệ đơn hàng khách chuyển tiền vào ban đêm khi chủ shop chưa kịp đối soát.
- Không tự cộng kho với hàng hoàn giúp tránh bán nhầm sản phẩm bị rách, bẩn hoặc thất lạc trên đường vận chuyển.

**Xác nhận của chị Linh:**
- `[ ]` Đồng ý với phương án khuyến nghị (trừ kho khi tạo đơn, giữ 30 phút nếu chưa báo chuyển khoản, giữ 24 giờ nếu khách đã bấm báo chuyển khoản, chỉ cộng kho hàng trả sau khi kiểm hàng).
- `[ ]` Sửa nhẹ (ghi chú điều chỉnh của chị Linh về thời hạn giữ hàng: ........................................).

---

### Câu 2. Thanh toán và đối soát chuyển khoản

**Vấn đề cần làm rõ:**
- Shop áp dụng hai hình thức thanh toán là COD (trả tiền khi nhận hàng) và chuyển khoản VietQR động đúng không?
- Khi khách chuyển thiếu tiền, chuyển thừa tiền, chuyển sai nội dung (quên mã đơn) hoặc chuyển khoản sau khi đơn đã hết hạn thì shop muốn xử lý theo quy trình nào?
- Ai là người có quyền xác nhận thanh toán và hoàn tiền?

**Phương án khuyến nghị:**
- **Hỗ trợ 2 hình thức:** Thanh toán khi nhận hàng (COD) và Chuyển khoản qua mã VietQR động.
- **Cơ chế VietQR động:** Ngay khi đơn hàng được tạo, hệ thống hiển thị mã QR đã điền sẵn số tài khoản nhận tiền của shop, **chính xác số tiền cần thanh toán** và **mã đơn hàng duy nhất** (ví dụ `DH261219001`). Khách chỉ cần quét mã trên ứng dụng ngân hàng, giảm tối đa việc gõ nhầm số tiền hay quên mã đơn.
- **Nguyên tắc đối soát an toàn:** Việc hệ thống tạo mã VietQR hoặc khách bấm "Tôi đã chuyển khoản" **không đồng nghĩa với việc đã nhận được tiền**. Hệ thống không tự động xác nhận thanh toán khi chưa có nguồn dữ liệu ngân hàng đáng tin cậy. Chỉ **chủ shop** sau khi kiểm tra biến động số dư ngân hàng mới bấm xác nhận đã nhận tiền trên trang quản trị.
- **Quy trình xử lý các tình huống chuyển khoản lệch:**
  - *Chuyển thiếu tiền:* Chủ shop ghi nhận đúng số tiền thực nhận (đơn chuyển sang `Thanh toán một phần`), liên hệ khách chuyển bổ sung phần thiếu; nếu khách không muốn mua nữa thì hủy đơn và hoàn lại đúng số tiền đã nhận.
  - *Chuyển thừa tiền:* Chủ shop xác nhận thanh toán đủ cho đơn hàng, đồng thời ghi nhận riêng khoản chênh lệch thừa để chuyển hoàn lại cho khách (khoản hoàn tiền chuyển thừa này tách riêng, không làm giảm doanh thu đơn hàng).
  - *Chuyển sai nội dung:* Chủ shop đối chiếu theo số tiền, thời gian chuyển khoản và ảnh biên lai khách gửi, sau đó gán xác nhận thủ công vào đúng đơn hàng kèm ghi chú đối soát.
  - *Chuyển tiền sau khi đơn đã hết hạn và bị hủy:* Hệ thống giữ nguyên trạng thái đã hủy của đơn cũ để không làm sai lịch sử tồn kho. Chủ shop kiểm tra tồn kho: nếu còn đúng mẫu/size/màu thì tạo **đơn hàng mới** có ghi chú liên kết mã đơn cũ và gán khoản tiền đã nhận; nếu đã hết hàng thì liên hệ hoàn tiền 100% cho khách.
- **Quy trình hoàn tiền:** Chỉ chủ shop thực hiện và ghi nhận rõ loại hoàn tiền (hoàn do hủy/trả hàng hay hoàn tiền chuyển thừa), số tiền hoàn, ngày hoàn và ghi chú giao dịch.

**Lý do lựa chọn phương án:**
- VietQR động giải quyết trực tiếp nỗi đau khách gõ sai tiền hoặc quên ghi mã đơn mà không tốn phí giao dịch trung gian.
- Yêu cầu chủ shop đối soát thực nhận trước khi xác nhận giúp tránh hoàn toàn rủi ro gian lận ảnh chụp chuyển khoản giả.
- Không mở lại đơn đã hủy mà tạo đơn mới khi khách chuyển muộn giúp đảm bảo sổ tồn kho và sổ kế toán luôn minh bạch, không bao giờ trừ kho hay hoàn kho bị lệch.

**Xác nhận của chị Linh:**
- `[ ]` Đồng ý với phương án khuyến nghị (và sẽ cung cấp tên ngân hàng, số tài khoản, tên chủ tài khoản nhận tiền trước Bước 2).
- `[ ]` Sửa nhẹ (ghi chú điều chỉnh của chị Linh: ........................................).

---

### Câu 3. Mã giảm giá cho khách hàng quay lại

**Vấn đề cần làm rõ:**
- Shop cần những loại mã giảm giá nào (giảm theo phần trăm hay số tiền cố định)?
- Có áp dụng giá trị đơn hàng tối thiểu, thời hạn sử dụng và giới hạn số lần dùng không?
- Vì web không yêu cầu khách đăng ký tài khoản, shop muốn nhận diện "khách hàng quay lại" bằng cách nào?
- Có cho phép dùng nhiều mã trên cùng một đơn hàng không? Nếu đơn bị hủy thì lượt dùng mã có được hoàn lại không?

**Phương án khuyến nghị:**
- **Loại mã giảm giá:** Hỗ trợ cả 2 hình thức: giảm theo **phần trăm (%)** (có mức giảm tối đa, ví dụ giảm 10% tối đa 50.000đ) và giảm theo **số tiền cố định** (ví dụ giảm 30.000đ).
- **Điều kiện áp dụng:** Chủ shop tự cài đặt cho từng mã: giá trị đơn hàng tối thiểu (tính trên tiền hàng, chưa tính phí vận chuyển), ngày bắt đầu – ngày kết thúc, tổng số lượt dùng tối đa của toàn chiến dịch và số lượt dùng tối đa cho mỗi khách hàng (mặc định 1 lượt/khách).
- **Nhận diện khách hàng quay lại (không cần tài khoản):** Nhận diện dựa trên **số điện thoại đặt hàng** đã chuẩn hóa. Mã dành riêng cho khách quay lại chỉ áp dụng được khi số điện thoại đó đã có ít nhất **1 đơn hàng ở trạng thái "Hoàn thành"** trước đó trong hệ thống. (Chủ shop vẫn có thể tạo mã công khai cho mọi khách khi chạy chương trình chung).
- **Không cộng dồn mã:** Mỗi đơn hàng chỉ được áp dụng tối đa **1 mã giảm giá**.
- **Hoàn mã khi hủy đơn:** Nếu đơn hàng bị hủy trước khi giao (hoặc hết hạn thanh toán) và mã vẫn còn hạn chương trình, hệ thống tự động hoàn lại đúng 1 lượt sử dụng mã trong cùng thao tác hủy đơn (chống hoàn trùng 2 lần). Nếu đơn đã hoàn thành rồi mới trả toàn bộ hàng thì không tự động cấp lại mã và trừ lại số đơn hoàn thành của số điện thoại đó.
- **Chống lạm dụng và chống vượt giới hạn:** Chuẩn hóa số điện thoại (`+84` và `0` quy về cùng một chuẩn) để tránh đổi cách gõ nhằm dùng lại mã; khóa tạm tuần tự lượt sử dụng mã ngay trong giao dịch tạo đơn tại cơ sở dữ liệu để nhiều khách bấm cùng lúc không thể vượt giới hạn; khi mã không áp dụng được, hệ thống chỉ báo chung *"Mã giảm giá không hợp lệ hoặc chưa đủ điều kiện áp dụng"* để không lộ danh sách số điện thoại khách cũ của shop.

**Lý do lựa chọn phương án:**
- Nhận diện bằng số điện thoại có đơn đã hoàn thành là cách thực tế nhất khi không bắt khách đăng nhập, đồng thời ngăn khách tạo đơn ảo rồi hủy để lấy quyền khách quen.
- Không cho cộng dồn mã và có mức giảm trần giúp shop kiểm soát chặt biên lợi nhuận.

**Xác nhận của chị Linh:**
- `[ ]` Đồng ý với phương án khuyến nghị.
- `[ ]` Sửa nhẹ (ghi chú điều chỉnh của chị Linh: ........................................).

---

### Câu 4. Quy trình trạng thái đơn hàng và phân quyền

**Vấn đề cần làm rõ:**
- Bộ trạng thái đơn hàng nào vừa phân biệt rõ đơn COD và đơn chuyển khoản, vừa gọn gàng để chị Linh thao tác nhanh trên điện thoại?
- Ranh giới quyền hạn cụ thể giữa Chủ shop và Nhân viên đóng gói là gì?

**Phương án khuyến nghị:**
- **Tách riêng 2 lớp trạng thái trong hệ thống để tránh nhầm lẫn giữa COD và chuyển khoản:**
  1. **Trạng thái xử lý đơn hàng:**
     - `Chờ xác nhận` (đơn mới vào).
     - `Đã xác nhận` (đủ điều kiện đóng gói: đơn COD đã duyệt hoặc đơn VietQR đã nhận đủ tiền).
     - `Đang giao hàng` (nhân viên đã đóng gói và bàn giao vận chuyển).
     - `Hoàn thành` (khách đã nhận hàng và hoàn tất thanh toán).
     - `Đã hủy` (hủy trước khi giao hoặc quá hạn chuyển khoản).
     - `Giao thất bại / Hoàn hàng` (khách từ chối nhận hoặc trả hàng sau khi giao).
  2. **Trạng thái thanh toán:**
     - `Chưa thanh toán`
     - `Chờ đối soát` (khách đã bấm báo chuyển khoản, chờ chủ shop kiểm tra tài khoản)
     - `Thanh toán một phần` (khách chuyển khoản thiếu)
     - `Đã thanh toán`
     - `Chờ hoàn tiền`
     - `Hoàn tiền một phần` (khi trả 1 phần hàng hoặc hoàn chênh lệch)
     - `Đã hoàn tiền` (hoàn toàn bộ tiền đơn)
- **Thao tác gọn 1 chạm trên điện thoại cho chủ shop:** Dù dữ liệu tách làm 2 lớp để chặt chẽ, trên màn hình điện thoại `/admin` chị Linh không phải tự chỉnh thủ công 2 ô rời rạc. Hệ thống cung cấp sẵn các nút thao tác gộp theo đúng ngữ cảnh, ví dụ:
  - Đơn VietQR: bấm **"Đã nhận đủ tiền & Duyệt đóng gói"** → hệ thống tự chuyển đồng thời sang `Đã thanh toán` + `Đã xác nhận`.
  - Đơn COD đang giao: bấm **"Đã thu hộ COD & Hoàn thành"** → hệ thống tự chuyển đồng thời sang `Đã thanh toán` + `Hoàn thành`.
  - Khóa an toàn: không cho phép chuyển đơn sang `Hoàn thành` nếu trạng thái thanh toán chưa phải `Đã thanh toán`; khi hủy đơn đang ở trạng thái `Đã xác nhận`, hệ thống hiện cảnh báo nhắc chủ shop báo nhân viên dừng đóng hàng trước khi xác nhận hủy.
- **Phân quyền rõ ràng:**
  - **Chủ shop:** Toàn quyền quản lý danh mục, sản phẩm, giá bán, tồn kho, mã giảm giá, xác nhận thanh toán, hủy đơn, xử lý đổi trả/hoàn tiền, xem báo cáo doanh thu, xuất file dự phòng (CSV) và quản lý tài khoản nhân viên.
  - **Nhân viên đóng gói:** Chỉ nhìn thấy các đơn ở trạng thái `Đã xác nhận` cần đóng gói (và đơn `Đang giao hàng` vừa bàn giao gần đây nhưng đã che số điện thoại và địa chỉ chi tiết), kèm thông tin phục vụ soạn hàng (mã đơn, mẫu, màu, size, số lượng, ghi chú đóng gói và thông tin người nhận để dán phiếu giao). Chỉ được phép cập nhật từ `Đã xác nhận` sang `Đang giao hàng`. **Tuyệt đối không được** xem danh sách khách hàng, không xem lịch sử đơn cũ, không xem báo cáo doanh thu, không sửa giá bán, không xác nhận thanh toán, không tạo/sửa mã giảm giá và không được xóa đơn hàng.

**Lý do lựa chọn phương án:**
- Vừa giữ dữ liệu kế toán chuẩn xác (nhân viên không đóng nhầm đơn chuyển khoản chưa trả tiền, kế toán không tính nhầm đơn COD chưa thu tiền), vừa giúp chị Linh thao tác chỉ bằng 1 chạm trên điện thoại.
- Giới hạn chặt phạm vi đơn nhân viên được xem giúp ngăn rủi ro sao chép danh sách khách hàng của shop.

**Xác nhận của chị Linh:**
- `[ ]` Đồng ý với phương án khuyến nghị.
- `[ ]` Sửa nhẹ (ghi chú điều chỉnh của chị Linh: ........................................).

---

### Câu 5. Giao hàng, đổi trả và hoàn tiền

**Vấn đề cần làm rõ:**
- Chính sách phí vận chuyển của shop như thế nào?
- Quy định hủy đơn, từ chối nhận hàng COD, đổi size/màu và trả hàng (toàn phần hoặc một phần) hoàn tiền ra sao?

**Phương án khuyến nghị:**
- **Phí vận chuyển:** Đồng giá **30.000đ** toàn quốc, **miễn phí vận chuyển** cho đơn hàng có tiền hàng (sau giảm giá) từ **500.000đ** trở lên. Chủ shop có thể tự chỉnh hai con số này trong cấu hình.
- **Điều kiện hủy đơn:** Khách được yêu cầu hủy miễn phí trước khi đơn chuyển sang `Đang giao hàng`. Nếu đơn đã giao đi, không hủy trực tiếp mà xử lý theo quy trình hoàn hàng.
- **Khách từ chối nhận hàng COD:** Đơn chuyển sang `Giao thất bại / Hoàn hàng`, không tính vào doanh thu. Khi hàng hoàn về tới shop, chủ shop kiểm tra tình trạng rồi mới thao tác nhập kho lại (nếu hàng còn nguyên vẹn).
- **Khách đổi size hoặc màu:** Áp dụng trong vòng **7 ngày** kể từ khi nhận hàng với điều kiện sản phẩm còn nguyên tem mác, chưa qua sử dụng hay giặt ủi. Khi nhận lại hàng cũ đạt chuẩn, chủ shop thao tác nhập lại tồn kho biến thể cũ và xuất biến thể mới (ghi chú liên kết mã đơn gốc) để tồn kho từng size/màu luôn khớp kệ hàng.
- **Trả hàng và hoàn tiền (toàn phần hoặc một phần):**
  - Chỉ hoàn tiền sau khi shop đã nhận lại hàng và kiểm tra đạt điều kiện. Thời gian hoàn tiền qua chuyển khoản trong 1–3 ngày làm việc.
  - Nếu khách mua nhiều món (có hưởng mã giảm giá hoặc miễn phí vận chuyển) nhưng **trả lại một phần hàng** làm giá trị các món giữ lại không còn đủ điều kiện ưu đãi ban đầu, số tiền hoàn sẽ trừ lại phần ưu đãi không còn hợp lệ để shop không bị lỗ.
  - Nếu lỗi thuộc về shop (giao nhầm mẫu/size, hàng lỗi sản xuất) thì shop chịu phí vận chuyển; nếu đổi/trả theo nhu cầu cá nhân thì khách chịu phí vận chuyển.
- **Nguyên tắc tồn kho bắt buộc:** Hệ thống tuyệt đối không tự động cộng tồn kho khi hàng đã rời kho mà shop chưa nhận lại và kiểm tra thực tế. Hàng trả về bị hư hỏng sẽ được ghi nhận vào mục "Hàng lỗi / hao hụt", không cộng lại vào tồn kho bán.

**Lý do lựa chọn phương án:**
- Phí vận chuyển rõ ràng giúp khách dễ quyết định ngay trên 1 trang đặt hàng.
- Quy định rõ việc tính lại ưu đãi khi trả hàng một phần và kiểm hàng trước khi nhập kho giúp bảo vệ biên lợi nhuận và giữ số liệu tồn kho chính xác.

**Xác nhận của chị Linh:**
- `[ ]` Đồng ý với phương án khuyến nghị.
- `[ ]` Sửa nhẹ (ghi chú điều chỉnh của chị Linh về phí vận chuyển, ngưỡng miễn phí hoặc số ngày đổi trả: ........................................).

---

### Câu 6. Thông báo đơn hàng qua Telegram

**Vấn đề cần làm rõ:**
- Ai nhận thông báo đơn hàng và nhận vào thời điểm nào để nhân viên không đóng nhầm đơn chưa thanh toán và không thấy thông tin doanh thu của shop?
- Có cần che bớt số điện thoại và địa chỉ khách hàng trong tin nhắn Telegram không?
- Nếu mạng Telegram lỗi đúng lúc khách đặt hàng thì xử lý thế nào?

**Phương án khuyến nghị:**
- **Tách rõ thông tin theo đối tượng nhận (tránh đóng nhầm và bảo vệ doanh thu):**
  - **Kênh Chủ shop (tin nhắn riêng hoặc nhóm riêng của chị Linh):** Nhận thông báo **ngay khi có đơn hàng mới** (gồm mã đơn, thời gian đặt, danh sách sản phẩm/màu/size/số lượng, phương thức thanh toán, tổng tiền đơn hàng, ghi chú khách) và thông báo khi khách bấm "Tôi đã chuyển khoản" để chị Linh đối soát kịp thời.
  - **Kênh Nhân viên đóng gói (nhóm Telegram đóng hàng):** Chỉ nhận thông báo **khi đơn đã chuyển sang `Đã xác nhận`** (đơn COD đã duyệt hoặc đơn VietQR đã nhận đủ tiền). Tin nhắn gửi nhân viên **không hiển thị tổng tiền/doanh thu** (chỉ ghi mã đơn, sản phẩm, màu, size, số lượng, ghi chú đóng gói và nhắc vào `/admin` lấy thông tin dán phiếu).
  - *(Nếu chị Linh vẫn muốn dùng duy nhất 1 nhóm chung cho cả hai, hệ thống sẽ bỏ số tiền và gắn nhãn `[CHỜ CHỦ SHOP DUYỆT - CHƯA ĐÓNG GÓI]` cho đơn mới tạo).*
- **Che thông tin nhạy cảm trên Telegram:** Tin nhắn Telegram mặc định **che giữa số điện thoại** (ví dụ `090***1234`) và **chỉ hiển thị quận/huyện, tỉnh/thành phố** (không gửi số nhà chi tiết) nhằm hạn chế lộ dữ liệu khách hàng trên ứng dụng chat. Thông tin giao hàng đầy đủ được xem trong trang quản trị đã đăng nhập.
- **Xử lý lỗi mạng Telegram:** Đơn hàng **luôn được lưu thành công vào cơ sở dữ liệu trước** rồi mới gửi Telegram. Nếu Telegram lỗi mạng hoặc quá tải, đơn hàng của khách vẫn thành công bình thường và không bị mất. Hệ thống ghi trạng thái `Gửi thất bại` vào nhật ký, tự động thử gửi lại tối đa 3 lần (qua tác vụ định kỳ) và có nút "Gửi lại thông báo" trên `/admin` để chủ shop chủ động gửi lại.
- **Chống gửi trùng:** Mỗi sự kiện thông báo của một đơn hàng gắn một mã khóa duy nhất; nếu đã gửi thành công thì không gửi lặp lại.

**Lý do lựa chọn phương án:**
- Tách luồng báo đơn mới cho Chủ shop và báo đóng gói cho Nhân viên giúp loại bỏ hoàn toàn nguy cơ nhân viên đóng nhầm đơn chuyển khoản chưa trả tiền hoặc cộng nhẩm được doanh thu của shop.
- Bảo đảm lỗi ứng dụng bên thứ ba không bao giờ làm mất đơn hàng.

**Xác nhận của chị Linh:**
- `[ ]` Đồng ý với phương án khuyến nghị (tách tin đơn mới cho Chủ shop và tin đóng gói khi đã duyệt cho Nhân viên, che SĐT và địa chỉ chi tiết trên Telegram).
- `[ ]` Sửa nhẹ (ghi chú điều chỉnh của chị Linh, ví dụ muốn gom chung 1 nhóm hay muốn hiện đủ SĐT: ........................................).

---

### Câu 7. Giao diện và trải nghiệm mua hàng trên điện thoại

**Vấn đề cần làm rõ:**
- Phong cách nhận diện thương hiệu, nguồn ảnh sản phẩm và danh mục thời trang ban đầu của shop như thế nào?
- Cách hiển thị bộ lọc, bảng hướng dẫn chọn kích cỡ (Size Chart), sản phẩm hết hàng và biểu mẫu đặt hàng 1 trang?

**Phương án khuyến nghị:**
- **Ưu tiên điện thoại (chuẩn màn hình `390×844`):** Toàn bộ giao diện thiết kế cho thao tác một tay trên điện thoại, ảnh Lookbook hiển thị sắc nét, nút chọn kích cỡ và nút đặt hàng đủ lớn dễ bấm, tuyệt đối không bị tràn ngang màn hình.
- **Phong cách thương hiệu:** Đề xuất phong cách tối giản, thanh lịch (nền sáng trắng/kem nhạt, chữ tối rõ nét, nhấn mạnh ảnh trang phục làm trung tâm). Chị Linh sẽ xác nhận tên thương hiệu, logo và tông màu chủ đạo mong muốn.
- **Nguồn ảnh sản phẩm:** Toàn bộ hình ảnh, tên mẫu và giá bán dùng trong giai đoạn thiết kế thử nghiệm chỉ là dữ liệu mô phỏng, **không phải tài sản thật của shop**. Trước khi mở bán chính thức, chị Linh sẽ cung cấp ảnh Lookbook, ảnh từng màu và thông tin sản phẩm thật.
- **Danh mục sản phẩm ban đầu (10–15 mẫu):** Chia thành 4–5 nhóm gọn gàng, ví dụ: *Váy/Đầm, Áo, Quần, Chân váy, Set bộ*.
- **Tìm kiếm và bộ lọc:** Thanh tìm kiếm nhanh theo tên mẫu; bộ lọc gọn theo **Danh mục**, **Khoảng giá** và **Kích cỡ (S/M/L)**.
- **Bảng hướng dẫn chọn kích cỡ (Size Chart):** Đặt nút "Hướng dẫn chọn size" ngay cạnh khu vực chọn size. Khi bấm sẽ mở hộp thoại ngay trên màn hình hiện tại (không làm mất vị trí đang xem), trình bày rõ chiều cao, cân nặng và số đo 3 vòng cho S/M/L theo thông số thật chị Linh cung cấp.
- **Hiển thị hàng hết:** Biến thể size/màu có tồn kho bằng 0 tự động làm mờ, gạch chéo và khóa không cho chọn. Nếu toàn bộ biến thể của một mẫu đều hết hàng, mẫu hiển thị nhãn "Tạm hết hàng" ở cuối danh sách (hoặc ẩn đi nếu chị Linh chọn).
- **Thông tin khách nhập khi đặt hàng (trên 1 trang duy nhất):** Họ và tên, Số điện thoại (kiểm tra đúng định dạng Việt Nam), Địa chỉ nhận hàng chi tiết và Ghi chú (không bắt buộc). Không yêu cầu đăng ký tài khoản hay mật khẩu.

**Lý do lựa chọn phương án:**
- Khách mua thời trang nữ chủ yếu truy cập từ điện thoại (qua mạng xã hội); luồng xem ảnh → chọn size/màu → đặt hàng trên 1 trang giúp giảm tỷ lệ khách thoát trang giữa chừng.

**Xác nhận của chị Linh:**
- `[ ]` Đồng ý với phương án khuyến nghị (và sẽ gửi tên shop, tông màu, ảnh thật và bảng số đo size trước Bước 2).
- `[ ]` Sửa nhẹ (ghi chú điều chỉnh của chị Linh: ........................................).

---

## 3. Thiết kế luồng vận hành

### 3.1. Luồng khách hàng mua hàng

1. **Khám phá sản phẩm:** Khách mở website trên điện thoại, xem ảnh Lookbook, tìm kiếm theo tên hoặc lọc theo danh mục, khoảng giá và kích cỡ (S/M/L).
2. **Xem chi tiết và chọn biến thể:** Khách xem ảnh theo từng màu, mở bảng hướng dẫn chọn size nếu cần, chọn màu sắc và kích cỡ còn hàng (biến thể hết hàng bị khóa tự động).
3. **Quản lý giỏ hàng:** Khách thêm sản phẩm vào giỏ, có thể chọn thêm mẫu khác hoặc tăng/giảm số lượng (không vượt quá tồn kho hiện có).
4. **Áp dụng mã giảm giá:** Ngay trên cùng trang đặt hàng, khách nhập mã giảm giá (nếu có); hệ thống kiểm tra điều kiện và hiển thị số tiền được giảm dự kiến.
5. **Nhập thông tin giao hàng và chọn thanh toán:** Khách điền họ tên, số điện thoại, địa chỉ nhận hàng, ghi chú (tùy chọn), chọn **COD** hoặc **Chuyển khoản VietQR**.
6. **Xác nhận đặt hàng:** Khách bấm "Đặt hàng". Máy chủ kiểm tra tồn kho, kiểm tra lại mã giảm giá, tính lại tổng tiền chính xác, tạo đơn hàng và giữ tồn kho.
7. **Nhận kết quả đơn hàng:** Màn hình hiển thị ngay **mã đơn hàng**, tóm tắt đơn và hướng dẫn tiếp theo. Với đơn VietQR, hiển thị ngay mã QR động, nút sao chép thông tin, đồng hồ đếm ngược 30 phút và nút **"Tôi đã chuyển khoản"** để khách báo cho chủ shop đối soát.

### 3.2. Luồng chủ shop quản trị

1. **Đăng nhập:** Chủ shop truy cập `/admin` trên điện thoại hoặc máy tính và đăng nhập bằng tài khoản chủ shop.
2. **Quản lý sản phẩm và ảnh:** Thêm mẫu mới, tải ảnh Lookbook và ảnh từng màu từ điện thoại (hệ thống tự động nén và thu nhỏ ảnh ngay trên trình duyệt trước khi lưu để tiết kiệm dung lượng và giúp web tải nhanh), thiết lập giá bán, bảng kích cỡ; chuyển trạng thái "Ngừng bán" cho mẫu cũ thay vì xóa cứng.
3. **Điều chỉnh tồn kho:** Nhập thêm hàng hoặc kiểm kê điều chỉnh tồn kho theo từng biến thể Size/Màu kèm lý do lưu vào lịch sử tồn kho.
4. **Xử lý đơn hàng và xác nhận thanh toán:** Kiểm tra đơn mới (hệ thống có cảnh báo nhắc các đơn COD chờ xác nhận quá 24 giờ), đối chiếu biến động số dư ngân hàng cho đơn VietQR rồi bấm nút 1 chạm xác nhận thanh toán và duyệt đóng gói.
5. **Quản lý mã giảm giá:** Tạo mới, bật/tắt hoặc theo dõi số lượt đã dùng của từng mã khuyến mãi.
6. **Xử lý hủy đơn, đổi trả và hoàn tiền:** Hủy đơn chưa giao (hệ thống tự hoàn kho và hoàn lượt mã đúng 1 lần; có cảnh báo nhắc báo nhân viên nếu đơn đã sang bước đóng gói), kiểm tra hàng hoàn/đổi trả thực tế để phân loại nhập kho bán lại hay hàng lỗi, và ghi nhận giao dịch hoàn tiền.
7. **Xem báo cáo doanh thu và xuất dữ liệu dự phòng:** Xem doanh thu thực theo ngày/tuần/tháng và xuất danh sách đơn hàng, khách hàng ra tệp bảng tính (CSV) định kỳ để lưu dự phòng.

### 3.3. Luồng nhân viên đóng gói

1. **Đăng nhập:** Nhân viên đăng nhập `/admin` bằng tài khoản nhân viên đóng gói.
2. **Tiếp nhận đơn cần xử lý:** Hệ thống chỉ hiển thị các đơn đã ở trạng thái `Đã xác nhận` (đơn COD đã duyệt hoặc đơn VietQR đã nhận đủ tiền). Nhân viên không nhìn thấy đơn chưa duyệt, danh sách khách hàng cũ hay báo cáo doanh thu.
3. **Soạn hàng và kiểm tra:** Đối chiếu mã đơn, tên mẫu, màu sắc, kích cỡ, số lượng, ghi chú đóng gói và thông tin người nhận để đóng gói, dán phiếu giao hàng.
4. **Cập nhật trạng thái:** Sau khi đóng gói và bàn giao đơn vị vận chuyển, nhân viên bấm chuyển trạng thái sang `Đang giao hàng` (nhập mã vận đơn nếu có). Sau khi đơn chuyển sang `Đang giao hàng`, thông tin số điện thoại và địa chỉ chi tiết của khách được tự động che bớt trên giao diện nhân viên.

### 3.4. Luồng thanh toán (tách riêng VietQR và COD)

**Nhánh A — Chuyển khoản VietQR động:**
1. Khách chọn "Chuyển khoản VietQR" và bấm "Đặt hàng".
2. Hệ thống tạo đơn ở trạng thái `Chờ xác nhận`, thanh toán `Chưa thanh toán`, giữ tồn kho 30 phút và sinh mã VietQR động điền sẵn số tài khoản shop, số tiền chính xác và mã đơn hàng.
3. Khách quét mã chuyển khoản và bấm nút **"Tôi đã chuyển khoản"** (chuyển thanh toán sang `Chờ đối soát`, gia hạn giữ hàng tối đa 24 giờ để chờ chủ shop kiểm tra). Nếu quá 30 phút khách không bấm báo chuyển khoản, hệ thống tự động hủy đơn và hoàn tồn kho + hoàn lượt mã giảm giá đúng 1 lần.
4. Chủ shop kiểm tra biến động số dư ngân hàng:
   - *Đúng đủ số tiền:* Bấm **"Đã nhận đủ tiền & Duyệt đóng gói"** → thanh toán sang `Đã thanh toán`, đơn sang `Đã xác nhận`, hệ thống gửi thông báo đóng gói cho nhân viên.
   - *Chuyển thiếu / thừa / sai nội dung:* Xử lý theo quy trình đối soát ở Câu 2, ghi nhận số tiền thực nhận và lý do.
   - *Chuyển tiền sau khi đơn đã quá hạn bị hủy:* Tạo đơn mới gắn liên kết mã đơn cũ (nếu còn hàng) hoặc hoàn tiền 100% (nếu hết hàng).

**Nhánh B — Thanh toán khi nhận hàng (COD):**
1. Khách chọn "Thanh toán khi nhận hàng (COD)" và bấm "Đặt hàng".
2. Hệ thống kiểm tra giới hạn đơn chờ duyệt (tối đa 2 đơn `Chờ xác nhận` cùng lúc trên mỗi số điện thoại để chống giam kho ảo), tạo đơn ở trạng thái `Chờ xác nhận`, thanh toán `Chưa thanh toán` và giữ tồn kho ngay lập tức.
3. Chủ shop kiểm tra đơn và duyệt sang `Đã xác nhận` → gửi thông báo đóng gói cho nhân viên.
4. Nhân viên đóng gói và chuyển sang `Đang giao hàng` (trạng thái thanh toán vẫn là `Chưa thanh toán`).
5. Khi hoàn tất giao hàng:
   - *Khách nhận và trả tiền:* Sau khi đối soát tiền thu hộ, chủ shop bấm **"Đã thu hộ COD & Hoàn thành"** → thanh toán sang `Đã thanh toán` và đơn sang `Hoàn thành`.
   - *Khách từ chối nhận:* Chuyển sang `Giao thất bại / Hoàn hàng`; không tính doanh thu; chỉ nhập lại tồn kho sau khi shop nhận lại kiện hoàn và kiểm tra hàng còn nguyên vẹn.

### 3.5. Luồng tự động hóa thông báo Telegram

1. **Lưu đơn trước:** Máy chủ hoàn tất lưu đơn hàng (hoặc cập nhật trạng thái duyệt đóng gói) vào cơ sở dữ liệu Supabase trước tiên.
2. **Tạo bản ghi thông báo:** Ghi vào Nhật ký thông báo Telegram với mã khóa chống trùng duy nhất (theo mã đơn + loại sự kiện: `Đơn mới cho chủ shop`, `Khách báo chuyển khoản`, hoặc `Đơn cần đóng gói cho nhân viên`) ở trạng thái `Chờ gửi`.
3. **Gửi tin nhắn:** Định dạng nội dung theo đúng kênh nhận (che SĐT, ẩn địa chỉ chi tiết; bỏ giá tiền trên kênh nhân viên) và gọi Telegram Bot API.
4. **Ghi nhận kết quả:** Nếu thành công, cập nhật `Đã gửi` kèm thời điểm. Nếu Telegram lỗi mạng hoặc quá giới hạn tần suất, cập nhật `Gửi thất bại` kèm mã lỗi; đơn hàng của khách vẫn hoàn toàn hợp lệ.
5. **Thử gửi lại có kiểm soát:** Tác vụ định kỳ tự động thử gửi lại các bản ghi thất bại tối đa 3 lần (có giãn cách), đồng thời chủ shop có thể bấm nút "Gửi lại thông báo" trên `/admin`. Trước mỗi lần gửi đều kiểm tra khóa chống trùng để chắc chắn không gửi lặp.

---

## 4. Thiết kế các nhóm dữ liệu (mức nghiệp vụ trên Supabase)

Thiết kế được giữ gọn gàng, phù hợp với shop thời trang 10–15 mẫu nhưng đủ chặt chẽ để không sai lệch tồn kho hay sổ sách kế toán. Ở Bước 1 chỉ đặc tả ở mức nghiệp vụ, chưa tạo cơ sở dữ liệu hay viết câu lệnh triển khai.

### 4.1. Danh sách các nhóm dữ liệu chính

| Nhóm dữ liệu | Vai trò nghiệp vụ | Thông tin cốt lõi cần lưu |
|---|---|---|
| 1. Danh mục sản phẩm | Phân loại quần áo để khách dễ lọc | Tên danh mục, đường dẫn thân thiện, thứ tự hiển thị, trạng thái bật/ẩn |
| 2. Sản phẩm | Lưu thông tin chung của từng mẫu | Mã sản phẩm, danh mục, tên mẫu, mô tả chất liệu/form dáng, giá bán hiện tại, trạng thái (đang bán / tạm ẩn / ngừng bán), thời điểm cập nhật giá gần nhất |
| 3. Biến thể sản phẩm | Quản lý từng tổ hợp Màu sắc và Kích cỡ | Liên kết sản phẩm, màu sắc, kích cỡ (S/M/L), mã biến thể riêng cho từng mẫu-màu-size, giá riêng (nếu khác giá chung), **số lượng tồn kho hiện có**, trạng thái bán |
| 4. Hình ảnh và bảng kích cỡ | Hiển thị Lookbook và hỗ trợ chọn đúng size | Danh sách ảnh đã nén theo sản phẩm và theo màu (ảnh bìa, ảnh Lookbook, thứ tự); bảng thông số kích cỡ gắn theo danh mục hoặc sản phẩm |
| 5. Lịch sử biến động tồn kho | Truy vết mọi thay đổi số lượng trong kho | Liên kết biến thể, liên kết đơn hàng (nếu có), loại biến động (nhập kho, giữ hàng khi đặt, hoàn kho do hủy/hết hạn, kiểm kê, hàng hoàn đạt chuẩn, hàng hoàn hỏng, đổi hàng), số lượng thay đổi, tồn trước/sau, người thao tác, thời điểm, ghi chú |
| 6. Khách hàng | Nhận diện khách quay lại và tra cứu lịch sử | Số điện thoại đã chuẩn hóa (khóa nhận diện), họ tên gần nhất, địa chỉ gần nhất, tổng số đơn hoàn thành thực tế |
| 7. Đơn hàng | Lưu thông tin tổng thể của mỗi đơn | Mã đơn hàng dễ đọc (duy nhất), mã tra cứu ngẫu nhiên bảo mật, khóa chống tạo đơn trùng, thông tin người nhận tại lúc đặt, trạng thái xử lý đơn, trạng thái thanh toán, phương thức thanh toán, thời hạn giữ đơn, tiền hàng, tiền giảm giá, phí vận chuyển, tổng thanh toán, mã đơn liên kết (khi đổi hàng hoặc tạo lại đơn chuyển muộn), thời điểm hoàn thành, ghi chú |
| 8. Chi tiết đơn hàng | Chốt cố định từng món khách đã mua | Liên kết đơn hàng, liên kết biến thể, **tên mẫu, màu sắc, kích cỡ và đơn giá tại thời điểm đặt**, số lượng, thành tiền |
| 9. Thanh toán và hoàn tiền | Đối soát tài chính minh bạch, không mất vết | Liên kết đơn hàng, loại giao dịch (`Thu tiền`, `Hoàn tiền hủy/trả hàng`, `Hoàn tiền chuyển thừa`), phương thức, số tiền dự kiến, số tiền thực nhận/thực hoàn, trạng thái giao dịch, mã tham chiếu ngân hàng/ghi chú đối soát, người xác nhận, thời điểm |
| 10. Mã giảm giá và lịch sử sử dụng | Kiểm soát khuyến mãi và chống dùng vượt lượt | Mã khuyến mãi, loại giảm (% hoặc tiền mặt), mức giảm, trần giảm tối đa, đơn tối thiểu, thời gian hiệu lực, điều kiện khách quay lại, giới hạn tổng lượt và lượt/khách, số lượt đã dùng; bảng lịch sử ghi nhận số điện thoại, mã đơn và trạng thái lượt dùng (`Đang giữ` / `Đã chốt` / `Đã hoàn`) |
| 11. Tài khoản và vai trò | Phân quyền trang quản trị (gắn với Supabase Auth) | Mã tài khoản xác thực, họ tên hiển thị, vai trò (`Chủ shop` hoặc `Nhân viên đóng gói`), trạng thái hoạt động/tạm khóa |
| 12. Nhật ký thông báo Telegram | Đảm bảo gửi thông báo ổn định, không trùng | Liên kết đơn hàng, kênh nhận, loại thông báo, khóa chống trùng duy nhất, trạng thái gửi (`Chờ gửi` / `Đã gửi` / `Thất bại`), số lần đã thử, mã lỗi gần nhất, thời điểm gửi thành công |

### 4.2. Giải thích các cơ chế bảo đảm tính toàn vẹn dữ liệu

- **Vì sao tồn kho cần quản lý theo từng kích cỡ và màu sắc:** Một mẫu váy có 3 kích cỡ (S, M, L) và 3 màu sắc tương đương 9 biến thể vật lý khác nhau trên kệ hàng. Nếu chỉ đếm tổng số chiếc váy, hệ thống không biết màu đen size M đã hết hay chưa, dẫn đến nhận đơn sai và không có hàng giao.
- **Bảo toàn giá bán tại thời điểm đặt hàng:** Khi khách đặt hàng, hệ thống sao chép cố định tên sản phẩm, màu sắc, kích cỡ và đơn giá hiện hành vào nhóm *Chi tiết đơn hàng*. Sau này chị Linh có tăng giá, giảm giá hay ngừng bán mẫu đó thì đơn hàng cũ và báo cáo doanh thu vẫn giữ nguyên số tiền thực tế lúc khách mua.
- **Chống tồn kho âm:** Cơ sở dữ liệu thiết lập ràng buộc bắt buộc số lượng tồn kho của mọi biến thể luôn lớn hơn hoặc bằng 0. Thao tác kiểm tra và trừ kho chạy trong một hàm giao dịch tập trung có khóa tạm tuần tự, không cho phép hai yêu cầu chen ngang nhau, nên hai khách mua cùng giây không bao giờ làm tồn kho bị âm.
- **Tránh trừ tồn kho hai lần:** Mỗi đơn hàng chỉ trừ tồn kho đúng một lần trong giao dịch tạo đơn kèm dòng ghi nhận vào *Lịch sử biến động tồn kho* gắn với mã đơn. Các bước xử lý sau (xác nhận tiền, đóng gói, hoàn thành) không trừ lại tồn kho.
- **Hoàn tồn kho và hoàn lượt mã giảm giá đúng một lần:** Trước khi hoàn kho và hoàn lượt mã cho một đơn bị hủy hoặc hết hạn, hàm giao dịch kiểm tra trạng thái đơn và đối chiếu lịch sử để bảo đảm mỗi đơn chỉ được hoàn kho và hoàn lượt mã tối đa một lần duy nhất, kể cả khi có hai thao tác hủy diễn ra cùng lúc.
- **Chống tạo đơn trùng:** Mỗi phiên bấm "Đặt hàng" trên trình duyệt gắn một mã nhận diện yêu cầu duy nhất. Nếu khách bấm đúp nhiều lần hoặc mạng chập chờn gửi lặp yêu cầu, máy chủ nhận ra mã này đã xử lý và trả về đúng đơn hàng vừa tạo thay vì tạo đơn thứ hai.
- **Bảo toàn lịch sử thanh toán:** Nhóm *Thanh toán và hoàn tiền* chỉ ghi thêm dòng mới, tuyệt đối không xóa hay sửa đè giao dịch cũ. Nhờ vậy, các trường hợp chuyển thiếu rồi chuyển bù, hoặc chuyển thừa rồi hoàn lại đều có vết đối chiếu kế toán đầy đủ.
- **Xử lý nhất quán cả giỏ hàng khi một sản phẩm vừa hết hàng:** Toàn bộ bước kiểm tra tồn kho tất cả món trong giỏ, kiểm tra mã giảm giá, trừ tồn kho và lưu đơn được gom trong một giao dịch trọn gói (thành công cả giỏ hoặc hủy sạch cả giỏ). Nếu giỏ có 3 món mà món thứ 3 vừa hết hàng, 2 món còn lại không bị trừ kho oan và hệ thống báo rõ món nào vừa hết để khách chọn lại.
- **Ngăn khách tự sửa giá bán hoặc số tiền thanh toán từ trình duyệt:** Máy chủ tuyệt đối không sử dụng giá bán hay tổng tiền từ trình duyệt gửi lên để tính hóa đơn; máy chủ tự đọc giá thật, quy tắc mã giảm giá và phí vận chuyển trực tiếp từ cơ sở dữ liệu. Trình duyệt chỉ gửi kèm mức giá đang hiển thị để máy chủ **đối chiếu cảnh báo** nếu chủ shop vừa đổi giá ngay lúc khách đang điền thông tin.

### 4.3. Quy tắc tính báo cáo doanh thu

Để chủ shop nắm chính xác tình hình kinh doanh và tránh cộng nhầm hoặc trừ nhầm, báo cáo doanh thu tuân thủ 4 nguyên tắc cố định:

1. **Tách riêng 3 chỉ số rõ ràng:**
   - **Doanh thu tiền hàng thuần:** `Tổng tiền hàng - Tổng giảm giá - Tổng tiền hoàn do hủy/trả hàng`.
   - **Phí vận chuyển thu khách:** Hiển thị ở cột riêng (không gộp vào doanh thu tiền hàng để tránh làm phồng doanh thu ảo).
   - **Tổng thực thu:** Tổng số tiền thực tế shop đã thu về sau khi trừ các khoản hoàn tiền.
2. **Chỉ tính đơn hợp lệ:** Doanh thu chỉ ghi nhận các đơn đã ở trạng thái `Hoàn thành` (điều kiện bắt buộc là đã `Đã thanh toán`). Toàn bộ đơn `Chờ xác nhận`, `Đã xác nhận`, `Đang giao hàng`, `Đã hủy` và `Giao thất bại / Hoàn hàng` không được cộng vào doanh thu thực (chỉ hiển thị ở mục "Đơn đang xử lý" để tham khảo).
3. **Phân biệt loại hoàn tiền:** Khoản `Hoàn tiền hủy/trả hàng` được trừ khỏi doanh thu tiền hàng thuần; riêng khoản `Hoàn tiền chuyển thừa` (khách chuyển nhầm dư tiền rồi shop trả lại phần dư) **không trừ vào doanh thu** để tránh làm lệch doanh thu thực của đơn hàng.
4. **Mốc thời gian ghi nhận:** Doanh thu đơn hàng ghi nhận theo **ngày đơn chuyển sang `Hoàn thành`**; các khoản hoàn tiền phát sinh sau khi hoàn thành (do khách trả hàng) được ghi nhận theo **ngày xác nhận hoàn tiền** để chủ shop đối chiếu khớp từng tháng.

---

## 5. Phân quyền và bảo mật

### 5.1. Ma trận phân quyền nghiệp vụ

| Chức năng | Khách mua hàng | Nhân viên đóng gói | Chủ shop |
|---|---|---|---|
| Xem Lookbook, lọc sản phẩm, xem bảng size | Có | Có | Có |
| Đặt hàng, áp dụng mã giảm giá | Có | Không cần | Có (nếu đặt thử) |
| Xem đơn `Đã xác nhận` cần đóng gói | Không | Có | Có |
| Cập nhật trạng thái `Đã xác nhận` → `Đang giao hàng` | Không | Có | Có |
| Xem danh sách khách hàng và lịch sử đơn cũ | Không | Không | Có |
| Thêm/sửa sản phẩm, giá bán, tồn kho | Không | Không | Có |
| Tạo/sửa/tắt mã giảm giá | Không | Không | Có |
| Xác nhận thanh toán, xử lý lệch tiền, hoàn tiền | Không | Không | Có |
| Hủy đơn hàng, xử lý kiểm hàng hoàn | Không | Không | Có |
| Xem báo cáo doanh thu và xuất tệp dự phòng (CSV) | Không | Không | Có |
| Xóa cứng đơn hàng hoặc dữ liệu thanh toán | Không | Không | Không (chỉ hủy/điều chỉnh có vết) |
| Quản lý tài khoản nhân viên | Không | Không | Có |

### 5.2. Các biện pháp bảo mật thực tế

- **Xác thực quản trị bằng Supabase Auth:** Toàn bộ trang quản trị (`/admin`) yêu cầu đăng nhập bằng tài khoản được cấp. Mật khẩu được Supabase Auth mã hóa băm an toàn, tuyệt đối không lưu mật khẩu dạng văn bản thuần.
- **Bảo vệ quyền hạn nhiều lớp (không chỉ ẩn nút trên giao diện):**
  - *Lớp cơ sở dữ liệu:* Thiết lập cơ chế kiểm soát truy cập theo từng dòng dữ liệu (Row Level Security — RLS) ngay trên Supabase. Theo đó, tài khoản nhân viên đóng gói bị chặn đọc bảng Khách hàng, chặn đọc đơn `Hoàn thành`/`Đã hủy`, chặn đọc báo cáo doanh thu và chặn ghi vào bảng giá, tồn kho, thanh toán.
  - *Lớp máy chủ:* Mọi yêu cầu xử lý qua Cloudflare Workers đều kiểm tra lại danh tính đăng nhập và vai trò trước khi thực thi.
  - *Lớp giao diện:* Ẩn các mục ngoài quyền hạn chỉ nhằm giúp màn hình gọn gàng, không coi là lớp bảo vệ chính.
- **Bảo vệ dữ liệu cá nhân của khách hàng:**
  - Không mở quyền đọc công khai danh sách khách hàng, danh sách đơn hàng hay nhật ký nội bộ.
  - Màn hình xác nhận/tra cứu đơn hàng sử dụng **mã tra cứu ngẫu nhiên bảo mật** (không dùng mã đơn tuần tự dễ đoán như `DH261219001` để mở xem đơn công khai) và che bớt thông tin cá nhân nhạy cảm.
  - Chức năng kiểm tra mã giảm giá theo số điện thoại có giới hạn tần suất và chỉ trả thông báo lỗi chung để ngăn người ngoài dò xem số điện thoại nào từng mua hàng của shop.
- **Bảo mật khóa bí mật và mã nguồn:**
  - Tuyệt đối không đưa khóa quản trị cơ sở dữ liệu (Service Role Key), mã khóa kết nối bot Telegram (Telegram Bot Token) hay bất kỳ bí mật hệ thống nào lên kho mã nguồn GitHub hoặc mã chạy trên trình duyệt. Toàn bộ khóa bí mật lưu trong biến môi trường bảo mật của Cloudflare Workers.
- **Kiểm soát giá và chống đặt đơn ảo (spam):**
  - Tính lại toàn bộ giá bán, giảm giá và phí vận chuyển ở phía máy chủ.
  - Áp dụng giới hạn tần suất đặt hàng theo địa chỉ mạng (IP) và giới hạn tối đa **2 đơn `Chờ xác nhận` (hoặc `Chờ đối soát`) cùng lúc trên mỗi số điện thoại** để ngăn kẻ xấu tạo hàng loạt đơn COD/VietQR ảo làm giam hết tồn kho. Nếu phát sinh spam tự động, có thể bật thêm bước xác minh chống bot miễn phí (Cloudflare Turnstile).
- **Ghi nhận nhật ký truy vết:** Mọi thay đổi về tồn kho, trạng thái đơn, xác nhận thanh toán và hoàn tiền đều tự động lưu người thực hiện và thời gian.
- **Đánh giá thực tế về giới hạn bảo mật:** Không có hệ thống phần mềm nào đạt mức bảo mật tuyệt đối 100%. Các biện pháp trên giúp phòng ngừa hiệu quả những rủi ro phổ biến và nghiêm trọng nhất cho quy mô shop nhỏ, đồng thời cần kết hợp thói quen vận hành an toàn của shop: không dùng chung tài khoản quản trị, đổi mật khẩu định kỳ, và khi nhân viên nghỉ việc phải **vừa khóa tài khoản `/admin` vừa xóa khỏi nhóm Telegram đóng hàng**.

---

## 6. Những tình huống thực tế và phương án phòng ngừa

Các tình huống dưới đây là kết quả **kiểm định thiết kế ở Bước 1** nhằm phòng ngừa rủi ro mất hàng, mất tiền, sai doanh thu và lộ dữ liệu trước khi viết mã. Cột "Cách kiểm thử ở Bước 2" là các kịch bản sẽ chạy xác minh khi xây dựng sản phẩm (hiện tại chưa có phần mềm nên chưa chạy kiểm thử).

### Nhóm A — Tồn kho và đặt hàng (Tình huống 1–9)

| STT | Tình huống | Nguyên nhân | Hậu quả nếu không phòng ngừa | Phương án phòng ngừa | Hành vi hệ thống mong đợi | Cách kiểm thử ở Bước 2 |
|---|---|---|---|---|---|---|
| 1 | Hai khách cùng mua sản phẩm cuối cùng (còn 1 váy đen size M) | Cả hai mở trang khi còn hàng và bấm đặt gần như cùng một giây | Bán lố, tồn kho âm, shop phải xin lỗi hủy đơn của 1 khách | Hàm giao dịch khóa tạm tuần tự kèm ràng buộc tồn kho `>= 0` ngay tại cơ sở dữ liệu | Đúng 1 khách tạo đơn thành công (tồn về 0); khách thứ hai nhận thông báo sản phẩm vừa hết hàng | Gửi đồng thời 2 yêu cầu đặt cùng 1 biến thể có tồn = 1; xác nhận chỉ 1 thành công, tồn cuối = 0 |
| 2 | Khách nhấn nút "Đặt hàng" nhiều lần liên tiếp | Mạng chậm làm khách sốt ruột bấm đúp 2–3 lần | Tạo 2–3 đơn trùng, trừ kho sai, gửi nhiều tin Telegram | Gắn mã nhận diện phiên đặt hàng duy nhất (khóa chống trùng) cho mỗi lần thanh toán | Chỉ tạo đúng 1 đơn hàng và trả về thông tin đơn đó cho các lần bấm lặp lại | Gửi lặp lại 3 lần liên tiếp cùng một yêu cầu đặt hàng với cùng khóa chống trùng; xác nhận chỉ có 1 đơn được tạo |
| 3 | Khách mất mạng ngay sau khi bấm đặt hàng | Mạng di động chập chờn đúng lúc máy chủ đang trả kết quả | Khách tưởng chưa đặt được nên đặt lại lần nữa, hoặc mất thông tin mã đơn/QR | Lưu đơn xong ở máy chủ, lưu tạm mã đơn trên trình duyệt khi có phản hồi; giữ khóa chống trùng nếu trình duyệt gửi lại | Nếu máy chủ đã lưu thành công thì đơn vẫn an toàn, chủ shop nhận báo Telegram; tải lại trong cùng phiên không tạo đơn thứ hai | Giả lập ngắt mạng ngay sau khi gửi yêu cầu đặt hàng; kiểm tra đơn trên `/admin` và xác nhận không bị nhân đôi |
| 4 | Một sản phẩm trong giỏ hàng vừa hết hàng (giỏ có nhiều món) | Trong lúc khách điền địa chỉ, người khác đã mua hết 1 trong các món | Trừ kho nhầm các món còn lại dù đơn không hoàn tất | Gom kiểm tra và trừ kho toàn bộ món trong giỏ vào một giao dịch trọn gói | Hủy sạch toàn bộ thao tác tạo đơn, không trừ kho bất kỳ món nào, báo rõ món nào vừa hết để khách cập nhật giỏ | Tạo giỏ 2 món (1 món còn 5, 1 món còn 0); bấm đặt hàng và xác nhận món còn 5 vẫn giữ nguyên tồn = 5 |
| 5 | Chủ shop thay đổi giá đúng lúc khách đang ở màn hình đặt hàng | Khách mở trang trước khi chủ shop cập nhật giá mới | Khách thấy một giá nhưng hệ thống tính giá khác gây tranh cãi | Máy chủ tính theo giá hiện hành trong cơ sở dữ liệu và đối chiếu với giá đang hiển thị trên trình duyệt khách | Nếu giá đã thay đổi so với lúc khách xem, tạm dừng chốt đơn và thông báo rõ giá mới để khách xác nhận lại | Mở trang đặt hàng với giá A, đổi giá thành B ở `/admin`, bấm đặt hàng và xác nhận hệ thống cảnh báo thay đổi giá |
| 6 | Sản phẩm bị ngừng bán nhưng đã tồn tại trong đơn hàng cũ | Chủ shop ngừng kinh doanh mẫu cũ hoặc xóa nhầm | Mất chi tiết đơn cũ, sai lịch sử mua và sai báo cáo doanh thu | Không xóa cứng sản phẩm đã có đơn; chỉ chuyển sang "Ngừng bán" và lưu cố định thông tin sản phẩm trong chi tiết đơn | Cửa hàng ẩn mẫu ngừng bán nhưng đơn hàng cũ và báo cáo doanh thu vẫn hiển thị đầy đủ tên, màu, size, giá lúc mua | Tạo đơn cho mẫu X, chuyển mẫu X sang "Ngừng bán"; xác nhận cửa hàng ẩn mẫu X nhưng đơn cũ vẫn đủ thông tin |
| 7 | Chủ shop nhập kho sai số lượng | Gõ nhầm số lượng khi thao tác nhanh trên điện thoại (nhập 100 thay vì 10) | Web báo còn nhiều hàng hơn thực tế dẫn đến bán lố | Hiển thị rõ tồn trước/tồn sau để xác nhận trước khi lưu; điều chỉnh kiểm kê bắt buộc nhập lý do | Mọi lần tăng/giảm tồn kho đều lưu vết trong lịch sử biến động; không cho chỉnh xuống số âm | Nhập kho nhầm rồi kiểm kê điều chỉnh lại; xác nhận lịch sử lưu đủ 2 dòng biến động và tồn cuối khớp thực tế |
| 8 | Khách nhập số điện thoại không hợp lệ | Gõ thiếu số, thừa số, gõ chữ hoặc sai đầu số | Shop không gọi giao hàng được, sai nhận diện khách quay lại | Kiểm tra định dạng số điện thoại Việt Nam ở cả trình duyệt và máy chủ, tự chuẩn hóa khoảng trắng và đầu `+84` | Từ chối tạo đơn ngay và hiện gợi ý sửa số điện thoại rõ ràng bằng tiếng Việt | Nhập thử số 8 chữ số, số chứa chữ, số có đầu `+84`; xác nhận số sai bị chặn, số đúng được chuẩn hóa |
| 9 | Khách bỏ dở đơn chuyển khoản làm giữ tồn kho quá lâu | Khách tạo đơn VietQR rồi đóng trình duyệt không chuyển tiền | Hàng bị giam tồn kho khiến khách thật thấy hết hàng | Giữ 30 phút cho đơn chưa bấm "Tôi đã chuyển khoản"; tự động giải phóng qua tác vụ định kỳ kết hợp kiểm tra tức thời khi đặt đơn mới | Sau 30 phút chưa báo chuyển khoản, đơn tự chuyển `Đã hủy` và hoàn tồn kho + hoàn lượt mã giảm giá đúng 1 lần | Tạo đơn VietQR với thời hạn thử nghiệm ngắn (1 phút), chờ quá hạn và xác nhận đơn tự hủy, tồn kho tăng lại đúng |

### Nhóm B — Thanh toán và đối soát (Tình huống 10–13)

| STT | Tình huống | Nguyên nhân | Hậu quả nếu không phòng ngừa | Phương án phòng ngừa | Hành vi hệ thống mong đợi | Cách kiểm thử ở Bước 2 |
|---|---|---|---|---|---|---|
| 10 | Khách chuyển khoản thiếu tiền | Khách tự gõ tay thay vì quét mã VietQR động hoặc quên cộng phí vận chuyển | Shop giao hàng khi chưa thu đủ tiền, thất thoát doanh thu | Dùng VietQR động điền sẵn số tiền; có trạng thái `Thanh toán một phần` và lưu riêng số tiền thực nhận | Chủ shop ghi nhận đúng số tiền thực nhận, đơn chưa được duyệt đóng gói cho đến khi nhận đủ phần thiếu | Tạo đơn 330.000đ, ghi nhận thực nhận 300.000đ; xác nhận đơn ở trạng thái `Thanh toán một phần` và chưa mở cho nhân viên |
| 11 | Khách chuyển khoản thừa tiền | Khách tự nhập nhầm số tiền lớn hơn tổng đơn | Sai sổ sách kế toán hoặc trừ nhầm doanh thu khi hoàn phần thừa | Lưu riêng khoản thực nhận và ghi nhận giao dịch `Hoàn tiền chuyển thừa` tách biệt với hoàn trả hàng | Chủ shop xác nhận thanh toán đủ cho đơn và ghi nhận khoản thừa chờ hoàn; báo cáo doanh thu không bị trừ nhầm | Tạo đơn 300.000đ, ghi nhận nhận 350.000đ và hoàn thừa 50.000đ; kiểm tra doanh thu thuần vẫn đúng 300.000đ |
| 12 | Khách chuyển khoản sai nội dung (quên mã đơn) | Khách xóa hoặc sửa nội dung mặc định khi quét QR | Không tự ghép được với đơn hàng, dễ bỏ sót đơn khách đã trả tiền | Hiển thị rõ mã đơn kèm nút sao chép; cho phép chủ shop đối soát biên lai và gán xác nhận thủ công kèm ghi chú | Chủ shop tìm đơn theo số tiền/thời gian, xác nhận thanh toán và lưu rõ ghi chú đối soát | Xác nhận thanh toán một đơn VietQR kèm ghi chú đối soát biên lai; kiểm tra nhật ký thanh toán lưu đủ thông tin |
| 13 | Khách chuyển tiền sau khi đơn đã hết hạn bị hủy | Khách chụp ảnh mã QR để đó, vài tiếng sau mới chuyển khoản | Đơn đã hủy và hàng có thể đã bán cho người khác, gây khiếu nại | Hiển thị rõ thời hạn 30 phút và nút "Tôi đã chuyển khoản"; giữ nguyên trạng thái đã hủy của đơn cũ | Hệ thống không mở lại đơn đã hủy; chủ shop kiểm tra kho để tạo đơn mới (liên kết mã đơn cũ) nếu còn hàng hoặc ghi nhận hoàn tiền 100% | Cho đơn VietQR hết hạn và tự hủy, kiểm tra tồn kho đã hoàn; thực hiện quy trình tạo đơn mới hoặc hoàn tiền cho khoản chuyển muộn |

### Nhóm C — Mã giảm giá, hủy đơn và đổi trả (Tình huống 14–18)

| STT | Tình huống | Nguyên nhân | Hậu quả nếu không phòng ngừa | Phương án phòng ngừa | Hành vi hệ thống mong đợi | Cách kiểm thử ở Bước 2 |
|---|---|---|---|---|---|---|
| 14 | Nhiều khách dùng lượt mã giảm giá cuối cùng cùng lúc | Mã giới hạn 10 lượt, còn 1 lượt cuối nhưng 2 khách bấm đặt cùng giây | Mã bị dùng vượt ngân sách khuyến mãi | Kiểm tra và tăng lượt dùng mã tuần tự trong cùng giao dịch tạo đơn tại cơ sở dữ liệu | Chỉ 1 khách áp dụng thành công; khách còn lại nhận thông báo mã không còn khả dụng | Tạo mã giới hạn 1 lượt; gửi đồng thời 2 yêu cầu đặt hàng dùng mã đó; xác nhận chỉ 1 đơn áp dụng được |
| 15 | Khách hủy đơn nhiều lần (hoặc chủ shop bấm hủy 2 lần liên tiếp) | Bấm đúp hoặc mạng chậm khi hủy đơn | Tồn kho và lượt mã giảm giá bị hoàn 2 lần gây tồn ảo | Kiểm tra trạng thái đơn và đối chiếu lịch sử trong hàm giao dịch để hoàn kho và hoàn mã đúng 1 lần | Lần hủy đầu tiên đổi trạng thái và hoàn kho/hoàn mã; các lần bấm hủy lặp lại bị từ chối | Gửi 2 yêu cầu hủy liên tiếp cho cùng 1 đơn; xác nhận tồn kho và lượt mã chỉ tăng lại đúng 1 lần |
| 16 | Khách từ chối nhận đơn COD | Khách đổi ý hoặc không liên lạc được khi giao hàng | Tính nhầm doanh thu hoặc tự cộng kho khi hàng chưa về shop | Tách trạng thái `Giao thất bại / Hoàn hàng`; không tính doanh thu và không tự cộng tồn kho | Đơn chuyển `Giao thất bại / Hoàn hàng`, doanh thu bằng 0; tồn kho chỉ tăng khi chủ shop xác nhận đã nhận và kiểm hàng đạt | Chuyển đơn COD đang giao sang `Giao thất bại / Hoàn hàng`; xác nhận doanh thu không tăng và tồn kho chưa tự cộng |
| 17 | Khách muốn đổi size hoặc màu sau khi nhận hàng | Mặc thử bị chật/rộng hoặc muốn đổi màu khác | Tồn kho thực tế lệch với hệ thống nếu chỉ đổi tay bên ngoài | Quy trình đổi hàng gắn mã đơn gốc: nhập lại biến thể cũ sau khi kiểm đạt và xuất biến thể mới | Tồn kho biến thể cũ tăng 1 (nếu đạt chuẩn), biến thể mới giảm 1; lịch sử tồn kho ghi rõ lý do đổi hàng | Thực hiện kiểm nhận hàng đổi trên `/admin`; xác nhận tồn kho hai biến thể cập nhật chính xác và có vết lịch sử |
| 18 | Hàng trả lại bị hỏng, không thể bán tiếp | Sản phẩm bị rách, dính bẩn hoặc mất tem mác khi hoàn về | Nếu cộng lại vào tồn kho bán sẽ giao nhầm hàng lỗi cho khách sau | Bắt buộc chủ shop chọn phân loại khi nhận hàng hoàn: "Đạt chuẩn bán lại" hoặc "Hàng lỗi / hư hỏng" | Khi chọn "Hàng lỗi / hư hỏng", ghi nhận vào lịch sử hao hụt và **giữ nguyên tồn kho bán** (không cộng lại) | Xử lý nhận hàng hoàn với tùy chọn "Hàng lỗi"; xác nhận tồn kho bán không tăng và lịch sử ghi nhận hao hụt |

### Nhóm D — Phân quyền và bảo mật (Tình huống 19–21)

| STT | Tình huống | Nguyên nhân | Hậu quả nếu không phòng ngừa | Phương án phòng ngừa | Hành vi hệ thống mong đợi | Cách kiểm thử ở Bước 2 |
|---|---|---|---|---|---|---|
| 19 | Nhân viên đóng gói cố tình sửa giá đơn hàng hoặc xác nhận thanh toán | Gian lận nội bộ hoặc thử gọi trực tiếp giao diện lập trình (API) quản trị | Thất thoát tiền hàng, sai số liệu kế toán | Kiểm tra vai trò ở máy chủ kết hợp kiểm soát từng dòng dữ liệu (RLS) tại Supabase | Mọi yêu cầu sửa giá hoặc xác nhận thanh toán từ tài khoản nhân viên đều bị từ chối (mã lỗi không đủ quyền) | Đăng nhập tài khoản nhân viên, gọi trực tiếp đường dẫn máy chủ sửa giá đơn và xác nhận thanh toán; xác nhận bị chặn hoàn toàn |
| 20 | Nhân viên đóng gói truy cập báo cáo doanh thu hoặc danh sách khách hàng trái phép | Gõ trực tiếp đường dẫn báo cáo hoặc gọi đường dẫn dữ liệu nội bộ | Lộ doanh thu kinh doanh và danh sách khách hàng của shop | Chặn quyền đọc báo cáo và bảng Khách hàng ở cả máy chủ và tầng cơ sở dữ liệu | Hiển thị thông báo không có quyền truy cập và không trả về bất kỳ số liệu doanh thu hay danh sách khách hàng nào | Đăng nhập tài khoản nhân viên trên tab ẩn danh, thử mở trang và đường dẫn dữ liệu báo cáo/khách hàng; xác nhận bị từ chối |
| 21 | Người ngoài thử truy cập trang quản trị hoặc dữ liệu đơn hàng/khách hàng | Vào `/admin` chưa đăng nhập hoặc dò mã đơn tuần tự | Lộ thông tin cá nhân khách hàng, bị phá hoại dữ liệu cửa hàng | Bắt buộc xác thực Supabase Auth cho `/admin`; khóa đọc công khai qua RLS; dùng mã tra cứu ngẫu nhiên bảo mật cho đơn hàng | Người chưa đăng nhập bị chuyển về màn hình đăng nhập; mọi yêu cầu lấy dữ liệu nội bộ đều bị chặn | Mở tab ẩn danh chưa đăng nhập, thử vào `/admin` và gọi đường dẫn lấy danh sách đơn/khách hàng; xác nhận đều bị chặn |

### Nhóm E — Thông báo Telegram, báo cáo và giao diện (Tình huống 22–25)

| STT | Tình huống | Nguyên nhân | Hậu quả nếu không phòng ngừa | Phương án phòng ngừa | Hành vi hệ thống mong đợi | Cách kiểm thử ở Bước 2 |
|---|---|---|---|---|---|---|
| 22 | Telegram gửi thông báo thất bại | Mạng Telegram chập chờn, hết thời gian chờ hoặc vượt giới hạn tần suất | Nếu thiết kế sai sẽ làm lỗi luôn thao tác đặt hàng và mất đơn khách | Lưu đơn hàng thành công vào cơ sở dữ liệu trước; gửi Telegram độc lập, ghi nhật ký lỗi và tự thử lại | Khách vẫn đặt hàng thành công, đơn hiển thị đủ trên `/admin`; nhật ký ghi `Gửi thất bại` để tự gửi lại hoặc chủ shop bấm gửi lại | Dùng tạm khóa Telegram sai trong môi trường thử nghiệm rồi đặt hàng; xác nhận đơn vẫn lưu thành công và nhật ký ghi lỗi |
| 23 | Telegram gửi thông báo trùng cho cùng một đơn | Hệ thống thử lại khi phản hồi chậm hoặc bấm gửi lại nhiều lần | Nhân viên đóng gói hiểu nhầm thành 2 đơn và đóng dư hàng | Dùng khóa chống trùng duy nhất theo mã đơn + loại thông báo; kiểm tra trạng thái `Đã gửi` trước khi gọi Telegram | Mỗi sự kiện thông báo của một đơn hàng chỉ gửi đúng 1 tin nhắn thành công | Kích hoạt gửi thông báo 2 lần liên tiếp cho cùng 1 đơn đã gửi thành công; xác nhận Telegram chỉ nhận 1 tin |
| 24 | Báo cáo doanh thu tính nhầm đơn đã hủy, đơn COD chưa thu hoặc phí vận chuyển | Cộng dồn tất cả bản ghi đơn hàng mà không lọc trạng thái và không tách phí ship | Chủ shop nắm sai doanh thu thực, tính nhầm lợi nhuận | Áp dụng đúng quy tắc ở Mục 4.3: chỉ tính đơn `Hoàn thành` (đã thanh toán), tách riêng phí ship, trừ đúng hoàn trả hàng | Đơn `Đã hủy`, `Giao thất bại / Hoàn hàng` và đơn `Đang giao hàng` tuyệt đối không cộng vào doanh thu thực | Tạo 1 đơn hoàn thành, 1 đơn đã hủy, 1 đơn COD đang giao; kiểm tra báo cáo chỉ cộng đúng tiền hàng thuần của đơn hoàn thành |
| 25 | Giao diện bị tràn ngang trên điện thoại (`390×844`) | Ảnh quá rộng, bảng kích cỡ hoặc tên sản phẩm dài không xuống dòng | Khách phải kéo ngang khó chịu, bấm nhầm nút, rời bỏ trang mua hàng | Thiết kế ưu tiên màn hình điện thoại ngay từ đầu, giới hạn khung hiển thị theo chiều rộng màn hình, bảng kích cỡ cuộn gọn trong hộp thoại | Mọi màn hình (Lookbook, chi tiết sản phẩm, bảng size, giỏ hàng, thanh toán, `/admin`) hiển thị vừa vặn chiều ngang 390px, không tràn ngang | Kiểm tra toàn bộ trang trên chế độ mô phỏng điện thoại `390×844` ở Bước 2, đo chiều rộng tài liệu không vượt khung nhìn |

---

## 7. Phương án hạ tầng miễn phí

Hệ thống được thiết kế để vận hành ở mức **0 đồng/tháng** trong giai đoạn khởi chạy thử nghiệm (10–15 mẫu sản phẩm), không đăng ký dịch vụ trả phí, không mua tên miền riêng và không yêu cầu nhập thẻ ngân hàng.

### 7.1. Kiến trúc và hạn mức hiện hành (tham chiếu tài liệu chính thức)

| Thành phần | Nền tảng sử dụng | Vai trò trong hệ thống | Hạn mức gói miễn phí hiện hành |
|---|---|---|---|
| Cơ sở dữ liệu, xác thực và lưu ảnh | **Supabase Free** | Lưu dữ liệu sản phẩm, tồn kho, đơn hàng, khách hàng; chạy hàm giao dịch trừ/hoàn kho tập trung; xác thực `/admin`; lưu ảnh sản phẩm | Tối đa 2 dự án hoạt động; 500 MB dung lượng cơ sở dữ liệu (vượt mức sẽ chuyển chỉ đọc); 1 GB lưu trữ tệp ảnh; 10 GB băng thông truyền tải/tháng (5 GB tải trực tiếp + 5 GB tải qua bộ nhớ đệm); 50.000 người dùng đăng nhập hoạt động/tháng; không có sao lưu tự động hằng ngày; **tự động tạm dừng sau 7 ngày không có truy cập** |
| Website, máy chủ xử lý và tác vụ định kỳ | **Cloudflare Workers Free** | Cung cấp giao diện cửa hàng, trang quản trị và xử lý nghiệp vụ bảo mật trên tên miền miễn phí `*.workers.dev`; chạy tác vụ định kỳ (Cron Triggers) mỗi 5 phút để giải phóng đơn quá hạn và gửi lại Telegram lỗi | 100.000 lượt truy cập/ngày; 10 ms thời gian xử lý CPU/lượt (không tính thời gian chờ phản hồi mạng); 128 MB bộ nhớ; tối đa 50 lượt kết nối phụ mỗi yêu cầu; hỗ trợ tối đa 5 tác vụ định kỳ (Cron Triggers) |
| Thông báo tự động | **Telegram Bot API (Miễn phí)** | Gửi tin nhắn đơn hàng mới cho Chủ shop và tin đóng gói cho Nhân viên | Miễn phí sử dụng; giới hạn khoảng 20 tin nhắn/phút trong cùng 1 nhóm chat và khoảng 1 tin nhắn/giây với chat cá nhân |
| Quản lý mã nguồn | **GitHub Free** | Lưu trữ tài liệu đặc tả và mã nguồn dự án | Không giới hạn kho mã nguồn công khai và riêng tư; giới hạn tệp đơn tối đa 100 MB (khuyến nghị tổng dung lượng kho dưới 1 GB) |

### 7.2. Đánh giá khả năng vận hành với quy mô shop nhỏ và tính khả thi ở Bước 2

- **Dung lượng cơ sở dữ liệu (500 MB):** Dữ liệu văn bản của 15 mẫu sản phẩm (~100 biến thể) và vài nghìn đơn hàng mỗi năm chỉ chiếm khoảng vài chục MB (dưới 10% hạn mức).
- **Dung lượng ảnh và băng thông (1 GB lưu trữ, 10 GB băng thông/tháng):**
  - Ảnh chụp trực tiếp từ điện thoại thường nặng 3–8 MB/ảnh; vì vậy ở Bước 2 hệ thống sẽ **tự động nén và thu nhỏ ảnh ngay trên trình duyệt** khi chị Linh tải ảnh lên `/admin` xuống mức tối ưu hiển thị điện thoại (khoảng 120–180 KB/ảnh).
  - Với 15 mẫu × 6 ảnh = 90 ảnh đã nén, tổng dung lượng lưu trữ chỉ khoảng **15–20 MB** (rất xa ngưỡng 1 GB), và hạn mức băng thông đáp ứng tốt khoảng **1.500–2.500 lượt khách xem đầy đủ mỗi tháng** (cao hơn đáng kể nhờ bộ nhớ đệm trình duyệt).
- **Xử lý nhẹ trong ngưỡng 10 ms CPU của Cloudflare Workers Free:**
  - Giao dịch trừ kho, trừ lượt mã giảm giá và hoàn kho được thực thi bằng hàm giao dịch tập trung ngay trên Supabase (giảm tối đa số lượt gọi qua lại và đảm bảo toàn vẹn dữ liệu).
  - Mã VietQR động được tạo bằng đường dẫn chuẩn hoặc dựng ngay trên trình duyệt khách hàng, không xử lý vẽ ảnh nặng trên máy chủ Workers.
  - Kết hợp tác vụ định kỳ 5 phút (Cron Trigger) với cơ chế kiểm tra tức thời khi đặt đơn mới giúp giải phóng đơn hết hạn kịp thời ngay cả khi khách đặt sát mốc 30 phút.
- **Lưu lượng truy cập và Telegram:** 100.000 lượt/ngày và 20 tin nhắn/phút/nhóm hoàn toàn dư dả cho quy mô shop thời trang mới mở bán trực tuyến.

### 7.3. Giới hạn cần lưu ý và kế hoạch dài hạn

- **Không cam kết miễn phí vĩnh viễn:** Hạn mức và chính sách gói miễn phí phụ thuộc vào từng nhà cung cấp (Supabase, Cloudflare, Telegram, GitHub) và có thể thay đổi theo thời gian.
- **Rủi ro tạm dừng sau 7 ngày không có truy cập trên Supabase Free:** Nếu website và trang quản trị không có bất kỳ lượt truy cập nào trong 7 ngày liên tiếp, cơ sở dữ liệu sẽ tự tạm dừng và cần mở lại thủ công trên bảng điều khiển Supabase. Khi shop vận hành đều đặn hằng ngày, tình trạng này sẽ không xảy ra.
- **Không có sao lưu tự động trên Supabase Free:** Chị Linh sử dụng chức năng xuất dữ liệu (tệp CSV) trên `/admin` hằng tuần hoặc hằng tháng để chủ động lưu dự phòng danh sách đơn hàng và khách hàng.
- **Ngưỡng cân nhắc nâng cấp sau này:** Khi shop mở rộng lên hàng trăm mẫu, lượng truy cập vượt ngưỡng băng thông miễn phí, hoặc cần sao lưu tự động hằng ngày và tên miền thương hiệu riêng (`.vn`/`.com`), shop có thể nâng cấp gói dịch vụ phù hợp mà không cần xây lại hệ thống.

### 7.4. Đầu mục cần chị Linh xác nhận và cung cấp trước khi mở Bước 2

| STT | Đầu mục cần chuẩn bị | Trạng thái |
|---|---|---|
| 1 | Phản hồi **Đồng ý** hoặc **Sửa nhẹ** cho 7 câu hỏi nghiệp vụ ở Mục 2 | Chờ chị Linh xác nhận |
| 2 | Tên thương hiệu, logo (nếu có) và tông màu chủ đạo mong muốn | Chờ chị Linh cung cấp |
| 3 | Thông tin tài khoản ngân hàng nhận VietQR (Tên ngân hàng, Số tài khoản, Tên chủ tài khoản) | Chờ chị Linh cung cấp |
| 4 | Bộ ảnh thật, tên mẫu, màu sắc, giá bán và tồn kho ban đầu cho 10–15 mẫu | Chờ chị Linh cung cấp |
| 5 | Bảng thông số kích cỡ S/M/L chuẩn theo form đồ của shop | Chờ chị Linh cung cấp |
| 6 | Xác nhận nhóm/tài khoản Telegram nhận thông báo đơn hàng và đóng gói | Chờ chị Linh xác nhận |

**Xác nhận phê duyệt Bước 1 (Chị Linh):**
- `[ ]` Duyệt toàn bộ đặc tả `SPEC.md` (hoặc kèm các ghi chú sửa nhẹ ở Mục 2) để chuyển sang Bước 2 triển khai sản phẩm.
