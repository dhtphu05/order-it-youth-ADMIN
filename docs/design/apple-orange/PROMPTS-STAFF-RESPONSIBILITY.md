# Mockup cập nhật nghiệp vụ Nhân viên phụ trách

Dùng built-in image_gen. Các ảnh v2 thay thế thông tin vai trò của ảnh 07–09; ảnh 10 là bố cục không gian Nhân viên.

## 07-user-management-v2

Tham chiếu: /Users/mac/Desktop/Side_Project/Order_IT_Youth_ADMIN/docs/design/apple-orange/07-user-management.png

```text
Use case: precise-object-edit. Edit this UI mockup. Keep layout, hierarchy, warm orange Apple-like style, all names, tables, form groups and mobile companion unchanged. Business change: there is NO SHIPPER role anymore. Change all visible role chips "Người giao hàng" to "Nhân viên" and style them same green tone as other staff chips. Only roles Quản trị viên and Nhân viên are allowed. Preserve exact rest of Vietnamese content, readable typography, aspect ratio, no extra controls. Keep small Dữ liệu minh họa caption.
```

## 08-teams-members-sales-codes-v2

Tham chiếu: /Users/mac/Desktop/Side_Project/Order_IT_Youth_ADMIN/docs/design/apple-orange/08-teams-members-sales-codes.png

```text
Use case: precise-object-edit. Edit this UI mockup without changing layout, names, sidebar, cards, code dialog, controls or visual style. Business change: role SHIPPER / Người giao hàng is removed; all delivery work now belongs to ordinary Nhân viên. Change the third top stat from "4 người giao hàng" to "10 nhân viên", retaining "12 thành viên" and "2 quản lý". Change all member role pills "Người giao hàng" to "Nhân viên" and use same neutral staff pill style as existing Nhân viên. Keep two team roles only Quản lý đội and Nhân viên. Preserve one-time code AB12C and acknowledgement exactly. No invented features, same dimensions, clear Vietnamese typography.
```

## 09-auth-and-receipt-states-v2

Tham chiếu: /Users/mac/Desktop/Side_Project/Order_IT_Youth_ADMIN/docs/design/apple-orange/09-auth-and-receipt-states.png

```text
Use case: precise-object-edit. Edit this UI design board. Preserve orange/offwhite Apple-like visual style, login fields, public receipt information, and three mobile loading/error/404 state examples. Update auth subtitle to exactly "Dành cho quản trị viên và nhân viên", remove all mention of shipper. Remove the admin sidebar and admin top search/profile bar from the design board, since login and receipt are public screens. Expand the two public panels and mobile-state examples into the released canvas width while keeping balanced spacing and readable text. The public receipt header should only show Order IT Youth brand and "Tạo đơn mới" link, no Sản phẩm/Ủng hộ/Giới thiệu navigation. Keep semantic truth: receipt pending cash says Thanh toán khi nhận hàng, no fabricated QR or paid claim.
```

## 10-employee-responsibility

Tham chiếu: /Users/mac/Desktop/Side_Project/Order_IT_Youth_ADMIN/docs/design/apple-orange/01-dashboard.png

```text
Use case: ui-mockup. Asset: new high-fidelity implementable employee web workspace reference, landscape1536x1024.
Input image1 STYLE REFERENCE ONLY (not an edit). Match pale#f5f5f7 canvas, white borderless24px surfaces, subtle shadows, system sans, orange actions and peach selections, Lucide outline icons, semantic status pills and highlighted amount columns. Generate a NEW Order IT Youth employee screen with public-style brand topbar; NO admin sidebar. Two real nav tabs "Đơn của đội" and "Tôi phụ trách", current employee name/profile/logout. Main heading "Đơn tôi phụ trách", subtitle "Đơn được tự gán cho người tạo. Bạn có thể chuyển người phụ trách sau."
Layout: desktop left work queue about60%, right selected-order detail40%; a small companion mobile card/control atbottom. Search and fulfillment filter (Tất cả / Giao tận nơi / Nhận tại trường), genuine states only. Five illustrative rows/cards show code, customer, fulfillment type, amount, current responsibility status. For pickup use "Đã nhận", "Đang chuẩn bị", "Đã bàn giao"; for delivery use "Đã nhận", "Đang giao", "Đã giao". Never display a separate Shipper account role.
Selected detail is PICKUP_SCHOOL and retains "Nhận tại trường", creator "Trần Thanh Hà", current assignee "Trần Thanh Hà", note "Tự gán khi tạo đơn", products, total, real payment status, current preparation stage, orange "Xác nhận đã bàn giao" and secondary "Chuyển phụ trách". A bounded reassignment dialog shows select of valid employees in same team with name and phone, empty/default selected person and "Xác nhận chuyển"/"Hủy". No completed/cancelled order reassignment. Roles only Quản trị viên/Nhân viên, team manager is a team permission. No delivery address for pickup, no fake route, no charts. Fully readable Vietnamese, no browser chrome/device tilt, no actual personal data, small "Dữ liệu minh họa" caption.
```
