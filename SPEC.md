# ĐẶC TẢ NGHIỆP VỤ VÀ THIẾT KẾ GIẢI PHÁP — WEBSITE BÁN HÀNG SHOP THỜI TRANG NỮ (CHỊ LINH)

Phiên bản tài liệu: 1.2 (Bản trình duyệt Bước 1 — Hoàn thiện sau vòng kiểm định cuối, chờ khách hàng xác nhận)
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
- Quản lý tồn kho tách 3 chỉ số (tồn vật lý, tồn đang giữ, tồn khả dụng); giữ hàng ngay khi tạo đơn thành công kèm cơ chế tự giải phóng cho đơn chuyển khoản bỏ dở, đồng thời có nút "Tôi đã chuyển khoản" để hạn chế hủy nhầm đơn khách chuyển tiền vào ban đêm.
- Dùng mã VietQR động điền sẵn số tiền và mã đơn hàng, nhưng tách bạch rõ giữa việc "tạo mã chuyển khoản" và "xác nhận đã nhận tiền".
- Tách riêng "Trạng thái xử lý đơn hàng" và "Trạng thái thanh toán" trong hệ thống, đi kèm nút thao tác gộp 1 chạm trên điện thoại để chủ shop thao tác nhanh mà không bị nhầm giữa COD và chuyển khoản.
- Áp dụng bảo mật nhiều lớp (đăng nhập xác thực, kiểm soát quyền theo cả dòng và trường dữ liệu tại máy chủ và cơ sở dữ liệu) kết hợp tính lại toàn bộ giá trị đơn hàng ở phía máy chủ.
- Lưu đơn hàng kèm bản ghi sự kiện thông báo trong cùng một giao dịch cơ sở dữ liệu trước rồi mới gửi Telegram độc lập, có nhật ký gửi lại và nhận diện thông báo trùng.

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
- **Phân tách 3 chỉ số tồn kho cho từng biến thể (Màu + Size):**
  - *Tồn kho vật lý:* Tổng số chiếc thực tế đang nằm trên kệ tại shop.
  - *Tồn kho đang giữ:* Số chiếc đang được giữ cho các đơn hàng chưa bàn giao vận chuyển (`Chờ xác nhận`, `Đã xác nhận`).
  - *Tồn kho khả dụng:* Số chiếc khách mới có thể đặt mua (`Tồn kho vật lý - Tồn kho đang giữ`, luôn `>= 0`).
  - Khi chủ shop kiểm kê kho, hệ thống chỉ điều chỉnh *Tồn kho vật lý* (và chặn không cho chỉnh thấp hơn *Tồn kho đang giữ* hiện tại) để thao tác kiểm kê không ghi đè sai số hàng đã giữ cho đơn khách.
- **Thời điểm giữ và xuất tồn kho:** Tăng *Tồn kho đang giữ* (giảm *Tồn kho khả dụng*) ngay tại thời điểm đơn hàng được tạo thành công. Khi đơn chuyển sang `Đang giao hàng`, hệ thống trừ đồng thời *Tồn kho vật lý* và *Tồn kho đang giữ*.
- **Thời hạn giữ hàng với đơn chuyển khoản (xử lý đủ 4 trường hợp thực tế):**
  - *Đơn bỏ dở chưa báo chuyển khoản:* Nếu khách tạo đơn VietQR nhưng **chưa bấm nút "Tôi đã chuyển khoản"**, hệ thống giữ hàng trong **30 phút**. Quá 30 phút sẽ tự động hủy đơn và giải phóng *Tồn kho đang giữ* để khách khác mua.
  - *Đơn khách đã bấm "Tôi đã chuyển khoản" (hết hạn 24 giờ):* Trạng thái thanh toán chuyển sang `Chờ đối soát` và thời hạn đối soát là **24 giờ** để chị Linh kiểm tra vào sáng hôm sau. Quá 24 giờ, hệ thống **không tự động hủy mù quáng** mà chuyển sang trạng thái cảnh báo `Quá hạn đối soát` và gửi nhắc nhở riêng cho chủ shop tự kiểm tra sao kê rồi quyết định xác nhận tiền hoặc hủy đơn (tránh hủy nhầm đơn đã có tiền thật).
  - *Đơn đã thanh toán một phần:* Không bao giờ bị tác vụ tự động hủy vì shop đã nhận một phần tiền của khách; hệ thống chỉ nhắc chủ shop liên hệ khách chuyển bổ sung hoặc hủy thủ công kèm hoàn đúng số tiền đã nhận.
  - *Khách báo chuyển khoản giả:* Nếu chủ shop kiểm tra sao kê không thấy tiền về, chủ shop hủy đơn với lý do "Không nhận được tiền" để giải phóng hàng đang giữ. Mỗi số điện thoại chỉ được giữ tối đa 2 đơn đang chờ đối soát cùng lúc; nếu một số điện thoại lặp lại hành vi báo chuyển khoản giả nhiều lần, chủ shop có thể đánh dấu hạn chế (chỉ giữ tối đa 30 phút).
  - *Chủ shop đối soát đúng lúc tác vụ tự động hủy đang chạy:* Cả hai thao tác đều khóa bản ghi đơn hàng theo thứ tự tuần tự tại cơ sở dữ liệu nên chỉ một thao tác diễn ra trước thành công. Nếu chủ shop xác nhận trước, tác vụ hủy tự bỏ qua; nếu tác vụ hủy chạy trước tích tắc đó, hệ thống báo rõ cho chủ shop biết đơn vừa hủy để xử lý theo quy trình chuyển khoản muộn (tạo đơn mới nếu còn hàng hoặc hoàn tiền).
- **Hai khách mua chiếc cuối cùng đồng thời:** Hệ thống xử lý khóa tạm tuần tự ngay tại cơ sở dữ liệu; chỉ 1 khách đặt hàng thành công, khách còn lại nhận thông báo ngay trên màn hình rằng màu/size này vừa hết hàng, thiết kế nhằm ngăn tồn kho khả dụng bị âm.
- **Điều kiện hoàn tồn kho:**
  - Hủy đơn trước khi xuất kho hoặc đơn chuyển khoản bỏ dở quá 30 phút: tự động giải phóng *Tồn kho đang giữ* đúng 1 lần.
  - Khách từ chối nhận hàng COD hoặc trả hàng sau khi đã giao đi: **không tự động cộng lại tồn kho**. Chủ shop chỉ cộng lại vào *Tồn kho vật lý* sau khi nhận lại hàng thực tế và kiểm tra sản phẩm còn nguyên vẹn, đủ điều kiện bán tiếp.

**Lý do lựa chọn phương án:**
- Giữ hàng ngay khi tạo đơn giúp giảm thiểu tối đa tình trạng bán lố khi còn 1 sản phẩm; tách 3 chỉ số tồn kho giúp kiểm kê thực tế không làm lệch các đơn đang chờ đóng gói.
- Không tự hủy đơn `Chờ đối soát` quá 24 giờ hay đơn `Thanh toán một phần` giúp bảo vệ khách đã chuyển tiền thật, đồng thời giới hạn 2 đơn/SĐT giúp hạn chế tình trạng bấm báo chuyển khoản giả để giam hàng.
- Không tự cộng kho với hàng hoàn giúp tránh bán nhầm sản phẩm bị rách, bẩn hoặc thất lạc trên đường vận chuyển.

**Xác nhận của chị Linh:**
- `[ ]` Đồng ý với phương án khuyến nghị (tách 3 chỉ số tồn kho, giữ 30 phút nếu chưa báo chuyển khoản, chuyển cảnh báo sau 24 giờ nếu đã báo chuyển khoản, chỉ cộng kho hàng trả sau khi kiểm hàng).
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
- **Kiểm soát chống trùng giao dịch và giới hạn hoàn tiền:**
  - Khi chủ shop xác nhận giao dịch chuyển khoản, hệ thống ghi nhận **mã giao dịch ngân hàng** (hoặc mã tham chiếu sao kê) kèm số tiền thực nhận. Hệ thống kiểm tra duy nhất mã giao dịch ngân hàng để chống ghi nhận trùng một khoản tiền hai lần hoặc gán nhầm cùng một khoản tiền cho nhiều đơn hàng khác nhau (trường hợp khách gộp 1 lần chuyển cho 2 đơn sẽ có chế độ phân bổ rõ số tiền cho từng đơn để tổng phân bổ không vượt số tiền giao dịch).
  - *Quy trình hoàn tiền:* Chỉ chủ shop thực hiện, ghi rõ loại hoàn tiền (`Hoàn tiền hủy đơn trước khi giao`, `Hoàn tiền trả hàng sau hoàn thành`, hoặc `Hoàn tiền chuyển thừa`), số tiền hoàn, ngày hoàn và mã giao dịch hoàn. Hệ thống kiểm tra chặt tại cơ sở dữ liệu để **tổng số tiền hoàn của một đơn hàng không bao giờ vượt quá tổng số tiền thực nhận** của đơn đó.

