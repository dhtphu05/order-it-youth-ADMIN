import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { PaymentIntentResponseDto } from "@/lib/api/generated/models";
import type { PublicSalePayment } from "@/src/lib/public-sales";
import { checkoutReceiptKey } from "@/src/lib/quick-order";
import OrderSuccessPage from "./page";

type ReceiptIntent = Omit<PaymentIntentResponseDto, "payment_method" | "fulfillment_type"> &
  Pick<PublicSalePayment, "order_status" | "is_public_sale" | "payment_method" | "fulfillment_type">;

vi.mock("@/src/lib/hooks/useStorefrontCatalog", () => ({
  useStorefrontCatalog: () => ({ products: [], combos: [], isLoading: false, isFetching: false, error: null }),
}));

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  query: {
    data: undefined as ReceiptIntent | undefined,
    error: null as unknown,
    isLoading: false,
    isFetching: false,
    refetch: vi.fn(),
  },
}));
vi.mock("@/lib/api/custom-instance", () => ({ default: mocks.request, customInstance: mocks.request }));
vi.mock("next/navigation", () => ({
  useParams: () => ({ orderId: "IT-001" }),
}));
vi.mock("@/lib/api/generated/endpoints/orderITYouthAdminAPI", () => ({
  useOrdersControllerGetPaymentIntent: () => mocks.query,
}));
const intent: ReceiptIntent = {
  order_code: "IT-001",
  payment_status: "PENDING",
  order_status: "CREATED",
  is_public_sale: false,
  amount_vnd: 50000,
  transfer_content: "IT-001",
  bank: { bank_code: "VCB", account_no: "123456789", account_name: "IT Youth" },
};
const storeReceipt = (method = "CASH", assignmentFailed = false) =>
  sessionStorage.setItem(
    checkoutReceiptKey("IT-001"),
    JSON.stringify({
      order: {
        code: "IT-001",
        payment_method: method,
        fulfillment_type: "DELIVERY",
        grand_total_vnd: 50000,
        items: [
          {
            title: "Áo – Nhỏ",
            quantity: 2,
            unit_price_vnd: 25000,
            line_total_vnd: 50000,
          },
        ],
      },
      shipperAssignmentFailed: assignmentFailed,
    }),
  );

beforeEach(() => {
  vi.useRealTimers();
  sessionStorage.clear();
  mocks.query.data = intent;
  mocks.query.error = null;
  mocks.query.isLoading = false;
  mocks.query.isFetching = false;
  mocks.query.refetch.mockClear();
  mocks.request.mockReset().mockImplementation(async (config) =>
    config.responseType === "blob" ? new Blob(["qr"], { type: "image/png" }) : mocks.query.data,
  );
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:legacy-qr") });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
});

