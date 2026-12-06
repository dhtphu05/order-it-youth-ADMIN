import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminOrderDetailContent } from "./admin-order-detail-content";
import type { OrderListItem } from "./admin-order-display";
import type { OrderAction } from "@/src/lib/utils/admin-ux";

vi.mock("@/components/orders/order-payment-method-control", () => ({
    OrderPaymentMethodControl: ({ code }: { code: string }) => <div role="group" aria-label={`Sửa phương thức ${code}`} />,
}));

vi.mock("@/src/lib/hooks/useStorefrontCatalog", () => ({
  useStorefrontCatalog: () => ({ products: [], combos: [], isLoading: false, isFetching: false, error: null }),
}));

const baseOrder: OrderListItem = {
  code: "ITY-0248",
  full_name: "Nguyễn Minh Anh",
  phone: "0901234567",
  email: "anh@example.com",
  address: "54 Nguyễn Lương Bằng, Đà Nẵng",
  fulfillment_type: "DELIVERY",
  payment_method: "CASH",
  payment_status: "PENDING",
  order_status: "CREATED",
  grand_total_vnd: 85000,
  delivery_attempts: 0,
  created_at: "2026-12-03T09:00:00+07:00",
  items: [
    {
      title: "Bánh tráng gây quỹ",
      quantity: 2,
      unit_price_vnd: 25000,
      line_total_vnd: 50000,
    },
    {
      title: "Trà đào cam sả",
      quantity: 1,
      unit_price_vnd: 35000,
      line_total_vnd: 35000,
    },
  ],
};
const onAction = vi.fn();
const onRetry = vi.fn();
const props = { loading: false, error: false, busy: false, onAction, onRetry };

beforeEach(() => {
  onAction.mockClear();
  onRetry.mockClear();
});