**Lý do lựa chọn phương án:**
- VietQR động giải quyết trực tiếp nỗi đau khách gõ sai tiền hoặc quên ghi mã đơn mà không tốn phí giao dịch trung gian.
- Yêu cầu chủ shop đối soát thực nhận kèm kiểm soát mã giao dịch ngân hàng và trần hoàn tiền giúp giảm thiểu đáng kể rủi ro ảnh chụp chuyển khoản giả, gán trùng giao dịch hoặc hoàn nhầm vượt số tiền đã thu.
- Không mở lại đơn đã hủy mà tạo đơn mới khi khách chuyển muộn giúp hạn chế tối đa sai lệch sổ tồn kho và sổ kế toán.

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
- **Nhận diện khách hàng quay lại và giới hạn thực tế (không cần tài khoản):** Nhận diện dựa trên **số điện thoại đặt hàng** đã chuẩn hóa. Mã dành riêng cho khách quay lại chỉ áp dụng được khi số điện thoại đó đã có ít nhất **1 đơn hàng ở trạng thái "Hoàn thành"** trước đó trong hệ thống. (Chủ shop vẫn có thể tạo mã công khai cho mọi khách khi chạy chương trình chung).
  - *Giới hạn cần lưu ý:* Vì web không bắt khách đăng nhập hay xác minh mã OTP để giữ trải nghiệm đặt hàng 1 trang nhanh gọn và tiết kiệm chi phí, cách nhận diện theo số điện thoại có giới hạn là nếu người khác biết số điện thoại của khách cũ thì vẫn có thể thử áp mã, hoặc khách cũ đổi số điện thoại mới sẽ chưa được tự động nhận diện. Hệ thống giảm nhẹ rủi ro bằng giới hạn số lượt dùng trên mỗi số điện thoại và thông báo lỗi chung; **không tự ý bổ sung hệ thống xác minh OTP hay đăng nhập phức tạp** trừ khi chị Linh yêu cầu sau này.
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
  - **Nhân viên đóng gói:** Chỉ nhìn thấy các đơn ở trạng thái `Đã xác nhận` cần đóng gói (và đơn `Đang giao hàng` vừa bàn giao gần đây nhưng đã che số điện thoại và địa chỉ chi tiết), kèm thông tin phục vụ soạn hàng (mã đơn, mẫu, màu, size, số lượng, ghi chú đóng gói và thông tin người nhận để dán phiếu giao). Chỉ được phép cập nhật từ `Đã xác nhận` sang `Đang giao hàng`. **Không được phép** xem giá bán, tổng tiền đơn hàng, danh sách khách hàng, lịch sử đơn cũ hay báo cáo doanh thu (chặn theo cả dòng và trường dữ liệu ngay từ cơ sở dữ liệu và máy chủ, không chỉ ẩn trên giao diện); không được sửa giá, xác nhận thanh toán, tạo/sửa mã giảm giá hay xóa đơn hàng.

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
- **Khách đổi size hoặc màu:** Áp dụng trong vòng **7 ngày** kể từ khi nhận hàng với điều kiện sản phẩm còn nguyên tem mác, chưa qua sử dụng hay giặt ủi. Khi nhận lại hàng cũ đạt chuẩn, chủ shop thao tác nhập lại tồn kho vật lý cho biến thể cũ và xuất biến thể mới (ghi chú liên kết mã đơn gốc) để tồn kho từng size/màu giữ độ khớp cao với kệ hàng.
- **Trả hàng và hoàn tiền (toàn phần hoặc một phần):**
  - Chỉ hoàn tiền sau khi shop đã nhận lại hàng và kiểm tra đạt điều kiện. Thời gian hoàn tiền qua chuyển khoản trong 1–3 ngày làm việc.
  - Nếu khách mua nhiều món (có hưởng mã giảm giá hoặc miễn phí vận chuyển) nhưng **trả lại một phần hàng** làm giá trị các món giữ lại không còn đủ điều kiện ưu đãi ban đầu, số tiền hoàn sẽ trừ lại phần ưu đãi không còn hợp lệ để shop không bị lỗ.
  - Nếu lỗi thuộc về shop (giao nhầm mẫu/size, hàng lỗi sản xuất) thì shop chịu phí vận chuyển; nếu đổi/trả theo nhu cầu cá nhân thì khách chịu phí vận chuyển.
- **Nguyên tắc tồn kho bắt buộc:** Hệ thống không tự động cộng tồn kho khi hàng đã rời kho mà shop chưa nhận lại và kiểm tra thực tế. Hàng trả về bị hư hỏng sẽ được ghi nhận vào mục "Hàng lỗi / hao hụt", không cộng lại vào tồn kho bán.

**Lý do lựa chọn phương án:**
- Phí vận chuyển rõ ràng giúp khách dễ quyết định ngay trên 1 trang đặt hàng.
- Quy định rõ việc tính lại ưu đãi khi trả hàng một phần và kiểm hàng trước khi nhập kho giúp bảo vệ biên lợi nhuận và giữ số liệu tồn kho chính xác.

**Xác nhận của chị Linh:**
- `[ ]` Đồng ý với phương án khuyến nghị.
- `[ ]` Sửa nhẹ (ghi chú điều chỉnh của chị Linh về phí vận chuyển, ngưỡng miễn phí hoặc số ngày đổi trả: ........................................).

---

### Câu 6. Thông báo đơn hàng qua Telegram

**Vấn đề cần làm rõ:**
- Trong tin nhắn ban đầu, chị Linh đề nghị *"có đơn mới thì báo ngay về Telegram cho nhân viên đóng hàng"*. Tuy nhiên với đơn chuyển khoản VietQR chưa trả tiền hoặc đơn COD chưa duyệt, nếu báo ngay cho nhân viên đóng hàng thì có nguy cơ đóng gói nhầm. Chị Linh muốn chọn thời điểm nào để gửi thông báo cho nhân viên?
- Có cần che bớt số điện thoại, địa chỉ chi tiết và giá tiền trong tin nhắn gửi nhân viên không?
- Khi mạng Telegram lỗi hoặc phản hồi chậm gây nguy cơ mất tin hoặc lặp tin thì xử lý thế nào?

**Phương án khuyến nghị:**
- **Thời điểm và đối tượng nhận thông báo (cần chị Linh xác nhận rõ):**
  - *Phương án khuyến nghị (tách 2 bước an toàn):* **Kênh Chủ shop** nhận thông báo **ngay khi có đơn hàng mới** (đủ thông tin sản phẩm, phương thức thanh toán, tổng tiền) và khi khách bấm "Tôi đã chuyển khoản". **Kênh Nhân viên đóng gói** nhận thông báo **ngay khi chủ shop duyệt đơn sang `Đã xác nhận`** (đơn COD đã duyệt hoặc đơn VietQR đã nhận đủ tiền), và tin nhắn gửi nhân viên **không hiển thị giá tiền/tổng đơn**.
  - *Phương án thay thế (giữ đúng ý báo ngay khi có đơn mới cho nhân viên):* Gửi ngay vào nhóm nhân viên khi có đơn mới nhưng bỏ số tiền và gắn nhãn nổi bật `[CHỜ CHỦ SHOP DUYỆT - CHƯA ĐÓNG GÓI]` cho tới khi có tin xác nhận duyệt.
