import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QuickOrderForm } from "./quick-order-form";
import {
  checkoutAttemptKey,
  checkoutReceiptKey,
  type CartItem,
} from "@/src/lib/quick-order";
import type {
  PublicTeam,
} from "@/src/lib/hooks/useQuickOrder";

const mocks = vi.hoisted(() => ({
  checkout: vi.fn(),
  members: vi.fn(),
  toast: vi.fn(),
  teams: [] as PublicTeam[],
  teamError: null as unknown,
  teamsLoading: false,
  teamsFetching: false,
  refetchTeams: vi.fn(),
  pending: false,
}));
vi.mock("@/components/ui/use-toast", () => ({ toast: mocks.toast }));
vi.mock("@/src/lib/hooks/useQuickOrder", () => ({
  useQuickOrderTeams: () => ({
    teams: mocks.teams,
    isLoading: mocks.teamsLoading,
    error: mocks.teamError,
    refetch: mocks.refetchTeams,
    isFetching: mocks.teamsFetching,
  }),
  useQuickOrderTeamMembers: mocks.members,
  useQuickOrderCheckout: () => ({
    checkout: mocks.checkout,
    isPending: mocks.pending,
  }),
}));

const items: CartItem[] = [
  {
    type: "PRODUCT",
    variant_id: "v-1",
    quantity: 2,
    price_version: 1,
    clientPriceVnd: 25000,
    productName: "Áo – Nhỏ",
  },
];
const createdOrder = {
  code: "IT-001",
  payment_method: "CASH",
  fulfillment_type: "PICKUP_SCHOOL",
  items: [],
  grand_total_vnd: 50000,
};
const chooseTeam = (value = "team-1") =>
  fireEvent.change(screen.getByLabelText("Đội phụ trách *"), {
    target: { value },
  });
const chooseDelivery = () =>
  fireEvent.change(screen.getByLabelText("Cách nhận hàng"), {
    target: { value: "DELIVERY" },
  });
const fillRecipient = () => {
  fireEvent.change(screen.getByLabelText("Họ và tên *"), {
    target: { value: "  Minh An  " },
  });
  fireEvent.change(screen.getByLabelText("Số điện thoại *"), {
    target: { value: "0901234567" },
  });
  fireEvent.change(screen.getByLabelText("Địa chỉ giao hàng *"), {
    target: { value: "  12 Nguyễn Văn Linh  " },
  });
};
const submit = () =>
  fireEvent.click(screen.getByRole("button", { name: "Tạo đơn hàng" }));

beforeEach(() => {
  sessionStorage.clear();
  mocks.checkout.mockReset();
  mocks.members.mockReset();
  mocks.toast.mockReset();
  mocks.refetchTeams.mockReset();
  mocks.teams = [
    { id: "team-1", code: "IT", name: "Đội IT" },
    { id: "team-2", code: "KT", name: "Đội Kỹ thuật" },
  ];
  mocks.teamError = null;
  mocks.teamsLoading = false;
  mocks.teamsFetching = false;
  mocks.pending = false;
  mocks.checkout.mockResolvedValue({
    order: createdOrder,
    shipperAssignmentFailed: false,
  });
});