describe("shared order detail content", () => {
  it("routes a paid order waiting for handoff to warehouse instead of starting delivery", () => {
    const order = {
      ...baseOrder,
      order_status: "PAID" as const,
      payment_status: "SUCCESS" as const,
      delivery_status: "WAITING_HANDOVER" as const,
      warehouse_phase: "AT_LEADER" as const,
      legacy_delivery_blocked: true,
    };
    render(<AdminOrderDetailContent {...props} order={order} />);
    expect(screen.getAllByText("Chờ trưởng nhóm bàn giao").length).toBeGreaterThan(0);
    expect(screen.getByText("Trưởng nhóm đang giữ hàng")).toBeVisible();
    expect(screen.getByRole("link", { name: "Xem bàn giao trong kho" })).toHaveAttribute("href", "/admin/warehouse");
    expect(screen.queryByRole("button", { name: "Bắt đầu giao" })).not.toBeInTheDocument();
  });

  it("keeps a cash order's QR available after fulfilment and payment confirmation", () => {
    render(<AdminOrderDetailContent {...props} order={{ ...baseOrder, order_status: "FULFILLED", payment_status: "SUCCESS" }} />);
    expect(screen.getByText("Thanh toán khi nhận hàng")).toBeVisible();
    expect(screen.getByRole("button", { name: "QR của đơn" })).toBeEnabled();
    expect(screen.getByRole("group", { name: "Sửa phương thức ITY-0248" })).toBeInTheDocument();
    expect(onAction).not.toHaveBeenCalled();
  });

  it.each([
    { order_status: "CANCELLED", payment_status: "PENDING" },
    { order_status: "FULFILLED", payment_status: "REFUNDED" },
    { order_status: "CREATED", payment_status: "FAILED" },
  ] as const)("keeps the cash label without a remittance prompt for %j", (status) => {
    render(<AdminOrderDetailContent {...props} order={{ ...baseOrder, ...status }} />);
    expect(screen.getByText("Thanh toán khi nhận hàng")).toBeVisible();
    expect(screen.queryByText(/Nếu đã thu tiền mặt của khách/)).not.toBeInTheDocument();
  });

  it("asks for an order selection without showing fake information", () => {
    render(<AdminOrderDetailContent {...props} order={null} />);
    expect(screen.getByText("Chọn một đơn hàng để xem chi tiết.")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByText(/ITY-/)).not.toBeInTheDocument();
  });

  it("announces initial loading and provides a retryable initial failure", () => {
    const { rerender } = render(<AdminOrderDetailContent {...props} order={null} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Đang tải chi tiết đơn hàng");
    rerender(<AdminOrderDetailContent {...props} order={null} error errorMessage="Mất kết nối" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Mất kết nối");
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("renders actual customer details and usable call, email and maps links", () => {
    render(<AdminOrderDetailContent {...props} order={baseOrder} />);
    expect(screen.getByText("ITY-0248")).toBeInTheDocument();
    expect(screen.getByText("Nguyễn Minh Anh")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Gọi khách hàng" })).toHaveAttribute(
      "href",
      "tel:0901234567",
    );
    expect(screen.getByRole("link", { name: "Chỉ đường đến địa chỉ khách hàng" })).toHaveAttribute(
      "href",
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(baseOrder.address!)}`,
    );
    expect(screen.getByText("anh@example.com")).not.toBeVisible();
    fireEvent.click(screen.getByText("Thông tin bán hàng"));
    expect(screen.getByRole("link", { name: "anh@example.com" })).toHaveAttribute(
      "href",
      "mailto:anh@example.com",
    );
    expect(screen.getByText(baseOrder.address!)).toBeInTheDocument();
    expect(screen.getByText("Giao cho khách")).toBeInTheDocument();
  });

  it("shows purchased items, quantity, unit prices, payment method and actual total", () => {
    render(<AdminOrderDetailContent {...props} order={baseOrder} />);
    const items = within(screen.getByRole("list", { name: "Sản phẩm trong đơn" }));
    expect(items.getByText("Bánh tráng gây quỹ")).toBeInTheDocument();
    expect(items.getByText(/^2 × 25\.000\s*₫$/)).toBeInTheDocument();
    expect(items.getByText(/^50\.000\s*₫$/)).toBeInTheDocument();
    expect(items.getByText("Trà đào cam sả")).toBeInTheDocument();
    expect(screen.getByText("85.000đ")).toBeInTheDocument();
    expect(screen.getByText("Thanh toán khi nhận hàng")).toBeInTheDocument();
    expect(screen.getByText("Chờ thanh toán")).toBeInTheDocument();
  });

  it("reveals secondary sales information on demand while items, total and progress stay visible", () => {
    render(
      <AdminOrderDetailContent
        {...props}
        order={{
          ...baseOrder,
          seller_name_snapshot: "Bạn Lan",
          seller_team_name_snapshot: "Đội lúc bán",
          team_name: "Đội giao hiện tại",
          referral_code: "TEAM-12",
          note: "Giao sau 16 giờ",
        }}
      />,
    );
    const values = ["Bạn Lan", "Đội lúc bán", "Đội giao hiện tại", "TEAM-12", "Giao sau 16 giờ"];
    for (const value of values) expect(screen.getByText(value)).not.toBeVisible();
    expect(screen.getByText("Bánh tráng gây quỹ")).toBeVisible();
    expect(screen.getByText("85.000đ")).toBeVisible();
    expect(screen.getByRole("list", { name: "Tiến trình đơn hàng" })).toBeVisible();
    fireEvent.click(screen.getByText("Thông tin bán hàng"));
    for (const value of values) expect(screen.getByText(value)).toBeVisible();
    expect(screen.getByRole("link", { name: "anh@example.com" })).toBeVisible();
  });

  it.each([
    ["CREATED", "PENDING", undefined, ["payment", "delete"]],
    ["CREATED", "PENDING", "Bạn Lan", ["payment", "cancel", "delete"]],
    ["PAID", "SUCCESS", undefined, ["start"]],
    ["FULFILLING", "SUCCESS", undefined, ["fail", "complete"]],
    ["DELIVERY_FAILED", "SUCCESS", undefined, ["retry"]],
    ["FULFILLED", "SUCCESS", undefined, []],
    ["CANCELLED", "PENDING", undefined, ["delete"]],
  ] as const)(
    "offers only valid actions for %s/%s (seller snapshot %s)",
    (status, paymentStatus, seller, actions) => {
      render(
        <AdminOrderDetailContent
          {...props}
          order={{
            ...baseOrder,
            order_status: status,
            payment_status: paymentStatus,
            seller_name_snapshot: seller,
            can_delete: paymentStatus === "PENDING",
          }}
        />,
      );
      const labels: Record<OrderAction, string> = {
        payment: "Xác nhận thanh toán",
        start: "Bắt đầu giao",
        fail: "Giao thất bại",
        retry: "Giao lại",
        complete: "Hoàn tất giao",
        cancel: "Hủy đơn",
        delete: "Xóa đơn",
      };
      for (const action of Object.keys(labels) as OrderAction[]) {
        if ((actions as readonly string[]).includes(action)) {
          fireEvent.click(screen.getByRole("button", { name: labels[action] }));
          expect(onAction).toHaveBeenLastCalledWith(action);
        } else
          expect(screen.queryByRole("button", { name: labels[action] })).not.toBeInTheDocument();
      }
    },
  );

  it.each(["busy", "loading", "error"] as const)("disables lifecycle actions while %s", (state) => {
    render(
      <AdminOrderDetailContent
        {...props}
        {...{ [state]: true }}
        pendingAction="start"
        order={{
          ...baseOrder,
          order_status: "PAID",
          payment_status: "SUCCESS",
        }}
      />,
    );
    expect(screen.getByRole("button", { name: "Bắt đầu giao" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Xóa đơn" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu giao" }));
    expect(onAction).not.toHaveBeenCalled();
  });

  it.each([
    ["IN_TRANSIT", "Đang giao", undefined],
    ["DELIVERED", "Đã giao", "2026-12-03T10:30:00+07:00"],
  ])("shows %s as the current step while retaining the paid badge", (status, label, deliveredAt) => {
    const order: OrderListItem = {
      ...baseOrder,
      order_status: "PAID",
      payment_status: "SUCCESS",
      shipment: { status, delivered_at: deliveredAt, pickup_eta: "2026-12-03T09:30:00+07:00" },
    };
    const { container } = render(<AdminOrderDetailContent {...props} order={order} />);
    expect(container.querySelector(`[data-status="${status}"]`)).toHaveTextContent(label);
    expect(container.querySelector('[data-status="SUCCESS"]')).toHaveTextContent("Đã thanh toán");

    const progress = screen.getByRole("list", { name: "Tiến trình đơn hàng" });
    const current = within(progress).getByText(label).closest("li");
    expect(current).toHaveAttribute("aria-current", "step");
    if (deliveredAt) expect(current?.querySelector("time")).toHaveAttribute("datetime", deliveredAt);
    else expect(current?.querySelector("time")).not.toBeInTheDocument();
  });

  it.each([
    ["CANCELLED", "Đã hủy", null],
    ["FULFILLED", "Hoàn tất", null],
    ["CANCELLED", "Đã xóa", "2026-12-03T10:30:00+07:00"],
  ] as const)("preserves the terminal %s badge when a shipment also exists", (status, label, deletedAt) => {
    const { container } = render(
      <AdminOrderDetailContent {...props} order={{
        ...baseOrder,
        order_status: status,
        deleted_at: deletedAt,
        shipment: { status: "IN_TRANSIT" },
      }} />,
    );
    expect(container.querySelector(`[data-status="${status}"]`)).toHaveTextContent(label);
    expect(screen.queryByText("Đang giao")).not.toBeInTheDocument();
  });

  it("shows only recorded progress dates and the current state without inventing history", () => {
    render(
      <AdminOrderDetailContent
        {...props}
        order={{
          ...baseOrder,
          order_status: "FULFILLING",
          delivery_attempts: 1,
          delivery_failed_at: "2026-12-03T10:00:00+07:00",
          delivery_failed_reason: "UNREACHABLE",
        }}
      />,
    );
    const progress = screen.getByRole("list", { name: "Tiến trình đơn hàng" });
    expect(progress.querySelectorAll("time")).toHaveLength(2);
    expect(
      progress.querySelector('time[datetime="2026-12-03T09:00:00+07:00"]'),
    ).toBeInTheDocument();
    expect(
      progress.querySelector('time[datetime="2026-12-03T10:00:00+07:00"]'),
    ).toBeInTheDocument();
    expect(within(progress).getByText("Đang xử lý").closest("li")).toHaveAttribute(
      "aria-current",
      "step",
    );
    expect(screen.getByText("Không liên hệ được khách")).toBeInTheDocument();
    expect(screen.queryByText("Đang chuẩn bị hàng")).not.toBeInTheDocument();
    expect(screen.queryByText("Đã giao thành công")).not.toBeInTheDocument();
  });

  it("does not turn missing or invalid timestamps into dated events", () => {
    render(
      <AdminOrderDetailContent
        {...props}
        order={{
          ...baseOrder,
          created_at: undefined,
          order_status: "FULFILLING",
          delivery_failed_at: "invalid",
        }}
      />,
    );
    const progress = screen.getByRole("list", { name: "Tiến trình đơn hàng" });
    expect(progress.querySelector("time")).not.toBeInTheDocument();
    expect(within(progress).getByText("Chưa có thời gian ghi nhận.")).toBeInTheDocument();
  });

  it.each([
    ["FULFILLED", "fulfilled_at", "2026-12-03T12:00:00+07:00"],
    ["CANCELLED", "cancelled_at", "2026-12-03T11:00:00+07:00"],
  ] as const)("shows the provided %s timestamp", (status, field, timestamp) => {
    render(
      <AdminOrderDetailContent
        {...props}
        order={{ ...baseOrder, order_status: status, [field]: timestamp }}
      />,
    );
    expect(
      screen
        .getByRole("list", { name: "Tiến trình đơn hàng" })
        .querySelector(`time[datetime="${timestamp}"]`),
    ).toBeInTheDocument();
  });

  it("omits unavailable contact shortcuts and handles an empty item list", () => {
    render(
      <AdminOrderDetailContent
        {...props}
        order={{
          ...baseOrder,
          full_name: "",
          phone: "",
          email: undefined,
          address: undefined,
          fulfillment_type: "PICKUP_SCHOOL",
          items: [],
        }}
      />,
    );
    expect(screen.queryByRole("link", { name: "Gọi khách hàng" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Chỉ đường đến địa chỉ khách hàng" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Nhận tại trường")).toBeInTheDocument();
    expect(screen.getByText("Chưa có thông tin sản phẩm.")).toBeInTheDocument();
  });
});
