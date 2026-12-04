# Dệt Nắng Miền Quế

> Bộ ảnh dưới đây ghi lại bản thiết kế trước khi xử lý PR #2, không phải giao diện hiện hành sau hợp nhất. Bản hợp nhất giữ bố cục Apple-like tone cam, ít viền và dùng Be Vietnam Pro; asset trang trí vẫn được giữ và xuất bản WebP tối ưu cho các điểm nhấn. Các kết quả kiểm tra dưới đây thuộc bản chụp lịch sử này.

Nhánh `refactor/det-nang-mien-que` lấy từ `origin/tanhan` tại `2a63378`. Luồng TNV theo [XTN2027](../volunteer-sales/XTN2027.md). Ảnh kiểm tra dùng dữ liệu giả lập ở tầng API trên các route Next.js. [HTML gốc trong workspace](../det-nang-mien-que.html) · [Đối chiếu 1440 px](comparison-1440.png) · [Đối chiếu 390 px](comparison-390.png)

| Route hoặc tab | Thay đổi giao diện | 1440 px | 390 px |
| --- | --- | --- | --- |
| `/` | Poster nguyên tỷ lệ, lựa chọn sản phẩm và kiểm tra giỏ. Nút xác nhận dùng màu đỏ gạch chung. | [Chọn món](volunteer-entry-1440.png) · [Giỏ](volunteer-review-1440.png) | [Chọn món](volunteer-entry-390.png) · [Kiểm tra đơn](volunteer-review-390.png) |
| `/orders/[orderId]/success` | Biên nhận, VietQR nền trắng và các thao tác gửi khách. | [Biên nhận](volunteer-qr-1440.png) · [QR lớn](volunteer-qr-expanded-1440.png) | [Biên nhận](volunteer-qr-390.png) · [QR lớn](volunteer-qr-expanded-390.png) |
| `/login` | Poster cạnh biểu mẫu trên desktop và ở phía trên trên mobile. | [Đăng nhập](login-1440.png) | [Đăng nhập](login-390.png) |
| 404, lỗi trang và kiểm tra phiên | Phong cảnh, thông báo và thao tác phục hồi theo trạng thái. | [404](404-1440.png) · [Lỗi trang](route-error-1440.png) · [Kiểm tra phiên](session-check-1440.png) | [404](404-390.png) · [Lỗi trang](route-error-390.png) · [Kiểm tra phiên](session-check-390.png) |
| `/admin`, `?tab=statistics` | Doanh thu nổi bật cạnh poster, điều khiển kỳ thống kê, chỉ số và biểu đồ theo kết quả API. | [Tổng quan](admin-statistics-1440.png) | [Tổng quan](admin-statistics-390.png) |
| `/admin?tab=orders` | Bảng với khung chi tiết trên desktop, thẻ đơn và hộp thoại trên mobile. | [Danh sách](admin-orders-1440.png) · [Chi tiết](admin-order-detail-1440.png) · [Xác nhận](admin-order-action-1440.png) | [Danh sách](admin-orders-390.png) · [Chi tiết](admin-order-detail-390.png) · [Xác nhận](admin-order-action-390.png) · [Menu](admin-menu-390.png) |
| `/admin?tab=products` | Danh mục dạng hàng trên desktop và dạng thẻ trên mobile. Form và thông tin biến thể dùng chung kiểu dialog. | [Danh sách](admin-products-1440.png) · [Thêm](admin-product-form-1440.png) · [Sửa và biến thể](admin-product-variants-1440.png) | [Danh sách](admin-products-390.png) · [Thêm](admin-product-form-390.png) · [Sửa và biến thể](admin-product-variants-390.png) |
| `/admin?tab=donations` | Nhận diện riêng cho ủng hộ học sinh, kèm MSSV và điểm PVCĐ trong danh sách và xác nhận. | [Danh sách](admin-student-donations-1440.png) · [Xác nhận](admin-student-confirmation-1440.png) | [Danh sách](admin-student-donations-390.png) · [Xác nhận](admin-student-confirmation-390.png) |
| `/admin/campaigns/2027/donations` | Chỉ số trên trang kết quả và form đối chiếu số tiền, nội dung chuyển khoản, mã giao dịch. | [Danh sách](admin-campaign-1440.png) · [Đối soát](admin-reconciliation-1440.png) · [Lỗi và thử lại](admin-campaign-error-1440.png) · [Rỗng](admin-campaign-empty-1440.png) | [Danh sách](admin-campaign-390.png) · [Đối soát](admin-reconciliation-390.png) · [Lỗi và thử lại](admin-campaign-error-390.png) · [Rỗng](admin-campaign-empty-390.png) |
| `/admin/teams`, `/admin/teams/[id]` | Thẻ đội, hồ sơ, quản lý thành viên và quyền mã TNV. | [Đội](admin-teams-1440.png) · [Thêm đội](admin-team-form-1440.png) · [Chi tiết](admin-team-detail-1440.png) · [Thành viên](admin-team-member-form-1440.png) · [Mã TNV](admin-team-code-1440.png) | [Đội](admin-teams-390.png) · [Thêm đội](admin-team-form-390.png) · [Chi tiết](admin-team-detail-390.png) · [Thành viên](admin-team-member-form-390.png) · [Mã TNV](admin-team-code-390.png) |
| `/admin/users` | Bảng hoặc thẻ tài khoản, tìm kiếm, bộ lọc vai trò và biểu mẫu tạo tài khoản. | [Danh sách](admin-users-1440.png) · [Thêm](admin-user-form-1440.png) | [Danh sách](admin-users-390.png) · [Thêm](admin-user-form-390.png) |
| `/team` → `/team/orders`, `/team/orders/[code]` | Điều hướng đội, danh sách đơn và biểu mẫu phân công người phụ trách. | [Danh sách](team-orders-1440.png) · [Chi tiết](team-order-detail-1440.png) · [Phân công](team-order-assignment-1440.png) | [Danh sách](team-orders-390.png) · [Chi tiết](team-order-detail-390.png) · [Phân công](team-order-assignment-390.png) |
| `/shipper` → `/team/deliveries` | Hàng đợi dạng thẻ, hai tab và hành động theo hình thức nhận. | [Đơn của tôi](team-deliveries-mine-1440.png) · [Chưa nhận](team-deliveries-unassigned-1440.png) · [Bàn giao](team-delivery-pickup-1440.png) · [Giao tận nơi](team-delivery-home-1440.png) | [Đơn của tôi](team-deliveries-mine-390.png) · [Chưa nhận](team-deliveries-unassigned-390.png) · [Bàn giao](team-delivery-pickup-390.png) · [Giao tận nơi](team-delivery-home-390.png) |

