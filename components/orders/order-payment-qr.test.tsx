import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OrderPaymentQr } from "./order-payment-qr";

const io = vi.hoisted(() => ({ intent: vi.fn(), png: vi.fn() }));
vi.mock("@/lib/api/custom-instance", () => ({ customInstance: io.intent, default: io.intent }));
vi.mock("@/src/lib/public-sales", () => ({ fetchPublicSaleQr: io.png }));

const payment = {
  order_code: "OIY-0248", payment_method: "CASH", payment_status: "PENDING",
  order_status: "CREATED", amount_vnd: 85000, transfer_content: "OIY0248 SERVER",
  bank: { bank_code: "MB", account_no: "0123456789", account_name: "QUY CHIEN DICH" },
};
const reminder = "Nếu đã thu tiền mặt của khách, TNV vui lòng chuyển lại vào quỹ theo QR này. Nếu khách đã chuyển thẳng vào quỹ hoặc bạn đã chuyển lại rồi, không chuyển thêm.";
const createUrl = vi.fn();
const revokeUrl = vi.fn();

function setup(props: Partial<React.ComponentProps<typeof OrderPaymentQr>> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const content = (next: Partial<React.ComponentProps<typeof OrderPaymentQr>> = {}) => <QueryClientProvider client={client}><OrderPaymentQr code="OIY-0248" method="VIETQR" paymentStatus="PENDING" orderStatus="CREATED" {...props} {...next} /></QueryClientProvider>;
  const view = render(content());
  return { ...view, rerenderQr: (next: Partial<React.ComponentProps<typeof OrderPaymentQr>>) => view.rerender(content(next)) };
}

async function openQr() {
  fireEvent.click(screen.getByRole("button", { name: "QR của đơn" }));
  return within(screen.getByRole("dialog"));
}

beforeEach(() => {
  io.intent.mockReset().mockResolvedValue(payment);
  io.png.mockReset().mockResolvedValue(new Blob(["qr-png"], { type: "image/png" }));
  createUrl.mockReset().mockReturnValue("blob:server-qr");
  revokeUrl.mockReset();
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: createUrl });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: revokeUrl });
});

