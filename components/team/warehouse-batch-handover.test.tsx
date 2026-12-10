import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WarehouseBatchDetail, WarehouseOrder } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { WarehouseBatchWorkspace } from "./warehouse-lead-batches";
import { WarehouseHandoverItems } from "./warehouse-handover-items";

const network = vi.hoisted(() => vi.fn());
vi.mock("@/src/lib/hooks/useWarehouseTeamFlow", () => ({ warehouseRequest: network }));
vi.mock("@/src/lib/hooks/useStorefrontCatalog", () => ({
    useStorefrontCatalog: () => ({
        products: [{ id: "product-tea", name: "Trà đào", imageUrl: "/tea.webp", variants: [{ id: "tea" }] }],
        combos: [],
        isLoading: false,
        error: null,
    }),
}));

const tea = {
    variantId: "tea", name: "Trà đào", sku: null, quantity: 2,
    teamSupply: 0, leaderHeld: 2, volunteerHeld: 0,
};
const cake = { ...tea, variantId: "cake", name: "Bánh gạo", quantity: 1, leaderHeld: 1 };
const firstOrder: WarehouseOrder = {
    id: "order-1", code: "ORD-001", customerName: "Khách A", paymentStatus: "PENDING",
    phase: "AT_LEADER", volunteerId: null, volunteerName: null,
    suggestedVolunteerId: "staff-1", suggestedVolunteerName: "Minh An",
    items: [tea, cake],
};
const batch: WarehouseBatchDetail = {
    id: "batch-1", name: "Đợt sáng", createdAt: "2026-12-05T08:00:00.000Z",
    teamId: "team-1", teamName: "Đội A", leaderId: "leader-1", leaderName: "Hà",
    totalOrders: 4, atCentral: 0, atLeader: 4, atVolunteer: 0, delivered: 0, cancelled: 0,
    pickList: [],
    orders: [
        firstOrder,
        {
            ...firstOrder, id: "order-2", code: "ORD-002",
            items: [{ ...tea, quantity: 3, leaderHeld: 3 }],
        },
        {
            ...firstOrder, id: "order-3", code: "ORD-003", suggestedVolunteerId: "staff-2", suggestedVolunteerName: "Bảo Ngân",
            items: [{ ...tea, quantity: 8, leaderHeld: 8 }],
        },
        {
            ...firstOrder, id: "order-4", code: "ORD-004",
            items: [{ ...tea, quantity: 11, leaderHeld: 2 }],
        },
        {
            ...firstOrder, id: "another-order", code: "OUT-001", batchId: "batch-2",
            items: [{ ...tea, quantity: 4, leaderHeld: 4 }],
        },
    ],
};

const otherBatch: WarehouseBatchDetail = {
    ...batch, id: "batch-2", name: "Đợt chiều", totalOrders: 0, atLeader: 0, orders: [],
};