- **Che thông tin nhạy cảm trên Telegram:** Tin nhắn Telegram mặc định **che giữa số điện thoại** (ví dụ `090***1234`) và **chỉ hiển thị quận/huyện, tỉnh/thành phố** (không gửi số nhà chi tiết) nhằm hạn chế lộ dữ liệu khách hàng trên ứng dụng chat. Thông tin giao hàng đầy đủ được xem trong trang quản trị đã đăng nhập.
- **Không làm mất đơn và không mất sự kiện thông báo:** Bản ghi sự kiện thông báo (`Chờ gửi`) được tạo **ngay trong cùng một giao dịch cơ sở dữ liệu với thao tác lưu đơn hàng** (mô hình hộp thư đi). Nhờ vậy, kể cả khi máy chủ gặp sự cố ngay sau khi lưu đơn hoặc mạng Telegram lỗi, đơn hàng vẫn an toàn và bản ghi `Chờ gửi` vẫn còn trong cơ sở dữ liệu để tác vụ định kỳ gửi bù (tối đa 3 lần giãn cách) hoặc chủ shop bấm "Gửi lại thông báo" trên `/admin`.
- **Kiểm soát gửi lại và nhận diện thông báo trùng (không cam kết tuyệt đối 1 lần duy nhất trong mọi lỗi mạng):** Mỗi sự kiện thông báo gắn khóa nhận diện duy nhất theo mã đơn + loại sự kiện để giảm thiểu việc gửi lặp. Tuy nhiên, trong trường hợp mạng bị đứt đúng lúc Telegram đã nhận tin nhưng chưa kịp phản hồi về máy chủ, lần thử lại vẫn có thể tạo ra tin nhắn thứ hai. Vì vậy, mọi tin nhắn đều in rõ **Mã đơn hàng**, loại sự kiện và gắn nhãn `[Gửi lại]` nếu gửi từ hàng đợi thử lại để nhân viên nhận biết ngay nếu trùng, tránh đóng dư hàng.

**Lý do lựa chọn phương án:**
- Tách tin đơn mới cho Chủ shop và tin đóng gói cho Nhân viên giúp giảm thiểu tối đa nguy cơ đóng nhầm đơn chưa thanh toán hoặc lộ doanh thu, đồng thời vẫn để chị Linh quyền chọn giữ cách báo ngay cho nhân viên nếu muốn.
- Tạo bản ghi sự kiện trong cùng giao dịch lưu đơn giúp không bỏ sót thông báo ngay cả khi máy chủ gián đoạn đột ngột, và chấp nhận thực tế kỹ thuật mạng một cách minh bạch thay vì hứa hẹn quá mức.

**Xác nhận của chị Linh:**
- `[ ]` Đồng ý với phương án khuyến nghị (Chủ shop nhận báo đơn mới ngay lập tức; Nhân viên nhận báo khi đơn đã duyệt `Đã xác nhận`, ẩn giá tiền, che SĐT và địa chỉ chi tiết).
- `[ ]` Sửa nhẹ (ví dụ: giữ nguyên báo ngay vào nhóm nhân viên khi có đơn mới kèm nhãn `[CHỜ DUYỆT]`, hoặc thay đổi mức che SĐT: ........................................).

---

### Câu 7. Giao diện và trải nghiệm mua hàng trên điện thoại

**Vấn đề cần làm rõ:**
- Phong cách nhận diện thương hiệu, nguồn ảnh sản phẩm và danh mục thời trang ban đầu của shop như thế nào?
- Cách hiển thị bộ lọc, bảng hướng dẫn chọn kích cỡ (Size Chart), sản phẩm hết hàng và biểu mẫu đặt hàng 1 trang?

**Phương án khuyến nghị:**
- **Ưu tiên điện thoại (chuẩn màn hình `390×844`):** Toàn bộ giao diện thiết kế cho thao tác một tay trên điện thoại, ảnh Lookbook hiển thị sắc nét, nút chọn kích cỡ và nút đặt hàng đủ lớn dễ bấm, hướng tới không bị tràn ngang màn hình (sẽ đo đạc kiểm thử thực tế trên `390×844` ở Bước 2).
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
3. **Điều chỉnh tồn kho:** Nhập thêm hàng hoặc kiểm kê điều chỉnh **tồn kho vật lý** theo từng biến thể Size/Màu kèm lý do lưu vào lịch sử tồn kho. Hệ thống không cho phép chỉnh tồn kho vật lý thấp hơn số lượng đang giữ cho đơn hàng để tránh ghi đè sai hàng khách đã đặt.
4. **Xử lý đơn hàng và xác nhận thanh toán:** Kiểm tra đơn mới (hệ thống có cảnh báo nhắc các đơn COD chờ xác nhận quá 24 giờ), đối chiếu biến động số dư ngân hàng cho đơn VietQR rồi bấm nút 1 chạm xác nhận thanh toán và duyệt đóng gói.
5. **Quản lý mã giảm giá:** Tạo mới, bật/tắt hoặc theo dõi số lượt đã dùng của từng mã khuyến mãi.
6. **Xử lý hủy đơn, đổi trả và hoàn tiền:** Hủy đơn chưa giao (hệ thống tự hoàn kho và hoàn lượt mã đúng 1 lần; có cảnh báo nhắc báo nhân viên nếu đơn đã sang bước đóng gói), kiểm tra hàng hoàn/đổi trả thực tế để phân loại nhập kho bán lại hay hàng lỗi, và ghi nhận giao dịch hoàn tiền.
7. **Xem báo cáo doanh thu và xuất dữ liệu dự phòng:** Xem doanh thu thực theo ngày/tuần/tháng và xuất danh sách đơn hàng, khách hàng ra tệp bảng tính (CSV) định kỳ để lưu dự phòng.

### 3.3. Luồng nhân viên đóng gói

1. **Đăng nhập:** Nhân viên đăng nhập `/admin` bằng tài khoản nhân viên đóng gói.
2. **Tiếp nhận đơn cần xử lý:** Hệ thống chỉ hiển thị các đơn ở trạng thái `Đã xác nhận` (đơn COD đã duyệt hoặc đơn VietQR đã nhận đủ tiền) thông qua góc nhìn dữ liệu đóng gói riêng (không chứa cột giá bán, giảm giá hay tổng tiền). Nhân viên không nhìn thấy đơn chưa duyệt, danh sách khách hàng cũ hay báo cáo doanh thu.
3. **Soạn hàng và kiểm tra:** Đối chiếu mã đơn, tên mẫu, màu sắc, kích cỡ, số lượng, ghi chú đóng gói và thông tin người nhận để đóng gói, dán phiếu giao hàng.
4. **Cập nhật trạng thái:** Sau khi đóng gói và bàn giao đơn vị vận chuyển, nhân viên bấm chuyển trạng thái sang `Đang giao hàng` (nhập mã vận đơn nếu có). Sau khi đơn chuyển sang `Đang giao hàng`, thông tin số điện thoại và địa chỉ chi tiết của khách được tự động che bớt trên giao diện nhân viên.

### 3.4. Luồng thanh toán (tách riêng VietQR và COD)

**Nhánh A — Chuyển khoản VietQR động:**
1. Khách chọn "Chuyển khoản VietQR" và bấm "Đặt hàng".
2. Hệ thống tạo đơn ở trạng thái `Chờ xác nhận`, thanh toán `Chưa thanh toán`, tăng *tồn kho đang giữ* (thời hạn 30 phút) và sinh mã VietQR động điền sẵn số tài khoản shop, số tiền chính xác và mã đơn hàng.
3. Khách quét mã chuyển khoản và bấm nút **"Tôi đã chuyển khoản"** (chuyển thanh toán sang `Chờ đối soát`, thời hạn đối soát 24 giờ).
   - Nếu quá 30 phút khách **chưa bấm** báo chuyển khoản: tác vụ định kỳ (hoặc kiểm tra tức thời khi có đơn mới) tự động hủy đơn và giải phóng *tồn kho đang giữ* + hoàn lượt mã giảm giá đúng 1 lần.
   - Nếu quá 24 giờ kể từ lúc khách bấm báo chuyển khoản mà chủ shop chưa đối soát: hệ thống **không tự hủy** mà chuyển sang trạng thái cảnh báo `Quá hạn đối soát` và gửi nhắc nhở riêng cho chủ shop tự kiểm tra sao kê rồi quyết định xác nhận hoặc hủy.
   - Nếu đơn đã ở trạng thái `Thanh toán một phần`: không bao giờ bị tác vụ tự động hủy.
   - Trường hợp chủ shop bấm xác nhận thanh toán cùng tích tắc tác vụ tự động hủy đang chạy: giao dịch khóa bản ghi đơn hàng đảm bảo chỉ một thao tác thực thi trước; thao tác đến sau nhận thông báo trạng thái mới nhất để xử lý phù hợp.