describe("quick order form", () => {
  it("offers payment on receipt with either channel while preserving the legacy CASH payload", async () => {
    render(<QuickOrderForm items={items} />);
    expect(screen.getByRole("option", { name: "Thanh toán khi nhận hàng", exact: true })).toHaveValue("CASH");
    expect(screen.getByText(/tiền mặt hoặc chuyển khoản khi nhận hàng/i)).toBeVisible();
    chooseTeam();
    submit();
    await waitFor(() => expect(mocks.checkout).toHaveBeenCalled());
    expect(mocks.checkout.mock.calls[0][0].payload.payment_method).toBe("CASH");
  });

  it("creates pickup orders without requiring delivery details and uses the public team code", async () => {
    const onSuccess = vi.fn();
    render(<QuickOrderForm items={items} onSuccess={onSuccess} />);
    chooseTeam();
    submit();
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith("IT-001"));
    expect(mocks.members).not.toHaveBeenCalled();
    expect(mocks.checkout).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          team_ref_code: "IT",
          payment_method: "CASH",
          fulfillment_type: "PICKUP_SCHOOL",
        }),
      }),
    );
  });

  it("sends the API enum for bank transfer", async () => {
    render(<QuickOrderForm items={items} />);
    chooseTeam();
    fireEvent.change(screen.getByLabelText("Phương thức thanh toán"), {
      target: { value: "MANUAL_TRANSFER" },
    });
    expect(screen.getByText(/chuyển khoản trước khi nhận hàng/i)).toBeVisible();
    submit();
    await waitFor(() => expect(mocks.checkout).toHaveBeenCalled());
    expect(mocks.checkout.mock.calls[0][0].payload.payment_method).toBe(
      "MANUAL_TRANSFER",
    );
  });

  it("requires contact details when delivery is selected", async () => {
    render(<QuickOrderForm items={items} />);
    chooseTeam();
    chooseDelivery();
    submit();
    expect(
      await screen.findByText("Nhập số điện thoại để giao hàng."),
    ).toBeVisible();
    expect(screen.getByText("Nhập họ tên người nhận.")).toBeVisible();
    expect(screen.getByText("Nhập địa chỉ giao hàng.")).toBeVisible();
    expect(mocks.checkout).not.toHaveBeenCalled();
  });

  it("preserves the idempotency key when retrying an uncertain failure", async () => {
    mocks.checkout.mockRejectedValue(new Error("offline"));
    render(<QuickOrderForm items={items} />);
    chooseTeam();
    submit();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveFocus();
    submit();
    await waitFor(() => expect(mocks.checkout).toHaveBeenCalledTimes(2));
    expect(mocks.checkout.mock.calls[0][0].payload.idem_key).toBe(
      mocks.checkout.mock.calls[1][0].payload.idem_key,
    );
  });

  it("does not allow checkout with an empty cart", () => {
    render(<QuickOrderForm items={[]} />);
    chooseTeam();
    expect(screen.getByRole("button", { name: "Tạo đơn hàng" })).toBeDisabled();
    expect(mocks.checkout).not.toHaveBeenCalled();
  });

  it("clears the completed retry key even when saving a receipt fails", async () => {
    const original = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
      this: Storage,
      key,
      value,
    ) {
      if (key.startsWith("oiy_quick_order_receipt:"))
        throw new Error("quota exceeded");
      original.call(this, key, value);
    });
    const onSuccess = vi.fn();
    render(<QuickOrderForm items={items} onSuccess={onSuccess} />);
    chooseTeam();
    submit();
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith("IT-001"));
    expect(sessionStorage.getItem(checkoutAttemptKey)).toBeNull();
  });

  it("keeps the team picker and submit disabled until teams have loaded", () => {
    mocks.teamsLoading = true;
    render(<QuickOrderForm items={items} />);
    expect(screen.getByLabelText("Đội phụ trách *")).toBeDisabled();
    expect(screen.getByRole("option", { name: "Đang tải đội…" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Tạo đơn hàng" })).toBeDisabled();
  });

  it("shows a recoverable team error and retries only when requested", () => {
    mocks.teamError = new Error("offline");
    render(<QuickOrderForm items={items} />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Chưa tải được danh sách đội phụ trách.",
    );
    expect(screen.getByRole("button", { name: "Tạo đơn hàng" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(mocks.refetchTeams).toHaveBeenCalledOnce();
  });

  it("does not offer another team retry while the current retry is loading", () => {
    mocks.teamError = new Error("offline");
    mocks.teamsFetching = true;
    render(<QuickOrderForm items={items} />);
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeDisabled();
  });

  it("explains when there are no active teams instead of allowing an impossible checkout", () => {
    mocks.teams = [];
    render(<QuickOrderForm items={items} />);
    expect(
      screen.getByText("Chưa có đội nhận đơn. Vui lòng quay lại sau."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Tạo đơn hàng" })).toBeDisabled();
  });

  it("validates a missing team next to the team selector", async () => {
    render(<QuickOrderForm items={items} />);
    submit();
    expect(
      await screen.findByText("Vui lòng chọn đội phụ trách."),
    ).toBeVisible();
    expect(screen.getByLabelText("Đội phụ trách *")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(mocks.checkout).not.toHaveBeenCalled();
  });

  it.each(['DELIVERY', 'PICKUP_SCHOOL'])('does not request a precreation assignee for %s', async (fulfillment) => {
    render(<QuickOrderForm items={items} />);
    chooseTeam();
    if (fulfillment === 'DELIVERY') { chooseDelivery(); fillRecipient(); }
    expect(screen.queryByLabelText('Người giao hàng (tùy chọn)')).not.toBeInTheDocument();
    submit();
    await waitFor(() => expect(mocks.checkout).toHaveBeenCalledOnce());
    expect(Object.keys(mocks.checkout.mock.calls[0][0])).toEqual(['payload']);
    expect(mocks.members).not.toHaveBeenCalled();
  });

  it("sends trimmed delivery information without a client assignee", async () => {
    render(<QuickOrderForm items={items} />);
    chooseTeam();
    chooseDelivery();
    fillRecipient();
    fireEvent.change(screen.getByLabelText("Email (tùy chọn)"), {
      target: { value: "  an@example.com  " },
    });
    fireEvent.change(screen.getByLabelText("Ghi chú (tùy chọn)"), {
      target: { value: "  Gọi trước khi giao  " },
    });
    submit();
    await waitFor(() => expect(mocks.checkout).toHaveBeenCalled());
    expect(mocks.checkout.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        payload: expect.objectContaining({
          full_name: "Minh An",
          phone: "0901234567",
          address: "12 Nguyễn Văn Linh",
          email: "an@example.com",
          note: "Gọi trước khi giao",
          fulfillment_type: "DELIVERY",
        }),
      }),
    );
  });

  it("stores a confirmed checkout without a second client assignment or partial-assignment warning", async () => {
    mocks.checkout.mockResolvedValue({
      order: { ...createdOrder, fulfillment_type: "DELIVERY" },
      shipperAssignmentFailed: false,
    });
    const onSuccess = vi.fn();
    render(<QuickOrderForm items={items} onSuccess={onSuccess} />);
    chooseTeam();
    chooseDelivery();
    fillRecipient();
    submit();
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith("IT-001"));
    expect(mocks.toast).not.toHaveBeenCalledWith(expect.objectContaining({ variant: 'warning' }));
    expect(mocks.members).not.toHaveBeenCalled();
    expect(
      JSON.parse(
        sessionStorage.getItem(checkoutReceiptKey("IT-001")) ?? "null",
      ),
    ).toEqual(
      expect.objectContaining({
        shipperAssignmentFailed: false,
        order: expect.objectContaining({ code: "IT-001" }),
      }),
    );
    expect(mocks.checkout).toHaveBeenCalledOnce();
  });

  it("locks controls and reports pending state to the surrounding cart", () => {
    mocks.pending = true;
    const onSubmittingChange = vi.fn();
    render(
      <QuickOrderForm items={items} onSubmittingChange={onSubmittingChange} />,
    );
    expect(screen.getByRole("button", { name: /Đang tạo đơn/ })).toBeDisabled();
    expect(screen.getByLabelText("Họ và tên")).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Xóa thông tin đã nhập" }),
    ).toBeDisabled();
    expect(onSubmittingChange).toHaveBeenCalledWith(true);
  });

  it("confirms before resetting entered information and keeps the cart", async () => {
    mocks.checkout.mockRejectedValue(new Error("offline"));
    render(<QuickOrderForm items={items} />);
    chooseTeam();
    fireEvent.change(screen.getByLabelText("Họ và tên"), {
      target: { value: "Minh An" },
    });
    fireEvent.change(screen.getByLabelText("Ghi chú (tùy chọn)"), {
      target: { value: "Gọi trước" },
    });
    submit();
    await screen.findByRole("alert");
    fireEvent.click(
      screen.getByRole("button", { name: "Xóa thông tin đã nhập" }),
    );
    expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      "Xóa thông tin đã nhập?",
    );
    fireEvent.click(screen.getByRole("button", { name: "Giữ thông tin" }));
    expect(screen.getByLabelText("Họ và tên")).toHaveValue("Minh An");
    fireEvent.click(
      screen.getByRole("button", { name: "Xóa thông tin đã nhập" }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Xóa thông tin" }),
    );
    expect(screen.getByLabelText("Họ và tên")).toHaveValue("");
    expect(screen.getByLabelText("Ghi chú (tùy chọn)")).toHaveValue("");
    expect(screen.getByLabelText("Đội phụ trách *")).toHaveValue("");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByText(/50\.000/)).toBeVisible();
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Đã đặt lại thông tin" }),
    );
  });

  it("shows phone and email errors at their fields before submitting invalid contact details", async () => {
    render(<QuickOrderForm items={items} />);
    chooseTeam();
    fireEvent.change(screen.getByLabelText("Số điện thoại"), {
      target: { value: "abc" },
    });
    fireEvent.blur(screen.getByLabelText("Số điện thoại"));
    fireEvent.change(screen.getByLabelText("Email (tùy chọn)"), {
      target: { value: "invalid" },
    });
    fireEvent.blur(screen.getByLabelText("Email (tùy chọn)"));
    expect(await screen.findByText("Email không hợp lệ.")).toBeVisible();
    expect(
      screen.getByText("Nhập số điện thoại hợp lệ, từ 8 đến 15 ký tự số."),
    ).toBeVisible();
    submit();
    expect(mocks.checkout).not.toHaveBeenCalled();
  });

  it.each([
    ["PRICE_CHANGED", "Giá sản phẩm đã thay đổi."],
    ["OUT_OF_STOCK", "Một số sản phẩm không còn đủ hàng."],
  ])("offers a specific recovery for %s", async (errorCode, message) => {
    mocks.checkout.mockRejectedValue({
      isAxiosError: true,
      response: { data: { error_code: errorCode } },
    });
    render(<QuickOrderForm items={items} />);
    chooseTeam();
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
  });

  it("restores the same retry key after remounting following an uncertain response", async () => {
    mocks.checkout.mockRejectedValue(new Error("offline"));
    const first = render(<QuickOrderForm items={items} />);
    chooseTeam();
    submit();
    await screen.findByRole("alert");
    const initialKey = mocks.checkout.mock.calls[0][0].payload.idem_key;
    first.unmount();
    render(<QuickOrderForm items={items} />);
    chooseTeam();
    submit();
    await waitFor(() => expect(mocks.checkout).toHaveBeenCalledTimes(2));
    expect(mocks.checkout.mock.calls[1][0].payload.idem_key).toBe(initialKey);
  });

  it.each([
    "broken json",
    "{}",
    JSON.stringify({ fingerprint: "stored", payload: {} }),
  ])("can still submit with an invalid saved attempt: %s", async (raw) => {
    sessionStorage.setItem(checkoutAttemptKey, raw);
    const onSuccess = vi.fn();
    render(<QuickOrderForm items={items} onSuccess={onSuccess} />);
    chooseTeam();
    submit();
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith("IT-001"));
    expect(mocks.checkout.mock.calls[0][0].payload.idem_key).toEqual(
      expect.any(String),
    );
  });

  it("keeps retries safe in memory when browser storage is unavailable", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("disabled");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("disabled");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("disabled");
    });
    mocks.checkout
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({
        order: createdOrder,
        shipperAssignmentFailed: false,
      });
    const onSuccess = vi.fn();
    render(<QuickOrderForm items={items} onSuccess={onSuccess} />);
    chooseTeam();
    submit();
    await screen.findByRole("alert");
    submit();
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith("IT-001"));
    expect(mocks.checkout.mock.calls[1][0].payload.idem_key).toBe(
      mocks.checkout.mock.calls[0][0].payload.idem_key,
    );
  });
});
