# Đơn tiền mặt và QR của đơn

Checkout TNV chọn “Thanh toán khi nhận hàng” (CASH, bằng tiền mặt hoặc chuyển khoản lúc nhận) hoặc “Chuyển khoản” (VIETQR, mặc định). Phương thức được lưu trong bản nháp và khóa cùng payload khi đã gửi yêu cầu, để retry giữ nguyên idempotency key. SĐT vẫn tùy chọn. BE giữ fingerprint VIETQR cũ; CASH có fingerprint riêng.

Đơn public TNV dùng DELIVERY, hiển thị “Giao cho khách”. Không có địa chỉ thì nhắc liên hệ khách, không tạo liên kết bản đồ từ placeholder “Mua tại quầy”. Dữ liệu thiếu hình thức nhận không được suy ra thành nhận tại trường.

Nhãn CASH giữ nguyên khi xác nhận bằng MANUAL_TRANSFER. Bản ghi thanh toán vẫn lưu phương thức xác nhận thực tế; quy trình xác nhận, quyền và doanh số không thay đổi. Không thêm trạng thái thu tiền, nộp quỹ hoặc bảng công nợ.

## QR và nội dung

Trang xác nhận, chi tiết đơn admin/đội, Tôi phụ trách, Đơn của tôi và kho đều xem/tải được QR. Trang xác nhận lấy lại phương thức, hình thức nhận và QR từ server khi không có session trình duyệt. Dialog nội bộ chỉ gọi GET khi mở; số tiền, nội dung và ngân hàng lấy từ payment-intent, ảnh từ payment-qr của đơn.

PENDING và SUCCESS vẫn mở QR sau giao hàng. CANCELLED, REFUNDED và FAILED bị chặn; trạng thái parent thay đổi sẽ gỡ ngay QR đang mở. Xem/tải không xác nhận thanh toán hoặc thay đổi tồn kho/doanh số.

Đơn CASH nhắc TNV: “Nếu đã thu tiền mặt của khách, TNV vui lòng chuyển lại vào quỹ theo QR này. Nếu khách đã chuyển thẳng vào quỹ hoặc bạn đã chuyển lại rồi, không chuyển thêm.” Đơn chuyển khoản SUCCESS nhắc không chuyển thêm. Tin nhắn gửi khách CASH chưa thanh toán ghi “Thanh toán khi nhận hàng bằng tiền mặt hoặc chuyển khoản.” Khi đã thanh toán, tin nhắn ưu tiên xác nhận đã thanh toán và không chuyển thêm. Cả hai lựa chọn đều có QR của đơn.

## Hợp đồng và triển khai

- `POST /api/public/sales/checkout`: thêm `payment_method?: CASH | VIETQR`; client cũ bỏ trống vẫn VIETQR.
- Payment intent thêm `payment_method`, `fulfillment_type`; các read model kho thêm `paymentMethod`. FE giữ tương thích metadata cũ.
- Swagger BE và `spec/admin-openapi.json` FE được đồng bộ; `pnpm orval` tạo SDK Axios theo cấu hình hiện có.
- Cập nhật BE trước FE. Không có schema migration cho tính năng này.
- Sửa dữ liệu bằng `scripts/fix-public-sale-delivery-20261205.cjs <absolute-report-dir>` trong BE; mặc định dry-run, thêm `--apply` mới ghi. Chỉ chọn đơn có `seller_name_snapshot IS NOT NULL` và PICKUP_SCHOOL, khóa dòng, backup trước ghi và kiểm tra các trường khác không đổi.
- Đã sửa tổng cộng 190 đơn (179 lượt đầu, 11 phát sinh trong lúc kiểm tra); dry-run ngay sau lượt cuối còn 0 đơn phù hợp. Server cũ có thể tạo thêm PICKUP_SCHOOL trước khi BE mới được deploy; chạy lại script sau deploy để gom các đơn phát sinh. Script chạy lại an toàn và không sửa đơn pickup thông thường.

## Kiểm tra

- FE: 658 test, coverage dòng 91,74%, nhánh 84,97%; typecheck, Orval và production build đạt.
- BE: 463 test đạt, 1 test được skip sẵn; 9 HTTP e2e checkout và 5 test script sửa dữ liệu đạt; Prisma generate và build đạt.
- Đã kiểm tra desktop checkout/lưu bản nháp và mobile receipt CASH đã SUCCESS/FULFILLED bằng fixture local chỉ đọc. QR hiển thị lại từ server khi không có session. Download được kiểm tra qua test component; browser download event không xác minh được trong phiên tự động.
- FE dependency audit không có advisory. BE còn advisory trong dependency hiện có; đợt này không thay dependency BE.
- Chưa xác minh deploy production: domain API đang cấu hình không phân giải được từ môi trường kiểm tra.
