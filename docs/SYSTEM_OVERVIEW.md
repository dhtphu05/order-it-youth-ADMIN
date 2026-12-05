# Order IT Youth — Tổng quan tính năng và luồng nghiệp vụ

> **Bản tham chiếu lịch sử.** Phần mô tả bên dưới ghi lại trạng thái mã nguồn ngày **03/12/2026** tại các mốc Git nêu sau. Quyền truy cập, vai trò giao nhận và các bản nháp chứng nhận trong tài liệu không phản ánh trạng thái triển khai hiện tại. Xem thêm [ghi chú triển khai giao diện](design/apple-orange/IMPLEMENTATION.md) và [luồng TNV/VietQR](design/volunteer-sales/IMPLEMENTATION.md).
> Mốc Git tham chiếu: frontend `c8c46c6`, backend `a5973ac`. Tài liệu mô tả cả thay đổi cục bộ đang có trong workspace, đặc biệt phần chứng nhận; không chỉ mô tả nội dung đã commit.
>
> **Cập nhật luồng TNV:** Trang `/` hiện là ghi đơn công khai bằng tên khách, sản phẩm và mã TNV 5 ký tự; QR dùng nội dung `TenHaiTuCuoi gayquyxtn27 MADON6`. Xem [hướng dẫn luồng mới và vận hành](../../order-it-youth-api/docs/public-volunteer-sales.md). Các mô tả Quick Order cũ bên dưới được giữ để tham chiếu thành phần/API cũ.

## Mục lục

