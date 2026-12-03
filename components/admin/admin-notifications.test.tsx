import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  total: 2,
  loading: false,
  error: false,
  refetch: vi.fn(),
  query: vi.fn(),
  status: "CREATED",
}));
vi.mock("@/src/lib/hooks/useAdminOrders", () => ({
  useAdminOrdersList: (params: unknown) => {
    state.query(params);
    return {
      data: {
        total: state.total,
        data: state.total
          ? [
              {
                code: "ITY-1234",
                full_name: "Khách A",
                grand_total_vnd: 25000,
                order_status: state.status,
              },
            ]
          : [],
      },
      isLoading: state.loading,
      isError: state.error,
      refetch: state.refetch,
    };
  },
}));
import { AdminNotifications } from "./admin-notifications";

beforeEach(() => {
  state.total = 2;
  state.loading = false;
  state.error = false;
  state.status = "CREATED";
  vi.clearAllMocks();
});

describe("payment information notifications", () => {
  it("shows actual pending orders with a link to the corresponding work queue", async () => {
    render(<AdminNotifications />);
    fireEvent.click(
      screen.getByRole("button", { name: "Xem thông tin thanh toán" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Theo dõi thanh toán" }),
    ).toBeVisible();
    expect(screen.getByText("2 đơn chưa ghi nhận thanh toán")).toBeVisible();
    expect(screen.getByRole("link", { name: /ITY-1234/ })).toHaveAttribute(
      "href",
      "/admin?tab=orders&paymentStatus=PENDING&q=ITY-1234",
    );
    expect(state.query).toHaveBeenCalledWith({
      page: 1,
      limit: 4,
      paymentStatus: "PENDING",
    });
  });

  it("offers retry when the source fails instead of showing a fabricated count", async () => {
    state.error = true;
    render(<AdminNotifications />);
    fireEvent.click(
      screen.getByRole("button", { name: "Xem thông tin thanh toán" }),
    );
    expect(
      await screen.findByText("Chưa tải được thông tin thanh toán."),
    ).toBeVisible();
    expect(
      screen.queryByText("2 đơn chưa ghi nhận thanh toán"),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(state.refetch).toHaveBeenCalledOnce();
  });

  it("shows an honest empty state", async () => {
    state.total = 0;
    render(<AdminNotifications />);
    fireEvent.click(
      screen.getByRole("button", { name: "Xem thông tin thanh toán" }),
    );
    expect(
      await screen.findByText("Không có đơn chưa ghi nhận thanh toán."),
    ).toBeVisible();
  });

  it("labels cancelled unpaid orders explicitly without presenting them as work to perform", async () => {
    state.status = "CANCELLED";
    render(<AdminNotifications />);
    fireEvent.click(
      screen.getByRole("button", { name: "Xem thông tin thanh toán" }),
    );
    expect(await screen.findByText("Đã hủy")).toBeVisible();
    expect(screen.queryByText(/việc cần xử lý/i)).not.toBeInTheDocument();
  });
});
