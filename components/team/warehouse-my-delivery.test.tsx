import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TeamMyWarehouseOrders } from "./warehouse-my-orders";

const { request, showToast } = vi.hoisted(() => ({ request: vi.fn(), showToast: vi.fn() }));
vi.mock("@/lib/api/custom-instance", () => ({ customInstance: request }));
vi.mock("@/components/ui/use-toast", () => ({ toast: showToast }));

const order = {
    id: "order-1",
    code: "ORD-001",
    customerName: "Khách An",
    teamId: "team-1",
    batchId: "batch-1",
    phase: "AT_VOLUNTEER",
    paymentMethod: "VIETQR",
    paymentStatus: "PENDING",
    deliveryStatus: "READY",
    deliveryAttempts: 2,
    volunteerId: "staff-1",
    volunteerName: "Minh An",
    volunteerHandedOverAt: "2026-12-06T02:00:00Z",
    canDeliver: true,
    canReportDeliveryFailure: true,
    canRetryDelivery: false,
    canConfirmPayment: true,
    items: [{ variantId: "item-1", name: "Bánh mì", sku: null, quantity: 2, teamSupply: 2, volunteerHeld: 2 }],
};

const clients: QueryClient[] = [];
let current: typeof order & {
    deliveryFailedReason?: string;
    canRecordDeliveryBeforeHandover?: boolean;
    deliveryHandoverPending?: boolean;
};
let deliveryError: unknown;
let canEditPayment: boolean;
let balance: number;

function renderOrders() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    clients.push(client);
    return render(<QueryClientProvider client={client}><TeamMyWarehouseOrders /></QueryClientProvider>);
}

async function openOrderAction(name: string) {
    const trigger = await screen.findByRole("button", { name: "Thao tác khác cho đơn ORD-001" });
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    const menu = within(await screen.findByRole("menu"));
    fireEvent.click(menu.getByRole("menuitem", { name }));
}

beforeEach(() => {
    current = { ...order };
    deliveryError = undefined;
    canEditPayment = true;
    balance = 2;
    showToast.mockClear();
    request.mockReset().mockImplementation(async ({ url, method, data }) => {
        if (url.endsWith("/access")) return { teams: [{ id: "team-1", name: "Đội A", canManage: false }] };
        if (url.endsWith("/mine")) return { data: [current], total: 1, totalAmountVnd: 90000 };
        if (url.endsWith("/volunteer-holdings")) return {
            items: balance ? [{
                key: "item-1", variantId: "item-1", name: "Bánh mì", balance,
                pendingOrders: balance < 0 ? [{ code: "ORD-001", quantity: -balance }] : [],
            }] : [],
            heldQuantity: Math.max(balance, 0), deficitQuantity: Math.max(-balance, 0),
        };
        if (url.endsWith("/payment-method")) {
            if (method === "PATCH") current = { ...current, paymentMethod: data.payment_method };
            return { payment_method: current.paymentMethod, can_edit: canEditPayment };
        }
        if (url.endsWith("/delivery-history")) return {
            data: [{ id: "event-1", kind: "FAILED", reason: "Khách đã hẹn lần trước", createdAt: "2026-12-06T03:00:00Z", actorName: "Minh An" }],
        };
        if (url.endsWith("/delivery-failed")) {
            if (deliveryError) throw deliveryError;
            current = {
                ...current, deliveryStatus: "FAILED", deliveryFailedReason: data.reason,
                deliveryAttempts: current.deliveryAttempts + 1, canReportDeliveryFailure: false,
                canDeliver: false, canRecordDeliveryBeforeHandover: false, canRetryDelivery: true,
            };
            return { ok: true };
        }
        if (url.endsWith("/retry-delivery")) {
            current = { ...current, deliveryStatus: "READY", canReportDeliveryFailure: true, canDeliver: true, canRetryDelivery: false };
            return { ok: true };
        }
        if (url.endsWith("/delivered")) {
            balance -= current.items.reduce((total, item) => total + item.quantity, 0);
            current = {
                ...current, phase: "DELIVERED", deliveryStatus: "DELIVERED", canRecordDeliveryBeforeHandover: false,
                deliveryHandoverPending: Boolean(data.allowUnrecordedHandover), canDeliver: false, canReportDeliveryFailure: false,
            };
            return { ok: true };
        }
        if (url.endsWith("/confirm-payment")) {
            current = { ...current, paymentStatus: "SUCCESS", canConfirmPayment: false };
            return { ok: true };
        }
        throw new Error(`Unexpected request: ${url}`);
    });
});

