# Bảng vàng doanh số

Mẫu [mockup.png](mockup.png) được tạo bằng công cụ **image_gen tích hợp**, chế độ `ui-mockup`, ngày 05/12/2026. [prompt.txt](prompt.txt) lưu nguyên prompt cuối cùng. Tên và số tiền trong ảnh chỉ là dữ liệu minh họa thiết kế.

Triển khai dùng logo HeartHandshake, Be Vietnam Pro và token màu cam của ứng dụng. Theo mẫu được chọn, desktop có podium 2–1–3 với người dẫn đầu cao hơn ở giữa; mobile giữ thứ tự đọc 1–2–3. Dải tổng hợp nằm dưới podium, tiếp theo là bảng xếp hạng TNV/team, tìm kiếm và lọc đội. Thanh cam chỉ so sánh doanh số trong danh sách, không biểu diễn mục tiêu hay tỷ lệ tăng trưởng.

Năm asset riêng được tạo bằng `image_gen` tích hợp, dựa trên mockup đã chọn: huy chương vàng/bạc/đồng, khung vương miện và nguyệt quế, máy bay giấy. [ASSET-PROMPTS.md](ASSET-PROMPTS.md) lưu toàn bộ prompt. Asset web nằm trong [public/leaderboard](../../../public/leaderboard), tối ưu WebP và giữ alpha; số hạng, tên và doanh số vẫn là nội dung HTML lấy từ API. Hệ icon thao tác tiếp tục dùng Lucide đã có, phù hợp bước đối chiếu kiểu icon của skill `ios-icon-gen`.

Các con số trên web lấy từ API, không lấy từ ảnh. Chi tiết quy tắc tính doanh số nằm trong [SYSTEM_OVERVIEW.md](../../SYSTEM_OVERVIEW.md#511-bảng-vàng-doanh-số-tình-nguyện-viên-và-team).