4. Chủ shop kiểm tra biến động số dư ngân hàng và nhập mã giao dịch ngân hàng (chống ghi trùng hoặc gán cùng 1 khoản tiền cho nhiều đơn):
   - *Đúng đủ số tiền:* Bấm **"Đã nhận đủ tiền & Duyệt đóng gói"** → thanh toán sang `Đã thanh toán`, đơn sang `Đã xác nhận`, hệ thống tạo sự kiện gửi thông báo đóng gói cho nhân viên (theo cấu hình kênh chị Linh chốt ở Câu 6).
   - *Chuyển thiếu / thừa / sai nội dung / báo chuyển khoản giả:* Xử lý theo quy trình đối soát ở Câu 1 và Câu 2, ghi nhận số tiền thực nhận (hoặc hủy đơn nếu không nhận được tiền) và lý do.
   - *Chuyển tiền sau khi đơn đã quá hạn bị hủy:* Tạo đơn mới gắn liên kết mã đơn cũ (nếu còn hàng) hoặc hoàn tiền 100% (nếu hết hàng), đảm bảo tổng hoàn không vượt số tiền thực nhận.

**Nhánh B — Thanh toán khi nhận hàng (COD):**
1. Khách chọn "Thanh toán khi nhận hàng (COD)" và bấm "Đặt hàng".
2. Hệ thống kiểm tra giới hạn đơn chờ duyệt (tối đa 2 đơn `Chờ xác nhận` cùng lúc trên mỗi số điện thoại để chống giam kho ảo), tạo đơn ở trạng thái `Chờ xác nhận`, thanh toán `Chưa thanh toán` và giữ tồn kho ngay lập tức.
3. Chủ shop kiểm tra đơn và duyệt sang `Đã xác nhận` → gửi thông báo đóng gói cho nhân viên.
4. Nhân viên đóng gói và chuyển sang `Đang giao hàng` (trạng thái thanh toán vẫn là `Chưa thanh toán`).
5. Khi hoàn tất giao hàng:
   - *Khách nhận và trả tiền:* Sau khi đối soát tiền thu hộ, chủ shop bấm **"Đã thu hộ COD & Hoàn thành"** → thanh toán sang `Đã thanh toán` và đơn sang `Hoàn thành`.
   - *Khách từ chối nhận:* Chuyển sang `Giao thất bại / Hoàn hàng`; không tính doanh thu; chỉ nhập lại tồn kho sau khi shop nhận lại kiện hoàn và kiểm tra hàng còn nguyên vẹn.

### 3.5. Luồng tự động hóa thông báo Telegram

1. **Lưu đơn kèm bản ghi sự kiện trong cùng một giao dịch:** Khi máy chủ lưu đơn hàng mới (hoặc cập nhật duyệt đóng gói) vào cơ sở dữ liệu Supabase, hệ thống đồng thời tạo bản ghi sự kiện thông báo ở trạng thái `Chờ gửi` (gắn khóa nhận diện duy nhất theo mã đơn + loại sự kiện) ngay trong cùng giao dịch đó. Nhờ vậy, kể cả khi máy chủ gặp lỗi ngay sau khi lưu đơn, sự kiện thông báo vẫn nằm an toàn trong cơ sở dữ liệu và không bị thất lạc.
2. **Gửi tin nhắn độc lập:** Sau khi giao dịch lưu dữ liệu hoàn tất, máy chủ định dạng nội dung theo đúng kênh nhận (luôn in rõ `Mã đơn hàng`, che SĐT, ẩn địa chỉ chi tiết; bỏ giá tiền trên kênh nhân viên) và gọi Telegram Bot API.
3. **Ghi nhận kết quả:** Nếu Telegram phản hồi thành công, cập nhật `Đã gửi` kèm thời điểm. Nếu Telegram lỗi mạng, quá hạn chờ phản hồi hoặc vượt giới hạn tần suất, cập nhật `Gửi thất bại` kèm mã lỗi; đơn hàng của khách vẫn hoàn toàn hợp lệ.
4. **Kiểm soát gửi lại và nhận diện thông báo trùng:** Tác vụ định kỳ quét các bản ghi `Chờ gửi` / `Gửi thất bại` để gửi bù tối đa 3 lần (có giãn cách), kèm nút "Gửi lại thông báo" cho chủ shop trên `/admin`. Trước khi gửi lại đều kiểm tra trạng thái để giảm thiểu gửi lặp; riêng các tin gửi từ hàng đợi thử lại được gắn nhãn `[Gửi lại]` kèm `Mã đơn hàng` để nhân viên nhận biết ngay nếu mạng trước đó bị đứt sau khi Telegram đã nhận tin.

---

## 4. Thiết kế các nhóm dữ liệu (mức nghiệp vụ trên Supabase)

Thiết kế được giữ gọn gàng, phù hợp với shop thời trang 10–15 mẫu nhưng đủ chặt chẽ để không sai lệch tồn kho hay sổ sách kế toán. Ở Bước 1 chỉ đặc tả ở mức nghiệp vụ, chưa tạo cơ sở dữ liệu hay viết câu lệnh triển khai.

### 4.1. Danh sách các nhóm dữ liệu chính

| Nhóm dữ liệu | Vai trò nghiệp vụ | Thông tin cốt lõi cần lưu |
|---|---|---|
| 1. Danh mục sản phẩm | Phân loại quần áo để khách dễ lọc | Tên danh mục, đường dẫn thân thiện, thứ tự hiển thị, trạng thái bật/ẩn |
| 2. Sản phẩm | Lưu thông tin chung của từng mẫu | Mã sản phẩm, danh mục, tên mẫu, mô tả chất liệu/form dáng, giá bán hiện tại, trạng thái (đang bán / tạm ẩn / ngừng bán), thời điểm cập nhật giá gần nhất |
| 3. Biến thể sản phẩm | Quản lý từng tổ hợp Màu sắc và Kích cỡ | Liên kết sản phẩm, màu sắc, kích cỡ (S/M/L), mã biến thể riêng cho từng mẫu-màu-size, giá riêng (nếu khác giá chung), **tồn kho vật lý**, **tồn kho đang giữ**, **tồn kho khả dụng** (`vật lý - đang giữ`), trạng thái bán |
| 4. Hình ảnh và bảng kích cỡ | Hiển thị Lookbook và hỗ trợ chọn đúng size | Danh sách ảnh đã nén theo sản phẩm và theo màu (ảnh bìa, ảnh Lookbook, thứ tự); bảng thông số kích cỡ gắn theo danh mục hoặc sản phẩm |
| 5. Lịch sử biến động tồn kho | Truy vết mọi thay đổi số lượng trong kho | Liên kết biến thể, liên kết đơn hàng (nếu có), loại biến động (nhập kho, giữ hàng khi đặt, xuất kho khi giao, giải phóng hàng giữ do hủy/hết hạn, kiểm kê tồn vật lý, hàng hoàn đạt chuẩn, hàng hoàn hỏng, đổi hàng), thay đổi tồn vật lý/đang giữ, tồn trước/sau, người thao tác, thời điểm, ghi chú |
| 6. Khách hàng | Nhận diện khách quay lại và tra cứu lịch sử | Số điện thoại đã chuẩn hóa (khóa nhận diện), họ tên gần nhất, địa chỉ gần nhất, tổng số đơn hoàn thành thực tế |
| 7. Đơn hàng | Lưu thông tin tổng thể của mỗi đơn | Mã đơn hàng dễ đọc (duy nhất), mã tra cứu ngẫu nhiên bảo mật, khóa chống tạo đơn trùng, thông tin người nhận tại lúc đặt, trạng thái xử lý đơn, trạng thái thanh toán, phương thức thanh toán, thời hạn giữ đơn, tiền hàng, tiền giảm giá, phí vận chuyển, tổng thanh toán, mã đơn liên kết (khi đổi hàng hoặc tạo lại đơn chuyển muộn), thời điểm hoàn thành, ghi chú |
| 8. Chi tiết đơn hàng | Chốt cố định từng món khách đã mua | Liên kết đơn hàng, liên kết biến thể, **tên mẫu, màu sắc, kích cỡ và đơn giá tại thời điểm đặt**, số lượng, thành tiền |
| 9. Thanh toán và hoàn tiền | Đối soát tài chính minh bạch, không mất vết | Liên kết đơn hàng, loại giao dịch (`Thu tiền`, `Hoàn tiền hủy đơn trước khi giao`, `Hoàn tiền trả hàng sau hoàn thành`, `Hoàn tiền chuyển thừa`), phương thức, **mã giao dịch ngân hàng** (kiểm tra duy nhất để chống ghi trùng/gán trùng nhiều đơn), số tiền dự kiến, số tiền thực nhận/thực hoàn, trạng thái giao dịch, ghi chú đối soát, người xác nhận, thời điểm |
| 10. Mã giảm giá và lịch sử sử dụng | Kiểm soát khuyến mãi và chống dùng vượt lượt | Mã khuyến mãi, loại giảm (% hoặc tiền mặt), mức giảm, trần giảm tối đa, đơn tối thiểu, thời gian hiệu lực, điều kiện khách quay lại, giới hạn tổng lượt và lượt/khách, số lượt đã dùng; bảng lịch sử ghi nhận số điện thoại, mã đơn và trạng thái lượt dùng (`Đang giữ` / `Đã chốt` / `Đã hoàn`) |
| 11. Tài khoản và vai trò | Phân quyền trang quản trị (gắn với Supabase Auth) | Mã tài khoản xác thực, họ tên hiển thị, vai trò (`Chủ shop` hoặc `Nhân viên đóng gói`), trạng thái hoạt động/tạm khóa |
| 12. Nhật ký thông báo Telegram | Lưu sự kiện hộp thư đi và theo dõi gửi tin | Liên kết đơn hàng, kênh nhận, loại thông báo, khóa nhận diện sự kiện duy nhất, trạng thái gửi (`Chờ gửi` / `Đã gửi` / `Thất bại`), số lần đã thử, cờ đánh dấu gửi lại, mã lỗi gần nhất, thời điểm gửi thành công |

