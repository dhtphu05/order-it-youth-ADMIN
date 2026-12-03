# Giao diện cam — bàn giao triển khai

Cập nhật ngày 03/12/2026. [README.md](README.md) là chỉ mục mockup/prompt và route; [BRIEF.md](BRIEF.md) là quy tắc thiết kế và nghiệp vụ hiện hành.

## Phạm vi đã triển khai

Toàn bộ màn hình reachable hiện tại đã được đưa vào lượt thiết kế này, gồm màn hình chính, dialog và trạng thái rỗng/lỗi/tải. Đây là phạm vi giao diện được triển khai, không phải khẳng định coverage test của toàn bộ ứng dụng.

| Tham chiếu | Triển khai |
| --- | --- |
| 01 dashboard | KPI, area chart doanh thu, phân bố trạng thái, đơn gần đây từ API thật và chọn khoảng ngày |
| 02 orders | Danh sách/inspector desktop, cards/detail mobile, thông tin và action dùng chung; tìm kiếm/URL đồng bộ selection, chặn thao tác khi dữ liệu chưa sẵn sàng |
| 03 storefront | Catalog/giỏ/form, chip biến thể, tìm kiếm, tổng tiền và checkout mobile; dùng contract public sale hiện tại |
| 04 mobile + 10 employee | Đơn đội và đơn tôi phụ trách, chi tiết pickup/delivery, tiến trình và chuyển người phụ trách; không còn workspace SHIPPER riêng |
| 05 products | Catalog quản trị responsive, giá/tồn kho/biến thể thật, editor metadata và dialog xóa |
| 06 donations | Quyên góp cũ cùng bộ lọc, KPI trang hiện tại/PVCĐ và confirmation; Campaign 2027 có danh sách/dialog đối soát riêng |
| 07 v2 users | Tài khoản ADMIN/STAFF, lọc và form tạo tài khoản, validation và feedback |
| 08 v2 teams | Danh mục đội, chi tiết thành viên và quyền bán hàng; thêm/bỏ thành viên, cấp/đổi/thu hồi mã, dialog lưu mã một lần |
| 09 v2 auth/receipt | Login hai mảng trên desktop, form gọn trên mobile; biên nhận thường hai cột, biên nhận public sale/QR và loading/error/404 |

Dùng lại PageHeader, PublicHeader, PageState, StatusBadge, Radix/shadcn và Lucide. Primary hiện tại là **`#b83b00`**; gradient nút `#ce4700`–`#b93600`, surface trắng, nền trung tính, selection đào nhẹ. Bảng và số tiền có thứ bậc, không có lưới ô nặng; trạng thái luôn có nhãn chữ.

## Hành vi nghiệp vụ hiện hành

