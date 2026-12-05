# Cập nhật bảo mật frontend — 05/12/2026

## Phạm vi

Nâng thư viện frontend và chuỗi công cụ phát triển để xử lý cảnh báo từ `pnpm audit`. Giữ nguyên component giao diện, font Be Vietnam, asset, màu sắc và quy tắc xử lý đơn hàng. Không thay đổi dữ liệu hay dịch vụ backend.

| Thành phần | Trước | Sau |
| --- | --- | --- |
| Next.js | 14.2.35 | 16.5.0 |
| React / React DOM | 18.3.1 | 19.3.1 |
| Axios | 1.13.2 | 1.22.0 |
| Zod | 3.25.76 | 4.6.7 |
| Hook Form resolver | 3.10.0 | 5.9.2 |
| Orval | 7.16.0 | 8.51.0 |
| Vitest / coverage | 3.2.7 | 4.1.12 |
| Faker | 9.9.0 | 10.6.0 |
| MSW / worker | 2.12.0 | 2.15.0 |
| Vaul | 0.9.9 | 1.1.2 |
| Docker Node | 20 | 24 LTS |

Giữ Webpack và Tailwind 4.1.17. Next yêu cầu JSX automatic runtime; trang `team/my-orders` đọc `searchParams` bất đồng bộ nhưng giữ nguyên cách lọc và chọn team. Vaul được nâng để hỗ trợ React 19. Resolver được nâng cùng Zod để giữ hiển thị lỗi form đúng.

## Phụ thuộc bắc cầu

`pnpm-workspace.yaml` ghim các bản vá trong cùng major: PostCSS 8.5.34, fast-uri 3.1.9, Browserslist 4.29.6, source-map-js 1.2.2, cross-spawn 7.1.1. Docker copy cấu hình workspace trước khi cài bằng frozen lockfile. Container chạy Next trực tiếp bằng Node từ dependency đã cài để pnpm không tự cài lại khi khởi động; copy cả `next.config.mjs` vào runner để giữ `images.unoptimized: true` tại runtime. `.dockerignore` loại các artifact/dependency máy host khỏi context build.

## Sinh SDK API

Orval 8 dùng rõ `httpClient: axios` để giữ adapter, token, cancellation và kiểu dữ liệu trả về hiện có. SDK sinh URL tương đối `/api/...`; Axios xử lý API base URL ở runtime. Kiểm tra hồi quy bao phủ cả base URL dạng host và host kèm `/api`, tránh đường dẫn `/api/api/...`.

`spec/admin-openapi.json` được xuất từ backend commit `1a4a4f5` bằng script `generate-swagger.ts` với `SKIP_PRISMA_CONNECT=true`: 96 path, 68 schema, không chứa bản ghi khách hàng hoặc thông tin đăng nhập. Bổ sung khai báo path parameter `id` còn thiếu của endpoint legacy PATCH `/api/admin/warehouse/batches/{id}/orders` để đáp ứng validation OpenAPI mới; không thay đổi hoạt động endpoint.

Dùng snapshot này làm mặc định giúp build không phụ thuộc hostname docs đang không phân giải được từ môi trường kiểm tra. Có thể chỉ định nguồn khác bằng `ORVAL_SPEC_URL`. Địa chỉ API ứng dụng vẫn lấy `NEXT_PUBLIC_API_BASE_URL` hiện có.

## Kiểm chứng

- Audit đầy đủ trước nâng: 19 critical, 74 high, 60 moderate, 6 low.
- Audit production trước nâng: 3 critical, 33 high, 37 moderate, 3 low.
- Sau nâng: cả audit đầy đủ và production đều không còn cảnh báo được biết tới tại thời điểm kiểm tra.
- TypeScript và production build đã qua. 592/592 test qua trên 52 file; coverage: dòng 90,84%, nhánh 83,85%, hàm 82,35%, câu lệnh 88,53%.
- Fixture của các test workflow được cập nhật cho danh mục ảnh dùng chung; vẫn render `OrderItems` thực và giữ các kiểm tra phân quyền, phân công, trạng thái, số tiền và xác nhận thao tác.
- Kiểm tra UI dùng tài khoản/đơn mẫu local và danh mục ảnh đọc từ DB; API xem trước chặn mọi thao tác nghiệp vụ ghi dữ liệu.

### Tài liệu đối chiếu

- [Next.js 16 migration](https://nextjs.org/docs/app/guides/upgrading/version-16)
- [Zod 4 migration](https://zod.dev/v4/changelog)

## Đối chiếu UI production local

Đăng nhập qua SDK/Axios mới, xem đơn mẫu và ảnh danh mục đã hoạt động. Ở desktop 1280 × 720, dialog rộng 768px và hàng sản phẩm rộng 720px; ở mobile 390 × 844, dialog rộng 358px, hàng sản phẩm rộng 318px và không tràn ngang. Font tính toán vẫn là Be Vietnam. Ảnh đối chiếu được lưu trong thư mục output của phiên làm việc.

## Kết quả triển khai kiểm tra

Docker image đã build thành công và container khởi động bằng Next production; GET `/login` trả HTTP 200. Không cần pnpm cài lại dependency khi khởi động.

Build/typecheck và test chạy với Node 24 LTS; image Docker dùng Node 24 Alpine. Pipeline main tiếp tục dùng Dockerfile hiện có, nguồn SDK mặc định đã được đóng gói trong repo.
