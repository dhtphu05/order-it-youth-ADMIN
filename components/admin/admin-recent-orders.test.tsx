import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AdminOrder } from "@/src/lib/hooks/useAdminOrders";
import { AdminRecentOrders } from "./admin-recent-orders";

const mocks = vi.hoisted(() => ({
  useAdminOrdersList: vi.fn(),
  refetch: vi.fn(),
}));
vi.mock("@/src/lib/hooks/useAdminOrders", () => ({
  useAdminOrdersList: mocks.useAdminOrdersList,
}));

const order: AdminOrder = {
  code: "ITY-0248",
  full_name: "Nguyễn Minh An",
  phone: "0901234567",
  fulfillment_type: "DELIVERY",
  payment_method: "CASH",
  payment_status: "SUCCESS",
  order_status: "FULFILLED",
  delivery_attempts: 1,
  grand_total_vnd: 300000,
  items: [],
  created_at: "2026-12-03T08:00:00Z",
};
const query = {
  data: { data: [order], total: 1, page: 1, limit: 6 },
  isLoading: false,
  isError: false,
  isFetching: false,
  refetch: mocks.refetch,
};

beforeEach(() => {
  Object.assign(query, {
    data: { data: [order], total: 1, page: 1, limit: 6 },
    isLoading: false,
    isError: false,
    isFetching: false,
  });
  mocks.refetch.mockClear();
  mocks.useAdminOrdersList.mockReturnValue(query);
});

describe("recent dashboard orders", () => {
  it("requests the latest six orders within the selected period", () => {
    render(
      <AdminRecentOrders
        from="2026-11-27T00:00:00Z"
        to="2026-12-03T23:59:59Z"
      />,
    );
    expect(mocks.useAdminOrdersList).toHaveBeenCalledWith({
      page: 1,
      limit: 6,
      from: "2026-11-27T00:00:00Z",
      to: "2026-12-03T23:59:59Z",
    });
    expect(screen.getByRole("link", { name: /Xem tất cả/ })).toHaveAttribute(
      "href",
      "/admin?tab=orders",
    );
  });

  it("separates payment and order status beside the real customer, total and creation date", () => {
    render(<AdminRecentOrders />);
    const table = within(screen.getByRole("table"));
    expect(table.getByText("ITY-0248")).toBeVisible();
    expect(table.getByText("Nguyễn Minh An")).toBeVisible();
    expect(table.getByText("Đã thanh toán")).toBeVisible();
    expect(table.getByText("Hoàn tất")).toBeVisible();
    expect(table.getByText("300.000 đ")).toBeVisible();
    expect(table.getByText("03/12/2026 15:00")).toBeVisible();
    const mobile = within(
      screen.getByRole("list", { name: "Đơn hàng gần đây trên di động" }),
    );
    expect(mobile.getByText("Nguyễn Minh An")).toBeVisible();
    expect(mobile.getByText("300.000 đ")).toBeVisible();
  });

  it("does not use the fulfillment date as the creation time", () => {
    query.data.data = [
      { ...order, created_at: undefined, fulfilled_at: "2026-12-03T10:00:00Z" },
    ];
    render(<AdminRecentOrders />);
    expect(within(screen.getByRole("table")).getByText("—")).toBeVisible();
    expect(screen.queryByText("03/12/2026 17:00")).not.toBeInTheDocument();
  });

  it("shows a loading state without claiming there are no orders", () => {
    query.isLoading = true;
    render(<AdminRecentOrders />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Đang tải đơn hàng gần đây",
    );
    expect(
      screen.queryByText("Chưa có đơn hàng trong khoảng thời gian này."),
    ).not.toBeInTheDocument();
  });

  it("distinguishes a failed request from an empty order list and allows retry", () => {
    query.isError = true;
    render(<AdminRecentOrders />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Không thể tải đơn hàng gần đây",
    );
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(mocks.refetch).toHaveBeenCalledOnce();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows a truthful empty period", () => {
    query.data.data = [];
    render(<AdminRecentOrders />);
    expect(
      screen.getByText("Chưa có đơn hàng trong khoảng thời gian này."),
    ).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("retains the last confirmed rows while a refresh is in progress", () => {
    query.isFetching = true;
    render(<AdminRecentOrders />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Đang cập nhật đơn hàng",
    );
    expect(
      within(screen.getByRole("table")).getByText("ITY-0248"),
    ).toBeVisible();
  });
});