- Tài khoản chỉ ADMIN/STAFF; quyền thành viên đội STAFF/MANAGER. `/team/deliveries` là “Đơn tôi phụ trách”, cùng điều hướng với `/team/orders`. `/team` redirect tới danh sách đội; `/shipper` redirect tới `/team/deliveries`.
- Mọi đơn mới, bao gồm PICKUP_SCHOOL, gán trách nhiệm mặc định cho người tạo thật. Public checkout xác định người tạo bằng mã TNV; checkout thông thường yêu cầu JWT. Server dùng vai trò tài khoản hiện tại trong DB, có tương thích phiên cũ; không tin role hoặc actor ID từ client.
- `created_by_user_id` được lưu riêng và có trigger bất biến; thay người phụ trách chỉ đổi shipment. Tạo đơn/items, assignment ban đầu, trừ kho và idempotency cùng transaction. Replay trả đơn đã tạo, không reset assignment đã chuyển và không suy đoán creator cho đơn lịch sử vô danh.
- Người tạo/người phụ trách hiện tại, MANAGER của đội hoặc ADMIN được chuyển tới STAFF hợp lệ cùng đội. Actor/target được kiểm tra theo policy API; target eligibility được giữ bằng khóa row. Chuyển khi IN_TRANSIT giữ giai đoạn. FAILED reset ASSIGNED và trạng thái đơn theo payment (SUCCESS → PAID, còn lại → CREATED); CAS phát hiện thay đổi payment/order đồng thời. Đơn FULFILLED/CANCELLED hoặc shipment DELIVERED không được chuyển.
- Pickup giữ nguyên hình thức nhận tại trường; UI dùng “Bắt đầu chuẩn bị”, “Đã bàn giao”, không dựng địa chỉ giao hay lộ trình giả. Delivery dùng ngữ cảnh giao hàng. FE xác minh dữ liệu mới trước khi ghi kết quả; API kiểm tra owner/trạng thái và cập nhật có điều kiện trong transaction.
- Quyên góp cũ giữ PENDING/CONFIRMED/FAILED và PVCĐ; KPI chỉ tính trang hiện tại. Campaign 2027 là luồng PENDING/CONFIRMED riêng, yêu cầu nhập từ sao kê số tiền khớp, nội dung khớp mã và mã giao dịch hợp lệ.
- Mã TNV chỉ xuất hiện một lần; đổi mã vô hiệu mã cũ, thu hồi có confirmation. Bỏ thành viên chỉ xóa membership. Product editor không giả chức năng chỉnh variant/giá/tồn kho.

## Trạng thái và micro UX

| Tình huống | Hiển thị/hành vi |
| --- | --- |
| Thành công | Toast một store dùng chung, có biểu tượng và nội dung cụ thể |
| Form/mutation lỗi | Lỗi tại chỗ, giữ dữ liệu, cho sửa/thử lại |
| Loading/error/empty | PageState hoặc trạng thái nội dung tương ứng; lỗi không được hiển thị như số liệu bằng 0 |
| Mutation đang gửi | Khóa submit/đóng gây mất trạng thái; không gửi trùng |
| Confirmation | Đúng đơn/người nhận/trạng thái, hủy được khi chưa gửi, trả focus về trigger |
| Copy/share | Thông báo kết quả, giữ khả năng chọn/copy thủ công hoặc tải ảnh nếu chia sẻ không được hỗ trợ |
| Biên nhận | Phân biệt đơn được tạo và tiền được ghi nhận; request lỗi không hiện thông tin chuyển tiền cache, đơn hủy/đã trả tiền không yêu cầu thanh toán lại |
| Phiên mới mở biên nhận | Chỉ hiển thị dữ liệu server có thật; không dựng customer/items/method từ snapshot không tồn tại |
| Login trước hydration | Form POST; input và submit khóa tới khi client sẵn sàng; không gửi credentials bằng query URL |

Popover “Theo dõi thanh toán” ghi số đơn chưa ghi nhận thanh toán và status từng đơn, kể cả đơn đã hủy còn PENDING. Đây là thông tin thanh toán, không có chấm unread hay tuyên bố việc cần xử lý. Dialog giới hạn chiều cao và cuộn trong viewport; toast mobile có safe area để tránh thanh hành động dưới cùng.

## Kiểm chứng đã hoàn tất

| Kiểm tra | Kết quả ghi nhận |
| --- | --- |
| Toàn bộ test FE | **43 file, 488 tests PASS** |
| Coverage FE của các module được thực thi | Statements **94,84%**, branches **90,83%**, functions **84,49%**, lines **94,84%** |
| Test BE của bản mã chọn để push | **31/32 suites, 306/307 tests PASS**; một lỗi certificate baseline, xem ghi chú bên dưới |
| Sau chỉnh login mobile | **4 auth suites, 48 tests PASS** |
| Production build FE/BE | **PASS** — Next.js production build và Nest build |
| Kiểm tra type cuối FE/BE | **PASS** — `tsc --noEmit --incremental false`, chạy sau production build |
| Diff checks FE/BE | **Sạch**, root đã kiểm tra |

