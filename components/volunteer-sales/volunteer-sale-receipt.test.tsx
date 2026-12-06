import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { VolunteerSaleReceipt } from "./volunteer-sale-receipt";
import type {
  PublicSalePayment,
  PublicSaleReceipt,
} from "@/src/lib/public-sales";

vi.mock("@/src/lib/hooks/useStorefrontCatalog", () => ({
  useStorefrontCatalog: () => ({ products: [], combos: [], isLoading: false, isFetching: false, error: null }),
}));

const mocks = vi.hoisted(() => ({
  fetchQr: vi.fn(),
  copy: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("@/src/lib/public-sales", async (original) => ({
  ...(await original<object>()),
  fetchPublicSaleQr: mocks.fetchQr,
}));
const receipt: PublicSaleReceipt = {
  code: "XTN27-ABC123",
  customer_name: "Nguyễn Văn An",
  amount_vnd: 50000,
  items: [
    {
      title: "Túi vải gây quỹ",
      quantity: 2,
      unit_price_vnd: 25000,
      line_total_vnd: 50000,
    },
  ],
  seller: { name: "TNV A", team_name: "Đội A" },
};
const payment: PublicSalePayment = {
  order_code: receipt.code,
  amount_vnd: 50000,
  payment_status: "PENDING",
  transfer_content: "NguyenVanAn_GayquyXTN2027_XTN27-ABC123",
  bank: {
    bank_code: "970436",
    account_no: "123456789",
    account_name: "IT Youth",
  },
  is_public_sale: true,
  order_status: "CREATED",
};

beforeEach(() => {
  mocks.fetchQr
    .mockReset()
    .mockResolvedValue(new Blob(["qr"], { type: "image/png" }));
  mocks.copy.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: mocks.copy },
  });
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: vi.fn(() => "blob:qr-preview"),
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
  Object.defineProperty(navigator, "share", {
    configurable: true,
    value: undefined,
  });
  Object.defineProperty(navigator, "canShare", {
    configurable: true,
    value: undefined,
  });
});

const renderReceipt = (overrides: Partial<PublicSalePayment> = {}) =>
  render(
    <VolunteerSaleReceipt
      code={receipt.code}
      receipt={receipt}
      payment={{ ...payment, ...overrides }}
      isFetching={false}
      onRefresh={mocks.refresh}
    />,
  );