1. [Phạm vi và cách đọc](#1-phạm-vi-và-cách-đọc)
2. [Bức tranh tổng thể](#2-bức-tranh-tổng-thể)
3. [Vai trò và phạm vi quyền](#3-vai-trò-và-phạm-vi-quyền)
4. [Danh mục màn hình và tính năng](#4-danh-mục-màn-hình-và-tính-năng)
5. [Các luồng nghiệp vụ](#5-các-luồng-nghiệp-vụ)
6. [Trạng thái và quy tắc dữ liệu](#6-trạng-thái-và-quy-tắc-dữ-liệu)
7. [Các thực thể chính](#7-các-thực-thể-chính)
8. [Bản đồ API hiện có](#8-bản-đồ-api-hiện-có)
9. [Giới hạn hiện tại cần biết khi vận hành](#9-giới-hạn-hiện-tại-cần-biết-khi-vận-hành)
10. [Nguồn đối chiếu và cập nhật tài liệu](#10-nguồn-đối-chiếu-và-cập-nhật-tài-liệu)

## 1. Phạm vi và cách đọc

Order IT Youth hỗ trợ bán hàng gây quỹ theo đội, quản lý người giao hàng, ghi nhận thanh toán và tiếp nhận các khoản ủng hộ. Phần ủng hộ có tính điểm phục vụ cộng đồng (PVCĐ) và các công cụ tạo chứng nhận.

Tài liệu bao quát **giao diện trong repo admin và các API được đăng ký trong backend bên cạnh**. Không suy ra hành vi của website khách hàng khác, dữ liệu production hay cấu hình triển khai ngoài hai repo này. Các kết luận được đối chiếu tĩnh từ route, controller, service, DTO và Prisma schema; chưa xác nhận bằng chạy nghiệp vụ trên môi trường thật.

Các nhãn dùng trong tài liệu:

| Nhãn | Ý nghĩa |
| --- | --- |
| **Có UI + API** | Có màn hình/thao tác gọi API; các chênh lệch hợp đồng được ghi riêng. |
| **Chỉ API** | Backend có chức năng, frontend hiện tại chưa có màn hình tương ứng. |
| **Một phần** | Có triển khai nhưng còn bước chưa nối hoặc dữ liệu chưa khớp giữa các lớp. |
| **Ẩn / mẫu** | Component bị ẩn khỏi điều hướng, dùng dữ liệu mẫu hoặc nút chưa có xử lý. |
| **Chỉ schema** | Có cấu trúc dữ liệu, chưa có luồng sử dụng hoàn chỉnh trong các module đang hoạt động. |

Hai nghiệp vụ tài chính cần đọc riêng:

- **Đơn bán hàng:** `orders` → `payments`, có hàng hóa, tồn kho, đội phụ trách và giao nhận.
- **Khoản ủng hộ:** `donations`, có thông tin người ủng hộ, điểm PVCĐ và dữ liệu thanh toán riêng; không tạo đơn bán hàng hay trừ tồn kho.

## 2. Bức tranh tổng thể

```mermaid
flowchart LR
    Operator["Khách / Người nhập đơn"] --> Quick["Đặt hàng nhanh"]
    Admin["ADMIN"] --> AdminUI["Quản trị"]
    Staff["STAFF"] --> TeamUI["Đơn hàng của đội"]
    Shipper["SHIPPER"] --> ShipperUI["Nhận và giao đơn"]
    Quick --> API["NestJS API /api"]
    AdminUI --> API
    TeamUI --> API
    ShipperUI --> API
    External["Client gọi API ủng hộ"] --> API
    API --> DB[("PostgreSQL / Prisma")]
    API --> Cloudinary["Cloudinary: ảnh sản phẩm / combo"]
    API --> QR["VietQR: thông tin / ảnh QR chuyển khoản"]
    API --> PayOS["payOS: tích hợp một phần"]
    API --> Certificates["PNG chứng nhận và manifest trên ổ đĩa"]
```

| Thành phần | Công nghệ / trách nhiệm |
| --- | --- |
| Frontend | Next.js 14 App Router, React 18, TypeScript; các màn hình admin, team, shipper và đặt hàng nhanh. |
| Truy cập API | Axios gắn Bearer token; TanStack Query quản lý truy vấn; Orval sinh client từ OpenAPI. |
| Backend | NestJS 11; controller nhận request, service xử lý nghiệp vụ; ValidationPipe chuyển kiểu và lọc thuộc tính DTO. |
| Lưu trữ | Prisma 6 và PostgreSQL cho tài khoản, đội, danh mục, đơn, thanh toán, giao hàng và ủng hộ. |
| Ảnh danh mục | Upload qua API tới Cloudinary, lưu URL vào sản phẩm/combo. |
| Chứng nhận | Render bằng Canvas, lưu PNG/manifest cục bộ; tải qua các endpoint trả file. |

API nghiệp vụ có prefix `/api`, backend mặc định cổng `4000`. Swagger UI ở `/docs`, JSON dùng để sinh client ở `/docs-json`. `GET /api/health` chỉ trả tín hiệu tiến trình còn hoạt động và timestamp, không kiểm tra kết nối DB/ngân hàng.

Nguồn: [frontend package.json](../package.json), [API package.json](../../order-it-youth-api/package.json), [main.ts](../../order-it-youth-api/src/main.ts), [AppModule](../../order-it-youth-api/src/app.module.ts).

## 3. Vai trò và phạm vi quyền

### 3.1. Vai trò hệ thống và vai trò trong đội

| Đối tượng | Vai trò nghiệp vụ | Điểm vào giao diện |
| --- | --- | --- |
| Người chưa đăng nhập | Xem danh mục và mở form đặt hàng; các API công khai còn phục vụ checkout, danh sách đội, ủng hộ và tải chứng nhận. | `/`, `/login`, `/orders/[orderId]/success` |
| `ADMIN` | Quản trị danh mục, tài khoản, đội, đơn hàng, thống kê và ủng hộ. | `/admin`, `/admin/users`, `/admin/teams` |
| `STAFF` | Xem đơn theo phạm vi đội; màn hình chi tiết có thao tác phân công người giao. | `/team/orders` |
| `SHIPPER` | Xem đơn chưa nhận, tự nhận và cập nhật giao hàng của mình. | `/shipper` |

`users.role` chỉ có **ADMIN / STAFF / SHIPPER**. `team_members.role` là trường chuỗi riêng, giao diện quản lý đội cho chọn **STAFF / MANAGER / SHIPPER**. Vì vậy `MANAGER` là vai trò trong đội, không phải vai trò đăng nhập toàn hệ thống.

Một tài khoản có thể thuộc nhiều đội. Đọc/xóa đơn qua `/team/orders` hiện lấy các membership có role đúng `STAFF`; phân công cho người khác yêu cầu membership đúng `MANAGER`. Một membership chỉ có một giá trị role, nên không thể mặc định người quản lý đội có mọi quyền của nhân viên đội.

### 3.2. Quyền đang được thực thi tại backend

| Nhóm API | Kiểm tra trong mã hiện tại |
| --- | --- |
| `/admin/users`, `/admin/teams` | JWT và role `ADMIN`. |
| `/admin/statistics/*` | JWT; controller kiểm tra `ADMIN`. |
| `/payments/confirm`, `/bank-transactions/manual-create` | JWT và role `ADMIN`. |
| `/team/orders`, `/team/statistics`, API giao hàng `/team/*` | JWT và `TeamGuard`, sau đó controller/service xét phạm vi đội hoặc người được phân công. |
| `/admin/products`, `/admin/combos`, `/admin/orders` | Có metadata Bearer trong Swagger nhưng chưa gắn guard xác thực/phân quyền. |
| `/admin/donations` và certificate bulk | Chưa gắn guard xác thực/phân quyền. |
| Catalog, checkout, payment-intent, `/public/*`, `/donations`, các endpoint payOS | Không gắn guard đăng nhập tại controller. Webhook payOS cho đơn hàng có bước xác minh dữ liệu bằng SDK. |

Frontend có `RoleGuard` để điều hướng theo vai trò, nhưng đây là kiểm tra phía trình duyệt. Backend chưa có global guard; không thể hiểu tiền tố `/admin` hay biểu tượng khóa trong Swagger là đã thực thi quyền `ADMIN`.

`TeamGuard` yêu cầu người dùng thường có membership, nhưng chưa kiểm tra đội còn active. Với ADMIN, guard tạo context có `isAdmin=true` và danh sách đội rỗng: service đơn hàng có xử lý bỏ giới hạn đội, còn thống kê đội và giao hàng chưa xử lý thống nhất nên có thể trả rỗng hoặc từ chối thao tác.

Nguồn: [RoleGuard](../components/auth/RoleGuard.tsx), [TeamGuard](../../order-it-youth-api/src/auth/team.guard.ts), [controller tài khoản](../../order-it-youth-api/src/admin/users/admin-users.controller.ts), [controller thống kê](../../order-it-youth-api/src/admin/statistics/admin-statistics.controller.ts), [controller đơn admin](../../order-it-youth-api/src/admin/orders/admin-orders.controller.ts).

## 4. Danh mục màn hình và tính năng

### 4.1. Các màn hình đang có route

| Màn hình | Tính năng hiện tại | Hiện trạng |
| --- | --- | --- |
| `/` — Ghi đơn TNV | Nhập tên khách, chọn hàng/số lượng, nhập mã TNV; server xác định người bán/đội, tạo QR; chia sẻ ảnh và nội dung cho khách. | **Có UI + API**; cần cấu hình mã TNV/ngân hàng và migration theo hướng dẫn vận hành. |
| `/login` | Đăng nhập email/mật khẩu, lưu phiên phía trình duyệt, chuyển trang theo role. | **Có UI + API** |
| `/orders/[orderId]/success` | Thông báo tạo đơn, hiển thị/sao chép mã và quay lại tạo đơn. Tham số thực tế được truyền là mã đơn. | **Một phần:** trạng thái `CREATED/PENDING` được gán mẫu, không fetch đơn thật. |
| `/admin` — Thống kê | Chọn 7 ngày/30 ngày/khoảng tùy chọn; KPI, doanh thu/ngày, đơn/ngày, đội doanh thu cao và khu vực phương thức thanh toán. | **Một phần:** KPI/biểu đồ phụ có trường API chưa cung cấp. |
| `/admin` — Đơn hàng | Tìm kiếm, lọc thanh toán, phân trang, xem chi tiết; xác nhận tiền; bắt đầu/thất bại/giao lại/hoàn tất; xóa đơn. | **Có UI + API**; hủy đơn là API riêng chưa nối nút hiện tại. |
| `/admin` — Ủng hộ | Lọc MSSV/trạng thái/ngày, phân trang, làm mới, xem chi tiết, xác nhận và xóa khoản ủng hộ; hiển thị điểm PVCĐ. | **Có UI + API**; thẻ tổng hợp chỉ tính trang đang xem. |
| `/admin` — Sản phẩm | Tìm kiếm, phân trang, tạo/sửa tên, mô tả; có checkbox hàng ủng hộ; xóa; xem số biến thể. | **Một phần:** checkbox chưa lưu đúng tên trường API; chưa có form giá/tồn kho/biến thể. |
| `/admin/users` | Tìm tên/email/điện thoại, lọc role, tạo tài khoản và khu vực phân trang. | **Một phần:** nút sang trang kế chưa khớp response; API còn hỗ trợ sửa/đặt lại mật khẩu. |
| `/admin/teams` | Tìm đội theo tên/code, lọc active, phân trang, tạo và mở chi tiết đội. | **Có UI + API** |
| `/admin/teams/[id]` | Xem đội, tìm user để thêm thành viên với role trong đội, gỡ thành viên. | **Có UI + API** |
| `/team` | Chuyển sang `/team/orders`. | Định tuyến |
| `/team/orders` | Thống kê đội, tìm/lọc/phân trang đơn, mở chi tiết. Bộ chọn 7/30 ngày chỉ áp dụng cho thống kê. | **Một phần:** KPI trạng thái chưa khớp enum backend. |
| `/team/orders/[code]` | Xem thông tin đơn, hàng hóa và khu vực giao nhận; chọn thành viên SHIPPER để gán đơn. | **Một phần:** API thành viên yêu cầu ADMIN và response chi tiết thiếu một số trường UI cần. |
| `/shipper` | Hai danh sách đơn chưa nhận/đơn của tôi; tìm kiếm, xem chi tiết, nhận đơn, bắt đầu giao, đánh dấu đã giao. | **Một phần:** response Đơn của tôi chưa khớp UI; KPI mẫu và lọc trạng thái chưa khớp backend. |

Dashboard `/admin` mặc định mở **Thống kê** và chỉ bật bốn tab **Thống kê / Đơn hàng / Ủng hộ / Sản phẩm**. Users và Teams là route riêng, chưa thấy liên kết điều hướng đến hai trang này trong dashboard.

### 4.2. Có backend nhưng chưa có màn hình quản lý tương ứng

- Quản lý đầy đủ biến thể, giá, tồn kho và upload ảnh sản phẩm.
- CRUD combo, cấu hình thành phần/cách tính giá, bật/tắt và upload ảnh combo.
- Sửa tài khoản, đặt lại mật khẩu; sửa/vô hiệu hóa đội.
- Hủy đơn theo trạng thái; xóa đơn qua API đội.
- Bỏ tự nhận đơn, đánh dấu giao thất bại và thống kê shipment của đội.
- API công khai tạo/tìm khoản ủng hộ đã xác nhận; tải chứng nhận cá nhân; tạo/tải chứng nhận hàng loạt.
- Tạo payment link payOS cho đơn hàng và nhận webhook; mức hoàn thiện được mô tả tại mục 5.5.

### 4.3. Component đang ẩn hoặc dùng dữ liệu mẫu

| Component | Hiện trạng |
| --- | --- |
| `AdminOverview` | Tab và phần render bị comment; dữ liệu mẫu. |
| `AdminVietQRVerification` | Có xử lý gọi xác nhận tiền và ghi sao kê, nhưng tab bị comment nên chưa mở từ dashboard. |
| `AdminShippers` | Tab bị ẩn; danh sách mẫu; nút gán đơn chưa có xử lý. |
| `AdminReports` | Tab bị ẩn; số liệu mẫu; nút xuất PDF chưa có xử lý. |
| `ShipperStats` | KPI cố định, chưa lấy dữ liệu thống kê thật. |

Nguồn: [dashboard](../components/admin/admin-dashboard.tsx), [màn hình admin](../components/admin), [màn hình team](../app/(team)/team), [màn hình shipper](../components/shipper).

## 5. Các luồng nghiệp vụ

### 5.1. Thiết lập nhân sự và đội bán hàng

1. ADMIN tạo tài khoản: họ tên, email duy nhất, mật khẩu tối thiểu 6 ký tự, role hệ thống và điện thoại tùy chọn. Backend băm mật khẩu trước khi lưu.
2. ADMIN tạo đội với tên, code duy nhất và trạng thái hoạt động, mặc định active.
3. ADMIN thêm tài khoản đã tồn tại vào đội, chọn role membership. Không được thêm trùng một user trong cùng đội.
4. Thành viên đăng nhập; JWT chứa ID và role hệ thống. Với API đội, `TeamGuard` truy vấn memberships để xác định phạm vi dữ liệu.
5. Khi đổi đội, thao tác hiện có là thêm vào đội mới và gỡ membership cũ; chưa có API chuyển đội nguyên tử hay sửa role membership trực tiếp.

`DELETE /admin/teams/:id` thực tế là **vô hiệu hóa đội**, giữ dữ liệu lịch sử. Đội inactive không được ưu tiên/chọn khi checkout, nhưng memberships và quyền qua `TeamGuard` không tự bị thu hồi. Gỡ thành viên dùng **ID membership**; thao tác gán người giao dùng **ID user**.

Đăng nhập thành công chuyển ADMIN → `/admin`, STAFF → `/team`, SHIPPER → `/shipper`. Token và user được lưu trong `localStorage`; logout xóa dữ liệu này. Chưa có refresh token, đăng ký công khai, quên mật khẩu hoặc logout thu hồi token phía server. API admin cho phép đổi role/đặt lại mật khẩu, nhưng JWT đã cấp vẫn mang payload role cũ tới khi hết hạn; strategy hiện tại không đọc lại user từ DB.

Danh sách Users có API phân trang, nhưng UI đang dựa vào `total_pages` mà backend chưa trả; hook chưa chuyển đổi từ `total/limit`, nên nút Next có thể bị khóa ở trang đầu.

Nguồn: [AuthService](../../order-it-youth-api/src/auth/auth.service.ts), [JWT strategy](../../order-it-youth-api/src/auth/jwt.strategy.ts), [users service](../../order-it-youth-api/src/admin/users/admin-users.service.ts), [teams service](../../order-it-youth-api/src/admin/teams/admin-teams.service.ts), [lưu phiên frontend](../src/lib/auth-storage.ts).

### 5.2. Chuẩn bị sản phẩm, biến thể và combo

1. Tạo sản phẩm: tên, mô tả, cờ `is_donation_item`; API cho phép tạo kèm biến thể. Cờ này là thuộc tính danh mục, không tự tạo bản ghi `donations`.
2. Tạo biến thể với SKU, option1/option2, giá VND và tồn kho. SKU duy nhất trong phạm vi một sản phẩm; giá và stock là số nguyên không âm.
3. Khi đổi giá biến thể, backend cập nhật `price_version`. Client phải gửi version đang xem lúc checkout để phát hiện giá đã thay đổi.
4. Nếu bán theo combo, chọn các biến thể thành phần, số lượng và đơn giá override tùy chọn; cấu hình cách tính giá và active.
5. Upload ảnh sản phẩm/combo qua endpoint multipart riêng; backend lưu URL Cloudinary.

Quy tắc giá combo, với `T = Σ((giá override hoặc giá biến thể) × số lượng thành phần)`:

| `pricing_type` | Đơn giá combo |
| --- | --- |
| `FIXED_PRICE` | `list_price_vnd` |
| `SUM_COMPONENTS` | `T` |
| `SUM_MINUS_AMOUNT` | `T - amount_off_vnd` |
| `SUM_MINUS_PERCENT` | Làm tròn `T × (100 - percent_off) / 100` |

Giá cuối được chặn tối thiểu bằng 0. Sửa danh sách thành phần là thay toàn bộ danh sách trong transaction; thay cấu hình giá/thành phần tăng `price_version` của combo. Đơn hàng lưu snapshot tên, đơn giá và thành phần, không tính lại đơn cũ khi sửa danh mục.

Catalog public trả toàn bộ sản phẩm/biến thể, kể cả hết tồn; combo chỉ trả các bản active. Response public hiện chưa trả ảnh sản phẩm/ảnh bìa combo, và components combo chưa trả giá override. Frontend còn tính các loại giá combo từ `list_price_vnd`, trong khi backend dùng tổng giá thành phần cho các loại `SUM_*`; tổng giỏ hiển thị có thể khác tổng checkout cả khi không dùng override.

Checkbox hàng ủng hộ trên form sản phẩm gửi `is_donation_item`, trong khi DTO nhận `isDonationItem`; ValidationPipe loại trường chưa đúng tên nên thay đổi checkbox chưa được lưu như UI thể hiện. API vẫn hỗ trợ cờ này nếu gửi đúng contract.

Xóa sản phẩm bị chặn khi có biến thể được combo sử dụng; các quan hệ DB với đơn hàng cũng có thể ngăn xóa danh mục. Không mặc định mọi sản phẩm/biến thể/combo đã phát sinh dữ liệu đều xóa được.

Quản trị stock hiện là đặt lại giá trị tồn trên biến thể, cùng bước trừ stock khi checkout. Chưa có luồng nhập kho, kiểm kê hay sổ giao dịch kho hoàn chỉnh.

Nguồn: [products service](../../order-it-youth-api/src/admin/products/admin-products.service.ts), [combos service](../../order-it-youth-api/src/admin/combos/admin-combos.service.ts), [catalog public](../../order-it-youth-api/src/products/products.service.ts), [giá catalog frontend](../src/lib/hooks/useStorefrontCatalog.ts), [tính giá checkout](../../order-it-youth-api/src/orders/orders.service.ts).

### 5.3. Đặt hàng nhanh trên giao diện (luồng cũ)

Luồng `/` đã được thay bằng [ghi đơn TNV công khai](../../order-it-youth-api/docs/public-volunteer-sales.md): tên khách → chọn hàng → mã cá nhân → QR → gửi khách. Các component Quick Order cũ vẫn còn để tham chiếu; phần dưới mô tả snapshot trước thay đổi này.

1. Mở `/`, tải sản phẩm/biến thể và combo từ catalog public; tìm và thêm hàng vào giỏ. Thêm lại cùng một biến thể/combo sẽ cộng số lượng.
2. Đổi số lượng, tối thiểu 1, hoặc xóa dòng. Giỏ là state trên trang, chưa lưu thành giỏ hàng server; còn có phần nhập thủ công variant ID/version/giá hiển thị.
3. Chọn đội bắt buộc trên form; chọn người giao tùy chọn. Tên, điện thoại, email, địa chỉ, ghi chú khách đều có thể bỏ trống.
4. Gửi checkout gồm các dòng hàng, version giá, `team_ref_code`, phương thức thanh toán và cặp idempotency `quick_order` + UUID.
5. Nếu chọn người giao, sau khi checkout trả mã đơn, frontend gọi API public gán người giao bằng một request riêng.
6. Khi các request hoàn tất, chuyển tới `/orders/{code}/success`.

```mermaid
sequenceDiagram
    actor User as Người nhập đơn
    participant UI as Đặt hàng nhanh
    participant API as Backend
    participant DB as Database
    User->>UI: Chọn hàng, đội, thông tin khách
    UI->>API: POST /api/orders/checkout
    API->>DB: Trừ stock có điều kiện và tạo đơn/key trong transaction
    DB-->>API: Đơn CREATED, thanh toán PENDING
    API-->>UI: Mã đơn và chi tiết checkout
    opt Có chọn người giao
        UI->>API: POST /api/public/shipments/assign
        API->>DB: Tạo/cập nhật shipment ASSIGNED
        API-->>UI: Kết quả phân công
    end
    UI-->>User: Trang thông báo tạo đơn thành công
```

Các chênh lệch ảnh hưởng trực tiếp luồng này:

- Trang công khai nhưng hook lấy đội/thành viên qua `/admin/teams`, yêu cầu JWT ADMIN; chưa dùng các endpoint `/public/teams` đã có. Người chưa đăng nhập có thể không tải được dữ liệu bắt buộc.
- UI gửi phương thức `CASH` hoặc `TRANSFER`; backend nhận `CASH`, `VIETQR`, `MANUAL_TRANSFER`. Giá trị `TRANSFER` chưa khớp enum backend.
- Dropdown người giao lấy mọi thành viên, dùng `member.id` từ response admin, trong khi response này phân biệt `id` membership và `userId`. API public gán người giao cần user ID, nên lựa chọn hiện tại có thể bị từ chối.
- Hai request tạo đơn và gán người giao không chung transaction. Nếu bước gán lỗi, đơn có thể đã tồn tại nhưng UI vẫn báo không thể tạo đơn. Mỗi lần submit tạo idempotency key mới, nên submit lại không tự dùng lại đơn cũ.
- Trang success chỉ hiển thị mã từ URL và trạng thái mẫu; chưa phải trang tra cứu hay theo dõi thanh toán thật.

Nguồn: [trang đặt hàng](../app/page.tsx), [form](../components/quick-order/quick-order-form.tsx), [hooks checkout/phân công](../src/lib/hooks/useQuickOrder.ts), [trang success](../app/orders/[orderId]/success/page.tsx), [mapping thành viên admin](../../order-it-youth-api/src/admin/teams/admin-teams.service.ts).

### 5.4. Checkout tại backend: giá, tồn kho và phân đội

Backend thực hiện các bước sau cho `POST /api/orders/checkout`:

1. Tìm cặp `(idem_scope, idem_key)`. Nếu đã gắn với đơn còn tồn tại, trả lại đơn đó; nếu key tồn tại nhưng chưa có đơn, trả `IDEMPOTENCY_IN_PROGRESS`.
2. Tải biến thể/combo, kiểm tra khả dụng và so `price_version` do client gửi với DB. Giá/version lệch trả `409 PRICE_CHANGED` cùng thông tin giá mới.
3. Tính đơn giá phía server, tổng từng dòng và tổng tiền đơn; gom nhu cầu cùng biến thể từ cả hàng lẻ và thành phần combo.
4. Kiểm tra đủ stock; thiếu trả `409 OUT_OF_STOCK`. Không áp dụng coupon, phí vận chuyển hay thuế riêng trong phép tính hiện tại.
5. Chọn đội theo quy tắc bên dưới.
6. Trong cùng transaction: trừ stock bằng điều kiện `stock >= số lượng cần`, tạo đơn/items/snapshot và lưu idempotency key.
7. Trả đơn `order_status=CREATED`, `payment_status=PENDING`, kể cả khi phương thức là `CASH`. Checkout chưa tạo bản ghi `payments` hoặc shipment.

Quy tắc phân đội:

| Điều kiện | Kết quả |
| --- | --- |
| `team_ref_code` trùng đội active | Gán đội đó, nguồn `REFERRAL`. |
| Không có code hoặc code không trùng đội active | Chọn đội active có tổng giá trị đơn `payment_status=SUCCESS` thấp nhất; hòa thì đội tạo sớm hơn; nguồn `AUTO`. |
| Không có đội active | Đơn không có team. |

Thuật toán cân bằng đội dùng doanh thu đơn đã thanh toán trên toàn bộ lịch sử hiện có, không dùng số đơn chờ hoặc doanh thu trong khoảng lọc dashboard. Mỗi đơn chỉ thuộc một đội và tối đa một shipment, chưa có chia đơn/chia lô cho nhiều đội.

Nếu thiếu thông tin khách, backend điền dữ liệu mặc định cho khách vãng lai/tại quầy. Kiểu nhận hàng mặc định `PICKUP_SCHOOL`; API cũng nhận `DELIVERY`, nhưng form đặt nhanh hiện chưa gửi lựa chọn kiểu nhận hàng. Mã đơn được sinh từ ba chữ số ngẫu nhiên và số điện thoại chuẩn hóa, có hậu tố khi trùng.

**Stock bị trừ ngay khi tạo đơn chưa thanh toán.** Chưa có luồng tự hết hạn đơn chờ để nhả stock, và hủy/xóa đơn hiện chưa hoàn stock.

Nguồn: [OrdersController](../../order-it-youth-api/src/orders/orders.controller.ts), [OrdersService](../../order-it-youth-api/src/orders/orders.service.ts), [CheckoutOrderDto](../../order-it-youth-api/src/orders/dto/checkout-order.dto.ts).

### 5.5. Thanh toán đơn hàng và ghi nhận sao kê

#### Lấy thông tin chuyển khoản

`GET /api/orders/:code/payment-intent` trả mã đơn, số tiền, trạng thái thanh toán, nội dung chuyển khoản và tài khoản nhận. Endpoint nhận đơn có payment `PENDING` hoặc `SUCCESS`, chưa giới hạn theo payment method/order status.

Đây là đọc dữ liệu nội bộ; gọi lại endpoint chỉ thấy trạng thái đã được hệ thống ghi nhận, không tự hỏi ngân hàng xem khách đã chuyển tiền hay chưa. API này cũng không trả toàn bộ chi tiết đơn công khai.

#### Xác nhận đã nhận tiền

Hệ thống có hai contract xác nhận:

| Endpoint | Đặc điểm |
| --- | --- |
| `POST /api/payments/confirm` | JWT ADMIN; body dùng `order_code`, `amount_vnd`, `transaction_id` bắt buộc; có thể gửi ngày nhận tiền, nội dung và `force`. |
| `POST /api/admin/orders/:code/confirm-payment` | Dùng bởi màn hình đơn admin; body camelCase; số tiền mặc định bằng tổng đơn, có thể tự sinh transaction ID nếu bỏ trống. |

Cả hai chỉ xử lý đơn có payment `PENDING`, kiểm tra số tiền bằng tổng đơn trừ khi force, kiểm tra trùng giao dịch theo logic riêng, ghi payment `SUCCESS`, chuyển order sang `PAID`, cập nhật `paid_at` và ghi audit. Nhánh admin-orders cập nhật payment pending gần nhất hoặc tạo mới; nhánh payments tạo bản ghi payment mới.

Đối với đơn `CASH`, việc tạo đơn không đồng nghĩa đã thu tiền; cần bước xác nhận riêng. Chưa có luồng riêng cho thu hộ/COD, tự đối soát hoặc hoàn tiền. Các API xác nhận cũng chưa chặn theo trạng thái hủy của order trước khi chuyển sang `PAID`.

#### Ghi sao kê thủ công

`POST /api/bank-transactions/manual-create` cho ADMIN nhập giao dịch ngân hàng: số tiền, thời gian, transaction ID, nội dung và mã đơn khớp tùy chọn. Endpoint chỉ lưu bản ghi, không tự đối chiếu hay xác nhận đơn.

Component VietQR đang ẩn có luồng xác nhận payment trước, sau đó ghi sao kê. Hai bước không atomic; ghi sao kê lỗi vẫn có thể để đơn đã thanh toán. Danh sách component này lọc `PENDING`, chưa lọc riêng phương thức `VIETQR`.

#### payOS đang có những phần nào?

- `POST /api/payment/create` gọi SDK tạo payment link với numeric `orderCode`, số tiền, return/cancel URL và thông tin liên quan.
- `POST /api/payment/webhook` xác minh webhook bằng SDK; giao dịch thành công gọi lại service xác nhận đơn hàng.
- Chưa thấy bước nối numeric payOS `orderCode` với mã checkout dạng chuỗi có dấu gạch của hệ thống. Chưa có UI payOS trong frontend này, và webhook lặp chưa được xử lý idempotent đầy đủ khi đơn đã `SUCCESS`.
- Provider payOS cho **ủng hộ** còn ném `NotImplementedException`; `/api/payments/payos/webhook` là stub chỉ trả success. Hai endpoint webhook có đường dẫn khác nhau và mức hoàn thiện khác nhau.

Nguồn: [PaymentsService](../../order-it-youth-api/src/payments/payments.service.ts), [xác nhận từ đơn admin](../../order-it-youth-api/src/admin/orders/admin-orders.service.ts), [sao kê](../../order-it-youth-api/src/bank-transactions/bank-transactions.service.ts), [payOS controller](../../order-it-youth-api/src/payments/payos.controller.ts), [provider payOS cho ủng hộ](../../order-it-youth-api/src/payments/providers/payos.provider.ts), [component VietQR](../components/admin/admin-vietqr-verification.tsx).

### 5.6. Điều phối và hoàn tất đơn bằng màn hình admin

ADMIN tìm đơn, xem khách hàng/items/payments/shipment và thực hiện các thao tác sau:

| Thao tác | Trạng thái đầu vào | Trạng thái sau / tác động |
| --- | --- | --- |
| Xác nhận thanh toán | Payment `PENDING` | Payment `SUCCESS`, order `PAID`, ghi thời gian nhận tiền. |
| Bắt đầu giao | `PAID` | `FULFILLING`. |
| Báo giao thất bại | `FULFILLING` | `DELIVERY_FAILED`, lưu lý do/thời điểm, tăng số lần thất bại. |
| Giao lại | `DELIVERY_FAILED` | `FULFILLING`. |
| Hoàn tất | `FULFILLING` | `FULFILLED`, lưu `fulfilled_at`. |
| Hủy qua API | `CREATED`, `PAID`, `FULFILLING`, `DELIVERY_FAILED` | `CANCELLED`, lưu thời điểm/lý do hủy. |
| Xóa | API xóa không chặn theo trạng thái | Xóa cứng đơn và các items/payments/shipment liên quan. |

```mermaid
stateDiagram-v2
    [*] --> CREATED: Checkout
    CREATED --> PAID: Xác nhận thanh toán
    PAID --> FULFILLING: Bắt đầu xử lý/giao
    FULFILLING --> DELIVERY_FAILED: Giao thất bại
    DELIVERY_FAILED --> FULFILLING: Giao lại
    FULFILLING --> FULFILLED: Hoàn tất
    CREATED --> CANCELLED: Hủy
    PAID --> CANCELLED: Hủy
    FULFILLING --> CANCELLED: Hủy
    DELIVERY_FAILED --> CANCELLED: Hủy
```

Sơ đồ mô tả các chuyển trạng thái được admin fulfillment service kiểm tra; thao tác xác nhận tiền kiểm tra payment status riêng. Chuyển fulfillment sai trả `409 INVALID_STATUS_TRANSITION`. Các bước xác nhận tiền/fulfillment/hủy ghi audit; actor của nhánh admin-orders hiện được ghi null.

**Hủy khác xóa:** UI hiện có nút “Xoá đơn”, chưa gọi API hủy. Hủy giữ đơn cùng lịch sử, còn xóa loại bỏ dữ liệu liên quan. Cả hai hiện không hoàn tiền, không đổi payment status và không trả stock. Các thao tác fulfillment admin chỉ sửa `orders`, chưa đồng bộ trạng thái `shipments`.

Nguồn: [màn hình đơn admin](../components/admin/admin-orders.tsx), [AdminOrdersService](../../order-it-youth-api/src/admin/orders/admin-orders.service.ts), [DTO fulfillment](../../order-it-youth-api/src/admin/orders/dto/admin-fulfilment.dto.ts).

### 5.7. Đội bán hàng và người giao hàng

#### Nhân viên xem và phân công đơn

1. STAFF đăng nhập và mở danh sách đơn của đội; tìm theo mã/tên/điện thoại, lọc payment status và kiểu nhận hàng.
2. Mở chi tiết theo mã đơn. API xét membership `STAFF` cho phạm vi đọc; ADMIN có nhánh xem mọi đơn.
3. Màn hình có dropdown chọn thành viên có role chứa `SHIPPER`, gửi yêu cầu gán người giao.
4. API phân công kiểm tra người thao tác có membership đúng `MANAGER`, và người nhận phải là thành viên cùng đội.

Vì bước đọc yêu cầu `STAFF` còn bước gán yêu cầu `MANAGER`, cùng với việc UI tải thành viên qua API ADMIN, chưa thể xem chuỗi “STAFF mở đơn → gán shipper” là đã hoạt động liền mạch. Hook phân công còn gửi các tên `assigneeId`/`userId` thay cho `assigneeUserId` bắt buộc trong DTO backend, nên request chưa qua được validation. DTO chi tiết đội còn thiếu shipment, địa chỉ/email và một số thông tin mà màn hình đang cố hiển thị.

#### Shipper tự nhận và giao

1. Mở danh sách đơn chưa nhận trong phạm vi memberships hoặc danh sách shipment đang gán cho mình.
2. Tự nhận đơn: tạo shipment nếu chưa có, gán user hiện tại và chuyển `PENDING → ASSIGNED`.
3. Bắt đầu giao: chỉ người đang được gán, chuyển shipment sang `IN_TRANSIT`; có thể cập nhật thời gian dự kiến.
4. Đánh dấu đã giao: shipment `DELIVERED`, ghi thời gian giao; order `FULFILLED`, ghi thời gian hoàn tất.
5. Nếu thất bại: API ghi shipment `FAILED`, order `DELIVERY_FAILED`, lý do/thời gian và tăng số lần thất bại. Hook đã có nhưng UI shipper chưa nối nút này.
6. API bỏ tự nhận cho người đang được gán xóa phân công và đưa shipment về `PENDING`; không cho bỏ khi shipment đã `DELIVERED` hoặc `FAILED`. Chưa có nút tương ứng trên UI.

Chuỗi shipment thường dùng là `PENDING → ASSIGNED → IN_TRANSIT → DELIVERED/FAILED`. Tuy nhiên service hiện chưa ép đầy đủ thứ tự chuyển, chưa yêu cầu payment `SUCCESS`; `start-delivery` chưa chuyển order sang `FULFILLING`. Do đó trạng thái order và shipment có thể không cùng bước.

Riêng danh sách “Đơn của tôi”, API trả shipment với `order` lồng bên trong, nhưng UI đang đọc trực tiếp mỗi row như một order. Mã đơn/thông tin khách và thao tác theo mã vì vậy chưa khớp; mở chi tiết có thể lỗi khi truy cập danh sách items. Các bước giao hàng nêu trên mô tả khả năng của API, không xác nhận UI đã thực hiện trọn vẹn được chuỗi này.

API public gán shipper sau checkout chỉ kiểm tra đơn có đội và user đích thuộc đội, chưa bắt buộc role hệ thống SHIPPER; có thể ghi đè phân công hiện có. Chưa có luồng đóng gói, chia chuyến, xác nhận nhận hàng tại trường hay ghi bằng chứng giao hàng qua trường `proof`.

Nguồn: [team orders controller](../../order-it-youth-api/src/team/team-orders.controller.ts), [mapping đơn team](../../order-it-youth-api/src/team/team-orders.service.ts), [shipment service](../../order-it-youth-api/src/team/team-shipments.service.ts), [shipment DTO](../../order-it-youth-api/src/team/dto/team-shipments.dto.ts), [hook phân công](../src/lib/hooks/useTeamShipments.ts), [UI chi tiết đội](../app/(team)/team/orders/[code]/page.tsx), [UI shipper](../components/shipper/shipper-orders-list.tsx).

### 5.8. Tiếp nhận, tra cứu và xác nhận ủng hộ

1. Client gọi `POST /api/donations` với tên người ủng hộ và số tiền nguyên tối thiểu **1.000 VND**. Lớp, MSSV, điện thoại tùy chọn; provider mặc định `VIETQR`.
2. Backend sinh `donation_code`, tạo donation `PENDING`, gọi provider tạo thông tin thanh toán rồi lưu reference/payload.
3. Provider VIETQR trả ảnh QR với số tiền và nội dung `Donation <donation_code>`; bộ cấu hình tài khoản riêng với thanh toán order.
4. Người vận hành kiểm tra tiền thực nhận, tìm khoản ủng hộ trên tab Ủng hộ và xác nhận.
5. Backend chuyển donation sang `CONFIRMED`, ghi `confirmed_at`, tính `pvcd_points`. Xác nhận lại khoản đã confirmed trả bản ghi hiện có, không cộng điểm lần nữa.
6. `GET /api/donations` công khai tra cứu các khoản **đã CONFIRMED**, hỗ trợ MSSV/phân trang và `has_class=true` để chỉ lấy khoản có lớp khác null. Không trả khoản đang chờ qua endpoint này.

| Số tiền mỗi khoản ủng hộ | Điểm PVCĐ |
| --- | ---: |
| Dưới 20.000 VND | 0 |
| Từ 20.000 đến dưới 30.000 VND | 5 |
| Từ 30.000 đến dưới 50.000 VND | 7 |
| Từ 50.000 đến dưới 100.000 VND | 8 |
| Từ 100.000 VND trở lên | 10 |

Điểm được tính **trên từng donation**, không thấy luồng cộng dồn tiền của cùng MSSV để tính lại một mức điểm chung. API danh sách public trả tên, lớp, MSSV, số tiền, điểm và timestamps; bỏ thông tin điện thoại/thanh toán chi tiết.

Danh sách admin còn lọc theo provider, status, ngày tạo và MSSV. Xóa donation là xóa cứng, không phải hoàn tiền. Xác nhận donation hiện không tự đối soát giao dịch ngân hàng, không tạo payment order và không tự sinh chứng nhận. Trạng thái `FAILED` có trong schema nhưng chưa có luồng API chuyển sang FAILED; provider lỗi có thể để lại bản ghi PENDING vì DB được tạo trước khi gọi provider.

Repo frontend hiện chỉ có màn hình quản trị ủng hộ, chưa có form ủng hộ công khai hoặc trang tra cứu donation riêng. Chưa có thực thể/luồng quản lý nhiều chiến dịch gây quỹ.

Nguồn: [Donation DTO](../../order-it-youth-api/src/donations/dto/create-donation.dto.ts), [DonationsService](../../order-it-youth-api/src/donations/donations.service.ts), [quy tắc PVCĐ](../../order-it-youth-api/src/donations/donations.domain.ts), [VietQR provider](../../order-it-youth-api/src/payments/providers/vietqr.provider.ts), [UI ủng hộ](../components/admin/admin-donations.tsx).

### 5.9. Chứng nhận cá nhân và chứng nhận hàng loạt

#### Chứng nhận theo donation

`GET /api/donations/:id/certificate` tải file PNG đã có tại `public/certificates/certificate-<id>.png`; chưa có file thì trả 404. Route thực tế đọc file trực tiếp, không gọi service kiểm tra confirmed/render động. Vì vậy không mặc định “xác nhận ủng hộ xong là tải được chứng nhận”.

Script `scripts/pregen-certificates.ts` có thể tạo sẵn chứng nhận từ dữ liệu JSON cục bộ; đây là bước chạy riêng, không tự lấy donation mới từ DB. Template mặc định ở `assets/images/base_cert.png`.

#### Tạo chứng nhận hàng loạt qua API

1. Gọi `POST /api/admin/donations/certificates/bulk` dạng multipart với ảnh `template` và `dataFile` JSON; tùy chọn `layout` JSON và `outputPrefix`.
2. JSON có thể là mảng, một object hoặc object chứa mảng `data`/`items`/`records`.
3. Layout cấu hình trường lấy tên, trường đặt tên file, font/cỡ chữ/vị trí/màu/căn lề và QR tùy chọn; có thể dùng giá trị mặc định cho record.
4. Backend render từng record và ghi PNG cùng manifest vào `public/certificates/batches/<jobId>`. Record lỗi được bỏ qua và đếm vào kết quả.
5. Response trả `job_id`, số lượng tổng/đã tạo/bỏ qua, danh sách file và URL manifest.
6. Tải lại qua `GET /api/admin/donations/certificates/jobs/:jobId/manifest` và `GET /api/admin/donations/certificates/jobs/:jobId/files/:fileName`.

Tên đường dẫn có “jobs”, nhưng việc render **chạy đồng bộ trong request**, chưa có queue/worker nền. Đây là công cụ tạo từ JSON, không tự liên kết DB donation và không yêu cầu record tương ứng đã confirmed. Frontend hiện chưa có UI tải template/dữ liệu hoặc quản lý batch.

CLI tương ứng, chạy tại repo API:

```bash
pnpm generate:certificates:bulk --template <anh-template> --data <du-lieu.json> --out <thu-muc-ket-qua>
```

CLI hỗ trợ thêm `--layout` và `--prefix`, tạo PNG/manifest. Khác API, lỗi render một record có thể dừng CLI. File chứng nhận phụ thuộc ổ đĩa nơi API/script chạy; chưa có lưu Cloudinary hay object storage cho đầu ra này. Thư mục `public` trong backend chưa được cấu hình phục vụ static toàn bộ, nên sử dụng endpoint download thay vì giả định mọi file đều có URL static.

Nguồn: [DonationsController](../../order-it-youth-api/src/donations/donations.controller.ts), [xử lý batch](../../order-it-youth-api/src/donations/donations.service.ts), [certificate utility](../../order-it-youth-api/src/common/utils/certificate.util.ts), [CLI bulk](../../order-it-youth-api/scripts/generate-certificates-bulk.ts), [script tạo sẵn](../../order-it-youth-api/scripts/pregen-certificates.ts).

### 5.10. Thống kê doanh thu, đơn hàng và giao nhận

| Chỉ tiêu backend | Cách tính hiện tại |
| --- | --- |
| Doanh thu | Tổng `orders.grand_total_vnd` của đơn có `payment_status=SUCCESS`. |
| Tổng số đơn | Đếm mọi đơn trong khoảng, gồm cả đơn hủy còn tồn tại. |
| Phân bố trạng thái | Nhóm theo `order_status`, độc lập với payment và shipment. |
| Theo đội | Doanh thu/số đơn/trạng thái theo `team_id`, gồm cả đội inactive để giữ lịch sử. Đơn không team không xuất hiện trong dòng đội. |
| Theo ngày | Nhóm `DATE(orders.created_at)`; chỉ có ngày phát sinh đơn, chưa tự điền ngày trống. |
| Nhiệm vụ giao của đội | Tổng nhiệm vụ bằng số đơn; nhóm shipment hiện có và cộng đơn chưa có shipment vào `PENDING`. |

Các khoảng `from/to` lọc **ngày tạo đơn**, không phải ngày thanh toán hay ngày giao; biên có bao gồm hai đầu. Doanh thu order không cộng donation. Đơn đã hủy nhưng payment vẫn SUCCESS vẫn có thể nằm trong doanh thu vì chưa có quy tắc trừ tiền theo trạng thái hủy.

Giao diện admin có bộ chọn 7/30 ngày và khoảng tùy chọn; helper 7/30 ngày xác định đầu/cuối ngày theo UTC+7. SQL nhóm theo `DATE(created_at)` chưa chỉ định chuyển UTC+7, nên ranh giới nhóm ngày còn phụ thuộc timezone DB. Giao diện lấy tối đa 6 đội sau khi sắp doanh thu để vẽ biểu đồ đội.

Các số hiển thị cần phân biệt với chỉ tiêu backend:

- API overall hiện trả doanh thu, số đơn và phân bố trạng thái, **chưa trả average order value, success rate hoặc payment breakdown**. Hook admin chưa tự suy ra hai KPI đầu từ dữ liệu hiện có, nên chúng rơi về 0; biểu đồ phương thức thanh toán có thể rỗng.
- Hook thống kê đội nhận các trạng thái thành công `SUCCESS/COMPLETED/DELIVERED`, chưa khớp `FULFILLED` của order; tỷ lệ hoàn tất và số đơn chờ trên UI có thể lệch.
- Các thẻ tổng hợp tab Ủng hộ tính trên **trang dữ liệu đang tải**, không phải aggregate toàn hệ thống. KPI shipper hiện là số cố định.
- Chưa có API xuất báo cáo PDF/CSV/XLSX; nút PDF trong component báo cáo ẩn chưa có xử lý.

Nguồn: [thống kê admin](../../order-it-youth-api/src/admin/statistics/admin-statistics.service.ts), [thống kê đội](../../order-it-youth-api/src/team/team-statistics.service.ts), [hook admin](../src/lib/hooks/useAdminStats.ts), [hook đội](../src/lib/hooks/useTeamStats.ts), [khoảng ngày](../src/lib/utils/stats-range.ts).

### 5.11. Bảng vàng doanh số tình nguyện viên và team

Quản trị viên mở `/admin/leaderboard` để xem toàn chiến dịch, gồm xếp hạng TNV, xếp hạng team, top 3 có doanh số và tìm kiếm. Nhân viên mở `/team/leaderboard` chỉ để xem xếp hạng TNV trong team mình; không được xem tổng doanh số chiến dịch hoặc team khác. Nếu có nhiều memberships hợp lệ, nhân viên chọn một team của mình tại một thời điểm. Phạm vi được giới hạn tại API theo danh tính tài khoản đã xác thực. Bộ lọc thời gian dựa trên ngày tạo đơn (`created_at`); “Toàn thời gian” tính các đơn trong phạm vi được phép vì schema chưa có mã chiến dịch cho order.

Doanh số là tổng `grand_total_vnd` của đơn `payment_status=SUCCESS` và chưa `CANCELLED`; đơn hoàn tiền không được tính. Mỗi đơn chỉ cộng một lần, độc lập với số payment records hoặc số memberships. Cá nhân được ghi nhận theo `seller_user_id`, nếu thiếu dùng `created_by_user_id`; chuyển người giao không chuyển doanh số. Team được ghi nhận theo `orders.team_id`.

TNV chưa có doanh số vẫn có trong danh sách, chưa được gán hạng. Doanh số bằng nhau đồng hạng kiểu `1, 1, 3`; các trường phụ chỉ sắp xếp ổn định. Hệ thống giữ người bán có đơn lịch sử và team không còn hoạt động. Đơn thiếu người bán/người tạo hoặc chưa có team được ghi rõ trong phần tổng hợp để giải thích chênh lệch với từng bảng xếp hạng.

Theo lựa chọn vận hành hiện tại, mặc định tính cả đơn DEMO; giao diện ghi rõ số đơn mẫu và cho bỏ chọn “Bao gồm đơn mẫu”. API `GET /api/leaderboard/sales` hỗ trợ `from`, `to`, `teamId`, `includeDemo`. Chỉ tài khoản `ADMIN` hoặc `STAFF` đã xác thực được truy cập; STAFF gửi `teamId` ngoài membership sẽ bị từ chối. Danh sách team có thể chọn cũng chỉ trả các team được phép xem; không trả email, SĐT hay dữ liệu khách hàng.

Nguồn: [Leaderboard API](../../order-it-youth-api/src/leaderboard/sales-leaderboard.controller.ts), [xử lý doanh số](../../order-it-youth-api/src/leaderboard/sales-leaderboard.service.ts), [giao diện dùng chung](../components/leaderboard/sales-leaderboard.tsx), [mẫu thiết kế](design/leaderboard-20261205/mockup.png).

## 6. Trạng thái và quy tắc dữ liệu

Ba trạng thái của một đơn cần được lưu/đọc riêng:

| Trường | Giá trị trong schema | Ý nghĩa |
| --- | --- | --- |
| `orders.order_status` | `CREATED`, `PAID`, `FULFILLING`, `DELIVERY_FAILED`, `FULFILLED`, `CANCELLED` | Vòng đời xử lý đơn. |
| `orders.payment_status` / `payments.status` | `PENDING`, `SUCCESS`, `FAILED`, `REFUNDED` | Trạng thái ghi nhận tiền; có enum chưa đồng nghĩa đã có luồng hoàn tiền. |
| `shipments.status` | `PENDING`, `ASSIGNED`, `IN_TRANSIT`, `DELIVERED`, `FAILED` | Phân công và giao nhận. Chưa có shipment row cũng được một số thống kê coi là chờ. |
| `donations.payment_status` | `PENDING`, `CONFIRMED`, `FAILED` | Vòng đời xác nhận khoản ủng hộ, khác payment status của order. |

Các quy tắc chung:

- Tiền biểu diễn bằng số nguyên VND; số lượng sản phẩm/component tối thiểu 1.
- Phương thức thanh toán order: `VIETQR`, `CASH`, `MANUAL_TRANSFER`; provider donation: `VIETQR`, `PAYOS`.
- Kiểu nhận hàng: `DELIVERY`, `PICKUP_SCHOOL`. Có enum pickup chưa đồng nghĩa có workflow xác nhận đến lấy riêng.
- API công khai dùng mã đơn cho payment-intent; API chi tiết admin/team cũng tìm theo code. Xóa đơn admin dùng UUID `id`, xóa đơn team dùng `code`.
- Idempotency checkout áp dụng theo cặp scope/key; không phải tất cả mutation/webhook đều có cùng cơ chế chống lặp.
- Một đơn có nhiều items và có thể có nhiều payment records, nhưng tối đa một team và một shipment.
- `REFUNDED`, nguồn gán đội `MANUAL`, coupon, cart và trường proof có trong schema; cần đọc luồng triển khai trước khi coi là tính năng vận hành được.

Nguồn: [Prisma schema](../../order-it-youth-api/prisma/schema.prisma).

## 7. Các thực thể chính

| Thực thể | Trách nhiệm / quan hệ |
| --- | --- |
| `users` | Tài khoản vận hành và role hệ thống; có thể có nhiều memberships, nhận nhiều shipment. |
| `teams` | Đội bán hàng, code referral, active/inactive; một đội có nhiều đơn. |
| `team_members` | Nối user với team, lưu role trong đội; duy nhất theo cặp team/user. |
| `products` | Thông tin sản phẩm và cờ hàng ủng hộ. |
| `product_variants` | Đơn vị bán/tồn kho, SKU, tùy chọn, giá và version giá. |
| `combos`, `combo_components` | Gói sản phẩm và các biến thể thành phần; quy tắc tính giá. |
| `orders`, `order_items` | Đơn bán hàng, khách nhận và snapshot hàng hóa/giá tại checkout. |
| `payments` | Các lần ghi nhận thanh toán của order; có reference/transaction ID. |
| `shipments` | Một bản ghi giao nhận tối đa cho mỗi order, người phụ trách và trạng thái giao. |
| `bank_transactions` | Sao kê nhập thủ công, có mã đơn đã khớp tùy chọn; chưa có luồng auto matching. |
| `donations` | Khoản ủng hộ độc lập, trạng thái confirmed, thông tin sinh viên và điểm PVCĐ. |
| `idempotency_keys` | Gắn cặp scope/key với mã đơn để chống tạo lặp checkout. |
| `audit_logs` | Lưu một số thao tác xác nhận tiền/fulfillment/hủy; chưa có màn hình/API tra cứu audit riêng. |
| `customers`, `carts`, `cart_items`, `cart_coupons` | Cấu trúc khách hàng/giỏ hàng server; checkout hiện chưa dùng thành một module quản lý hoàn chỉnh. |
| `coupons`, `order_coupons` | Cấu trúc coupon; `coupon_code` trong checkout đã đánh dấu deprecated, service chưa áp dụng giảm giá này. |
| `stock_movements` | Cấu trúc sổ kho; chưa được luồng checkout hiện tại ghi SALE/RETURN. |

Chứng nhận và batch manifest là **file**, không phải entity riêng trong Prisma. Chưa có bảng campaign/chiến dịch.

## 8. Bản đồ API hiện có

Các đường dẫn dưới đây được viết **không lặp prefix `/api`**. Đây là danh mục thao tác đang có controller; guard thực tế xem mục 3.2. Request/response chi tiết tham khảo DTO và Swagger sinh từ backend hiện tại.

### 8.1. Công khai, catalog và tích hợp

| Nhóm | Method và đường dẫn | Mục đích |
| --- | --- | --- |
| Xác thực | `POST /auth/login` | Đăng nhập. |
| Catalog | `GET /products`; `GET /combos` | Danh mục sản phẩm/biến thể và combo active. |
| Đội công khai | `GET /public/teams`; `GET /public/teams/:code/members` | Đội active và thành viên theo code. |
| Checkout | `POST /orders/checkout` | Tạo đơn bán hàng. |
| Ghi đơn TNV | `POST /public/sales/checkout` | Xác nhận mã TNV, tạo đơn và trả thông tin thanh toán/QR. |
| Payment intent | `GET /orders/:code/payment-intent` | Số tiền, tài khoản, nội dung và trạng thái thanh toán. |
| Ảnh QR | `GET /orders/:code/payment-qr.png` | PNG sinh cục bộ từ đơn đã lưu, phục vụ tải/chia sẻ. |
| Phân công công khai | `POST /public/shipments/assign` | Gán user thuộc đội cho đơn. |
| payOS cho order | `POST /payment/create`; `POST /payment/webhook` | Tạo link và nhận kết quả thanh toán; còn thiếu nối mã đơn. |
| Donation | `POST /donations`; `GET /donations` | Tạo khoản ủng hộ; tra cứu khoản đã confirmed. |
| Chứng nhận cá nhân | `GET /donations/:id/certificate` | Tải PNG đã tạo sẵn. |
| Webhook donation | `POST /payments/payos/webhook` | Stub, chưa xác nhận donation. |
| Health | `GET /health` | Ping tiến trình API. |

### 8.2. Quản trị

| Nhóm | Method và đường dẫn | Mục đích |
| --- | --- | --- |
| Users | `GET /admin/users`; `GET /admin/users/:id`; `POST /admin/users`; `PATCH /admin/users/:id` | Danh sách, chi tiết, tạo, sửa/đặt lại mật khẩu. |
| Teams | `GET /admin/teams`; `GET /admin/teams/:id`; `POST /admin/teams`; `PATCH /admin/teams/:id`; `DELETE /admin/teams/:id` | Danh sách, tạo, sửa, vô hiệu hóa. |
| Memberships | `POST /admin/teams/:id/members`; `DELETE /admin/teams/:id/members/:memberId` | Thêm/gỡ thành viên. |
| Mã TNV | `GET /admin/sale-credentials`; `POST /admin/sale-credentials/:memberId/rotate`; `DELETE /admin/sale-credentials/:memberId` | Xem trạng thái, cấp/đổi và thu hồi mã; JWT ADMIN. |
| Products | `GET /admin/products`; `GET /admin/products/:id`; `POST /admin/products`; `PATCH /admin/products/:id`; `DELETE /admin/products/:id` | CRUD thông tin sản phẩm. |
| Variants | `POST /admin/products/:productId/variants`; `PATCH /admin/products/:productId/variants/:variantId`; `DELETE /admin/products/:productId/variants/:variantId` | Biến thể, giá và stock. |
| Ảnh sản phẩm | `PATCH /admin/products/:id/image` | Upload ảnh, field `file`. |
| Combos | `GET /admin/combos`; `GET /admin/combos/:id`; `POST /admin/combos`; `PATCH /admin/combos/:id`; `DELETE /admin/combos/:id` | Combo, components và cấu hình giá. |
| Ảnh combo | `PATCH /admin/combos/:id/image` | Upload ảnh bìa, field `file`. |
| Đọc đơn | `GET /admin/orders`; `GET /admin/orders/:code` | Danh sách và chi tiết kèm items/payments/shipment. |
| Xác nhận từ đơn | `POST /admin/orders/:code/confirm-payment` | Ghi nhận thanh toán. |
| Fulfillment | `POST /admin/orders/:code/fulfilment-start`; `POST /admin/orders/:code/fulfilment-fail`; `POST /admin/orders/:code/fulfilment-retry`; `POST /admin/orders/:code/fulfilment-complete` | Bắt đầu, thất bại, thử lại, hoàn tất. |
| Hủy/xóa đơn | `POST /admin/orders/:code/cancel`; `DELETE /admin/orders/:id` | Hủy giữ lịch sử hoặc xóa cứng. |
| Xác nhận tiền chung | `POST /payments/confirm` | Contract xác nhận JWT ADMIN. |
| Sao kê | `POST /bank-transactions/manual-create` | Nhập giao dịch thủ công. |
| Thống kê | `GET /admin/statistics/overall`; `GET /admin/statistics/teams`; `GET /admin/statistics/daily` | Tổng quan, theo đội, theo ngày. |
| Quản trị donation | `GET /admin/donations`; `POST /admin/donations/:id/confirm`; `DELETE /admin/donations/:id` | Lọc/xem, xác nhận, xóa khoản ủng hộ. |
| Tạo batch chứng nhận | `POST /admin/donations/certificates/bulk` | Upload template/JSON/layout và render đồng bộ. |
| Tải batch chứng nhận | `GET /admin/donations/certificates/jobs/:jobId/manifest`; `GET /admin/donations/certificates/jobs/:jobId/files/:fileName` | Manifest và từng PNG. |

### 8.3. Phạm vi đội và giao nhận

| Nhóm | Method và đường dẫn | Mục đích |
| --- | --- | --- |
| Đơn đội | `GET /team/orders`; `GET /team/orders/:code`; `DELETE /team/orders/:code` | Danh sách, chi tiết, xóa theo phạm vi đội. |
| Danh sách giao | `GET /team/shipments/unassigned`; `GET /team/my-shipments` | Đơn chưa phân công và đơn của người hiện tại. |
| Tự nhận/bỏ nhận | `POST /team/orders/:code/assign-self`; `POST /team/orders/:code/unassign-self` | Quản lý phân công cho chính mình. |
| Manager phân công | `POST /team/orders/:code/assign` | Gán user cùng đội. |
| Giao hàng | `POST /team/orders/:code/start-delivery`; `POST /team/orders/:code/mark-delivered`; `POST /team/orders/:code/mark-failed` | Bắt đầu, hoàn tất, thất bại. |
| Thống kê đội | `GET /team/statistics`; `GET /team/statistics/daily`; `GET /team/statistics/shipments` | Doanh thu/đơn, theo ngày, nhiệm vụ giao. |

Không có endpoint quick-order admin riêng được đăng ký, dù còn file `AdminQuickOrderDto`. Luồng đặt nhanh hiện dùng `/orders/checkout`.

## 9. Giới hạn hiện tại cần biết khi vận hành

| Khu vực | Giới hạn có trong mã hiện tại | Ảnh hưởng |
| --- | --- | --- |
| Phân quyền | Guard chưa đồng nhất giữa các nhóm admin; TeamGuard chưa kiểm tra active. | Không mặc định quyền UI hoặc tên URL bảo vệ được API. |
| Đặt nhanh | API đội yêu cầu ADMIN, `TRANSFER` sai enum, ID membership/user chưa khớp khi gán public. | Luồng công khai hoặc bước gán shipper có thể không hoàn thành. |
| Retry đặt đơn | Key mới mỗi submit; tạo đơn/gán shipper là hai request. | Có thể báo lỗi sau khi đã tạo đơn; nhập lại có thể tạo đơn mới. |
| Danh mục / Users UI | Giá combo tính khác checkout; checkbox donation sai tên trường; Users chờ `total_pages` chưa có. | Tổng tiền hiển thị, lưu cờ và sang trang kế có thể không đúng. |
| Kho | Trừ stock khi checkout; chưa nhả khi đơn chờ hết hạn, hủy hoặc xóa. | Stock hiện có thể bị giữ bởi đơn chưa thu tiền/đã hủy. |
| Hủy, xóa, refund | Xóa cứng khác hủy; chưa có hoàn tiền/hoàn kho tự động. | Dữ liệu và chỉ tiêu doanh thu có thể thay đổi hoặc không phản ánh hoàn trả. |
| Order và shipment | Admin fulfillment chưa sync shipment; shipper start chưa sync order; thiếu kiểm tra đầy đủ thứ tự/payment. | Hai trạng thái có thể không cùng tiến độ. |
| Nhân viên đội | Đọc yêu cầu membership STAFF; gán yêu cầu MANAGER; tải member dùng API ADMIN; payload thiếu `assigneeUserId`. | Luồng phân công trên UI chưa khớp quyền và contract backend. |
| Shipper UI | Đơn của tôi chưa đọc `shipment.order`; KPI mẫu, filter khác enum; Refresh chưa gắn xử lý; chưa nối thất bại/bỏ nhận. | Dữ liệu/thao tác có thể lỗi; không dùng KPI/filter làm số liệu vận hành chính thức. |
| Thống kê | AOV/success rate/payment breakdown chưa có trong API overall; KPI đội lệch tên trạng thái. | Một số thẻ có thể 0 hoặc phân loại sai dù có đơn thực. |
| Donation | Xác nhận thủ công, summary chỉ trang hiện tại; payOS donation chưa triển khai. | Không coi QR hoặc response webhook stub là bằng chứng đã nhận tiền. |
| Chứng nhận | Confirm không tự tạo PNG; bulk render đồng bộ và lưu local. | Phải chạy bước tạo file; triển khai nhiều instance cần lưu ý nơi lưu file. |
| Báo cáo | Tab báo cáo/shipper/overview/VietQR đang ẩn; xuất PDF chưa hoạt động. | Không coi component còn trong repo là chức năng đang được mở cho người dùng. |
| Các module chỉ schema | Cart server, coupon, CRM khách hàng, stock ledger, audit viewer, campaign chưa có luồng hoàn chỉnh. | Không đưa vào danh sách tính năng đã vận hành. |

Frontend còn hỗ trợ MSW khi `NEXT_PUBLIC_API_MOCKING=enabled`. Mock donation và generated mocks có thể trả dữ liệu mẫu; tài liệu này không khẳng định môi trường hiện tại bật hay tắt mock vì không đọc cấu hình bí mật. Các file spec/client mẫu cũ không được dùng để kết luận nghiệp vụ khi khác controller/service hiện tại.

## 10. Nguồn đối chiếu và cập nhật tài liệu

### 10.1. Vị trí mã nguồn theo nghiệp vụ

| Muốn kiểm tra / thay đổi | Frontend | Backend |
| --- | --- | --- |
| Đăng nhập và quyền | [auth storage](../src/lib/auth-storage.ts), [RoleGuard](../components/auth/RoleGuard.tsx) | [auth](../../order-it-youth-api/src/auth) |
| Đặt hàng | [quick-order](../components/quick-order), [hooks](../src/lib/hooks/useQuickOrder.ts) | [orders](../../order-it-youth-api/src/orders) |
| Quản trị đơn | [admin-orders](../components/admin/admin-orders.tsx) | [admin/orders](../../order-it-youth-api/src/admin/orders) |
| Danh mục | [admin-products](../components/admin/admin-products.tsx), [catalog hook](../src/lib/hooks/useStorefrontCatalog.ts) | [products](../../order-it-youth-api/src/products), [admin/products](../../order-it-youth-api/src/admin/products), [admin/combos](../../order-it-youth-api/src/admin/combos) |
| Nhân sự / đội | [users page](../app/(admin)/admin/users/page.tsx), [teams page](../app/(admin)/admin/teams/page.tsx) | [admin/users](../../order-it-youth-api/src/admin/users), [admin/teams](../../order-it-youth-api/src/admin/teams) |
| Phân công / giao | [team pages](../app/(team)/team), [shipper components](../components/shipper) | [team](../../order-it-youth-api/src/team) |
| Thanh toán / sao kê | [VietQR component đang ẩn](../components/admin/admin-vietqr-verification.tsx) | [payments](../../order-it-youth-api/src/payments), [bank-transactions](../../order-it-youth-api/src/bank-transactions) |
| Ủng hộ / chứng nhận | [admin-donations](../components/admin/admin-donations.tsx) | [donations](../../order-it-youth-api/src/donations), [certificate util](../../order-it-youth-api/src/common/utils/certificate.util.ts), [bulk CLI](../../order-it-youth-api/scripts/generate-certificates-bulk.ts) |
| Thống kê | [admin stats hook](../src/lib/hooks/useAdminStats.ts), [team stats hook](../src/lib/hooks/useTeamStats.ts) | [admin/statistics](../../order-it-youth-api/src/admin/statistics), [team statistics](../../order-it-youth-api/src/team/team-statistics.service.ts) |
| Quan hệ / enum | Các model client sinh từ API | [schema.prisma](../../order-it-youth-api/prisma/schema.prisma) |

### 10.2. Phụ thuộc tích hợp

Chỉ liệt kê tên cấu hình, không lưu giá trị tài khoản/khóa trong tài liệu:

| Nhóm | Cấu hình / phụ thuộc |
| --- | --- |
| Frontend API/client | `NEXT_PUBLIC_API_BASE_URL`, `ORVAL_SPEC_URL`; dev/build chạy Orval trước Next.js. Cần đúng base URL và Swagger của backend. |
| Phiên đăng nhập | `JWT_SECRET`, `JWT_EXPIRES_IN`; thời hạn mặc định 7 ngày. |
| Database | `DATABASE_URL`, Prisma client và PostgreSQL. |
| Chuyển khoản order | `PAYMENT_BANK_CODE`, `PAYMENT_ACCOUNT_NO` hoặc fallback `PAYMENT_ACCOUNT_NUMBER`, `PAYMENT_ACCOUNT_NAME`. |
| VietQR donation | `VIETQR_BANK_CODE`, `VIETQR_ACCOUNT_NO`, `VIETQR_ACCOUNT_NAME`. Đây là bộ khác với order. |
| payOS | `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`; không suy ra donation payOS đã chạy chỉ vì có cấu hình này. |
| Cloudinary | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. |
| Chứng nhận | Template/font trong `assets`, quyền đọc/ghi thư mục đầu ra và file JSON đầu vào. |

Khi cập nhật tài liệu, đối chiếu đồng thời **màn hình → hook/request → controller/guard → service → schema**. Cập nhật nhãn hiện trạng, luồng, bảng trạng thái và API khi thay đổi; chỉ chuyển một chức năng từ “một phần/chỉ API” thành “có UI + API” sau khi xác nhận hợp đồng và luồng thực tế đã khớp.