### 4.2. Giải thích các cơ chế bảo đảm tính toàn vẹn dữ liệu

- **Vì sao tồn kho cần quản lý theo từng kích cỡ và màu sắc:** Một mẫu váy có 3 kích cỡ (S, M, L) và 3 màu sắc tương đương 9 biến thể vật lý khác nhau trên kệ hàng. Nếu chỉ đếm tổng số chiếc váy, hệ thống không biết màu đen size M đã hết hay chưa, dẫn đến nhận đơn sai và không có hàng giao.
- **Bảo toàn giá bán tại thời điểm đặt hàng:** Khi khách đặt hàng, hệ thống sao chép cố định tên sản phẩm, màu sắc, kích cỡ và đơn giá hiện hành vào nhóm *Chi tiết đơn hàng*. Sau này chị Linh có tăng giá, giảm giá hay ngừng bán mẫu đó thì đơn hàng cũ và báo cáo doanh thu vẫn giữ nguyên số tiền thực tế lúc khách mua.
- **Chống tồn kho âm và bảo vệ hàng đang giữ khi kiểm kê:** Cơ sở dữ liệu thiết lập ràng buộc bắt buộc `tồn kho vật lý >= 0`, `tồn kho đang giữ >= 0` và `tồn kho vật lý >= tồn kho đang giữ` (tức `tồn kho khả dụng >= 0`). Thao tác kiểm tra và giữ hàng chạy trong một hàm giao dịch tập trung có khóa tạm tuần tự, không cho phép hai yêu cầu chen ngang nhau. Khi chủ shop kiểm kê, hệ thống chỉ cập nhật *tồn kho vật lý* và từ chối nếu số kiểm kê thấp hơn *tồn kho đang giữ* hiện tại, nhờ đó không ghi đè mất phần hàng đang giữ cho khách.
- **Tránh trừ tồn kho hai lần:** Mỗi đơn hàng chỉ tăng *tồn kho đang giữ* đúng một lần trong giao dịch tạo đơn, và chỉ giảm đồng thời *tồn kho vật lý* cùng *tồn kho đang giữ* đúng một lần khi chuyển sang `Đang giao hàng`, kèm dòng ghi nhận vào *Lịch sử biến động tồn kho* gắn với mã đơn.
- **Hoàn tồn kho và hoàn lượt mã giảm giá đúng một lần:** Trước khi giải phóng hàng đang giữ và hoàn lượt mã cho một đơn bị hủy hoặc hết hạn, hàm giao dịch khóa bản ghi đơn hàng, kiểm tra trạng thái và đối chiếu lịch sử để bảo đảm mỗi đơn chỉ được hoàn kho và hoàn lượt mã tối đa một lần duy nhất, kể cả khi có hai thao tác hủy diễn ra cùng lúc.
- **Chống tạo đơn trùng:** Mỗi phiên bấm "Đặt hàng" trên trình duyệt gắn một mã nhận diện yêu cầu duy nhất. Nếu khách bấm đúp nhiều lần hoặc mạng chập chờn gửi lặp yêu cầu, máy chủ nhận ra mã này đã xử lý và trả về đúng đơn hàng vừa tạo thay vì tạo đơn thứ hai.
- **Bảo toàn lịch sử thanh toán, chống trùng giao dịch và giới hạn hoàn tiền:** Nhóm *Thanh toán và hoàn tiền* chỉ ghi thêm dòng mới, không xóa hay sửa đè giao dịch cũ. Ràng buộc mã giao dịch ngân hàng là duy nhất giúp chống ghi nhận trùng một khoản chuyển khoản hoặc gán nhầm cùng một khoản tiền cho nhiều đơn khác nhau. Trước khi lưu mọi giao dịch hoàn tiền, cơ sở dữ liệu kiểm tra ràng buộc `Tổng tiền đã hoàn <= Tổng tiền thực nhận của đơn` để ngăn hoàn tiền vượt quá số tiền đã thu.
- **Xử lý nhất quán cả giỏ hàng khi một sản phẩm vừa hết hàng:** Toàn bộ bước kiểm tra tồn kho tất cả món trong giỏ, kiểm tra mã giảm giá, trừ tồn kho và lưu đơn được gom trong một giao dịch trọn gói (thành công cả giỏ hoặc hủy sạch cả giỏ). Nếu giỏ có 3 món mà món thứ 3 vừa hết hàng, 2 món còn lại không bị trừ kho oan và hệ thống báo rõ món nào vừa hết để khách chọn lại.
- **Ngăn khách tự sửa giá bán hoặc số tiền thanh toán từ trình duyệt:** Máy chủ tuyệt đối không sử dụng giá bán hay tổng tiền từ trình duyệt gửi lên để tính hóa đơn; máy chủ tự đọc giá thật, quy tắc mã giảm giá và phí vận chuyển trực tiếp từ cơ sở dữ liệu. Trình duyệt chỉ gửi kèm mức giá đang hiển thị để máy chủ **đối chiếu cảnh báo** nếu chủ shop vừa đổi giá ngay lúc khách đang điền thông tin.

### 4.3. Quy tắc tính báo cáo doanh thu và dòng tiền

Để chủ shop phân biệt rõ doanh số bán hàng với tiền thực ra vào tài khoản và tránh sai lệch kế toán, báo cáo tách riêng 2 góc nhìn và tuân thủ 5 nguyên tắc cố định:

1. **Báo cáo Doanh thu bán hàng (ghi nhận theo giá trị hàng hóa đã hoàn tất):**
   - **Doanh thu bán hàng gộp:** Tổng `(Tiền hàng - Giảm giá)` của tất cả các đơn đã từng đạt trạng thái `Hoàn thành` (điều kiện bắt buộc là đã `Đã thanh toán`). Không gộp phí vận chuyển vào chỉ số này.
   - **Giảm trừ doanh thu (trả hàng sau hoàn thành):** Tổng số tiền hàng shop hoàn lại cho khách từ các giao dịch loại `Hoàn tiền trả hàng sau hoàn thành` (áp dụng cho cả trả hàng một phần và trả hàng toàn phần).
   - **Doanh thu bán hàng thuần:** `Doanh thu bán hàng gộp - Giảm trừ doanh thu`.
   - **Nguyên tắc chống trừ hai lần:** Khi một đơn đã `Hoàn thành` sau đó khách trả lại toàn bộ hàng và được hoàn tiền, hệ thống **vẫn giữ nguyên ghi nhận doanh thu gộp ban đầu của đơn đó** và đối trừ bằng bút toán giảm trừ tương ứng (trả về doanh thu ròng bằng 0). Tuyệt đối không vừa loại bỏ đơn khỏi doanh thu gộp vừa trừ thêm khoản hoàn tiền một lần nữa. Riêng các đơn bị hủy trước khi `Hoàn thành` (chưa từng cộng vào doanh thu gộp) thì khoản `Hoàn tiền hủy đơn trước khi giao` không trừ vào Doanh thu bán hàng.
2. **Phí vận chuyển thu khách:** Theo dõi ở dòng riêng biệt để chủ shop đối chiếu với cước trả cho đơn vị vận chuyển, không làm phồng doanh thu bán hàng.
3. **Báo cáo Dòng tiền thực thu (tiền thực vào/ra tài khoản và tiền mặt COD):**
   - **Tổng tiền thực nhận:** Toàn bộ tiền chuyển khoản đã xác nhận + tiền thu hộ COD đã đối soát (bao gồm cả tiền hàng, phí ship và phần khách chuyển thừa nếu có).
   - **Tổng tiền đã chi hoàn:** Toàn bộ giao dịch hoàn tiền đã thực hiện (`Hoàn tiền hủy đơn trước khi giao` + `Hoàn tiền trả hàng sau hoàn thành` + `Hoàn tiền chuyển thừa`).
   - **Dòng tiền thực thu ròng:** `Tổng tiền thực nhận - Tổng tiền đã chi hoàn`. Nhờ tách riêng với Doanh thu bán hàng, trường hợp khách chuyển thừa 50.000đ rồi shop hoàn lại 50.000đ có dòng tiền ròng phần thừa bằng 0 và không làm sai lệch doanh thu bán hàng.
4. **Xử lý trả hàng một phần:** Đơn hàng vẫn giữ trạng thái xử lý `Hoàn thành` (kèm trạng thái thanh toán `Hoàn tiền một phần`); phần tiền hàng hoàn lại (đã tính lại mức giảm giá/miễn phí vận chuyển nếu các món giữ lại không còn đủ điều kiện ưu đãi) được ghi nhận vào mục *Giảm trừ doanh thu* và *Tổng tiền đã chi hoàn*.
5. **Xử lý hoàn tiền khác tháng:** Doanh thu bán hàng gộp ghi nhận theo **tháng đơn đạt `Hoàn thành`**; khoản giảm trừ do khách trả hàng ở tháng sau được ghi nhận vào **tháng phát sinh giao dịch hoàn tiền** (không tự động sửa ngược số liệu tháng trước đã chốt sổ), đồng thời báo cáo hiển thị tách riêng dòng *"Giảm trừ từ đơn hoàn thành tháng trước"* để chủ shop đối chiếu minh bạch.

---

## 5. Phân quyền và bảo mật

### 5.1. Ma trận phân quyền nghiệp vụ

| Chức năng | Khách mua hàng | Nhân viên đóng gói | Chủ shop |
|---|---|---|---|
| Xem Lookbook, lọc sản phẩm, xem bảng size | Có | Có | Có |
| Đặt hàng, áp dụng mã giảm giá | Có | Không cần | Có (nếu đặt thử) |
| Xem đơn `Đã xác nhận` cần đóng gói (chỉ trường đóng gói, ẩn giá & tổng tiền) | Không | Có | Có |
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
- **Bảo vệ quyền hạn nhiều lớp theo cả dòng và trường dữ liệu (không chỉ ẩn nút trên giao diện):**
  - *Lớp cơ sở dữ liệu (kiểm soát cả dòng và cột):* Kiểm soát theo dòng (Row Level Security — RLS) chỉ lọc được dòng nào được xem; nếu vẫn cho nhân viên đọc trực tiếp bảng `Đơn hàng` hay `Chi tiết đơn hàng`, họ vẫn có thể gọi trực tiếp API của Supabase để đọc cột `đơn giá`, `tiền giảm giá` hay `tổng thanh toán`. Vì vậy, tài khoản nhân viên đóng gói bị **chặn đọc trực tiếp** các bảng `Đơn hàng`, `Chi tiết đơn hàng`, `Thanh toán và hoàn tiền`, `Khách hàng` và chỉ được cấp quyền đọc thông qua một **góc nhìn dữ liệu đóng gói riêng** (database view / hàm truy vấn riêng) chỉ trả về đúng các trường cần đóng gói (`mã đơn`, `trạng thái`, `tên mẫu`, `màu`, `size`, `số lượng`, `ghi chú đóng gói` và thông tin người nhận của đơn `Đã xác nhận`), loại bỏ hoàn toàn mọi trường giá bán và dữ liệu tài chính ngay từ cơ sở dữ liệu.
  - *Lớp máy chủ:* Mọi yêu cầu xử lý qua Cloudflare Workers đều kiểm tra lại danh tính đăng nhập, vai trò và chỉ trả về đúng tập trường dữ liệu được phép của vai trò đó.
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
| 7 | Chủ shop nhập kho sai số lượng hoặc kiểm kê ghi đè hàng đang giữ | Gõ nhầm số lượng trên điện thoại hoặc sửa trực tiếp tổng tồn khi đang có đơn chưa xuất kho | Web báo sai tồn kho khả dụng, ghi đè mất hàng đã giữ cho đơn khách dẫn đến bán lố | Tách 3 chỉ số (`tồn vật lý`, `tồn đang giữ`, `tồn khả dụng`); kiểm kê chỉ chỉnh `tồn vật lý` và chặn giảm thấp hơn `tồn đang giữ`, bắt buộc nhập lý do | Mọi lần điều chỉnh lưu vết trong lịch sử biến động; hệ thống chặn chỉnh `tồn vật lý < tồn đang giữ` | Tạo đơn giữ 2 chiếc trên tồn vật lý = 5; thử kiểm kê xuống 1 chiếc để xác nhận bị chặn, chỉnh đúng lên 6 để xác nhận tồn khả dụng = 4 |
| 8 | Khách nhập số điện thoại không hợp lệ | Gõ thiếu số, thừa số, gõ chữ hoặc sai đầu số | Shop không gọi giao hàng được, sai nhận diện khách quay lại | Kiểm tra định dạng số điện thoại Việt Nam ở cả trình duyệt và máy chủ, tự chuẩn hóa khoảng trắng và đầu `+84` | Từ chối tạo đơn ngay và hiện gợi ý sửa số điện thoại rõ ràng bằng tiếng Việt | Nhập thử số 8 chữ số, số chứa chữ, số có đầu `+84`; xác nhận số sai bị chặn, số đúng được chuẩn hóa |
| 9 | Khách bỏ dở đơn chuyển khoản, báo chuyển khoản giả hoặc đối soát trùng lúc tự động hủy | Khách đóng trang không chuyển tiền, bấm báo giả, hoặc chủ shop xác nhận đúng tích tắc tác vụ hết hạn chạy | Hàng bị giam quá lâu, hoặc hủy nhầm đơn khách đã chuyển tiền thật | Giữ 30 phút cho đơn chưa báo chuyển khoản; quá 24h `Chờ đối soát` chỉ cảnh báo chứ không tự hủy; đơn `Thanh toán một phần` không tự hủy; khóa dòng đơn khi đối soát và tự hủy | Đơn bỏ dở quá 30 phút tự hủy giải phóng hàng giữ; đối soát đồng thời với tác vụ hủy chỉ có 1 thao tác thắng theo thứ tự khóa; đơn báo giả bị hủy tay và hạn chế số điện thoại vi phạm | Thử nghiệm đơn bỏ dở hết hạn tự hủy, đơn `Thanh toán một phần` không bị tự hủy, và gửi đồng thời xác nhận thanh toán + tác vụ hủy hết hạn để kiểm tra tính nhất quán |

