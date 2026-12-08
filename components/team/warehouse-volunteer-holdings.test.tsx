import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VolunteerHoldingsPanel } from "./warehouse-volunteer-holdings";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api/custom-instance", () => ({ customInstance: request }));

function renderHoldings(manager = false) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(<QueryClientProvider client={client}><VolunteerHoldingsPanel teamId="team-1" manager={manager} /></QueryClientProvider>);
}

const stock = {
    items: [
        { key: "item-1", variantId: "item-1", name: "Bánh mì", balance: -2, pendingOrders: [{ code: "ORD-001", quantity: 2 }] },
        { key: "item-2", variantId: "item-2", name: "Móc khóa", balance: 3, pendingOrders: [] },
    ],
    heldQuantity: 3,
    deficitQuantity: 2,
};

beforeEach(() => {
    request.mockReset().mockImplementation(async ({ url, params }) => {
        if (url.endsWith("/members")) return { data: [{ id: "staff-1", name: "Minh An" }, { id: "staff-2", name: "Thanh Bình" }] };
        if (url.endsWith("/volunteer-holdings")) return params.volunteerId === "staff-2" ? { items: [], heldQuantity: 0, deficitQuantity: 0 } : stock;
        throw new Error(`Unexpected request: ${url}`);
    });
});

describe("volunteer stock holdings", () => {
    it("shows held and deficit quantities independently and lists the orders being reconciled", async () => {
        renderHoldings();
        const panel = within(screen.getByRole("region", { name: "Hàng tôi đang giữ" }));
        expect(await panel.findByText("3 món đang giữ")).toBeVisible();
        expect(panel.getByText("Chờ đối soát 2 món")).toBeVisible();
        fireEvent.click(panel.getByText("Hàng tôi đang giữ"));
        expect(panel.getByRole("list", { name: "Số dư theo mặt hàng" })).toBeVisible();
        expect(panel.getByText("-2 món")).toBeVisible();
        expect(within(panel.getByRole("list", { name: "Đơn đã giao thiếu ghi nhận bàn giao của Bánh mì" })).getByText("ORD-001 · 2 món")).toBeVisible();
        expect(request).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/volunteer-holdings", params: { teamId: "team-1" },
        }));
    });

    it("keeps a trace of the delivery without showing a deficit once receipts cover the same item", async () => {
        request.mockResolvedValue({
            items: [{ ...stock.items[0], balance: 0 }],
            heldQuantity: 0,
            deficitQuantity: 0,
        });
        renderHoldings();
        const panel = within(screen.getByRole("region", { name: "Hàng tôi đang giữ" }));
        expect(await panel.findByText("0 món đang giữ")).toBeVisible();
        fireEvent.click(panel.getByText("Hàng tôi đang giữ"));
        expect(panel.getByText("0 món")).toBeVisible();
        expect(panel.getByText("ORD-001 · 2 món")).toBeVisible();
        expect(panel.queryByText(/Chờ đối soát/)).not.toBeInTheDocument();
    });

    it("reads the holdings of only the volunteer selected by the team manager", async () => {
        renderHoldings(true);
        const panel = within(screen.getByRole("region", { name: "Đối soát hàng TNV" }));
        fireEvent.click(panel.getByText("Đối soát hàng TNV"));
        const select = await panel.findByRole("combobox", { name: "TNV cần đối soát" });
        expect(request.mock.calls.some(([config]) => config.url.endsWith("/volunteer-holdings"))).toBe(false);
        fireEvent.change(select, { target: { value: "staff-1" } });
        expect(await panel.findByText("Chờ đối soát 2 món")).toBeVisible();
        expect(request).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/volunteer-holdings", params: { teamId: "team-1", volunteerId: "staff-1" },
        }));

        fireEvent.change(select, { target: { value: "staff-2" } });
        expect(await panel.findByText("Chưa có số dư hàng theo mặt hàng.")).toBeVisible();
        expect(panel.queryByText("ORD-001 · 2 món")).not.toBeInTheDocument();
    });
});