describe("internal order payment QR", () => {
  it("opens compact list QR without activating its containing order row", () => {
    const rowClick = vi.fn();
    render(<div onClick={rowClick}><OrderPaymentQr code="OIY-0248" compact method="CASH" /></div>);
    fireEvent.click(screen.getByRole("button", { name: "QR của đơn OIY-0248" }));
    expect(screen.getByRole("dialog", { name: "Mã QR đơn OIY-0248" })).toBeVisible();
    expect(rowClick).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("dialog"));
    expect(rowClick).not.toHaveBeenCalled();
  });

  it("refreshes the open intent when its payment label changes", async () => {
    io.intent.mockResolvedValueOnce({ ...payment, payment_method: "VIETQR", payment_status: "SUCCESS" });
    const view = setup({ method: "VIETQR", paymentStatus: "SUCCESS" });
    const dialog = await openQr();
    await dialog.findByRole("img", { name: /QR/ });
    expect(dialog.queryByText(reminder)).not.toBeInTheDocument();
    io.intent.mockResolvedValue({ ...payment, payment_status: "SUCCESS" });
    view.rerenderQr({ method: "CASH" });
    expect(await dialog.findByText(reminder)).toBeVisible();
    expect(io.intent).toHaveBeenCalledTimes(2);
  });

  it("renders closed without a QueryClient and makes no payment requests", () => {
    render(<OrderPaymentQr code="OIY-0248" method="CASH" paymentStatus="SUCCESS" orderStatus="FULFILLED" />);
    expect(screen.getByRole("button", { name: "QR của đơn" })).toBeEnabled();
    expect(io.intent).not.toHaveBeenCalled();
    expect(io.png).not.toHaveBeenCalled();
  });

  it("opens a server-backed QR with authoritative amount, memo, account and cash instructions", async () => {
    setup();
    const dialog = await openQr();
    expect(await dialog.findByRole("img", { name: /QR.*OIY-0248/ })).toHaveAttribute("src", "blob:server-qr");
    expect(dialog.getByText(/85\.000/)).toBeVisible();
    expect(dialog.getByText(payment.transfer_content)).toBeVisible();
    expect(dialog.getByText(payment.bank.account_no)).toBeVisible();
    expect(dialog.getByText(payment.bank.account_name)).toBeVisible();
    expect(dialog.getByText("Thanh toán khi nhận hàng")).toBeVisible();
    expect(dialog.getByText(reminder)).toBeVisible();
    expect(io.intent).toHaveBeenCalledWith(expect.objectContaining({ url: "/api/orders/OIY-0248/payment-intent", method: "GET" }));
    expect(io.png).toHaveBeenCalledWith("OIY-0248");
    expect(io.intent.mock.calls.every(([config]) => config.method === "GET")).toBe(true);
  });

  it("keeps the cash label and QR after delivery and payment confirmation", async () => {
    io.intent.mockResolvedValue({ ...payment, payment_status: "SUCCESS", order_status: "FULFILLED" });
    setup({ method: "CASH", paymentStatus: "SUCCESS", orderStatus: "FULFILLED" });
    const dialog = await openQr();
    expect(await dialog.findByRole("img", { name: /QR.*OIY-0248/ })).toBeVisible();
    expect(dialog.getByText(reminder)).toBeVisible();
    expect(dialog.getByRole("button", { name: "Tải QR" })).toBeEnabled();
    expect(dialog.queryByRole("button", { name: /Xác nhận|Đã thu|Đã nộp/ })).not.toBeInTheDocument();
  });

  it("warns against transferring again for a paid transfer order", async () => {
    io.intent.mockResolvedValue({ ...payment, payment_method: "VIETQR", payment_status: "SUCCESS" });
    setup({ method: "VIETQR", paymentStatus: "SUCCESS" });
    const dialog = await openQr();
    await dialog.findByRole("img", { name: /QR/ });
    expect(dialog.getByText(/đã thanh toán.*không chuyển thêm/i)).toBeVisible();
    expect(dialog.queryByText(reminder)).not.toBeInTheDocument();
  });

  it.each([
    { order_status: "CANCELLED", payment_status: "PENDING" },
    { order_status: "CREATED", payment_status: "REFUNDED" },
    { order_status: "CREATED", payment_status: "FAILED" },
  ])("does not fetch a payable PNG for server state %j", async (status) => {
    io.intent.mockResolvedValue({ ...payment, ...status });
    setup();
    const dialog = await openQr();
    expect(await dialog.findByRole("alert")).toHaveTextContent(/không.*QR/i);
    expect(dialog.queryByRole("img")).not.toBeInTheDocument();
    expect(dialog.queryByRole("button", { name: "Tải QR" })).not.toBeInTheDocument();
    expect(io.png).not.toHaveBeenCalled();
  });

  it("retries a QR download failure using fresh authoritative intent", async () => {
    io.png.mockRejectedValueOnce(new Error("QR unavailable"));
    setup();
    const dialog = await openQr();
    expect(await dialog.findByRole("alert")).toHaveTextContent(/QR/);
    io.intent.mockResolvedValue({ ...payment, amount_vnd: 125000, transfer_content: "UPDATED SERVER MEMO" });
    fireEvent.click(dialog.getByRole("button", { name: "Thử lại" }));
    expect(await dialog.findByRole("img", { name: /QR/ })).toBeVisible();
    expect(dialog.getByText(/125\.000/)).toBeVisible();
    expect(dialog.getByText("UPDATED SERVER MEMO")).toBeVisible();
    expect(io.intent).toHaveBeenCalledTimes(2);
    expect(io.png).toHaveBeenCalledTimes(2);
  });

  it.each([
    { order_code: "OTHER-ORDER" },
    { amount_vnd: Number.NaN },
    { payment_status: undefined },
    { transfer_content: "" },
  ])("does not create a payable QR from invalid or incomplete intent %j", async (invalid) => {
    io.intent.mockResolvedValue({ ...payment, ...invalid });
    setup();
    const dialog = await openQr();
    expect(await dialog.findByRole("alert")).toBeVisible();
    expect(dialog.queryByRole("img")).not.toBeInTheDocument();
    expect(io.png).not.toHaveBeenCalled();
  });

  it("rechecks server state after close and never reuses a cancelled order's old QR", async () => {
    setup();
    const dialog = await openQr();
    await dialog.findByRole("img", { name: /QR/ });
    fireEvent.click(dialog.getByRole("button", { name: "Đóng" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(revokeUrl).toHaveBeenCalledWith("blob:server-qr");
    io.intent.mockResolvedValue({ ...payment, order_status: "CANCELLED" });
    const reopened = await openQr();
    expect(await reopened.findByRole("alert")).toHaveTextContent(/không.*QR/i);
    expect(reopened.queryByRole("img")).not.toBeInTheDocument();
    expect(io.intent).toHaveBeenCalledTimes(2);
    expect(io.png).toHaveBeenCalledTimes(1);
  });

  it.each([
    { paymentStatus: "REFUNDED" },
    { paymentStatus: "FAILED" },
    { orderStatus: "CANCELLED" },
  ])("immediately removes a displayed QR and reminder when parent state becomes %j", async (status) => {
    const view = setup({ method: "CASH" });
    const dialog = await openQr();
    await dialog.findByRole("img", { name: /QR/ });
    view.rerenderQr(status);
    expect(dialog.queryByRole("img")).not.toBeInTheDocument();
    expect(dialog.queryByRole("button", { name: "Tải QR" })).not.toBeInTheDocument();
    expect(dialog.queryByText(reminder)).not.toBeInTheDocument();
    expect(dialog.getByRole("alert")).toHaveTextContent(/không.*QR/i);
  });

  it("does not load a QR or request a remittance for an already-refunded parent order", async () => {
    setup({ method: "CASH", paymentStatus: "REFUNDED" });
    const dialog = await openQr();
    expect(await dialog.findByRole("alert")).toHaveTextContent(/không.*QR/i);
    expect(io.png).not.toHaveBeenCalled();
    expect(dialog.queryByText(reminder)).not.toBeInTheDocument();
  });

  it("ignores a PNG that completes after the dialog was closed", async () => {
    let resolvePng!: (value: Blob) => void;
    io.png.mockReturnValueOnce(new Promise<Blob>((resolve) => { resolvePng = resolve; }));
    setup();
    const dialog = await openQr();
    await waitFor(() => expect(io.png).toHaveBeenCalledOnce());
    fireEvent.click(dialog.getByRole("button", { name: "Đóng" }));
    await act(async () => resolvePng(new Blob(["late-png"], { type: "image/png" })));
    expect(createUrl).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("downloads the displayed PNG with an order filename without any payment writes", async () => {
    const download = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    setup();
    const dialog = await openQr();
    await dialog.findByRole("img", { name: /QR/ });
    fireEvent.click(dialog.getByRole("button", { name: "Tải QR" }));
    expect(download).toHaveBeenCalledOnce();
    const link = download.mock.instances[0] as HTMLAnchorElement;
    expect(link.download).toBe("QR-OIY-0248.png");
    expect(link.href).toBe("blob:server-qr");
    expect(createUrl).toHaveBeenCalledWith(await io.png.mock.results[0].value);
    expect(io.intent).toHaveBeenCalledOnce();
    expect(io.intent.mock.calls[0][0].method).toBe("GET");
  });
});