### Nhóm B — Thanh toán và đối soát (Tình huống 10–13)

| STT | Tình huống | Nguyên nhân | Hậu quả nếu không phòng ngừa | Phương án phòng ngừa | Hành vi hệ thống mong đợi | Cách kiểm thử ở Bước 2 |
|---|---|---|---|---|---|---|
| 10 | Khách chuyển khoản thiếu tiền | Khách tự gõ tay thay vì quét mã VietQR động hoặc quên cộng phí vận chuyển | Shop giao hàng khi chưa thu đủ tiền, thất thoát doanh thu | Dùng VietQR động điền sẵn số tiền; có trạng thái `Thanh toán một phần` và lưu riêng số tiền thực nhận | Chủ shop ghi nhận đúng số tiền thực nhận, đơn chưa được duyệt đóng gói cho đến khi nhận đủ phần thiếu | Tạo đơn 330.000đ, ghi nhận thực nhận 300.000đ; xác nhận đơn ở trạng thái `Thanh toán một phần` và chưa mở cho nhân viên |
| 11 | Khách chuyển khoản thừa tiền hoặc thao tác hoàn tiền vượt mức đã thu | Khách nhập nhầm số tiền lớn hơn tổng đơn, hoặc chủ shop nhập nhầm số tiền hoàn | Sai sổ sách dòng tiền, trừ nhầm doanh thu bán hàng hoặc chi hoàn vượt số tiền thực nhận | Tách `Hoàn tiền chuyển thừa` khỏi Doanh thu bán hàng; ràng buộc tổng tiền hoàn của đơn `<= tổng thực nhận` tại cơ sở dữ liệu | Ghi nhận đúng khoản thừa cần hoàn, báo cáo doanh thu không bị trừ nhầm; hệ thống chặn ngay nếu nhập số tiền hoàn vượt tổng đã thu | Tạo đơn 300.000đ, ghi nhận nhận 350.000đ, hoàn thừa 50.000đ (doanh thu thuần vẫn 300.000đ); thử hoàn thêm 310.000đ để xác nhận bị chặn |
| 12 | Khách chuyển khoản sai nội dung hoặc ghi nhận trùng giao dịch ngân hàng | Khách quên ghi mã đơn, hoặc chủ shop lỡ gán 1 giao dịch ngân hàng cho 2 đơn hàng | Bỏ sót đơn đã trả tiền, hoặc xác nhận khống tiền cho đơn thứ hai | Cho phép đối soát biên lai thủ công kèm ghi chú; ràng buộc mã giao dịch ngân hàng là duy nhất (trừ chế độ tách rõ giao dịch gộp có kiểm soát tổng phân bổ) | Chủ shop gán đúng đơn kèm ghi chú; nếu nhập lại mã giao dịch đã dùng cho đơn khác, hệ thống cảnh báo và chặn ghi trùng | Gán mã giao dịch `FT123` cho đơn A rồi thử gán lại `FT123` cho đơn B; xác nhận hệ thống chặn ghi trùng |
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
| 20 | Nhân viên đóng gói truy cập giá đơn hàng, báo cáo doanh thu hoặc danh sách khách hàng qua API trực tiếp | Gõ trực tiếp đường dẫn hoặc gọi thẳng API Supabase/Workers để đọc cột tài chính | Lộ giá trị đơn hàng, doanh thu kinh doanh và danh sách khách hàng của shop | Chặn đọc trực tiếp bảng `Đơn hàng`/`Thanh toán`/`Khách hàng`; chỉ cấp quyền qua góc nhìn đóng gói không chứa cột giá và dữ liệu tài chính | Mọi truy vấn trực tiếp vào báo cáo, bảng Khách hàng hoặc cột giá trị đơn hàng đều bị từ chối hoặc không tồn tại trong dữ liệu trả về | Đăng nhập tài khoản nhân viên trên tab ẩn danh, gọi trực tiếp API đọc bảng `orders`, báo cáo và `customers`; xác nhận bị chặn và dữ liệu đóng gói không chứa trường giá |
| 21 | Người ngoài thử truy cập trang quản trị hoặc dữ liệu đơn hàng/khách hàng | Vào `/admin` chưa đăng nhập hoặc dò mã đơn tuần tự | Lộ thông tin cá nhân khách hàng, bị phá hoại dữ liệu cửa hàng | Bắt buộc xác thực Supabase Auth cho `/admin`; khóa đọc công khai qua RLS; dùng mã tra cứu ngẫu nhiên bảo mật cho đơn hàng | Người chưa đăng nhập bị chuyển về màn hình đăng nhập; mọi yêu cầu lấy dữ liệu nội bộ đều bị chặn | Mở tab ẩn danh chưa đăng nhập, thử vào `/admin` và gọi đường dẫn lấy danh sách đơn/khách hàng; xác nhận đều bị chặn |

### Nhóm E — Thông báo Telegram, báo cáo và giao diện (Tình huống 22–25)

| STT | Tình huống | Nguyên nhân | Hậu quả nếu không phòng ngừa | Phương án phòng ngừa | Hành vi hệ thống mong đợi | Cách kiểm thử ở Bước 2 |
|---|---|---|---|---|---|---|
| 22 | Telegram gửi thông báo thất bại hoặc máy chủ gặp lỗi ngay sau khi lưu đơn | Mạng Telegram chập chờn, hết thời gian chờ hoặc Workers bị ngắt sau khi lưu đơn | Mất đơn hàng hoặc bỏ sót không bao giờ gửi được thông báo cho shop | Tạo bản ghi sự kiện thông báo (`Chờ gửi`) ngay trong cùng giao dịch lưu đơn hàng; gửi Telegram độc lập, có tác vụ định kỳ gửi bù và nút gửi lại | Đơn hàng vẫn lưu thành công, sự kiện thông báo không bị mất; nhật ký ghi `Gửi thất bại` để tác vụ định kỳ gửi bù hoặc chủ shop bấm gửi lại | Dùng tạm khóa Telegram sai rồi đặt hàng; xác nhận đơn và bản ghi `Chờ gửi`/`Gửi thất bại` vẫn lưu đủ và gửi bù được khi khôi phục khóa |
| 23 | Telegram gửi thông báo trùng cho cùng một đơn | Mạng bị đứt đúng lúc Telegram đã nhận tin nhưng chưa kịp phản hồi, dẫn tới tác vụ thử gửi lại | Nhân viên đóng gói hiểu nhầm thành 2 đơn và đóng dư hàng | Dùng khóa nhận diện sự kiện để giảm thiểu gửi lặp; mọi tin gửi từ hàng đợi thử lại gắn nhãn `[Gửi lại]` kèm `Mã đơn hàng` nổi bật | Không cam kết tuyệt đối 1 lần duy nhất trong mọi lỗi mạng đứt phản hồi, nhưng giảm tối đa lặp tin và giúp nhân viên nhận biết ngay nếu trùng mã đơn | Kích hoạt gửi lại cho đơn đã `Đã gửi` (xác nhận bị chặn), và mô phỏng gửi từ hàng đợi lỗi để xác nhận tin có nhãn `[Gửi lại]` kèm mã đơn |
| 24 | Báo cáo doanh thu tính nhầm đơn hủy, trừ 2 lần đơn hoàn trả hoặc lệch hoàn tiền khác tháng | Cộng dồn không lọc trạng thái, vừa bỏ đơn hoàn thành vừa trừ tiền hoàn, hoặc trộn phí ship/tiền thừa | Chủ shop nắm sai doanh thu bán hàng và dòng tiền thực thu | Áp dụng đúng Mục 4.3: tách Báo cáo Doanh thu và Báo cáo Dòng tiền; giữ doanh thu gộp đơn hoàn thành + trừ bút toán hoàn trả; tách dòng giảm trừ khác tháng | Đơn hủy/đang giao không cộng doanh thu; trả hàng toàn phần cho doanh thu ròng = 0 (không âm gấp đôi); phí ship và tiền thừa tách riêng | Tạo bộ đơn mẫu gồm đơn hoàn thành, đơn trả 1 phần, đơn trả toàn phần khác tháng, đơn hủy và đơn COD đang giao; đối chiếu số liệu theo đúng công thức Mục 4.3 |
| 25 | Giao diện bị tràn ngang trên điện thoại (`390×844`) | Ảnh quá rộng, bảng kích cỡ hoặc tên sản phẩm dài không xuống dòng | Khách phải kéo ngang khó chịu, bấm nhầm nút, rời bỏ trang mua hàng | Thiết kế ưu tiên màn hình điện thoại ngay từ đầu, giới hạn khung hiển thị theo chiều rộng màn hình, bảng kích cỡ cuộn gọn trong hộp thoại | Mọi màn hình (Lookbook, chi tiết sản phẩm, bảng size, giỏ hàng, thanh toán, `/admin`) hiển thị vừa vặn chiều ngang 390px, không tràn ngang | Kiểm tra toàn bộ trang trên chế độ mô phỏng điện thoại `390×844` ở Bước 2, đo chiều rộng tài liệu không vượt khung nhìn |

