# Phương thức thanh toán khi nhận hàng và QR mở nhanh

## Nhãn và luồng tạo đơn

“Thanh toán khi nhận hàng” cho phép khách trả tiền mặt hoặc chuyển khoản khi nhận. API vẫn dùng CASH để giữ tương thích với đơn cũ, bản nháp và retry checkout. Chuyển khoản trước dùng VIETQR. MANUAL_TRANSFER cũ không tự đổi khi mở chi tiết. Kênh xác nhận giao dịch thực tế trong kho vẫn có tên “Tiền mặt”.

Trang tạo đơn chính, form nhanh cũ, xác nhận đơn, tin nhắn gửi khách, bảng chuẩn bị hàng và các danh sách/chi tiết dùng cùng ý nghĩa này. Khách đã chuyển thẳng vào quỹ hoặc TNV đã chuyển lại thì không chuyển thêm. Đơn đã thanh toán ưu tiên thông báo đã thanh toán trong tin nhắn gửi khách.

## Sửa nhãn đơn cũ

GET/PATCH có đăng nhập tại `/api/orders/:code/payment-method`. GET trả `payment_method` và `can_edit`, chỉ cho người có quyền xem đơn. PATCH nhận `payment_method: CASH | VIETQR` và `expected_payment_method: CASH | VIETQR | MANUAL_TRANSFER`. Cả hai response có `Cache-Control: private, no-store`.

Người tạo/người bán hoặc người hiện phụ trách được sửa đơn trong đội đang hoạt động mà mình là thành viên. Trưởng nhóm hỗ trợ trong đội, admin dùng quyền hiện tại từ DB. Người cùng đội khác chỉ xem; ngoài đội không biết đơn tồn tại. Cho sửa cả đơn đã giao hoặc thanh toán; chặn đơn hủy, hoàn tiền, thất bại, đã xóa hoặc hoàn kho.

Transaction khóa đơn trước rồi kiểm tra lại người dùng, thành viên, đội và trách nhiệm hiện tại. Chỉ cập nhật trường trên đơn và audit `ORDER_PAYMENT_METHOD_CHANGED` với người sửa, thời gian và giá trị trước/sau. Không ghi giao dịch, đổi trạng thái thanh toán, số tiền, QR, tồn kho hay doanh số. Retry cùng kết quả không tạo audit mới; giá trị cũ không khớp trả 409.

Editor nội bộ có bước chọn và xác nhận, khóa lúc lưu, toast kết quả và giữ lựa chọn khi lỗi mạng. Đơn đã thanh toán ghi rõ thao tác chỉ sửa nhãn. Lỗi 409 tải lại thông tin hiện tại; lỗi quyền tải lại khả năng sửa. Trang xác nhận công khai không có editor.

## Nhận diện và QR

Đơn thanh toán khi nhận hàng có nhãn chữ và nền cam nhạt; hover/focus và dấu chọn vẫn rõ. Nút QR cam có mặt trên từng dòng/card, tách khỏi nút mở chi tiết. Chi tiết có nút “QR của đơn” lớn. Dialog dùng số tiền/nội dung từ server, không gây mở chi tiết dòng; đổi nhãn làm mới QR đang mở và các danh sách, kho, chuẩn bị hàng, chi tiết, payment intent.

## Bộ lọc phương thức trong danh sách

Các danh sách Đơn của đội, Tôi phụ trách (cả đơn chưa nhận), Đơn của tôi, hàng đợi trưởng nhóm và admin thêm ba lựa chọn: Tất cả phương thức, Thanh toán khi nhận hàng, Chuyển khoản. Giá trị API lần lượt là bỏ trống, CASH, TRANSFER; TRANSFER gồm VIETQR và MANUAL_TRANSFER. Lọc theo phương thức trên đơn, không theo kênh xác nhận giao dịch thực tế.

Sáu GET API nhận `paymentMethod?: CASH | TRANSFER`: `/api/team/orders`, `/api/team/my-shipments`, `/api/team/shipments/unassigned`, `/api/team/warehouse/mine`, `/api/team/warehouse/orders`, `/api/admin/orders`. Giá trị không hợp lệ hoặc query lặp bị từ chối. Điều kiện ghép với quyền hiện có, tìm kiếm và trạng thái trước cả count và phân trang. Khi bỏ trống, đơn kho lịch sử chưa liên kết đơn vẫn giữ cách hiển thị cũ.

Đổi phương thức quay về trang 1 và giữ các bộ lọc khác. Chọn Tất cả phương thức hoặc xóa bộ lọc phục hồi danh sách; admin hỗ trợ lọc trong thùng rác và tham số URL. Query cache có phương thức để không dùng nhầm kết quả. Bảng chuẩn bị hàng đã có bộ lọc tương tự, không đổi quy trình gom đơn.

Kiểm tra bổ sung sau khi gộp cập nhật tiến trình giao hàng trên main: 757 test FE, 662 test BE và 9 HTTP e2e đạt; FE coverage dòng 92,39%, nhánh 86,08%. Hai test kho có điều kiện DB được skip do chưa cấu hình TEAM_WAREHOUSE_TEST_DATABASE_URL. Trong đó 103 test BE mới kiểm tra DTO, phạm vi/truy vấn, count/phân trang và HTTP validation/auth trên sáu route. Kiểm tra browser bằng ba đơn mẫu trong bộ nhớ cho thấy CASH trả một đơn, TRANSFER trả hai đơn (có MANUAL_TRANSFER); mobile 390px ở admin và Tôi phụ trách không tràn ngang. Typecheck, build và Orval đạt; không có migration hoặc thay dependency.

## Kiểm tra và phát hành

- FE: 737 test đạt, coverage dòng 91,94%, nhánh 85,63%; Orval, typecheck và production build đạt.
- BE: 559 test đạt, 1 test skip sẵn; 9 HTTP e2e hiện có đạt. Riêng API mới 40 test đạt, coverage dòng 100%, nhánh 91,30%; build đạt. Một lượt suite gặp lỗi socket hang up tại test catalog sẵn có; test đó và toàn bộ suite đều đạt khi chạy lại.
- Smoke DB dùng transaction READ ONLY: quyền trưởng nhóm, người cùng đội và ngoài đội đúng; không gọi PATCH trên dữ liệu thật.
- Kiểm tra UI bằng API đơn mẫu trong bộ nhớ: mở QR từ bảng, sửa đơn đã thanh toán/đã giao sang nhãn mới vẫn giữ số tiền 41.000đ, lời nhắc đúng. Trang tạo đơn desktop và mobile 390px hiển thị đúng lựa chọn/mô tả; mobile không tràn ngang. Các sửa đổi UI mẫu không ghi đơn thật.
- FE audit không có advisory. BE còn advisory ở dependency hiện có; tính năng này không đổi dependency.
- Swagger BE và spec FE đồng bộ; SDK Axios tái tạo bằng Orval. Push BE trước FE vào main; không cần migration. Không xác minh deployment production trong lần này.