afterEach(() => {
    cleanup();
    clients.splice(0).forEach(client => client.clear());
});

describe("TNV warehouse delivery", () => {
    it("offers a visible detail action and prioritizes delivery on a ready order", async () => {
        renderOrders();
        const detailButton = await screen.findByRole("button", { name: "Xem chi tiết đơn ORD-001" });
        expect(detailButton).toBeVisible();
        expect(detailButton).toHaveTextContent("Chi tiết");
        expect(screen.getByRole("button", { name: "Xác nhận giao đơn ORD-001" })).toBeEnabled();
        expect(screen.getByRole("button", { name: "Thao tác khác cho đơn ORD-001" })).toBeEnabled();
        expect(screen.getByRole("button", { name: "QR của đơn ORD-001" })).toBeEnabled();
        expect(screen.queryByRole("button", { name: "Xác nhận tiền đơn ORD-001" })).not.toBeInTheDocument();

        fireEvent.click(detailButton);
        const detail = within(screen.getByRole("dialog", { name: "ORD-001" }));
        expect(detail.getByText("Sẵn sàng giao")).toBeVisible();
        expect(detail.getByText("Bánh mì")).toBeVisible();
    });

    it("shows handover progress when the account has no delivery action", async () => {
        balance = 5;
        current = {
            ...current, phase: "AT_CENTRAL", deliveryStatus: "WAITING_HANDOVER",
            canDeliver: false, canReportDeliveryFailure: false,
        };
        renderOrders();
        expect(await screen.findByText("Chờ trưởng nhóm bàn giao")).toBeVisible();
        expect(screen.getByText("Chờ thanh toán", { selector: "span" })).toBeVisible();
        expect(screen.queryByRole("button", { name: /Xác nhận giao đơn ORD-001|Báo giao thất bại|Giao lại/ })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Xem chi tiết đơn ORD-001" }));
        expect(within(screen.getByRole("dialog", { name: "ORD-001" })).getByText("Nhận đủ hàng từ trưởng nhóm trước khi giao cho khách.")).toBeVisible();
    });

    it("records an assigned order before its batch reaches the team and refreshes the signed balance", async () => {
        balance = 0;
        current = {
            ...current, batchId: "batch-1", phase: "AT_CENTRAL", deliveryStatus: "WAITING_HANDOVER",
            canDeliver: false, canRecordDeliveryBeforeHandover: true, canReportDeliveryFailure: true,
        };
        renderOrders();
        expect(await screen.findByText("Thiếu 2 món")).toBeVisible();
        fireEvent.click(screen.getByRole("button", { name: "Xác nhận giao đơn ORD-001" }));
        const delivery = within(screen.getByRole("dialog", { name: "Xác nhận đã giao khách" }));
        expect(delivery.getByText(/số dư có thể âm/i)).toBeVisible();
        expect(request.mock.calls.some(([config]) => config.method === "POST")).toBe(false);

        fireEvent.click(delivery.getByRole("button", { name: "Xác nhận đã giao" }));
        expect(await screen.findByText("Đã giao khách")).toBeVisible();
        expect(request).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/orders/order-1/delivered", method: "POST", params: { teamId: "team-1" },
            data: { expectedDeliveryAttempts: 2, allowUnrecordedHandover: true },
        }));
        const holdings = within(screen.getByRole("region", { name: "Hàng tôi đang giữ" }));
        expect(await holdings.findByText("Chờ đối soát 2 món")).toBeVisible();
        expect(screen.getByText("Đã tính vào số dư hàng")).toBeVisible();
        expect(screen.queryByText("Đã bàn giao cho TNV")).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Xem chi tiết đơn ORD-001" }));
        const detail = within(screen.getByRole("dialog", { name: "ORD-001" }));
        expect(detail.getByText("Đã giao khách")).toBeVisible();
        expect(detail.getByText("Đã tính vào số dư hàng")).toBeVisible();
    });

    it("can use stock from another batch to deliver an assigned unbatched order", async () => {
        balance = 5;
        current = {
            ...current, batchId: "", phase: "NOT_BATCHED", deliveryStatus: "WAITING_HANDOVER",
            canDeliver: false, canRecordDeliveryBeforeHandover: true, canReportDeliveryFailure: false,
            items: [{ ...order.items[0], quantity: 3, teamSupply: 0, volunteerHeld: 0 }],
        };
        renderOrders();
        fireEvent.click(await screen.findByRole("button", { name: "Cần giao" }));
        expect(await screen.findByText("Đủ món đang giữ")).toBeVisible();
        fireEvent.click(screen.getByRole("button", { name: "Xác nhận giao đơn ORD-001" }));
        const delivery = within(screen.getByRole("dialog", { name: "Xác nhận đã giao khách" }));
        expect(delivery.getByText(/trừ các món của đơn khỏi hàng bạn đang giữ/i)).toBeVisible();
        fireEvent.click(delivery.getByRole("button", { name: "Xác nhận đã giao" }));
        const holdings = within(screen.getByRole("region", { name: "Hàng tôi đang giữ" }));
        expect(await holdings.findByText("2 món đang giữ")).toBeVisible();
    });

    it("lets an assigned TNV report a failed unbatched delivery without deducting stock", async () => {
        current = {
            ...current, batchId: "", phase: "NOT_BATCHED", deliveryStatus: "WAITING_HANDOVER",
            canDeliver: false, canRecordDeliveryBeforeHandover: true, canReportDeliveryFailure: true,
        };
        renderOrders();
        await openOrderAction("Báo giao thất bại");
        const report = within(screen.getByRole("dialog", { name: "Báo giao thất bại" }));
        fireEvent.change(report.getByRole("textbox", { name: "Lý do giao thất bại" }), { target: { value: "Khách hẹn lại" } });
        fireEvent.click(report.getByRole("button", { name: "Xác nhận giao thất bại" }));
        expect(await screen.findByText("Giao thất bại")).toBeVisible();
        expect(within(screen.getByRole("region", { name: "Hàng tôi đang giữ" })).getByText("2 món đang giữ")).toBeVisible();
    });

    it("shows a shortage from the current balance even when the original handover covered the order", async () => {
        balance = 1;
        renderOrders();
        expect(await screen.findByText("Thiếu 1 món")).toBeVisible();
        expect(screen.queryByText("Sẵn sàng giao")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Xác nhận giao đơn ORD-001" })).toBeEnabled();
        fireEvent.click(screen.getByRole("button", { name: "Xem chi tiết đơn ORD-001" }));
        const detail = within(screen.getByRole("dialog", { name: "ORD-001" }));
        expect(detail.getByText("Bánh mì · thiếu 1")).toBeVisible();
    });

    it("shows that an old item without a stable variant cannot be checked against holdings", async () => {
        current = { ...current, items: [{ ...order.items[0], variantId: "combo:old" }] };
        renderOrders();
        expect(await screen.findByText("Chưa đối chiếu được hàng")).toBeVisible();
        expect(screen.queryByText("Sẵn sàng giao")).not.toBeInTheDocument();
    });

    it("shows a success toast once after confirming receipt of payment", async () => {
        renderOrders();
        await openOrderAction("Xác nhận thanh toán");
        const payment = within(screen.getByRole("dialog", { name: "Xác nhận thanh toán" }));
        expect(request.mock.calls.some(([config]) => config.method === "POST")).toBe(false);
        expect(showToast).not.toHaveBeenCalled();
        fireEvent.click(payment.getByRole("button", { name: "Xác nhận đã thanh toán" }));

        await waitFor(() => expect(showToast).toHaveBeenCalledWith(expect.objectContaining({
            variant: "success", title: "Đã xác nhận thanh toán", description: "Đơn ORD-001",
        })));
        expect(showToast).toHaveBeenCalledTimes(1);
        expect(await screen.findByText("Đã thanh toán")).toBeVisible();
    });

    it("requires a reason, keeps it on an error, and retries delivery with the latest attempt", async () => {
        deliveryError = new Error("Offline");
        renderOrders();
        await openOrderAction("Báo giao thất bại");
        const report = within(screen.getByRole("dialog", { name: "Báo giao thất bại" }));
        expect(request.mock.calls.some(([config]) => config.method === "POST")).toBe(false);
        const confirm = report.getByRole("button", { name: "Xác nhận giao thất bại" });
        expect(confirm).toBeDisabled();
        const reason = report.getByRole("textbox", { name: "Lý do giao thất bại" });
        fireEvent.change(reason, { target: { value: "  Khách hẹn giao lại ngày mai  " } });
        fireEvent.click(confirm);
        expect(await report.findByRole("alert")).toHaveTextContent("Chưa lưu được thay đổi");
        expect(reason).toHaveValue("  Khách hẹn giao lại ngày mai  ");
        expect(showToast).not.toHaveBeenCalledWith(expect.objectContaining({ variant: "success" }));

        deliveryError = undefined;
        fireEvent.click(confirm);
        expect(await screen.findByText("Giao thất bại")).toBeVisible();
        expect(screen.getByText("Khách hẹn giao lại ngày mai")).toBeVisible();
        expect(screen.queryByRole("button", { name: "Xác nhận giao đơn ORD-001" })).not.toBeInTheDocument();
        expect(request).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/orders/order-1/delivery-failed", method: "POST", params: { teamId: "team-1" },
            data: { reason: "Khách hẹn giao lại ngày mai", expectedDeliveryAttempts: 2 },
        }));
        expect(showToast).toHaveBeenCalledWith(expect.objectContaining({
            variant: "success", title: "Đã ghi nhận giao thất bại", description: "Đơn ORD-001",
        }));

        fireEvent.click(screen.getByRole("button", { name: "Giao lại ORD-001" }));
        fireEvent.click(within(screen.getByRole("dialog", { name: "Giao lại" })).getByRole("button", { name: "Xác nhận giao lại" }));
        expect(await screen.findByRole("button", { name: "Xác nhận giao đơn ORD-001" })).toBeEnabled();
        expect(request).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/orders/order-1/retry-delivery", method: "POST", params: { teamId: "team-1" },
            data: { expectedDeliveryAttempts: 3 },
        }));
        expect(showToast).toHaveBeenCalledWith(expect.objectContaining({
            variant: "success", title: "Đơn đã sẵn sàng giao lại", description: "Đơn ORD-001",
        }));
        expect(request.mock.calls.some(([config]) => config.url.endsWith("/confirm-payment"))).toBe(false);
    });

    it("refreshes the list after a stale report and keeps the unsaved reason visible", async () => {
        deliveryError = { isAxiosError: true, response: { status: 409, data: { message: "Lần giao đã thay đổi" } } };
        renderOrders();
        await openOrderAction("Báo giao thất bại");
        const report = within(screen.getByRole("dialog", { name: "Báo giao thất bại" }));
        const reason = report.getByRole("textbox", { name: "Lý do giao thất bại" });
        fireEvent.change(reason, { target: { value: "Khách hẹn lại" } });
        fireEvent.click(report.getByRole("button", { name: "Xác nhận giao thất bại" }));
        await waitFor(() => expect(request.mock.calls.filter(([config]) => config.url.endsWith("/mine"))).toHaveLength(2));
        expect(reason).toHaveValue("Khách hẹn lại");
        expect(report.getByRole("button", { name: "Xác nhận giao thất bại" })).toBeDisabled();
        expect(report.getByRole("alert")).toHaveTextContent(/kiểm tra lại đơn/i);
    });

    it("offers an explicit change from transfer to payment on receipt before confirming delivery", async () => {
        renderOrders();
        fireEvent.click(await screen.findByRole("button", { name: "Xác nhận giao đơn ORD-001" }));
        const delivery = within(screen.getByRole("dialog", { name: "Xác nhận đã giao khách" }));
        expect(delivery.getByText(/kiểm tra giao dịch hoặc thu tiền khi khách nhận/i)).toBeVisible();
        fireEvent.click(await delivery.findByRole("button", { name: "Đổi sang thanh toán khi nhận hàng" }));
        expect(screen.getAllByRole("dialog")).toHaveLength(1);
        expect(request.mock.calls.some(([config]) => config.method === "PATCH")).toBe(false);
        fireEvent.click(delivery.getByRole("button", { name: "Xác nhận cập nhật" }));
        await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/orders/ORD-001/payment-method", method: "PATCH",
            data: { payment_method: "CASH", expected_payment_method: "VIETQR" },
        })));
        expect(request.mock.calls.some(([config]) => config.method === "POST")).toBe(false);
        fireEvent.click(await delivery.findByRole("button", { name: "Xác nhận đã giao" }));
        expect(await screen.findByRole("button", { name: "Xác nhận tiền đơn ORD-001" })).toBeEnabled();
        expect(request).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/orders/order-1/delivered", method: "POST", params: { teamId: "team-1" },
            data: { expectedDeliveryAttempts: 2 },
        }));
        expect(showToast).toHaveBeenCalledWith(expect.objectContaining({
            variant: "success", title: "Đã giao khách thành công", description: "Đơn ORD-001",
        }));
        expect(request.mock.calls.some(([config]) => config.url.endsWith("/confirm-payment"))).toBe(false);
    });

    it("shows the unpaid transfer reminder and still lets an assignee without edit permission deliver", async () => {
        canEditPayment = false;
        renderOrders();
        fireEvent.click(await screen.findByRole("button", { name: "Xác nhận giao đơn ORD-001" }));
        const delivery = within(screen.getByRole("dialog", { name: "Xác nhận đã giao khách" }));
        expect(delivery.getByText(/kiểm tra giao dịch hoặc thu tiền khi khách nhận/i)).toBeVisible();
        await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/orders/ORD-001/payment-method", method: "GET",
        })));
        expect(delivery.queryByRole("button", { name: "Đổi sang thanh toán khi nhận hàng" })).not.toBeInTheDocument();
        expect(delivery.getByRole("button", { name: "Xác nhận đã giao" })).toBeEnabled();
    });

    it("keeps the history accessible after a failed order becomes ready again", async () => {
        renderOrders();
        fireEvent.click(await screen.findByRole("button", { name: "Xem chi tiết đơn ORD-001" }));
        const detail = within(screen.getByRole("dialog", { name: "ORD-001" }));
        expect(detail.getByText("Sẵn sàng giao")).toBeVisible();
        const history = within(detail.getByRole("region", { name: "Lịch sử giao khách" }));
        expect(await history.findByText("Khách đã hẹn lần trước")).toBeVisible();
        expect(history.getByText(/Minh An/)).toBeVisible();
        expect(request).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/orders/order-1/delivery-history", params: { teamId: "team-1" },
        }));
    });
});