---

## 7. Phương án hạ tầng miễn phí

Hệ thống được thiết kế để vận hành ở mức **0 đồng/tháng** trong giai đoạn khởi chạy thử nghiệm (10–15 mẫu sản phẩm), không đăng ký dịch vụ trả phí, không mua tên miền riêng và không yêu cầu nhập thẻ ngân hàng.

### 7.1. Kiến trúc và hạn mức chính thức từ nhà cung cấp

Các con số trong bảng dưới đây là **hạn mức gói miễn phí chính thức** được tham chiếu từ tài liệu công bố của từng nhà cung cấp tại thời điểm lập đặc tả:

| Thành phần | Nền tảng sử dụng | Vai trò trong hệ thống | Hạn mức gói miễn phí chính thức | Nguồn tài liệu chính thức |
|---|---|---|---|---|
| Cơ sở dữ liệu, xác thực và lưu ảnh | **Supabase Free** | Lưu dữ liệu sản phẩm, tồn kho, đơn hàng, khách hàng; chạy hàm giao dịch trừ/hoàn kho tập trung; xác thực `/admin`; lưu ảnh sản phẩm | Tối đa 2 dự án hoạt động; 500 MB dung lượng cơ sở dữ liệu (vượt mức sẽ chuyển chỉ đọc); 1 GB lưu trữ tệp (Storage); 5 GB băng thông tải trực tiếp (uncached egress) + 5 GB tải qua bộ nhớ đệm (cached egress)/tháng dùng chung theo tổ chức; 50.000 người dùng Auth hoạt động/tháng; không có sao lưu tự động hằng ngày; **tự động tạm dừng sau 7 ngày không có truy cập** | `supabase.com/pricing`, `supabase.com/docs/guides/platform/manage-your-usage` |
| Website, máy chủ xử lý và tác vụ định kỳ | **Cloudflare Workers Free** | Cung cấp giao diện cửa hàng, trang quản trị và xử lý nghiệp vụ bảo mật trên tên miền miễn phí `*.workers.dev`; chạy tác vụ định kỳ (Cron Triggers) mỗi 5 phút để giải phóng đơn quá hạn và gửi bù Telegram | 100.000 lượt truy cập (requests)/ngày; 10 ms thời gian xử lý CPU/lượt (không tính thời gian chờ phản hồi mạng); 128 MB bộ nhớ; tối đa 50 lượt kết nối phụ (subrequests)/yêu cầu; tối đa **5 Cron Triggers/tài khoản** (tối đa **3 Cron Triggers/Worker**) | `developers.cloudflare.com/workers/platform/limits` |
| Thông báo tự động | **Telegram Bot API (Miễn phí)** | Gửi tin nhắn đơn hàng và thông báo đóng gói theo cấu hình kênh chị Linh chốt | Miễn phí sử dụng; giới hạn không vượt quá **20 tin nhắn/phút** trong cùng 1 nhóm chat, khoảng **1 tin nhắn/giây** trong 1 đoạn chat cá nhân và khoảng **30 tin nhắn/giây** trên toàn bộ các đoạn chat khác nhau | `core.telegram.org/bots/faq` |
| Quản lý mã nguồn | **GitHub Free** | Lưu trữ tài liệu đặc tả và mã nguồn dự án | Không giới hạn kho mã nguồn công khai và riêng tư; chặn tệp đơn vượt **100 MiB** (cảnh báo từ 50 MiB); khuyến nghị tổng dung lượng kho dưới **1 GB** (và không vượt 5 GB) | `docs.github.com` (About large files on GitHub, GitHub plans) |

### 7.2. Ước lượng khả năng vận hành cho quy mô shop 10–15 mẫu và tính khả thi ở Bước 2

*Lưu ý: Các con số sử dụng dưới đây là **ước lượng tính toán theo giả định vận hành ban đầu** của đội ngũ kỹ thuật (không phải số liệu đo đạc thực tế vì sản phẩm chưa triển khai):*

- **Ước lượng dung lượng cơ sở dữ liệu (so với hạn mức chính thức 500 MB):** Với giả định 15 mẫu (~100–150 biến thể) và khoảng 2.000–5.000 đơn hàng/năm kèm nhật ký tồn kho, dữ liệu dạng văn bản ước tính chỉ chiếm khoảng vài chục MB (dưới 10% hạn mức).
- **Ước lượng dung lượng ảnh và băng thông (so với hạn mức chính thức 1 GB lưu trữ và 5 GB + 5 GB băng thông/tháng):**
  - Ảnh chụp trực tiếp từ điện thoại thường nặng 3–8 MB/ảnh; vì vậy ở Bước 2 hệ thống sẽ **tự động nén và thu nhỏ ảnh ngay trên trình duyệt** khi chị Linh tải ảnh lên `/admin` xuống mức tối ưu hiển thị điện thoại (giả định mục tiêu khoảng 120–180 KB/ảnh).
  - *Giả định 15 mẫu × 6 ảnh = 90 ảnh đã nén:* tổng dung lượng lưu trữ ước tính khoảng **15–20 MB** (tương đương ~2% hạn mức 1 GB).
  - *Giả định mỗi lượt khách xem tải trung bình 20–25 ảnh (~3–4 MB):* hạn mức băng thông miễn phí ước tính đáp ứng khoảng **1.500–2.500 lượt khách xem đầy đủ mỗi tháng** (có thể cao hơn tùy tỷ lệ lưu bộ nhớ đệm trên trình duyệt khách).
- **Tính khả thi trong ngưỡng 10 ms CPU/lượt của Cloudflare Workers Free:**
  - Giao dịch giữ kho, trừ lượt mã giảm giá và hoàn kho được thực thi bằng hàm giao dịch tập trung ngay trên Supabase để giảm số lượt gọi qua lại.
  - Mã VietQR động được tạo bằng đường dẫn chuẩn hoặc dựng ngay trên trình duyệt khách hàng, tránh xử lý vẽ ảnh nặng trên máy chủ Workers.
  - Chỉ cần sử dụng 1 Cron Trigger (trong hạn mức 3 Cron Triggers/Worker và 5/tài khoản) chạy mỗi 5 phút kết hợp kiểm tra tức thời khi đặt đơn mới để giải phóng đơn bỏ dở quá 30 phút và gửi bù Telegram.
- **Ước lượng lưu lượng truy cập và Telegram:** Với quy mô shop nhỏ đang chạy thử 10–15 mẫu, hạn mức chính thức 100.000 lượt/ngày và 20 tin nhắn/phút/nhóm dự kiến đáp ứng tốt nhu cầu giai đoạn đầu.

### 7.3. Giới hạn cần lưu ý và kế hoạch dài hạn

- **Không cam kết miễn phí vĩnh viễn:** Hạn mức và chính sách gói miễn phí phụ thuộc vào từng nhà cung cấp (Supabase, Cloudflare, Telegram, GitHub) và có thể thay đổi theo thời gian.
- **Rủi ro tạm dừng sau 7 ngày không có truy cập trên Supabase Free:** Nếu website và trang quản trị không có bất kỳ lượt truy cập nào trong 7 ngày liên tiếp, cơ sở dữ liệu sẽ tự tạm dừng và cần mở lại thủ công trên bảng điều khiển Supabase. Khi shop vận hành đều đặn hằng ngày, nguy cơ bị tạm dừng sẽ rất thấp.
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
