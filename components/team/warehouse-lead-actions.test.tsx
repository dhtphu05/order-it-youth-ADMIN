import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WarehouseOrder } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { WarehouseLeadActions, type LeadAction } from "./warehouse-lead-actions";

const request = vi.hoisted(() => vi.fn());
vi.mock("@/src/lib/hooks/useWarehouseTeamFlow", () => ({ warehouseRequest: request }));
vi.mock("@/src/lib/hooks/useStorefrontCatalog", () => ({
    useStorefrontCatalog: () => ({
        products: [{ id: "product-tea", name: "Trà đào", imageUrl: "/tea.webp", variants: [{ id: "tea" }] }],
    }),
}));

const order: WarehouseOrder = {
    id: "order-1",
    code: "ORD-001",
    customerName: "Khách An",
    phase: "AT_LEADER",
    paymentStatus: "PENDING",
    volunteerId: null,
    volunteerName: null,
    suggestedVolunteerId: "staff-1",
    suggestedVolunteerName: "Minh An",
    batchId: "batch-1",
    items: [{ variantId: "tea", name: "Trà đào", sku: null, quantity: 2, teamSupply: 0, leaderHeld: 2, volunteerHeld: 0 }],
};
const group = {
    kind: "handover",
    batchId: "batch-1",
    batchName: "Đợt sáng",
    lockRecipient: true,
    suggestedVolunteer: "staff-1",
    orders: [order, { ...order, id: "order-2", code: "ORD-002" }],
} satisfies LeadAction;

const handovers = () => request.mock.calls.filter(([input]) => input.method === "POST");

function openAction(active: LeadAction, dialogName = "Bàn giao cho TNV") {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const onSuccess = vi.fn();
    render(
        <QueryClientProvider client={client}>
            <WarehouseLeadActions active={active} teamId="team-1" onClose={vi.fn()}
                onSuccess={onSuccess} returnFocus={{ current: null }} />
        </QueryClientProvider>,
    );
    return { dialog: within(screen.getByRole("dialog", { name: dialogName })), onSuccess };
}

beforeEach(() => {
    request.mockReset().mockImplementation(({ url }) => {
        if (url.endsWith("/members")) {
            return Promise.resolve({ data: [{ id: "staff-1", name: "Minh An" }, { id: "staff-2", name: "Bảo Ngân" }] });
        }
        return Promise.resolve({ ok: true });
    });
});
afterEach(cleanup);