describe("volunteer sale QR receipt", () => {
  it("shows the exact server memo and pending status with a scannable image", async () => {
    renderReceipt();
    expect(
      await screen.findByRole("heading", { name: "QR đã sẵn sàng" }),
    ).toBeVisible();
    expect(screen.getByText("Chờ khách thanh toán")).toBeVisible();
    expect(screen.getByText(payment.transfer_content)).toBeVisible();
    expect(await screen.findByAltText(/Mã QR thanh toán/)).toHaveAttribute(
      "src",
      "blob:qr-preview",
    );
    expect(screen.getByText(receipt.customer_name)).toBeVisible();
  });

  it("separates bank payment details from the customer message and sending actions", async () => {
    renderReceipt();
    const paymentCard = screen.getByRole("region", { name: "QR thanh toán của đơn" });
    const sendingCard = screen.getByRole("region", { name: "Gửi khách ngay" });
    expect(within(paymentCard).getByText(payment.bank.account_name)).toBeVisible();
    expect(within(paymentCard).getByText(payment.bank.account_no)).toBeVisible();
    expect(within(sendingCard).getByText(payment.transfer_content)).toBeVisible();
    expect(within(sendingCard).getByText(/Bạn quét mã QR và kiểm tra/)).toBeVisible();
    await waitFor(() => expect(within(sendingCard).getByRole("button", { name: "Chia sẻ QR cho khách" })).toBeEnabled());
  });

  it("copies the same memo and a complete customer message without a volunteer secret", async () => {
    renderReceipt();
    fireEvent.click(
      screen.getByRole("button", { name: "Sao chép nội dung chuyển khoản" }),
    );
    await waitFor(() =>
      expect(mocks.copy).toHaveBeenCalledWith(payment.transfer_content),
    );
    fireEvent.click(screen.getByRole("button", { name: "Sao chép lời nhắn" }));
    await waitFor(() =>
      expect(mocks.copy).toHaveBeenLastCalledWith(
        expect.stringContaining(payment.transfer_content),
      ),
    );
    expect(mocks.copy.mock.calls.at(-1)?.[0]).toContain("50.000đ");
  });

  it("opens a screenshot-friendly QR view with the same payment details and closes with Escape", async () => {
    renderReceipt();
    await screen.findByAltText(/Mã QR thanh toán/);
    fireEvent.click(screen.getByRole("button", { name: "Xem QR lớn" }));
    const dialog = screen.getByRole("dialog", { name: "QR lớn để gửi khách" });
    const card = within(dialog).getByRole("region", { name: "Thẻ VietQR để chụp màn hình" });
    expect(within(card).getByAltText(`VietQR phóng lớn cho đơn ${receipt.code}`)).toHaveAttribute("src", "blob:qr-preview");
    expect(within(card).getByText(payment.transfer_content)).toBeVisible();
    expect(within(card).getByText(payment.bank.account_name)).toBeVisible();
    expect(within(card).getByText(payment.bank.account_no)).toBeVisible();
    expect(within(card).queryByRole("button")).not.toBeInTheDocument();
    expect(mocks.fetchQr).toHaveBeenCalledOnce();
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Xem QR lớn" })).toHaveFocus();
  });

  it("keeps the provider image type when downloading an SVG VietQR template", async () => {
    mocks.fetchQr.mockResolvedValueOnce(new Blob(["<svg></svg>"], { type: "image/svg+xml" }));
    const download = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    renderReceipt();
    await screen.findByAltText(/Mã QR thanh toán/);
    fireEvent.click(screen.getByRole("button", { name: "Tải ảnh QR" }));
    await waitFor(() => expect(download).toHaveBeenCalledOnce());
    expect(download.mock.instances[0]).toHaveAttribute("download", `QR-${receipt.code}.svg`);
  });

  it("lets the real VietQR template supply bank and amount while keeping the new memo in the capture card", async () => {
    const transferContent = "VanAn gayquyxtn27 A1B2C3";
    renderReceipt({ transfer_content: transferContent });
    await screen.findByAltText(/Mã QR thanh toán/);
    fireEvent.click(screen.getByRole("button", { name: "Xem QR lớn" }));
    const card = screen.getByRole("region", { name: "Thẻ VietQR để chụp màn hình" });
    expect(within(card).getByText(transferContent)).toBeVisible();
    expect(within(card).getByAltText(`VietQR phóng lớn cho đơn ${receipt.code}`)).toBeVisible();
    expect(within(card).queryByText(payment.bank.account_name)).not.toBeInTheDocument();
    expect(within(card).queryByText(payment.bank.account_no)).not.toBeInTheDocument();
    expect(within(card).queryByText(/50\.000/)).not.toBeInTheDocument();
  });

  it.each(["REFUNDED", "FAILED", "UNKNOWN"] as const)(
    "does not offer a payable QR when status is %s",
    (status) => {
      renderReceipt({ payment_status: status as PublicSalePayment["payment_status"] });
      expect(screen.queryByAltText(/Mã QR thanh toán/)).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Chia sẻ QR cho khách" }),
      ).not.toBeInTheDocument();
      expect(mocks.fetchQr).not.toHaveBeenCalled();
    },
  );

  it("lets a customer use the unpaid receipt QR for either payment-on-receipt channel", async () => {
    renderReceipt({ payment_method: "CASH", payment_status: "PENDING" });
    await screen.findByAltText(/Mã QR thanh toán/);
    expect(screen.getByRole("button", { name: "Chia sẻ QR cho khách" })).toBeEnabled();
    expect(screen.getByRole("heading", { name: "QR thanh toán của đơn" })).toBeVisible();
  });

  it.each(["PENDING", "SUCCESS"] as const)(
    "keeps a fulfilled cash order's QR accessible at %s and separates its volunteer reminder from the customer message",
    async (status) => {
      renderReceipt({ payment_method: "CASH", payment_status: status, order_status: "FULFILLED" });
      expect(await screen.findByAltText(/Mã QR thanh toán/)).toBeVisible();
      expect(screen.getByText("Thanh toán khi nhận hàng")).toBeVisible();
      expect(screen.getByText("Nếu đã thu tiền mặt của khách, TNV vui lòng chuyển lại vào quỹ theo QR này. Nếu khách đã chuyển thẳng vào quỹ hoặc bạn đã chuyển lại rồi, không chuyển thêm.")).toBeVisible();
      const customerMessage = screen.getByRole("region", { name: "Gửi khách ngay" });
      expect(screen.getByRole("heading", { name: "QR thanh toán của đơn" })).toBeVisible();
      if (status === "PENDING") {
        expect(within(customerMessage).getByText(/Thanh toán khi nhận hàng bằng tiền mặt hoặc chuyển khoản\./)).toBeVisible();
        expect(screen.getByRole("button", { name: "Chia sẻ QR cho khách" })).toBeEnabled();
      } else {
        expect(within(customerMessage).getByText(/Đơn đã thanh toán.*không cần chuyển khoản thêm/)).toBeVisible();
        expect(within(customerMessage).queryByText(/Thanh toán khi nhận hàng bằng tiền mặt/)).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Chia sẻ QR cho khách" })).not.toBeInTheDocument();
      }
      expect(within(customerMessage).queryByText(/Bạn quét mã QR/)).not.toBeInTheDocument();
      expect(within(customerMessage).queryByText(/chuyển lại vào quỹ/)).not.toBeInTheDocument();
      const download = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
      fireEvent.click(screen.getByRole("button", { name: "Tải ảnh QR" }));
      await waitFor(() => expect(download).toHaveBeenCalledOnce());
      expect(mocks.fetchQr).toHaveBeenCalledWith(receipt.code);
    },
  );

  it("preserves the existing QR after transfer confirmation and warns against paying again", async () => {
    const view = renderReceipt({ payment_method: "VIETQR" });
    await screen.findByAltText(/Mã QR thanh toán/);
    view.rerender(<VolunteerSaleReceipt code={receipt.code} receipt={receipt} payment={{ ...payment, payment_method: "VIETQR", payment_status: "SUCCESS", order_status: "FULFILLED" }} isFetching={false} onRefresh={mocks.refresh} />);
    expect(await screen.findByAltText(/Mã QR thanh toán/)).toBeVisible();
    expect(screen.getByText(/Đơn đã thanh toán.*không chuyển thêm/i)).toBeVisible();
    expect(screen.getByRole("button", { name: "Tải ảnh QR" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Chia sẻ QR cho khách" })).not.toBeInTheDocument();
    expect(mocks.fetchQr).toHaveBeenCalledOnce();
  });

  it("does not offer payment when an unpaid order has been cancelled", () => {
    renderReceipt({ order_status: "CANCELLED" });
    expect(screen.getAllByText("Đơn đã hủy")[0]).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Chia sẻ QR cho khách" }),
    ).not.toBeInTheDocument();
    expect(mocks.fetchQr).not.toHaveBeenCalled();
  });

  it("recognizes the real ORDER_CANCELLED API error instead of inviting payment retries", () => {
    render(
      <VolunteerSaleReceipt
        code={receipt.code}
        receipt={receipt}
        payment={payment}
        error={{
          isAxiosError: true,
          response: { status: 409, data: { error_code: "ORDER_CANCELLED" } },
        }}
        isFetching={false}
        onRefresh={mocks.refresh}
      />,
    );
    expect(
      screen.getByRole("heading", { name: "Đơn hàng đã được hủy" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Chia sẻ QR cho khách" }),
    ).not.toBeInTheDocument();
  });

  it("retries the existing QR when loading fails without creating another order", async () => {
    mocks.fetchQr.mockRejectedValueOnce(new Error("offline"));
    renderReceipt();
    fireEvent.click(await screen.findByRole("button", { name: "Tải lại QR" }));
    expect(await screen.findByAltText(/Mã QR thanh toán/)).toBeVisible();
    expect(mocks.fetchQr).toHaveBeenCalledTimes(2);
    expect(mocks.fetchQr).toHaveBeenLastCalledWith(receipt.code);
  });

  it("opens native sharing with an image and the exact memo", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: share,
    });
    Object.defineProperty(navigator, "canShare", {
      configurable: true,
      value: () => true,
    });
    renderReceipt();
    await screen.findByAltText(/Mã QR thanh toán/);
    fireEvent.click(screen.getByRole("button", { name: "Chia sẻ QR cho khách" }));
    await waitFor(() =>
      expect(share).toHaveBeenCalledWith(
        expect.objectContaining({
          files: [expect.any(File)],
          text: expect.stringContaining(payment.transfer_content),
        }),
      ),
    );
  });

  it("downloads the prepared QR if native sharing is blocked", async () => {
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: vi
        .fn()
        .mockRejectedValue(new DOMException("blocked", "NotAllowedError")),
    });
    Object.defineProperty(navigator, "canShare", {
      configurable: true,
      value: () => true,
    });
    const download = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    renderReceipt();
    await screen.findByAltText(/Mã QR thanh toán/);
    fireEvent.click(screen.getByRole("button", { name: "Chia sẻ QR cho khách" }));
    await waitFor(() => expect(download).toHaveBeenCalledOnce());
    expect(screen.getByRole("status")).toHaveTextContent(/Ảnh QR đã tải/);
  });

  it("saves the prepared image and copies the existing order code", async () => {
    const download = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    renderReceipt();
    await screen.findByAltText(/Mã QR thanh toán/);
    fireEvent.click(screen.getByRole("button", { name: "Tải ảnh QR" }));
    await waitFor(() => expect(download).toHaveBeenCalledOnce());
    expect(download.mock.instances[0]).toHaveAttribute("download", `QR-${receipt.code}.png`);
    fireEvent.click(screen.getByRole("button", { name: "Sao chép mã đơn" }));
    await waitFor(() => expect(mocks.copy).toHaveBeenCalledWith(receipt.code));
    expect(mocks.fetchQr).toHaveBeenCalledOnce();
  });

  it("keeps the memo selectable and explains the fallback when clipboard access fails", async () => {
    mocks.copy.mockRejectedValueOnce(new Error("clipboard blocked"));
    renderReceipt();
    fireEvent.click(screen.getByRole("button", { name: "Sao chép nội dung" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/nhấn giữ nội dung/);
    expect(screen.getByText(payment.transfer_content)).toBeVisible();
  });

  it("does not download an image when the volunteer cancels native sharing", async () => {
    const share = vi.fn().mockRejectedValue(new DOMException("cancelled", "AbortError"));
    const download = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    Object.defineProperty(navigator, "share", { configurable: true, value: share });
    Object.defineProperty(navigator, "canShare", { configurable: true, value: () => true });
    renderReceipt();
    await screen.findByAltText(/Mã QR thanh toán/);
    fireEvent.click(screen.getByRole("button", { name: "Chia sẻ QR cho khách" }));
    await waitFor(() => expect(share).toHaveBeenCalledOnce());
    expect(download).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Chia sẻ QR cho khách" })).toBeEnabled();
  });

  it("keeps the receipt but hides payment instructions when the live status is unavailable", () => {
    render(
      <VolunteerSaleReceipt
        code={receipt.code}
        receipt={receipt}
        isFetching={false}
        error={new Error("offline")}
        onRefresh={mocks.refresh}
      />,
    );
    expect(screen.getAllByText("Chưa cập nhật trạng thái")[0]).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Chia sẻ QR cho khách" }),
    ).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: /Cập nhật trạng thái/ }),
    );
    expect(mocks.refresh).toHaveBeenCalled();
  });
});
