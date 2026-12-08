import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OrderListItem } from "./admin-order-display";
import { AdminOrders } from "./admin-orders";

vi.mock("@/components/orders/order-payment-method-control", () => ({
    OrderPaymentMethodControl: ({ code }: { code: string }) => <div role="group" aria-label={`Sửa phương thức ${code}`} />,
}));

vi.mock("@/src/lib/hooks/useStorefrontCatalog", () => ({
  useStorefrontCatalog: () => ({ products: [], combos: [], isLoading: false, isFetching: false, error: null }),
}));

const navigation = vi.hoisted(() => ({ query: "" }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(navigation.query),
}));

const mocks = vi.hoisted(() => ({
  payment: vi.fn(),
  start: vi.fn(),
  fail: vi.fn(),
  retry: vi.fn(),
  complete: vi.fn(),
  remove: vi.fn(),
  cancel: vi.fn(),
  refetch: vi.fn(),
  toast: vi.fn(),
  listParams: vi.fn(),
}));
const state = vi.hoisted(() => ({
  status: "PAID",
  payment: "SUCCESS",
  empty: false,
  total: 30,
  totalAmountVnd: 9750000 as number | null | undefined,
  loading: false,
  error: false,
  fetching: false,
  detailLoading: false,
  detailError: false,
  busy: false,
  publicSale: false,
  includeSecond: false,
  placeholder: false,
  canDelete: true,
  deletedAt: null as string | null,
  staleDetail: false,
  shipmentStatus: undefined as string | undefined,
  deliveryStatus: undefined as "WAITING_HANDOVER" | "DELIVERED" | "FAILED" | undefined,
  warehousePhase: undefined as "AT_LEADER" | "DELIVERED" | "AT_VOLUNTEER" | undefined,
  legacyDeliveryBlocked: false,
  legacyCompletionBlocked: false,
}));
function makeOrder(): OrderListItem {
  const order: OrderListItem = {
    id: "2d977bb8-a521-4d5a-9081-97b38a785533",
    code: "IT001",
    can_delete: state.canDelete,
    deleted_at: state.deletedAt,
    full_name: "Khách A",
    phone: "0901234567",
    email: "khach@example.com",
    address: "Đà Nẵng",
    payment_method: "CASH",
    payment_status: state.payment as OrderListItem["payment_status"],
    fulfillment_type: "DELIVERY",
    order_status: state.status as OrderListItem["order_status"],
    seller_name_snapshot: state.publicSale ? "TNV A" : null,
    seller_team_name_snapshot: state.publicSale ? "Đội A lúc bán" : null,
    delivery_attempts: 1,
    delivery_failed_reason: state.deliveryStatus === "FAILED" ? "Khách hẹn lại chiều mai" : undefined,
    delivery_status: state.deliveryStatus,
    legacy_delivery_blocked: state.legacyDeliveryBlocked,
    legacy_completion_blocked: state.legacyCompletionBlocked,
    warehouse_phase: state.warehousePhase,
    grand_total_vnd: 30000,
    note: "Gọi trước khi giao",
    created_at: "2026-12-01T08:00:00Z",
    team: { id: "team-id", code: "A", name: "Đội A" },
    shipment: { assigned_name: "Nguyễn Lan", status: state.shipmentStatus },
    items: [{ title: "Áo gây quỹ", quantity: 2, unit_price_vnd: 15000, line_total_vnd: 30000 }],
  };
  return order;
}
vi.mock("@/src/lib/hooks/useAdminOrders", () => ({
  useAdminOrdersList: (params: { page: number }) => {
    mocks.listParams(params);
    return {
      data: {
        data: state.empty
          ? []
          : state.includeSecond
            ? [
                makeOrder(),
                { ...makeOrder(), code: "IT002", full_name: "Khách B", team: null, shipment: null },
              ]
            : [makeOrder()],
        total: state.total,
        totalAmountVnd: state.totalAmountVnd,
        page: params.page,
        limit: 10,
      },
      isLoading: state.loading,
      isError: state.error,
      isFetching: state.fetching,
      isPlaceholderData: state.placeholder,
      error: { response: { data: { message: "Mất kết nối" } } },
      refetch: mocks.refetch,
    };
  },
  useAdminOrderDetail: (code: string) => ({
    data: code
      ? {
          ...makeOrder(),
          code,
          full_name: code === "IT002" ? "Khách B" : "Khách A",
          ...(state.staleDetail && { deleted_at: null, can_delete: true }),
        }
      : undefined,
    isLoading: state.detailLoading,
    isError: state.detailError,
    isFetching: state.detailLoading,
    error: { message: "Không thể đọc đơn" },
    refetch: mocks.refetch,
  }),
  useAdminConfirmPayment: () => ({ isPending: state.busy, confirmPayment: mocks.payment }),
  useAdminDeleteOrder: () => ({ isPending: state.busy, deleteOrder: mocks.remove }),
  useAdminCancelOrder: () => ({ isPending: state.busy, cancelOrder: mocks.cancel }),
}));
vi.mock("@/lib/api/generated/endpoints/orderITYouthAdminAPI", () => ({
  useAdminOrdersControllerStartFulfilment: () => ({
    isPending: state.busy,
    mutateAsync: mocks.start,
  }),
  useAdminOrdersControllerFailFulfilment: () => ({
    isPending: state.busy,
    mutateAsync: mocks.fail,
  }),
  useAdminOrdersControllerRetryFulfilment: () => ({
    isPending: state.busy,
    mutateAsync: mocks.retry,
  }),
  useAdminOrdersControllerCompleteFulfilment: () => ({
    isPending: state.busy,
    mutateAsync: mocks.complete,
  }),
}));
vi.mock("@/components/ui/use-toast", () => ({ toast: mocks.toast }));
vi.mock("@/lib/api/custom-instance", () => ({ customInstance: vi.fn(() => new Promise(() => {})) }));