describe("warehouse confirmation handover", () => {
    it("locks the TNV who recorded delivery and explicitly reconciles the delivered order", async () => {
        const delivered = { ...order, phase: "DELIVERED", reconcileHandoverVolunteerId: "staff-2" } satisfies WarehouseOrder;
        const { dialog, onSuccess } = openAction({ ...group, reconcileDelivery: true, orders: [delivered] }, "Bàn giao sau giao khách");
        const confirm = dialog.getByRole("button", { name: "Xác nhận bàn giao sau giao khách" });
        await waitFor(() => expect(confirm).toBeEnabled());
        expect(dialog.getByText("Bảo Ngân")).toBeVisible();
        expect(dialog.queryByRole("combobox")).not.toBeInTheDocument();
        fireEvent.click(confirm);
        await waitFor(() => expect(onSuccess).toHaveBeenCalledWith("Đã ghi nhận bàn giao sau giao khách cho Bảo Ngân."));
        expect(handovers().map(([input]) => input.data)).toEqual([
            { orderIds: ["order-1"], volunteerId: "staff-2", reconcileDeliveredOrderIds: ["order-1"] },
        ]);
    });

    it("shows the locked recipient and commits exactly the displayed eligible orders once", async () => {
        const { dialog, onSuccess } = openAction(group);
        const confirm = dialog.getByRole("button", { name: "Xác nhận bàn giao đủ hàng" });
        await waitFor(() => expect(confirm).toBeEnabled());
        expect(dialog.getByText("Đợt sáng · 2 đơn · 4 món")).toBeVisible();
        expect(dialog.getByText("Minh An")).toBeVisible();
        expect(dialog.queryByRole("combobox")).not.toBeInTheDocument();
        const items = within(dialog.getByRole("list", { name: "Món cần kiểm đếm" }));
        expect(items.getByText("4/4")).toBeVisible();
        expect(items.getByRole("img", { name: "Trà đào" })).toHaveAttribute("src", "/tea.webp");
        const form = confirm.closest("form")!;
        expect(handovers()).toHaveLength(0);
        expect(onSuccess).not.toHaveBeenCalled();
        fireEvent.submit(form);
        fireEvent.submit(form);
        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
        expect(handovers()).toEqual([[expect.objectContaining({
            url: "/api/team/warehouse/batches/batch-1/handover",
            data: { orderIds: ["order-1", "order-2"], volunteerId: "staff-1" },
        })]]);
    });

    it("confirms a mixed handover and reconciles only the orders already delivered by its recipient", async () => {
        const delivered = {
            ...order, id: "delivered-order", phase: "DELIVERED",
            suggestedVolunteerId: "staff-2", reconcileHandoverVolunteerId: "staff-1",
        } satisfies WarehouseOrder;
        const { dialog, onSuccess } = openAction({ ...group, orders: [order, delivered] });
        const confirm = dialog.getByRole("button", { name: "Xác nhận bàn giao đủ hàng" });
        await waitFor(() => expect(confirm).toBeEnabled());
        expect(dialog.getByText(/1 đơn đã giao khách/)).toBeVisible();
        expect(dialog.queryByRole("combobox")).not.toBeInTheDocument();
        fireEvent.click(confirm);
        await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(
            "Đã bàn giao đủ hàng cho Minh An · 1 đơn cần giao · 1 đơn đã giao khách.",
        ));
        expect(handovers().map(([input]) => input.data)).toEqual([{
            orderIds: ["order-1", "delivered-order"],
            volunteerId: "staff-1",
            reconcileDeliveredOrderIds: ["delivered-order"],
        }]);
    });

    it.each([
        [{ ...order, suggestedVolunteerId: "staff-2" }, "Danh sách đơn không khớp với đợt hoặc TNV nhận hàng."],
        [{ ...order, phase: "DELIVERED" as const, reconcileHandoverVolunteerId: "staff-2" }, "Danh sách đơn không khớp với đợt hoặc TNV nhận hàng."],
        [{ ...order, batchId: "batch-2" }, "Danh sách đơn không khớp với đợt hoặc TNV nhận hàng."],
        [{ ...order, items: [{ ...order.items[0], leaderHeld: 1 }] }, "Chưa đủ hàng để bàn giao."],
    ])("rejects an invalid group order without writing any changes", async (invalid, error) => {
        const { dialog } = openAction({ ...group, orders: [{ ...invalid, id: "invalid-order" }] });
        await waitFor(() => expect(dialog.queryByText("Đang tải thành viên…")).not.toBeInTheDocument());
        expect(dialog.getByRole("alert")).toHaveTextContent(error);
        const confirm = dialog.getByRole("button", { name: "Xác nhận bàn giao đủ hàng" });
        expect(confirm).toBeDisabled();
        fireEvent.submit(confirm.closest("form")!);
        expect(handovers()).toHaveLength(0);
    });

    it("keeps the selected recipient of an individual order after a failed confirmation", async () => {
        const respond = request.getMockImplementation()!;
        request.mockImplementationOnce(respond).mockRejectedValueOnce(new Error("Offline")).mockImplementation(respond);
        const { dialog, onSuccess } = openAction({ ...group, lockRecipient: false, orders: [order] });
        await dialog.findByRole("option", { name: "Bảo Ngân" });
        const recipient = dialog.getByRole("combobox", { name: "TNV nhận hàng" });
        fireEvent.change(recipient, { target: { value: "staff-2" } });
        const confirm = dialog.getByRole("button", { name: "Xác nhận bàn giao đủ hàng" });
        fireEvent.click(confirm);
        expect(await dialog.findByRole("alert")).toHaveTextContent("Chưa lưu được thay đổi");
        expect(recipient).toHaveValue("staff-2");
        expect(onSuccess).not.toHaveBeenCalled();
        fireEvent.click(confirm);
        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
        expect(handovers().map(([input]) => input.data)).toEqual([
            { orderIds: ["order-1"], volunteerId: "staff-2" },
            { orderIds: ["order-1"], volunteerId: "staff-2" },
        ]);
    });
});
