import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WarehouseBatchDetail, WarehouseOrder } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { WarehouseBatchDetails } from "./warehouse-lead-batches";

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
    ],
};

function openBatch() {
    network.mockReset();
    network.mockResolvedValue(batch);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const onAction = vi.fn();
    render(
        <QueryClientProvider client={client}>
            <WarehouseBatchDetails teamId={batch.teamId} batch={batch}
                onClose={vi.fn()} onOpenOrder={vi.fn()} onAction={onAction} returnFocus={{ current: null }} />
        </QueryClientProvider>,
    );
    return onAction;
}

afterEach(cleanup);

describe("warehouse handover by volunteer", () => {
    it("totals only that volunteer's fully held orders and shows catalog photographs", async () => {
        const onAction = openBatch();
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

        fireEvent.click(handover.getByRole("button", { name: /Giao cả nhóm/ }));
        expect(onAction).toHaveBeenCalledWith(expect.objectContaining({
            kind: "handover", suggestedVolunteer: "staff-1", orders: [batch.orders[0], batch.orders[1]],
        }));
    });

    it("opens the same read-only summary for a volunteer with one eligible order", async () => {
        const onAction = openBatch();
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

        fireEvent.click(open);
        expect(handover.queryByRole("region", { name: "Tổng món cần bàn giao" })).not.toBeInTheDocument();
        expect(open).toHaveAttribute("aria-expanded", "false");
    });
});
