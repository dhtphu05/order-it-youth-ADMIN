# Order IT Youth — brief thiết kế hiện hành

Hướng thiết kế: ấm áp, thân thiện và rõ ràng theo tinh thần Apple; surface gần như không viền, phân cấp tốt, cam thương hiệu và trạng thái nghiệp vụ dễ đọc. Brief này ghi quy tắc hiện hành; ảnh/prompt minh họa cũ không thay thế contract.

## Hệ thống thị giác

- Canvas trung tính `#f5f5f7`, surface trắng bo khoảng 24 px, shadow nhẹ, điều hướng trong mờ. Chỉ dùng viền cho ranh giới input, separator cần thiết, lựa chọn và focus.
- Primary hiện tại **`#b83b00`** cho chữ, liên kết và nhấn thương hiệu; nút chính dùng gradient `#ce4700` → `#b93600`, chữ trắng. Chọn nền đào nhẹ; màu trạng thái có chữ đi cùng, không chỉ dựa vào màu.
- Be Vietnam Pro tự host (400/500/600/700), đầy đủ dấu tiếng Việt; nhịp khoảng cách rõ ràng, nội dung không tràn ngang, số tiền tabular và canh phải khi so sánh. Controls có vùng chạm tối thiểu 44 px; giữ focus bàn phím và reduced motion.
- Giữ asset trang trí của chiến dịch ở banner và điểm nhấn nhận diện; bảng, form, giỏ và vùng QR ưu tiên thao tác. Dùng bản WebP tối ưu khi hiển thị nhỏ; giữ nguyên các file gốc.
- Dùng lại shadcn/ui, Radix và Lucide. Dùng chung PageHeader, PublicHeader, PageState, StatusBadge, button/input/dialog và toast thay vì tạo mỗi khu vực một bộ tương tác khác nhau.
- Desktop: dashboard có thứ bậc, đơn hàng có list/inspector, catalog/giỏ chia cột, chi tiết đội tách thành viên và quyền bán hàng. Mobile: cards dễ đọc, thao tác chính rõ, dialog có chiều cao giới hạn và cuộn.
- Login desktop có mảng editorial ấm và form trắng; dưới `md` ẩn hero, ưu tiên form gọn. Login/biên nhận là trang công khai, không có sidebar hay menu quản trị giả.

## Nghiệp vụ phải giữ

- Tài khoản chỉ có **ADMIN / STAFF**. Thành viên đội có **STAFF / MANAGER**; MANAGER là quyền trong đội. Không có lựa chọn hay mục điều hướng SHIPPER mới; `/shipper` chỉ redirect tới `/team/deliveries`.
- **Mọi đơn mới, kể cả PICKUP_SCHOOL, tự gán người tạo đã được server xác thực.** Người tạo bất biến (`created_by_user_id`) khác người phụ trách có thể thay đổi (`shipment.assigned_user_id`). Pickup vẫn là nhận tại trường, dùng chuẩn bị/bàn giao; không biến thành giao tận nơi.
- Người tạo, người đang phụ trách, MANAGER của đội hoặc ADMIN có thể chuyển trách nhiệm tới STAFF hợp lệ cùng đội. Đơn đang xử lý giữ nguyên giai đoạn khi chuyển; FAILED chuyển về ASSIGNED và đơn về PAID nếu đã thanh toán, ngược lại CREATED. Đơn hoàn tất/hủy không được chuyển.
- Public sale dùng mã TNV năm ký tự resolve ở server, VietQR và nhận tại trường. Checkout thông thường yêu cầu đăng nhập; tên khách hoặc ID gửi trong body không chứng minh danh tính người tạo. Tạo đơn, gán mặc định, kho và idempotency cùng transaction; replay không đặt lại assignment đã chuyển.
- Không thêm giả chức năng sửa giá/tồn kho, chỉnh tài khoản hay mời thành viên chỉ vì có trong mockup. Product editor hiện sửa metadata; biến thể/giá/tồn kho được hiển thị theo API.
- Quyên góp cũ và Campaign 2027 dùng luồng riêng. KPI quyên góp cũ ghi rõ chỉ tính trên trang đang xem; 2027 yêu cầu đối chiếu đúng số tiền, nội dung và mã giao dịch từ sao kê.
- Mã bán hàng chỉ hiển thị một lần sau cấp; đổi mã làm mã cũ mất hiệu lực, thu hồi cần xác nhận. Bỏ thành viên khỏi đội không đồng nghĩa xóa tài khoản.
- Tiến trình chỉ dùng trạng thái/thời gian thực. Biên nhận không suy đoán đã thanh toán khi request lỗi; không hiện hướng dẫn chuyển tiền cho đơn hủy/đã trả tiền. Phiên mới không có snapshot không được dựng tên khách, địa chỉ, sản phẩm hay phương thức thanh toán.

## Phản hồi và phạm vi

Loading, lỗi tải, empty, không khớp bộ lọc, lỗi form/mutation, pending, copy/share fallback và confirmation đều thuộc thiết kế. Giữ dữ liệu người dùng khi lỗi; khóa thao tác đang gửi, trả focus sau dialog và hiển thị lỗi tại vị trí xử lý. Theo dõi thanh toán là danh sách thông tin, không giả unread hay hàng đợi việc cần làm.

Dùng các ảnh v2 cho 07–09 và ảnh 10 cho không gian nhân viên; xem [README.md](README.md) để biết filename, prompt và route coverage chính xác. Nội dung ảnh chỉ minh họa; triển khai bằng component và dữ liệu thật, không dùng raster mockup làm UI.