beforeEach(() => {
  vi.clearAllMocks();
  navigation.query = "";
  Object.assign(state, {
    status: "PAID",
    payment: "SUCCESS",
    empty: false,
    total: 30,
    totalAmountVnd: 9750000,
    loading: false,
    error: false,
    fetching: false,
    detailLoading: false,
    detailError: false,
    busy: false,
    publicSale: false,
    includeSecond: false,
    placeholder: false,
    canDelete: true,
    deletedAt: null,
    staleDetail: false,
    shipmentStatus: undefined,
    deliveryStatus: undefined,
    warehousePhase: undefined,
    legacyDeliveryBlocked: false,
    legacyCompletionBlocked: false,
  });
  for (const mutation of [
    mocks.payment,
    mocks.start,
    mocks.fail,
    mocks.retry,
    mocks.complete,
    mocks.remove,
    mocks.cancel,
  ])
    mutation.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function openDetail() {
  fireEvent.click(screen.getByRole("button", { name: "Xem chi tiết đơn hàng" }));
  return screen.getByRole("dialog", { name: "Chi tiết đơn hàng" });
}
function openAction(name: string) {
  fireEvent.click(within(openDetail()).getByRole("button", { name }));
  return screen.getAllByRole("dialog").at(-1)!;
}

describe("admin order lifecycle", () => {
  it("shows server totals for all matching orders and keeps them when paging", () => {
    render(<AdminOrders />);
    const summary = screen.getByRole("region", { name: "Tổng quan danh sách đơn" });
    expect(summary).toHaveTextContent("Tổng số đơn");
    expect(within(summary).getByText(/^30$/)).toBeVisible();
    expect(summary).toHaveTextContent("Tổng tiền");
    expect(summary).toHaveTextContent(/9[.\s]750[.\s]000/);
    expect(summary).not.toHaveTextContent(/30[.\s]000/);
    fireEvent.click(screen.getByRole("button", { name: "Sau" }));
    expect(mocks.listParams).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));
    expect(summary).toHaveTextContent(/9[.\s]750[.\s]000/);
    expect(within(summary).getByText(/^30$/)).toBeVisible();
  });

  it.each(["CASH", "TRANSFER"])("updates the summary for %s and restores totals when clearing the method", (method) => {
    render(<AdminOrders />);
    state.total = 8;
    state.totalAmountVnd = 990000;
    fireEvent.change(screen.getByRole("combobox", { name: "Lọc phương thức thanh toán" }), { target: { value: method } });
    const summary = screen.getByRole("region", { name: "Tổng quan danh sách đơn" });
    expect(mocks.listParams).toHaveBeenLastCalledWith(expect.objectContaining({ paymentMethod: method, page: 1 }));
    expect(within(summary).getByText(/^8$/)).toBeVisible();
    expect(summary).toHaveTextContent(/990[.\s]000/);
    state.total = 30;
    state.totalAmountVnd = 9750000;
    fireEvent.click(screen.getByRole("button", { name: "Bỏ lọc phương thức thanh toán" }));
    expect(within(summary).getByText(/^30$/)).toBeVisible();
    expect(summary).toHaveTextContent(/9[.\s]750[.\s]000/);
  });

  it.each(["fetching", "placeholder", "loading", "error"] as const)("hides stale aggregate values while %s", (flag) => {
    const view = render(<AdminOrders />);
    expect(screen.getByRole("region", { name: "Tổng quan danh sách đơn" })).toHaveTextContent(/9[.\s]750[.\s]000/);
    state[flag] = true;
    view.rerender(<AdminOrders />);
    expect(screen.getByRole("region", { name: "Tổng quan danh sách đơn" })).not.toHaveTextContent(/9[.\s]750[.\s]000/);
  });

  it.each([undefined, null])("does not turn a missing aggregate amount %s into zero or a page sum", (amount) => {
    state.totalAmountVnd = amount;
    render(<AdminOrders />);
    const summary = screen.getByRole("region", { name: "Tổng quan danh sách đơn" });
    expect(within(summary).getByText(/^30$/)).toBeVisible();
    expect(within(summary).queryByText(/^0\s*[đ₫]$/)).not.toBeInTheDocument();
    expect(summary).not.toHaveTextContent(/30[.\s]000/);
  });

  it("renders zero server totals for an empty filtered list", () => {
    state.total = 0;
    state.totalAmountVnd = 0;
    state.empty = true;
    render(<AdminOrders />);
    const summary = screen.getByRole("region", { name: "Tổng quan danh sách đơn" });
    expect(within(summary).getByText(/^0\s*[đ₫]$/)).toBeVisible();
  });

  it.each([
    ["CASH", "Thanh toán khi nhận hàng"],
    ["TRANSFER", "Chuyển khoản"],
  ])("filters %s on the server while retaining search/status and resetting pagination", (method, label) => {
    render(<AdminOrders />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Tìm đơn theo mã, tên khách hoặc số điện thoại" }), { target: { value: "090" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Lọc trạng thái thanh toán" }), { target: { value: "PENDING" } });
    fireEvent.click(screen.getByRole("button", { name: "Sau" }));
    expect(mocks.listParams).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));
    const filter = screen.getByRole("combobox", { name: "Lọc phương thức thanh toán" });
    expect(within(filter).getByRole("option", { name: label })).toHaveValue(method);
    fireEvent.change(filter, { target: { value: method } });
    expect(mocks.listParams).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, q: "090", paymentStatus: "PENDING", paymentMethod: method }));
    expect(screen.getByRole("button", { name: "Bỏ lọc phương thức thanh toán" })).toHaveTextContent(label);
  });

  it("combines completed orders with search and payment filters on the first page", () => {
    render(<AdminOrders />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Tìm đơn theo mã, tên khách hoặc số điện thoại" }), { target: { value: "090" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Lọc trạng thái thanh toán" }), { target: { value: "PENDING" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Lọc phương thức thanh toán" }), { target: { value: "CASH" } });
    fireEvent.click(screen.getByRole("button", { name: "Sau" }));

    const completed = screen.getByRole("button", { name: "Đã hoàn tất" });
    fireEvent.click(completed);
    expect(completed).toHaveAttribute("aria-pressed", "true");
    expect(mocks.listParams).toHaveBeenLastCalledWith(expect.objectContaining({
      page: 1, q: "090", deliveryStatus: "DELIVERED", paymentStatus: "PENDING", paymentMethod: "CASH",
    }));
    fireEvent.click(screen.getByRole("button", { name: "Đã xóa" }));
    expect(screen.queryByRole("button", { name: "Đã hoàn tất" })).not.toBeInTheDocument();
    expect(mocks.listParams).toHaveBeenLastCalledWith(expect.objectContaining({ visibility: "deleted", deliveryStatus: undefined }));
  });

  it("clears the active payment method without clearing search or payment status", () => {
    render(<AdminOrders />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Tìm đơn theo mã, tên khách hoặc số điện thoại" }), { target: { value: "Khách" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Lọc trạng thái thanh toán" }), { target: { value: "SUCCESS" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Lọc phương thức thanh toán" }), { target: { value: "CASH" } });
    fireEvent.click(screen.getByRole("button", { name: "Sau" }));
    fireEvent.click(screen.getByRole("button", { name: "Bỏ lọc phương thức thanh toán" }));
    expect(mocks.listParams).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, q: "Khách", paymentStatus: "SUCCESS", paymentMethod: undefined }));
    expect(screen.getByRole("combobox", { name: "Lọc phương thức thanh toán" })).toHaveValue("all");
    expect(screen.queryByRole("button", { name: "Bỏ lọc phương thức thanh toán" })).not.toBeInTheDocument();
  });

  it("keeps the method filter available for deleted orders without restoring active status filters", () => {
    render(<AdminOrders />);
    fireEvent.change(screen.getByRole("combobox", { name: "Lọc phương thức thanh toán" }), { target: { value: "CASH" } });
    fireEvent.click(screen.getByRole("button", { name: "Đã xóa" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Lọc phương thức thanh toán" }), { target: { value: "TRANSFER" } });
    expect(mocks.listParams).toHaveBeenLastCalledWith(expect.objectContaining({ visibility: "deleted", paymentStatus: undefined, paymentMethod: "TRANSFER", page: 1 }));
    expect(screen.queryByRole("combobox", { name: "Lọc trạng thái thanh toán" })).not.toBeInTheDocument();
  });

  it("synchronizes only valid payment method navigation filters", async () => {
    navigation.query = "q=093&paymentMethod=CASH";
    const view = render(<AdminOrders />);
    expect(mocks.listParams).toHaveBeenLastCalledWith(expect.objectContaining({ q: "093", paymentMethod: "CASH", page: 1 }));
    fireEvent.click(screen.getByRole("button", { name: "Sau" }));
    navigation.query = "q=Thanh&paymentMethod=TRANSFER";
    view.rerender(<AdminOrders />);
    await waitFor(() => expect(mocks.listParams).toHaveBeenLastCalledWith(expect.objectContaining({ q: "Thanh", paymentMethod: "TRANSFER", page: 1 })));
    navigation.query = "q=Lan&paymentMethod=UNKNOWN";
    view.rerender(<AdminOrders />);
    await waitFor(() => expect(mocks.listParams).toHaveBeenLastCalledWith(expect.objectContaining({ q: "Lan", paymentMethod: undefined, page: 1 })));
    expect(screen.getByRole("combobox", { name: "Lọc phương thức thanh toán" })).toHaveValue("all");
  });

  it("opens a cash row's QR without selecting or opening the admin order detail", () => {
    render(<AdminOrders />);
    const table = screen.getByRole("table");
    const row = within(table).getAllByRole("row")[1];
    expect(row).toHaveAttribute("data-payment-method", "CASH");
    fireEvent.click(within(row).getByRole("button", { name: "QR của đơn IT001" }));
    expect(screen.getByRole("dialog", { name: "Mã QR đơn IT001" })).toBeVisible();
    expect(screen.queryByRole("dialog", { name: "Chi tiết đơn hàng" })).not.toBeInTheDocument();
    expect(row).not.toHaveAttribute("aria-current", "true");
    expect(mocks.payment).not.toHaveBeenCalled();
  });

  it("submits trimmed delivery notes for the selected order and announces success", async () => {
    render(<AdminOrders />);
    const dialog = openAction("Bắt đầu giao");
    expect(screen.queryByRole("button", { name: "Hoàn tất giao" })).not.toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText("Ghi chú (không bắt buộc)"), {
      target: { value: "  Giao buổi chiều  " },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Bắt đầu giao" }));
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Bắt đầu giao thành công", variant: "success" }),
      ),
    );
    expect(mocks.start).toHaveBeenCalledWith({ code: "IT001", data: { note: "Giao buổi chiều" } });
    expect(mocks.refetch).toHaveBeenCalled();
  });

  it("keeps a failed action open with its note so the user can retry", async () => {
    mocks.start.mockRejectedValueOnce({
      response: { data: { message: "Trạng thái đã thay đổi" } },
    });
    render(<AdminOrders />);
    const dialog = openAction("Bắt đầu giao");
    fireEvent.change(within(dialog).getByLabelText("Ghi chú (không bắt buộc)"), {
      target: { value: "Giữ ghi chú" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Bắt đầu giao" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Trạng thái đã thay đổi");
    expect(within(dialog).getByLabelText("Ghi chú (không bắt buộc)")).toHaveValue("Giữ ghi chú");
    fireEvent.click(within(dialog).getByRole("button", { name: "Bắt đầu giao" }));
    await waitFor(() => expect(mocks.start).toHaveBeenCalledTimes(2));
  });

  it("allows cancelling without changing data", () => {
    render(<AdminOrders />);
    const detail = openDetail();
    const trigger = within(detail).getByRole("button", { name: "Bắt đầu giao" });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = screen.getAllByRole("dialog").at(-1)!;
    fireEvent.click(within(dialog).getByRole("button", { name: "Hủy" }));
    expect(mocks.start).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Chi tiết đơn hàng" })).toBeInTheDocument();
  });

  it("supports Escape and restores focus to the action that opened the dialog", async () => {
    render(<AdminOrders />);
    const trigger = within(openDetail()).getByRole("button", { name: "Bắt đầu giao" });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = screen.getAllByRole("dialog").at(-1)!;
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.getAllByRole("dialog")).toHaveLength(1));
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(mocks.start).not.toHaveBeenCalled();
  });

  it("asks for explicit confirmation of payment with the expected total", async () => {
    state.status = "CREATED";
    state.payment = "PENDING";
    render(<AdminOrders />);
    const dialog = openAction("Xác nhận thanh toán");
    expect(within(dialog).getByText("Đơn IT001 · 30.000đ")).toBeInTheDocument();
    expect(within(dialog).queryByLabelText("Ghi chú (không bắt buộc)")).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận thanh toán" }));
    await waitFor(() =>
      expect(mocks.payment).toHaveBeenCalledWith({ code: "IT001", amountVnd: 30000 }),
    );
  });

  it("maps the Vietnamese failure choice to the API reason code", async () => {
    state.status = "FULFILLING";
    render(<AdminOrders />);
    const dialog = openAction("Giao thất bại");
    fireEvent.change(within(dialog).getByLabelText("Lý do giao thất bại"), {
      target: { value: "WRONG_LOCATION" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Ghi nhận giao thất bại" }));
    await waitFor(() =>
      expect(mocks.fail).toHaveBeenCalledWith({
        code: "IT001",
        data: { note: undefined, reason_code: "WRONG_LOCATION" },
      }),
    );
  });

  it("offers retry for failed deliveries", async () => {
    state.status = "DELIVERY_FAILED";
    render(<AdminOrders />);
    const dialog = openAction("Giao lại");
    fireEvent.click(within(dialog).getByRole("button", { name: "Giao lại" }));
    await waitFor(() =>
      expect(mocks.retry).toHaveBeenCalledWith({ code: "IT001", data: { note: undefined } }),
    );
  });

  it("records completion time for an active delivery", async () => {
    state.status = "FULFILLING";
    render(<AdminOrders />);
    const dialog = openAction("Hoàn tất giao");
    fireEvent.click(within(dialog).getByRole("button", { name: "Hoàn tất giao hàng" }));
    await waitFor(() =>
      expect(mocks.complete).toHaveBeenCalledWith({
        code: "IT001",
        data: { note: undefined, fulfilled_at: expect.any(String) },
      }),
    );
  });

  it("confirms a volunteer sale with customer, amount and archive notice", async () => {
    state.status = "CREATED";
    state.payment = "PENDING";
    state.publicSale = true;
    let finish: () => void = () => {};
    mocks.remove.mockReturnValueOnce(new Promise<void>((resolve) => { finish = resolve; }));
    render(<AdminOrders />);
    const dialog = openAction("Xóa đơn");
    expect(within(dialog).getByText("Khách A")).toBeVisible();
    expect(within(dialog).getByText(/IT001 · 30.000đ/)).toBeVisible();
    expect(within(dialog).getByText(/trang thanh toán sẽ ngừng hoạt động/)).toBeVisible();
    expect(within(dialog).getByRole("button", { name: "Quay lại" })).toHaveFocus();
    const confirm = within(dialog).getByRole("button", { name: "Xác nhận xóa" });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(mocks.remove).toHaveBeenCalledOnce();
    expect(mocks.remove).toHaveBeenCalledWith({ code: "IT001", id: makeOrder().id });
    finish();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("keeps the delete dialog open with the server reason when the order enters a batch", async () => {
    state.status = "CREATED";
    state.payment = "PENDING";
    const message = "Đơn đã vào đợt bàn giao kho và cần được giữ lại để đối soát.";
    mocks.remove.mockRejectedValueOnce({ response: { data: { message } } });
    render(<AdminOrders />);
    const dialog = openAction("Xóa đơn");
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận xóa" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(message);
    expect(dialog).toBeVisible();
  });

  it("opens archived rows read-only even while the detail cache still has active data", () => {
    state.status = "CANCELLED";
    state.payment = "PENDING";
    state.deletedAt = "2026-12-05T10:00:00Z";
    state.staleDetail = true;
    render(<AdminOrders />);
    fireEvent.click(screen.getByRole("button", { name: "Đã xóa" }));
    expect(mocks.listParams).toHaveBeenLastCalledWith(expect.objectContaining({ visibility: "deleted" }));
    const detail = openDetail();
    expect(within(detail).getByText("Đã xóa")).toBeVisible();
    expect(within(detail).queryByRole("button", { name: "Xóa đơn" })).not.toBeInTheDocument();
    expect(within(detail).queryByRole("button", { name: "QR của đơn" })).not.toBeInTheDocument();
  });

  it("keeps payment and deletion actions inside the detail dialog", () => {
    state.status = "CREATED";
    state.payment = "PENDING";
    render(<AdminOrders />);
    expect(screen.queryByRole("button", { name: "Xác nhận thanh toán" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xóa đơn" })).not.toBeInTheDocument();
    const detail = openDetail();
    expect(within(detail).getByRole("button", { name: "Xác nhận thanh toán" })).toBeEnabled();
    expect(within(detail).getByRole("button", { name: "Xóa đơn" })).toBeEnabled();
  });

  it("rejects a stale action if the lifecycle changed while the dialog was open", async () => {
    const view = render(<AdminOrders />);
    const dialog = openAction("Bắt đầu giao");
    state.status = "FULFILLED";
    view.rerender(<AdminOrders />);
    fireEvent.click(within(dialog).getByRole("button", { name: "Bắt đầu giao" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Trạng thái đơn đã thay đổi");
    expect(mocks.start).not.toHaveBeenCalled();
  });

  it("blocks a previously opened legacy action once the current order is waiting for warehouse handoff", async () => {
    const view = render(<AdminOrders />);
    const dialog = openAction("Bắt đầu giao");
    // The old order state stays PAID while newly returned routing changes.
    state.deliveryStatus = "WAITING_HANDOVER";
    state.warehousePhase = "AT_LEADER";
    state.legacyDeliveryBlocked = true;
    view.rerender(<AdminOrders />);
    fireEvent.click(within(dialog).getByRole("button", { name: "Bắt đầu giao" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Trạng thái đơn đã thay đổi");
    expect(mocks.start).not.toHaveBeenCalled();
  });

  it("routes blocked completion to warehouse and keeps reporting failure available", () => {
    state.status = "FULFILLING";
    state.legacyCompletionBlocked = true;
    render(<AdminOrders />);
    const detail = within(openDetail());
    expect(detail.getByText(/trưởng nhóm xác nhận bàn giao đủ hàng/i)).toBeVisible();
    expect(detail.getByRole("link", { name: "Xem bàn giao trong kho" })).toHaveAttribute("href", "/admin/warehouse");
    expect(detail.queryByRole("button", { name: "Hoàn tất giao" })).not.toBeInTheDocument();
    expect(detail.getByRole("button", { name: "Giao thất bại" })).toBeEnabled();
  });

  it("blocks a stale admin completion when current handoff verification is missing", async () => {
    state.status = "FULFILLING";
    const view = render(<AdminOrders />);
    const dialog = openAction("Hoàn tất giao");
    state.legacyCompletionBlocked = true;
    view.rerender(<AdminOrders />);
    fireEvent.click(within(dialog).getByRole("button", { name: "Hoàn tất giao hàng" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Trạng thái đơn đã thay đổi");
    expect(mocks.complete).not.toHaveBeenCalled();
  });

  it("keeps controls unavailable while a mutation is pending", () => {
    const view = render(<AdminOrders />);
    openAction("Bắt đầu giao");
    state.busy = true;
    view.rerender(<AdminOrders />);
    const dialog = screen.getAllByRole("dialog").at(-1)!;
    expect(within(dialog).getByRole("button", { name: "Đang cập nhật…" })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Hủy" })).toBeDisabled();
  });
});

describe("admin order lists", () => {
  it("shows delivery to the customer independently of the pending payment on desktop and mobile", () => {
    state.status = "FULFILLED";
    state.payment = "PENDING";
    state.deliveryStatus = "DELIVERED";
    state.warehousePhase = "DELIVERED";
    render(<AdminOrders />);

    const table = screen.getByRole("table", { name: "Danh sách đơn hàng" });
    const list = screen.getByRole("list", { name: "Danh sách đơn hàng" });
    for (const region of [table, list]) {
      expect(within(region).getByText("Đã giao khách")).toBeVisible();
      expect(within(region).getByText("Chờ thanh toán")).toBeVisible();
      expect(within(region).getByText("Thanh toán khi nhận hàng")).toBeVisible();
      expect(within(region).queryByText("Hoàn tất")).not.toBeInTheDocument();
    }
  });

  it.each([
    ["IN_TRANSIT", "Đang giao"],
    ["DELIVERED", "Đã giao"],
  ])("uses the %s shipment label in order lists while keeping payment separate", (shipmentStatus, label) => {
    state.shipmentStatus = shipmentStatus;
    render(<AdminOrders />);

    const table = screen.getByRole("table", { name: "Danh sách đơn hàng" });
    const row = within(table).getByRole("row", { name: /IT001/ });
    expect(within(row).getByText(label)).toBeVisible();
    expect(within(row).getAllByText("Đã thanh toán")).toHaveLength(1);
    const mobile = screen.getByRole("list", { name: "Danh sách đơn hàng" });
    expect(within(mobile).getByText(label)).toBeVisible();
    expect(within(mobile).getAllByText("Đã thanh toán")).toHaveLength(1);
  });

  it("keeps total, payment, customer contact and detail access together on mobile", () => {
    render(<AdminOrders />);
    const list = screen.getByRole("list", { name: "Danh sách đơn hàng" });
    expect(within(list).getByRole("heading", { name: "Khách A" })).toBeInTheDocument();
    expect(within(list).getByRole("link", { name: "0901234567" })).toHaveAttribute(
      "href",
      "tel:0901234567",
    );
    expect(within(list).getByText("30.000đ")).toBeInTheDocument();
    expect(within(list).getByText("Trạng thái thanh toán")).toBeInTheDocument();
    expect(within(list).getByText("Đội A")).toBeInTheDocument();
    expect(within(list).getByText("Nguyễn Lan")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(within(list).getByRole("button", { name: "Xem chi tiết IT001" }));
    const detail = screen.getByRole("dialog", { name: "Chi tiết đơn hàng" });
    expect(within(detail).getByText("Áo gây quỹ")).toBeInTheDocument();
    expect(within(detail).getByText("Gọi trước khi giao")).toBeInTheDocument();
  });

  it("keeps full customer names and phone in the compact list, with team information in detail", () => {
    render(<AdminOrders />);
    const row = screen.getByRole("row", { name: /IT001 Khách A 0901234567/ });
    expect(within(row).getByText("Khách A")).toHaveAttribute("title", "Khách A");
    expect(within(row).getByText("0901234567")).toBeInTheDocument();
    fireEvent.click(row);
    const detail = screen.getByRole("dialog", { name: "Chi tiết đơn hàng" });
    expect(within(detail).getByText("Đội A")).toBeInTheDocument();
  });

  it("resets pagination when search or payment filters change", () => {
    render(<AdminOrders />);
    fireEvent.click(screen.getByRole("button", { name: "Sau" }));
    expect(mocks.listParams).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));
    fireEvent.change(screen.getByRole("combobox", { name: "Lọc trạng thái thanh toán" }), {
      target: { value: "PENDING" },
    });
    expect(mocks.listParams).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, paymentStatus: "PENDING" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Sau" }));
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Tìm đơn theo mã, tên khách hoặc số điện thoại" }),
      { target: { value: "090" } },
    );
    expect(mocks.listParams).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, q: "090" }),
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Lọc trạng thái thanh toán" }), {
      target: { value: "all" },
    });
    expect(mocks.listParams).toHaveBeenLastCalledWith(
      expect.objectContaining({ paymentStatus: undefined }),
    );
  });

  it("supports previous page and clamps to the new last page after results shrink", async () => {
    const view = render(<AdminOrders />);
    fireEvent.click(screen.getByRole("button", { name: "Sau" }));
    fireEvent.click(screen.getByRole("button", { name: "Trước" }));
    expect(mocks.listParams).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }));
    fireEvent.click(screen.getByRole("button", { name: "Sau" }));
    state.total = 1;
    view.rerender(<AdminOrders />);
    await waitFor(() =>
      expect(mocks.listParams).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 })),
    );
    expect(screen.getByRole("button", { name: "Sau" })).toBeDisabled();
  });

  it("provides loading, retryable error, and filtered empty states", () => {
    state.loading = true;
    const view = render(<AdminOrders />);
    expect(screen.getByRole("status")).toHaveTextContent("Đang tải đơn hàng");
    state.loading = false;
    state.error = true;
    view.rerender(<AdminOrders />);
    fireEvent.click(screen.getAllByRole("button", { name: "Thử lại" })[0]);
    expect(mocks.refetch).toHaveBeenCalled();
    state.error = false;
    state.empty = true;
    state.total = 0;
    view.rerender(<AdminOrders />);
    expect(screen.getByText("Chưa có đơn hàng phù hợp với bộ lọc.")).toBeInTheDocument();
    expect(screen.getByText("Hiển thị 0-0 trong 0 đơn hàng")).toBeInTheDocument();
  });

  it("blocks detail actions while fresh details cannot be loaded", () => {
    state.detailError = true;
    render(<AdminOrders />);
    const detail = openDetail();
    expect(within(detail).getByText(/Không thể tải chi tiết đơn hàng/)).toBeInTheDocument();
    expect(within(detail).getByRole("button", { name: "Bắt đầu giao" })).toBeDisabled();
    const retry = within(detail).getByRole("button", { name: "Thử lại" });
    expect(retry).toBeEnabled();
    fireEvent.click(retry);
    expect(mocks.refetch).toHaveBeenCalledOnce();
    fireEvent.click(within(detail).getByRole("button", { name: "Đóng" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("pending volunteer sale cancellation", () => {
  beforeEach(() => {
    state.publicSale = true;
    state.status = "CREATED";
    state.payment = "PENDING";
  });

  it("retains reasoned cancellation alongside deletion in the mobile detail", async () => {
    render(<AdminOrders />);
    const list = screen.getByRole("list", { name: "Danh sách đơn hàng" });
    fireEvent.click(within(list).getByRole("button", { name: "Xem chi tiết IT001" }));
    const detail = screen.getByRole("dialog", { name: "Chi tiết đơn hàng" });
    expect(within(detail).getByRole("button", { name: "Xóa đơn" })).toBeEnabled();
    fireEvent.click(within(detail).getByRole("button", { name: "Hủy đơn" }));
    const dialog = screen.getByRole("dialog", { name: "Hủy đơn" });
    expect(
      within(dialog).getByText("Hàng còn ở kho sẽ được hoàn tồn. Với hàng đã giao TNV, cập nhật tồn sau khi thu hồi."),
    ).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText("Lý do hủy đơn"), { target: { value: "   " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Hủy đơn" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Vui lòng nhập lý do hủy đơn.");
    expect(mocks.cancel).not.toHaveBeenCalled();
    fireEvent.change(within(dialog).getByLabelText("Lý do hủy đơn"), {
      target: { value: "  Khách đổi ý  " },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Hủy đơn" }));
    await waitFor(() =>
      expect(mocks.cancel).toHaveBeenCalledWith({ code: "IT001", reason: "Khách đổi ý" }),
    );
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Hủy đơn thành công", variant: "success" }),
    );
  });

  it("submits cancellation once and disables closing while cancellation is pending", async () => {
    mocks.cancel.mockReturnValue(new Promise(() => {}));
    render(<AdminOrders />);
    const dialog = openAction("Hủy đơn");
    fireEvent.change(within(dialog).getByLabelText("Lý do hủy đơn"), {
      target: { value: "Khách đổi ý" },
    });
    const submit = within(dialog).getByRole("button", { name: "Hủy đơn" });
    fireEvent.click(submit);
    expect(submit).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Hủy" })).toBeDisabled();
    fireEvent.click(submit);
    expect(mocks.cancel).toHaveBeenCalledTimes(1);
  });

  it("retains the entered reason and dialog after a rejected cancellation", async () => {
    mocks.cancel.mockRejectedValueOnce({ response: { data: { message: "Đơn đã thay đổi" } } });
    render(<AdminOrders />);
    const dialog = openAction("Hủy đơn");
    fireEvent.change(within(dialog).getByLabelText("Lý do hủy đơn"), {
      target: { value: "Giữ lý do" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Hủy đơn" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Đơn đã thay đổi");
    expect(within(dialog).getByLabelText("Lý do hủy đơn")).toHaveValue("Giữ lý do");
    expect(within(dialog).getByRole("button", { name: "Hủy đơn" })).toBeEnabled();
  });

  it.each([
    ["PAID", "SUCCESS"],
    ["CREATED", "SUCCESS"],
    ["CANCELLED", "PENDING"],
    ["FULFILLING", "PENDING"],
  ])(
    "keeps cancellation and deletion unavailable for an ineligible sale in %s/%s",
    (status, payment) => {
      state.status = status;
      state.payment = payment;
      state.canDelete = false;
      render(<AdminOrders />);
      const detail = openDetail();
      expect(within(detail).queryByRole("button", { name: "Hủy đơn" })).not.toBeInTheDocument();
      expect(within(detail).queryByRole("button", { name: "Xóa đơn" })).not.toBeInTheDocument();
    },
  );

  it("rejects cancellation if fresh data changed while its dialog was open", () => {
    const view = render(<AdminOrders />);
    const dialog = openAction("Hủy đơn");
    fireEvent.change(within(dialog).getByLabelText("Lý do hủy đơn"), {
      target: { value: "Khách đổi ý" },
    });
    state.payment = "SUCCESS";
    state.status = "PAID";
    view.rerender(<AdminOrders />);
    fireEvent.click(within(dialog).getByRole("button", { name: "Hủy đơn" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Trạng thái đơn đã thay đổi");
    expect(mocks.cancel).not.toHaveBeenCalled();
  });
});

describe("orders master-detail workspace", () => {
  it("shows the assignment columns and only opens desktop details for a selected row", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
    state.includeSecond = true;
    render(<AdminOrders />);
    const table = screen.getByRole("table", { name: "Danh sách đơn hàng" });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent),
    ).toEqual([
      "Mã đơn",
      "Khách hàng",
      "Đội",
      "Người phụ trách",
      "Thanh toán",
      "Bàn giao hàng",
      "Giao khách",
      "Tổng tiền",
    ]);
    expect(screen.queryByRole("region", { name: "Chi tiết đơn hàng" })).not.toBeInTheDocument();
    const firstRow = within(table).getByRole("row", { name: /IT001 Khách A/ });
    expect(within(firstRow).getByRole("cell", { name: "Đội A" })).toBeInTheDocument();
    expect(within(firstRow).getByRole("cell", { name: "Nguyễn Lan" })).toBeInTheDocument();
    const secondRow = within(table).getByRole("row", { name: /IT002 Khách B/ });
    expect(within(secondRow).getByRole("cell", { name: "Chưa có đội" })).toBeInTheDocument();
    expect(within(secondRow).getByRole("cell", { name: "Chưa phân công" })).toBeInTheDocument();
    fireEvent.keyDown(secondRow, { key: "Enter" });
    const inspector = screen.getByRole("region", { name: "Chi tiết đơn hàng" });
    expect(within(inspector).getByText("Khách B")).toBeInTheDocument();
    expect(within(inspector).getByRole("heading", { name: "Chi tiết đơn hàng" })).toHaveFocus();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(secondRow).toHaveAttribute("aria-current", "true");
    firstRow.focus();
    fireEvent.click(firstRow);
    expect(within(inspector).getByText("Khách A")).toBeInTheDocument();
    fireEvent.click(within(inspector).getByRole("button", { name: "Đóng chi tiết đơn hàng" }));
    expect(inspector).not.toBeInTheDocument();
    expect(firstRow).not.toHaveAttribute("aria-current");
    expect(firstRow).toHaveFocus();
  });

  it("shows the failure reason and attempt count on desktop and mobile orders", () => {
    state.status = "DELIVERY_FAILED";
    state.deliveryStatus = "FAILED";
    state.warehousePhase = "AT_VOLUNTEER";
    render(<AdminOrders />);
    expect(screen.getAllByText("Khách hẹn lại chiều mai")).toHaveLength(2);
    expect(screen.getAllByText("1 lần giao thất bại")).toHaveLength(2);
  });

  it("synchronizes global navigation searches and only valid payment filters", async () => {
    navigation.query = "q=093&paymentStatus=PENDING";
    const view = render(<AdminOrders />);
    expect(
      screen.getByRole("searchbox", { name: "Tìm đơn theo mã, tên khách hoặc số điện thoại" }),
    ).toHaveValue("093");
    expect(mocks.listParams).toHaveBeenLastCalledWith(
      expect.objectContaining({ q: "093", paymentStatus: "PENDING", page: 1 }),
    );
    navigation.query = "q=Thanh&paymentStatus=UNKNOWN";
    view.rerender(<AdminOrders />);
    await waitFor(() =>
      expect(mocks.listParams).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: "Thanh", paymentStatus: undefined, page: 1 }),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Chờ thanh toán" }));
    expect(mocks.listParams).toHaveBeenLastCalledWith(
      expect.objectContaining({ paymentStatus: "PENDING" }),
    );
  });
});

it("closes the inspector when the selected order leaves the settled results", async () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
  state.includeSecond = true;
  const view = render(<AdminOrders />);
  const table = screen.getByRole("table", { name: "Danh sách đơn hàng" });
  fireEvent.click(within(table).getByRole("row", { name: /IT002 Khách B/ }));
  const inspector = screen.getByRole("region", { name: "Chi tiết đơn hàng" });
  expect(within(inspector).getByText("Khách B")).toBeInTheDocument();
  navigation.query = "q=Khach+A";
  state.includeSecond = false;
  state.fetching = true;
  view.rerender(<AdminOrders />);
  expect(within(inspector).getByText("Khách B")).toBeInTheDocument();
  expect(within(inspector).getByRole("button", { name: "Bắt đầu giao" })).toBeDisabled();
  state.fetching = false;
  state.placeholder = true;
  view.rerender(<AdminOrders />);
  expect(within(inspector).getByText("Khách B")).toBeInTheDocument();
  expect(within(inspector).getByRole("button", { name: "Bắt đầu giao" })).toBeDisabled();
  state.placeholder = false;
  state.busy = true;
  view.rerender(<AdminOrders />);
  expect(within(inspector).getByText("Khách B")).toBeInTheDocument();
  expect(within(inspector).getByRole("button", { name: "Bắt đầu giao" })).toBeDisabled();
  state.busy = false;
  view.rerender(<AdminOrders />);
  await waitFor(() => expect(inspector).not.toBeInTheDocument());
});

it("dismisses an unsubmitted confirmation when global search navigates to a new scope", async () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
  const view = render(<AdminOrders />);
  fireEvent.click(screen.getByRole("button", { name: "Xem chi tiết đơn hàng" }));
  const inspector = screen.getByRole("region", { name: "Chi tiết đơn hàng" });
  fireEvent.click(within(inspector).getByRole("button", { name: "Bắt đầu giao" }));
  expect(screen.getByRole("dialog", { name: "Bắt đầu giao" })).toBeInTheDocument();
  navigation.query = "q=khach-moi";
  state.fetching = true;
  view.rerender(<AdminOrders />);
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(mocks.start).not.toHaveBeenCalled();
});

it("keeps an in-flight action visible until navigation can safely reconcile", async () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
  const view = render(<AdminOrders />);
  fireEvent.click(screen.getByRole("button", { name: "Xem chi tiết đơn hàng" }));
  const inspector = screen.getByRole("region", { name: "Chi tiết đơn hàng" });
  fireEvent.click(within(inspector).getByRole("button", { name: "Bắt đầu giao" }));
  state.busy = true;
  navigation.query = "q=khach-moi";
  view.rerender(<AdminOrders />);
  expect(screen.getByRole("dialog", { name: "Bắt đầu giao" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Đang cập nhật…" })).toBeDisabled();
  state.busy = false;
  view.rerender(<AdminOrders />);
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

it("blocks confirmation during a background refresh while keeping cancel available", async () => {
  const view = render(<AdminOrders />);
  const dialog = openAction("Bắt đầu giao");
  state.fetching = true;
  view.rerender(<AdminOrders />);
  fireEvent.click(within(dialog).getByRole("button", { name: "Bắt đầu giao" }));
  expect(within(dialog).getByRole("alert")).toHaveTextContent("chưa sẵn sàng");
  expect(mocks.start).not.toHaveBeenCalled();
  expect(within(dialog).getByRole("button", { name: "Hủy" })).toBeEnabled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Hủy" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog", { name: "Bắt đầu giao" })).not.toBeInTheDocument(),
  );
});