describe("order confirmation", () => {
  it("opens the server QR for a legacy pending cash receipt with the volunteer reminder", async () => {
    storeReceipt("CASH");
    render(<OrderSuccessPage />);
    fireEvent.click(await screen.findByRole("button", { name: "QR của đơn" }));
    expect(await screen.findByAltText("Mã QR đơn IT-001")).toHaveAttribute("src", "blob:legacy-qr");
    const dialog = screen.getByRole("dialog", { name: "Mã QR đơn IT-001" });
    expect(within(dialog).getByText("Nếu đã thu tiền mặt của khách, TNV vui lòng chuyển lại vào quỹ theo QR này. Nếu khách đã chuyển thẳng vào quỹ hoặc bạn đã chuyển lại rồi, không chuyển thêm.")).toBeVisible();
    expect(mocks.request).toHaveBeenCalledWith(expect.objectContaining({ url: "/api/orders/IT-001/payment-intent" }));
    expect(mocks.request).toHaveBeenCalledWith(expect.objectContaining({ url: "/api/orders/IT-001/payment-qr.png" }));
  });

  it("restores a fulfilled paid cash order's method, fulfillment and QR from the server on another device", async () => {
    mocks.query.data = { ...intent, payment_method: "CASH", fulfillment_type: "DELIVERY", order_status: "FULFILLED", payment_status: "SUCCESS" };
    render(<OrderSuccessPage />);
    const summary = await screen.findByRole("region", { name: "Thông tin đơn hàng" });
    expect(within(summary).getByText("Thanh toán khi nhận hàng")).toBeVisible();
    expect(within(summary).getByText("Giao cho khách")).toBeVisible();
    expect(screen.queryByText(/Phiên này chưa có thông tin về phương thức/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "QR của đơn" }));
    expect(await screen.findByAltText("Mã QR đơn IT-001")).toBeVisible();
    expect(screen.getByText("Nếu đã thu tiền mặt của khách, TNV vui lòng chuyển lại vào quỹ theo QR này. Nếu khách đã chuyển thẳng vào quỹ hoặc bạn đã chuyển lại rồi, không chuyển thêm.")).toBeVisible();
  });

  it("uses server payment and receiving metadata ahead of an older browser receipt", async () => {
    storeReceipt("VIETQR");
    mocks.query.data = { ...intent, payment_method: "CASH", fulfillment_type: "PICKUP_SCHOOL" };
    render(<OrderSuccessPage />);
    expect(await screen.findByRole("heading", { name: "Thanh toán khi nhận hàng" })).toBeVisible();
    const summary = screen.getByRole("region", { name: "Thông tin đơn hàng" });
    expect(within(summary).getByText("Thanh toán khi nhận hàng")).toBeVisible();
    expect(within(summary).getByText("Nhận tại trường")).toBeVisible();
    expect(screen.queryByText("Thông tin chuyển khoản")).not.toBeInTheDocument();
  });

  it("groups payment guidance and the real order summary under the public brand", async () => {
    storeReceipt();
    render(<OrderSuccessPage />);
    const payment = await screen.findByRole("region", { name: "Hướng dẫn thanh toán" });
    const summary = screen.getByRole("region", { name: "Thông tin đơn hàng" });
    expect(within(payment).getByRole("heading", { name: "Thanh toán khi nhận hàng" })).toBeVisible();
    expect(within(summary).getByText("Áo – Nhỏ")).toBeVisible();
    expect(within(summary).getByText(/^2 × 25\.000\s*₫$/)).toBeVisible();
    expect(screen.getByRole("banner")).toHaveTextContent("Gây quỹ XTN 2027");
    expect(screen.queryByText("Khách hàng")).not.toBeInTheDocument();
    expect(screen.queryByText("Địa chỉ giao hàng")).not.toBeInTheDocument();
  });

  it("uses live payment status without inventing a method or order lifecycle", async () => {
    render(<OrderSuccessPage />);
    expect(
      await screen.findByRole("heading", {
        name: "Thông tin đơn hàng",
        level: 1,
      }),
    ).toBeVisible();
    expect(screen.getByText("Chờ thanh toán")).toBeVisible();
    expect(screen.queryByText("Vừa Tạo")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Thông tin chuyển khoản"),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Phiên này chưa có thông tin/)).toBeVisible();
  });

  it("does not confirm nonexistent orders even when a previous receipt exists", async () => {
    storeReceipt();
    mocks.query.data = undefined;
    mocks.query.error = { isAxiosError: true, response: { status: 404 } };
    render(<OrderSuccessPage />);
    expect(
      await screen.findByRole("heading", { name: "Không tìm thấy đơn hàng" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Đơn hàng đã được tạo" }),
    ).not.toBeInTheDocument();
  });

  it("withholds bank instructions for a deleted order with a stored receipt", async () => {
    storeReceipt("MANUAL_TRANSFER");
    mocks.query.error = {
      isAxiosError: true,
      response: { status: 409, data: { error_code: "ORDER_DELETED" } },
    };
    render(<OrderSuccessPage />);
    expect(await screen.findByRole("heading", { name: "Đơn hàng đã xóa" })).toBeVisible();
    expect(screen.queryByText("Thông tin chuyển khoản")).not.toBeInTheDocument();
    expect(screen.queryByText("123456789")).not.toBeInTheDocument();
  });

  it("keeps cash instructions separate from bank transfer", async () => {
    storeReceipt();
    render(<OrderSuccessPage />);
    expect(
      await screen.findByRole("heading", { name: "Thanh toán khi nhận hàng" }),
    ).toBeVisible();
    expect(
      screen.queryByText("Thông tin chuyển khoản"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("123456789")).not.toBeInTheDocument();
  });

  it("shows the real bank account only for pending transfer orders", async () => {
    storeReceipt("MANUAL_TRANSFER");
    render(<OrderSuccessPage />);
    expect(await screen.findByText("Thông tin chuyển khoản")).toBeVisible();
    expect(screen.getByText("123456789")).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Thanh toán khi nhận hàng" }),
    ).not.toBeInTheDocument();
  });

  it("shows unverified current status and retry when the live request fails", async () => {
    storeReceipt();
    mocks.query.data = undefined;
    mocks.query.error = new Error("offline");
    render(<OrderSuccessPage />);
    expect(await screen.findByText("Chưa cập nhật được")).toBeVisible();
    expect(
      screen.getByText(/chưa tải được trạng thái thanh toán hiện tại/),
    ).toBeVisible();
    expect(screen.queryByText("Đã thanh toán")).not.toBeInTheDocument();
    fireEvent.click(
      screen.getAllByRole("button", { name: "Cập nhật trạng thái" })[0],
    );
    expect(mocks.query.refetch).toHaveBeenCalledOnce();
  });

  it("preserves success and the order code when shipper assignment failed", async () => {
    storeReceipt("CASH", true);
    render(<OrderSuccessPage />);
    expect(
      await screen.findByText(
        "Đơn IT-001 đã tạo thành công, chưa gán được người giao hàng.",
      ),
    ).toBeVisible();
    expect(screen.getByText(/Bạn không cần tạo lại đơn/)).toBeVisible();
  });

  it("does not ask already paid orders to transfer money again", async () => {
    storeReceipt("MANUAL_TRANSFER");
    mocks.query.data = { ...intent, payment_status: "SUCCESS" };
    render(<OrderSuccessPage />);
    expect(await screen.findByText("Đã thanh toán")).toBeVisible();
    expect(
      screen.queryByText("Thông tin chuyển khoản"),
    ).not.toBeInTheDocument();
  });

  it("does not ask refunded cash orders to pay again", async () => {
    storeReceipt("CASH");
    mocks.query.data = { ...intent, payment_status: "REFUNDED" };
    render(<OrderSuccessPage />);
    expect(await screen.findByText("Đã hoàn tiền")).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Thanh toán khi nhận hàng" }),
    ).not.toBeInTheDocument();
  });

  it("does not show payment instructions when the server identifies a cancelled order", async () => {
    storeReceipt("MANUAL_TRANSFER");
    mocks.query.data = { ...intent, order_status: "CANCELLED" };
    render(<OrderSuccessPage />);
    expect(await screen.findByRole("heading", { name: "Đơn hàng đã hủy", level: 1 })).toBeVisible();
    expect(screen.queryByText("Thông tin chuyển khoản")).not.toBeInTheDocument();
    expect(screen.queryByText("123456789")).not.toBeInTheDocument();
  });

  it("removes cached payment instructions when refreshing the live status fails", async () => {
    storeReceipt("MANUAL_TRANSFER");
    const view = render(<OrderSuccessPage />);
    expect(await screen.findByText("Thông tin chuyển khoản")).toBeVisible();
    mocks.query.error = new Error("refetch failed");
    view.rerender(<OrderSuccessPage />);
    expect(screen.getByText("Chưa cập nhật được")).toBeVisible();
    expect(
      screen.queryByText("Thông tin chuyển khoản"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("123456789")).not.toBeInTheDocument();
  });

  it("lets users retry verification when no local receipt is available", async () => {
    mocks.query.data = undefined;
    mocks.query.error = new Error("offline");
    render(<OrderSuccessPage />);
    expect(
      await screen.findByRole("heading", {
        name: "Chưa tải được thông tin đơn hàng",
      }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(mocks.query.refetch).toHaveBeenCalledOnce();
    expect(screen.queryByText("Chờ thanh toán")).not.toBeInTheDocument();
  });

  it.each([
    "not-json",
    "{}",
    JSON.stringify({ order: { code: "another-order" } }),
  ])("ignores invalid local receipts: %s", async (raw) => {
    sessionStorage.setItem(checkoutReceiptKey("IT-001"), raw);
    render(<OrderSuccessPage />);
    expect(
      await screen.findByRole("heading", {
        name: "Thông tin đơn hàng",
        level: 1,
      }),
    ).toBeVisible();
    expect(screen.getByText("Chờ thanh toán")).toBeVisible();
    expect(
      screen.queryByText("Phương thức thanh toán"),
    ).not.toBeInTheDocument();
  });

  it("keeps verification loading separate from confirmation", () => {
    mocks.query.isLoading = true;
    render(<OrderSuccessPage />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Đang kiểm tra thông tin đơn hàng",
    );
    expect(screen.queryByRole("heading", { name: "Đơn hàng đã được tạo" })).not.toBeInTheDocument();
  });

  it("copies the real bank account and transfer reference with visible feedback", async () => {
    storeReceipt("MANUAL_TRANSFER");
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    render(<OrderSuccessPage />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Sao chép số tài khoản" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Đã sao chép số tài khoản.",
      ),
    );
    expect(writeText).toHaveBeenLastCalledWith("123456789");
    fireEvent.click(
      screen.getByRole("button", { name: "Sao chép nội dung chuyển khoản" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Đã sao chép nội dung chuyển khoản.",
      ),
    );
    expect(writeText).toHaveBeenLastCalledWith("IT-001");
  });

  it("offers manual copying when clipboard permission is denied", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
    });
    render(<OrderSuccessPage />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Sao chép mã đơn hàng" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Không thể sao chép tự động",
    );
  });

  it("clears copied feedback after its announcement", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    render(<OrderSuccessPage />);
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "Sao chép mã đơn hàng" }),
      );
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Đã sao chép mã đơn hàng.",
    );
    await act(async () => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    vi.useRealTimers();
  });

  it("rechecks the latest status from the confirmation actions", async () => {
    storeReceipt("VIETQR");
    render(<OrderSuccessPage />);
    await screen.findByText("Thông tin chuyển khoản");
    fireEvent.click(
      screen.getByRole("button", { name: "Cập nhật trạng thái" }),
    );
    expect(mocks.query.refetch).toHaveBeenCalledOnce();
  });
});