Coverage trên là của **các module được thực thi**, không phải coverage toàn bộ ứng dụng. Khi tách bản mã để push khỏi các thay đổi chứng nhận đang làm riêng, test cũ `certificate.util.spec.ts` thất bại vì utility tại HEAD chủ động vô hiệu hóa sinh chứng nhận; 306 test API còn lại đạt. Kết quả kiểm tra working tree trước đó không đại diện cho phần chứng nhận bị loại khỏi commit. Không sửa hoặc skip test cũ này trong phạm vi UI/nghiệp vụ đơn hàng.

Audit dependency trước push còn cảnh báo từ Next.js/Express đã có sẵn ở HEAD; không phát hiện dependency critical mới được thêm. Đây không phải kết quả audit sạch. Năm migration ở phần bàn giao bên dưới vẫn chưa được áp dụng.

Browser QA dùng fixture cục bộ có thể bỏ đi, không tạo giao dịch DB thật:

- Viewport 320 px, ngang 667 px và desktop 1440 px: kiểm tra bố cục, overflow và dialog/điều hướng theo từng luồng.
- Nhân viên phụ trách pickup: hiển thị owner mặc định, ngữ cảnh chuẩn bị/bàn giao và UI chuyển người phụ trách trong đội.
- Biên nhận thường trong phiên mới: giữ thông tin thật có thể tải, không dựng dữ liệu khách hoặc sản phẩm thiếu snapshot.
- Login và 404: không tràn ngang. Sau tinh gọn login ở **320 × 568**, hero ẩn dưới `md`, nút submit nằm trong viewport (y 480–528), desktop giữ hero.

Đây là kiểm chứng bằng viewport trình duyệt/fixture, chưa thay thế kiểm tra bàn phím ảo và safe area trên thiết bị iOS/Android thật, cũng chưa phải giao dịch end-to-end trên DB production.

## API và migration bàn giao

API cần triển khai đồng bộ contract creator/assignment, hai vai trò, Team order/item snapshot và mapper checkout dùng `title_snapshot`. Năm migration BE sau đã **READY, CHƯA ÁP DỤNG** trong phiên làm việc này, theo thứ tự:

1. `20261203110000_merge_delivery_accounts_backfill`: SHIPPER → STAFF ở users và team_members, giữ IDs/quan hệ.
2. `20261203110100_remove_shipper_account_role`: enum tài khoản chỉ ADMIN/STAFF.
3. `20261203110200_order_creator`: creator FK nullable để giữ dữ liệu lịch sử chưa rõ nguồn.
4. `20261203110300_backfill_public_order_creators`: chỉ gán creator từ seller đáng tin cậy; chỉ thêm assignment còn thiếu cho bản ghi hợp lệ, không ghi đè shipment đã tồn tại.
5. `20261203110400_lock_order_creator`: khóa thay đổi creator sau backfill.

Cần dừng writer cũ tạo SHIPPER và áp dụng migration theo thứ tự trước API/Prisma client mới. Không đoán người tạo lịch sử từ assignee/tên khách; không xóa hoặc đặt lại assignment hiện có để backfill. Không có migration nào được tự chạy trong lượt bàn giao này.

## Chạy kiểm tra

Dùng Node 20 và pnpm: `pnpm test:coverage`, `pnpm typecheck`, `pnpm build:check`. Kiểm tra file riêng bằng `pnpm exec vitest run <files>`. Hoàn tất build trước typecheck khi Next.js còn sinh `.next/types`. `pnpm dev` và `pnpm build` còn gọi Orval, cần API/OpenAPI hợp lệ trước khi sinh lại client.

Các component legacy không có import/route production không được mở lại để lấp mockup. Các ảnh và prompt chỉ là tham chiếu; contract, quyền và dữ liệu thực tế là nguồn quyết định triển khai.