## Asset Canva

| File | Vị trí |
| --- | --- |
| `/WebElement/BF.png` | Tạo đơn, đăng nhập và tổng quan. Dùng nguyên poster 5000 × 3333 cùng chữ và dãy logo. |
| `/WebElement/7.png` | Tiêu đề khu vực vận hành, chân sidebar desktop, trạng thái truy cập và dải hình trên biên nhận QR. |
| `/WebElement/10.png` | Ô thổ cẩm nền cam trên dải hình biên nhận, phía ngoài vùng quét. |

## Kiểm thử và giới hạn

- Typecheck và 490 test trên 43 tệp đã qua. Build Next.js hoàn tất với client do Orval sinh từ Swagger của backend cục bộ. Lượt build chạy trong bản sao frontend để tách cache khỏi máy chủ dev.
- Trình duyệt dùng Chromium ở 1440, 390, 360 và 768 px. Hộp thoại đối soát và menu đã kiểm tra Escape và trả focus. Các bước đã chạy gồm tạo đơn TNV, tải QR và sao chép lời nhắn, xác nhận thanh toán của quản trị viên, đối soát 2027 và phân công, chuẩn bị, bàn giao của đội. [Kết quả kiểm tra](browser-report.json)
- Backend cục bộ tại nhánh `fanta` thiếu `GET /api/admin/campaigns/2027/donations` và `POST /api/admin/campaigns/2027/donations/{id}/confirm` trong mã nguồn và Swagger. Khi nối frontend với bản backend này, danh sách chiến dịch chưa tải được và không thể gửi xác nhận. Ảnh và kiểm thử đối soát dùng API giả lập nhận `amount`, `transferCode` và `bankTransactionRef`.
- Các lần ghi kiểm thử dùng API giả lập. Nút thử lại của trang lỗi chung được kiểm tra trong test component. Bàn phím ảo trên thiết bị thật, quét bằng ứng dụng ngân hàng và hành vi với dữ liệu vận hành chưa được xác minh.

Với dependencies và client Orval đã có, mở các route bằng `node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3027`. Cấu hình `NEXT_PUBLIC_API_BASE_URL` trỏ đến backend thử nghiệm qua môi trường chạy hoặc `.env.local`.