function renderWorkspace(detail: WarehouseBatchDetail = batch) {
    network.mockReset();
    network.mockImplementation(async ({ url }) => {
        if (url.endsWith("/batches")) return { data: [batch, otherBatch], total: 2 };
        if (url.endsWith("/batches/batch-1")) return detail;
        if (url.endsWith("/batches/batch-2")) return otherBatch;
        throw new Error(`Unexpected request: ${url}`);
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const onAction = vi.fn();
    render(
        <QueryClientProvider client={client}>
            <WarehouseBatchWorkspace teamId={batch.teamId} onOpenOrder={vi.fn()} onAction={onAction} />
        </QueryClientProvider>,
    );
    return onAction;
}

async function openBatch(detail: WarehouseBatchDetail = batch) {
    const onAction = renderWorkspace(detail);
    fireEvent.click(await screen.findByRole("button", { name: "Xem đợt Đợt sáng" }));
    return onAction;
}

afterEach(cleanup);

describe("warehouse handover by volunteer", () => {
    it("loads details only for the selected batch, resets its filter and restores focus on back", async () => {
        renderWorkspace();
        const morning = await screen.findByRole("button", { name: "Xem đợt Đợt sáng" });
        const afternoon = screen.getByRole("button", { name: "Xem đợt Đợt chiều" });
        expect(network.mock.calls.map(([request]) => request.url)).toEqual(["/api/team/warehouse/batches"]);

        fireEvent.click(morning);
        const morningPanel = within(await screen.findByRole("region", { name: "Chi tiết đợt Đợt sáng" }));
        const filter = await morningPanel.findByRole("combobox", { name: "Lọc đơn trong đợt" });
        fireEvent.change(filter, { target: { value: "DELIVERED" } });
        expect(filter).toHaveValue("DELIVERED");

        fireEvent.click(afternoon);
        const afternoonPanel = within(await screen.findByRole("region", { name: "Chi tiết đợt Đợt chiều" }));
        expect(await afternoonPanel.findByRole("combobox", { name: "Lọc đơn trong đợt" })).toHaveValue("ALL");
        fireEvent.click(afternoonPanel.getByRole("button", { name: "Danh sách đợt" }));
        await waitFor(() => expect(afternoon).toHaveFocus());
        expect(screen.queryByRole("region", { name: /Chi tiết đợt/ })).not.toBeInTheDocument();
    });

    it("totals only that volunteer's fully held orders and shows catalog photographs", async () => {
        const onAction = await openBatch();
        const handover = within(await screen.findByRole("region", { name: "Bàn giao theo TNV" }));
        const open = handover.getByRole("button", { name: "Xem chi tiết Minh An" });
        expect(open).toHaveAttribute("aria-expanded", "false");
        fireEvent.click(open);

        const summary = handover.getByRole("region", { name: "Tổng món cần bàn giao" });
        expect(open).toHaveAttribute("aria-expanded", "true");
        expect(summary).toHaveTextContent(/6\s*món/);
        const teaRow = within(summary).getByText("Trà đào").closest<HTMLElement>("li, tr");
        const cakeRow = within(summary).getByText("Bánh gạo").closest<HTMLElement>("li, tr");
        expect(within(teaRow!).getByText("5 món")).toBeVisible();
        expect(within(cakeRow!).getByText("1 món")).toBeVisible();
        expect(within(summary).getByRole("img", { name: "Trà đào" })).toHaveAttribute("src", "/tea.webp");
        expect(within(summary).getByRole("img", { name: "Chưa có ảnh Bánh gạo" })).toBeVisible();
        expect(onAction).not.toHaveBeenCalled();
        expect(network.mock.calls.every(([request]) => !request.method || request.method === "GET")).toBe(true);

        fireEvent.click(handover.getByRole("button", { name: "Bàn giao 2 đơn cho Minh An" }));
        expect(onAction).toHaveBeenCalledWith(expect.objectContaining({
            kind: "handover", batchId: batch.id, batchName: batch.name, lockRecipient: true,
            suggestedVolunteer: "staff-1", orders: [batch.orders[0], batch.orders[1]],
        }));
    });

    it("opens the same read-only summary for a volunteer with one eligible order", async () => {
        const onAction = await openBatch();
        const handover = within(await screen.findByRole("region", { name: "Bàn giao theo TNV" }));
        const previous = handover.getByRole("button", { name: "Xem chi tiết Minh An" });
        fireEvent.click(previous);
        expect(previous).toHaveAttribute("aria-expanded", "true");

        const open = handover.getByRole("button", { name: "Xem chi tiết Bảo Ngân" });
        fireEvent.click(open);

        expect(previous).toHaveAttribute("aria-expanded", "false");

        const summary = handover.getByRole("region", { name: "Tổng món cần bàn giao" });
        expect(summary).toHaveTextContent(/8\s*món/);
        expect(within(summary).getByText("Trà đào")).toBeVisible();
        expect(within(summary).queryByText("Bánh gạo")).not.toBeInTheDocument();
        expect(onAction).not.toHaveBeenCalled();
        fireEvent.click(handover.getByRole("button", { name: "Bàn giao 1 đơn cho Bảo Ngân" }));
        expect(onAction).toHaveBeenCalledWith(expect.objectContaining({
            kind: "handover", batchId: batch.id, batchName: batch.name, lockRecipient: true,
            suggestedVolunteer: "staff-2", orders: [batch.orders[2]],
        }));

        fireEvent.click(open);
        expect(handover.queryByRole("region", { name: "Tổng món cần bàn giao" })).not.toBeInTheDocument();
        expect(open).toHaveAttribute("aria-expanded", "false");
    });

    it("groups eligible delivered orders with the courier and keeps individual reconciliation available", async () => {
        const delivered: WarehouseOrder = {
            ...firstOrder, id: "early-order", code: "EARLY-001", phase: "DELIVERED", deliveryStatus: "DELIVERED",
            reconcileHandoverVolunteerId: "staff-2", reconcileHandoverVolunteerName: "Bảo Ngân",
        };
        const onAction = await openBatch({
            ...batch, totalOrders: 6, delivered: 2, orders: [
                ...batch.orders,
                delivered,
                { ...delivered, id: "waiting-stock", code: "EARLY-002", items: [{ ...tea, leaderHeld: 1 }] },
            ],
        });
        const handover = within(await screen.findByRole("region", { name: "Bàn giao theo TNV" }));
        fireEvent.click(handover.getByRole("button", { name: "Xem chi tiết Bảo Ngân" }));
        expect(handover.getByRole("region", { name: "Tổng món cần bàn giao" })).toHaveTextContent(/11\s*món/);
        fireEvent.click(handover.getByRole("button", { name: "Bàn giao 2 đơn cho Bảo Ngân" }));
        expect(onAction).toHaveBeenLastCalledWith(expect.objectContaining({
            suggestedVolunteer: "staff-2", orders: [batch.orders[2], delivered],
        }));

        const filter = screen.getByRole("combobox", { name: "Lọc đơn trong đợt" });
        fireEvent.change(filter, { target: { value: "RECONCILE_HANDOVER" } });
        const row = screen.getByText("EARLY-001").closest("tr")!;
        expect(within(row).getByText("Chờ đối soát bàn giao")).toBeVisible();
        expect(within(row).getByText("Bảo Ngân")).toBeVisible();
        expect(screen.queryByText("ORD-001")).not.toBeInTheDocument();
        fireEvent.click(within(row).getByRole("button", { name: "Bàn giao sau giao khách EARLY-001" }));
        expect(onAction).toHaveBeenLastCalledWith({
            kind: "handover", batchId: batch.id, batchName: batch.name, orders: [delivered],
            reconcileDelivery: true, lockRecipient: true, suggestedVolunteer: "staff-2",
        });
    });

    it("shows the held and required counts together beside an item photograph in confirmation", () => {
        render(<WarehouseHandoverItems orders={[batch.orders[0], batch.orders[3]]} confirmation />);
        const list = screen.getByRole("list", { name: "Món cần kiểm đếm" });
        const teaRow = within(list).getByText("Trà đào").closest("li")!;
        expect(within(teaRow).getByText("4/13")).toBeVisible();
        expect(within(teaRow).getByRole("img", { name: "Trà đào" })).toHaveAttribute("src", "/tea.webp");
    });
});
