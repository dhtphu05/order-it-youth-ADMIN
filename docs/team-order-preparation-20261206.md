# Chuẩn bị đặt đồ cho trưởng nhóm

Vào **Kho đội → Chuẩn bị đặt đồ**, chọn đội đang phụ trách nếu có nhiều đội. Chỉ trưởng nhóm của đội đang hoạt động được xem và tổng hợp dữ liệu; FE dùng quyền kho hiện có và BE kiểm tra lại membership MANAGER trước mỗi truy vấn.

## Chọn đơn và tổng hợp

- Mặc định lấy đơn chưa hủy/hoàn tất/lưu trữ, không tính thanh toán đã hoàn tiền hoặc thất bại. Đơn tiền mặt đang chờ thanh toán vẫn chọn được.
- Lọc theo mã đơn/tên khách/TNV/SĐT, TNV tạo đơn, trạng thái đơn, trạng thái và phương thức thanh toán, ngày tạo, mặt hàng và tình trạng gom đợt.
- Ngày lọc tính trọn ngày Việt Nam. Từ ngày không được sau đến ngày.
- Tick từng đơn hoặc **Chọn trang này**. **Chọn tất cả N đơn phù hợp** lấy toàn bộ kết quả qua mọi trang; có thể bỏ từng đơn khỏi tập đó. Không cắt ngầm ở 100 đơn.
- Lựa chọn giữ khi chuyển trang. Đổi đội, áp dụng hoặc xóa bộ lọc sẽ xóa lựa chọn; dữ liệu mới được tính lại. Nếu tổng số trang giảm sau làm mới, trang hiện tại tự điều chỉnh.
- Lọc một mặt hàng sẽ tìm các đơn có món đó; tổng hợp vẫn bao gồm tất cả món trong các đơn đã chọn.

**Mặt hàng chuẩn bị** cộng số lượng theo biến thể. Thành phần combo lấy từ snapshot lúc tạo đơn và nhân với số combo; không đọc công thức combo hiện tại. Combo thiếu snapshot giữ nguyên thành dòng riêng, có cảnh báo cần kiểm tra thành phần trước khi đặt.

Số lượng hiển thị **chưa trừ tồn kho**. “Giá trị đơn hàng” là tổng tiền bán của đơn đã chọn, không phải giá vốn hay chi phí mua hàng. Chọn đơn, tổng hợp và sao chép không đặt hàng, giữ hàng hoặc thay đổi đơn/kho/thanh toán. Lựa chọn là trạng thái tạm trong màn này.

**Sao chép danh sách** chỉ bật khi tổng hợp mới nhất thành công. Khi đang tải/lỗi hoặc lựa chọn trống, dữ liệu cũ không được dùng để sao chép; phản hồi clipboard cũ bị bỏ qua nếu đội/bộ lọc/lựa chọn/dữ liệu đã thay đổi.

## API

- `GET /api/team/warehouse/preparation/orders`: phân trang, `teamId` và bộ lọc; trả dòng đơn cùng các mặt hàng đã tách.
- `POST /api/team/warehouse/preparation/summary`: truy vấn chỉ đọc, nhận `teamId`, `filters`, `selection` (`EXPLICIT` với `orderIds`, hoặc `ALL` với `excludedOrderIds`); trả tổng đơn, giá trị đơn, số lượng và danh sách mặt hàng.
- BE luôn áp lại phạm vi đội, `deleted_at:null` và điều kiện đơn còn hiệu lực khi tổng hợp; ID phía client không thể mở rộng quyền. Mảng ID sai kiểu/null, trùng hoặc quá giới hạn bị từ chối, không bị cắt bớt.
- Không có schema migration hay dependency mới. Swagger BE và bản pin FE được cập nhật cùng nhau; SDK sinh qua `pnpm orval`.

## Kiểm tra

- FE: 694 test đạt; coverage dòng 91,90%, nhánh 85,36%. Riêng UI mới đạt 96,62% dòng, 92,02% nhánh.
- BE: 504 test đạt, 1 test được skip sẵn; 9 HTTP E2E checkout cũ vẫn đạt. Phần API mới có 34 test, coverage 99,27% dòng, 82,19% nhánh.
- Đã chạy service với DB thật trong transaction `READ ONLY`, đối chiếu tổng đơn/lọc mặt hàng và lựa chọn rỗng; không ghi dữ liệu.
- Kiểm tra browser bằng fixture local: 140 đơn qua nhiều trang, bỏ một đơn ở trang 2 còn 139 và giảm đúng số lượng; ảnh sản phẩm, sao chép, desktop/mobile không tràn ngang.
- Triển khai BE trước FE để hai endpoint có sẵn khi mở tab. Tính năng không đòi hỏi cập nhật dữ liệu cũ.
