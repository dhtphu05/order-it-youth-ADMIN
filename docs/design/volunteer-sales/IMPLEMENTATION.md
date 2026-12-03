# Ghi đơn TNV và VietQR — triển khai

Cập nhật 2026-12-03. Các ảnh `01-*`, `02-*`, `03-*` và `PROMPTS.md` là mockup ban đầu; nội dung chuyển khoản hiện tại đã được đổi theo yêu cầu sau mockup.

## Luồng hiện tại

1. Mở trang `/`, không cần đăng nhập; nhập tên khách hàng.
2. Tìm/chọn món, biến thể hoặc combo; tăng/giảm số lượng ngay trong danh mục hoặc giỏ.
3. Nhập mã TNV cá nhân 5 ký tự và chọn **Xác nhận & tạo QR**.
4. Gửi QR cho khách bằng chia sẻ, lưu ảnh hoặc sao chép tin nhắn. **Xem QR lớn** mở thẻ trắng để chụp màn hình, có mã đơn và nội dung chuyển khoản đầy đủ.

Desktop chia danh mục và xác nhận thành hai cột. Mobile đặt tên khách trước danh mục, có thanh tổng tiền/xác nhận cố định với safe-area; khi bàn phím mở, thanh này được ẩn để không che ô nhập. Pinch-zoom không bị nhận nhầm là mở bàn phím. Tên món và memo dài xuống dòng; các nút số lượng có vùng chạm lớn. Phản hồi cập nhật trực tiếp trong giỏ để thông báo nổi không che QR khi thao tác nhanh.

## Nội dung chuyển khoản và mã đơn

```text
Nguyễn Văn An → VanAn gayquyxtn27 ABC234
```

Lấy hai từ cuối, bỏ dấu và ký tự ngoài chữ/số, nối gọn phần tên; ba phần cách nhau bằng một dấu cách. Mã đơn TNV mới gồm 6 ký tự ngẫu nhiên. Tổng memo không quá 40 ký tự; tên quá dài chỉ rút gọn phần tên để giữ đủ chiến dịch và mã đơn. Đơn vẫn lưu đầy đủ tên khách có dấu. Mã trùng được thử lại tối đa 5 lần sau rollback, giữ nguyên cơ chế idempotency và tồn kho. Đơn cũ giữ mã và memo đã lưu.

## Ảnh VietQR thật

Đơn TNV mới lấy ảnh `compact2.svg` từ VietQR.io bằng dữ liệu đơn đã lưu, rồi chuyển thành PNG thật 1080×1280 để lưu/chia sẻ đúng định dạng. Ảnh giữ tỷ lệ tự nhiên trên trang và trong chế độ QR lớn. Ảnh template đã có ngân hàng, tài khoản và số tiền; thẻ chụp màn hình bổ sung memo bên dưới. QR cũ vẫn có đủ thông tin bên ngoài ảnh.

Lỗi hoặc timeout VietQR.io trả lỗi tải QR để thử lại chính đơn đó. Tạo QR chưa đồng nghĩa đã nhận tiền; giao diện thể hiện chờ thanh toán, đã thanh toán, hủy hoặc lỗi theo trạng thái backend. Không đưa mã TNV vào QR, đường dẫn hay sessionStorage.

Quick Link hiện trả SVG kể cả khi URL có đuôi `.png`. Tài liệu ghi giới hạn 50 ký tự nhưng kiểm tra trực tiếp cho thấy engine cắt còn 40, đồng thời bỏ `_`/`-`; định dạng mới được thiết kế theo kết quả thực tế. Nguồn: [Quick Link](https://www.vietqr.io/qr-dong), [thay đổi dịch vụ](https://www.vietqr.io/thong-bao-cap-nhat).

## Kiểm tra

- Frontend: 488 test qua; `pnpm typecheck` và production build qua.
- Backend: 307 test qua; `pnpm build` qua. Có test giá/stock, idempotency, mã trùng/rollback, memo, provider lỗi/timeout, PNG thật và tương thích đơn cũ.
- Trình duyệt: 10 kiểm tra nghiệp vụ và 6 kiểm tra thao tác/bố cục qua; không tràn ngang ở 320/360/390/768/1024/1100/1200/1280/1440/1920 px. QR chụp từ chế độ xem lớn giải mã lại đúng memo/số tiền. Accessibility tự động không có vi phạm trên entry, QR và dialog.
- Kiểm tra trình duyệt dùng NestJS và PostgreSQL giả lập riêng, đồng thời gọi VietQR.io thật; không dùng server mock để xác nhận checkout/QR.
- Đã gọi VietQR.io với cấu hình tài khoản nhận hiện có và số tiền thử 1.000đ, giải mã ảnh độc lập để đối chiếu đúng tài khoản, ngân hàng, số tiền và memo mới. [Báo cáo không chứa thông tin tài khoản](new-format-report.json).
- Chưa thực hiện quét/xác nhận qua ứng dụng ngân hàng hoặc chuyển tiền. Chưa deploy.

Các ảnh `implemented-*.png` là ảnh chụp giao diện thật trên dữ liệu kiểm thử.

Backend vận hành: [public-volunteer-sales.md](../../../../order-it-youth-api/docs/public-volunteer-sales.md).
