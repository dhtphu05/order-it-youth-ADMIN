# Order IT Youth — chỉ mục thiết kế cam

Bộ tham chiếu và bàn giao cho toàn bộ màn hình đang truy cập được của ứng dụng. Trạng thái cập nhật: 03/12/2026. Quy tắc hiện hành nằm trong [BRIEF.md](BRIEF.md); kết quả triển khai, kiểm chứng và việc còn chờ nằm trong [IMPLEMENTATION.md](IMPLEMENTATION.md).

## Mockup đang dùng

Ảnh được tạo bằng **built-in image_gen**. `ui-mockup` là chỉ dẫn trong prompt để tạo bố cục mới; `precise-object-edit` dùng để cập nhật ảnh tham chiếu v2. Không dùng ảnh mockup làm UI hoặc làm dữ liệu ứng dụng. Tên, số tiền, số lượng và người trong ảnh đều là minh họa.

| Ảnh | Phạm vi tham chiếu | Prompt nguồn |
| --- | --- | --- |
| [01-dashboard.png](01-dashboard.png) | Tổng quan, KPI, biểu đồ, đơn gần đây | [PROMPTS.md · dashboard](PROMPTS.md#dashboard) |
| [02-orders-detail.png](02-orders-detail.png) | Danh sách đơn và inspector, chi tiết/hành động | [PROMPTS.md · orders](PROMPTS.md#orders) |
| [03-quick-order.png](03-quick-order.png) | Catalog/giỏ hàng công khai; trường nhập theo contract thật | [PROMPTS.md · storefront](PROMPTS.md#storefront) |
| [04-mobile-flows.png](04-mobile-flows.png) | Bố cục mobile danh sách/chi tiết; nghiệp vụ nhân viên theo ảnh 10 | [PROMPTS.md · mobile](PROMPTS.md#mobile) |
| [05-products-management.png](05-products-management.png) | Sản phẩm, biến thể hiển thị, thêm/sửa/xóa | [PROMPTS-REMAINING.md · 05](PROMPTS-REMAINING.md#05-products-management) |
| [06-donations-reconciliation.png](06-donations-reconciliation.png) | Quyên góp cũ và đối soát 2027, trạng thái và confirmation | [PROMPTS-REMAINING.md · 06](PROMPTS-REMAINING.md#06-donations-reconciliation) |
| [07-user-management-v2.png](07-user-management-v2.png) | Tài khoản ADMIN/STAFF và form tạo tài khoản | [PROMPTS-STAFF-RESPONSIBILITY.md · 07 v2](PROMPTS-STAFF-RESPONSIBILITY.md#07-user-management-v2) |
| [08-teams-members-sales-codes-v2.png](08-teams-members-sales-codes-v2.png) | Đội, thành viên STAFF/MANAGER, mã bán hàng | [PROMPTS-STAFF-RESPONSIBILITY.md · 08 v2](PROMPTS-STAFF-RESPONSIBILITY.md#08-teams-members-sales-codes-v2) |
| [09-auth-and-receipt-states-v2.png](09-auth-and-receipt-states-v2.png) | Login, biên nhận công khai, loading/error/404 | [PROMPTS-STAFF-RESPONSIBILITY.md · 09 v2](PROMPTS-STAFF-RESPONSIBILITY.md#09-auth-and-receipt-states-v2) |
| [10-employee-responsibility.png](10-employee-responsibility.png) | Không gian nhân viên, pickup/delivery và chuyển người phụ trách | [PROMPTS-STAFF-RESPONSIBILITY.md · 10](PROMPTS-STAFF-RESPONSIBILITY.md#10-employee-responsibility) |

Màu token, quyền và dữ liệu thật được ưu tiên hơn nội dung minh họa trong ảnh/prompt cũ. Primary hiện tại là `#b83b00`. Các chi tiết cũ như vai trò Shipper, điều hướng quản trị trên trang công khai hoặc trường checkout không có trong contract không được đưa trở lại giao diện.

## Ảnh v1 chỉ lưu lịch sử

Các file sau đã được v2 thay thế, **không phải tham chiếu hiện hành**:

- [07-user-management.png](07-user-management.png)
- [08-teams-members-sales-codes.png](08-teams-members-sales-codes.png)
- [09-auth-and-receipt-states.png](09-auth-and-receipt-states.png)

Prompt tạo v1 còn được giữ nguyên trong [PROMPTS-REMAINING.md](PROMPTS-REMAINING.md); prompt sửa v2 ghi tại [PROMPTS-STAFF-RESPONSIBILITY.md](PROMPTS-STAFF-RESPONSIBILITY.md). Các ảnh 01–04 tiếp tục cung cấp ngôn ngữ bố cục, còn quy tắc hai vai trò và trách nhiệm đơn hàng được cập nhật theo brief và ảnh 10.

## Phạm vi route thực tế

| Route | Màn hình và trạng thái đã đưa vào thiết kế |
| --- | --- |
| `/` | Ghi đơn bằng mã TNV, catalog/biến thể, giỏ, xác nhận, lỗi giá/tồn kho/mã và khôi phục lần gửi chưa rõ kết quả |
| `/login` | Login nội bộ; hero desktop, form mobile gọn, validation, pending và lỗi đăng nhập |
| `/orders/[orderId]/success` | Biên nhận public sale/QR và biên nhận đơn thông thường; pending/paid/cancelled/error, sao chép và tải/chia sẻ QR khi hợp lệ |
| `/admin`, `/admin?tab=statistics` | Tổng quan, khoảng ngày, biểu đồ, đơn gần đây |
| `/admin?tab=orders` | Danh sách/inspector, chi tiết mobile và confirmation theo trạng thái |
| `/admin?tab=products` | Catalog quản trị, thêm/sửa/xóa sản phẩm, loading/error/empty |
| `/admin?tab=donations` | Quyên góp cũ, lọc MSSV/ngày/trạng thái, PVCĐ, xác nhận/xóa |
| `/admin/campaigns/2027/donations` | Danh sách và dialog đối soát ngân hàng 2027 riêng |
| `/admin/users` | Tài khoản ADMIN/STAFF, lọc và tạo mới |
| `/admin/teams` | Danh mục đội, lọc và tạo đội |
| `/admin/teams/[id]` | Chi tiết đội, thêm/bỏ thành viên, cấp/đổi/thu hồi và lưu mã một lần |
| `/team/orders` | Đơn của đội, thống kê, lọc và trạng thái danh sách |
| `/team/orders/[code]` | Chi tiết pickup/delivery và chuyển người phụ trách trong đội |
| `/team/deliveries` | Đơn tôi phụ trách; chuẩn bị/bàn giao pickup hoặc giao hàng |
| `/team`, `/shipper` | Redirect lần lượt tới `/team/orders`, `/team/deliveries`; không có workspace hay vai trò Shipper riêng |
| Loading/error/404 và kiểm tra phiên | `app/loading.tsx`, `app/error.tsx`, `app/not-found.tsx`, trạng thái `RoleGuard` dùng cùng ngôn ngữ hiển thị |

Overlay reachable gồm mobile menu quản trị, profile/logout, theo dõi thanh toán, chọn ngày; dialog đơn, sản phẩm, quyên góp, tài khoản, đội/thành viên, mã TNV, đối soát và chuyển người phụ trách. Không mở lại các component legacy không có route/import production như AdminOverview, AdminReports, AdminShippers, AdminVietQRVerification, LoginPage cũ và bộ QuickOrderForm/Cart/ProductGrid cũ.
