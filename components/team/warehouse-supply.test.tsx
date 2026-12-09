import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TeamWarehouse } from "./warehouse-team";

const { network, notify } = vi.hoisted(() => ({ network: vi.fn(), notify: vi.fn() }));
vi.mock("@/lib/api/custom-instance", () => ({ customInstance: network }));
vi.mock("@/components/ui/use-toast", () => ({ toast: notify }));

const item = { variantId: "variant-bread", name: "Bánh mì", sku: "BREAD" };
const prefix = "/api/team/warehouse";
let accepted: number, available: number, volunteerAvailable: number;
let failHandover: boolean;
const clients: QueryClient[] = [];

async function openSupply() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    clients.push(client);
    render(<QueryClientProvider client={client}><TeamWarehouse /></QueryClientProvider>);
    expect(within(await screen.findByRole("tablist")).getAllByRole("tab")).toHaveLength(3);
    expect(network.mock.calls.some(([config]) => config.url.includes("/supply/"))).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Nhận và chia hàng theo món" }));
}

function writes() {
    return network.mock.calls.filter(([config]) => config.method === "POST").map(([config]) => config);
}

beforeEach(() => {
    accepted = 0;
    available = 2;
    volunteerAvailable = 1;
    failHandover = false;
    notify.mockClear();
    network.mockReset().mockImplementation(async ({ url, method, data }) => {
        if (method === "POST") {
            if (url.endsWith("/accept")) {
                accepted += data.items[0].quantity;
                available += data.items[0].quantity;
                return { ok: true };
            }
            if (url.endsWith("/handover")) {
                if (failHandover) {
                    failHandover = false;
                    throw new Error("Mất kết nối");
                }
                available -= data.items[0].quantity;
                return { ok: true };
            }
            if (url.endsWith("/return")) {
                volunteerAvailable -= data.items[0].quantity;
                available += data.items[0].quantity;
                return { ok: true };
            }
        }
        if (url === `${prefix}/access`) return { teams: [{ id: "team-1", name: "Nhóm 6", canManage: true }] };
        if (url === `${prefix}/members`) return { data: [{ id: "staff-1", name: "Minh An" }] };
        if (url === `${prefix}/supply/plans`) return {
            data: [{ id: "plan-1", name: "Đợt chiều", cutoff: "2026-12-09T07:00:00Z", createdAt: "2026-12-09T07:05:00Z", closed: false,
                lines: [{ ...item, ordered: 3, received: 2, accepted }] }],
        };
        if (url === `${prefix}/supply/stock`) return { data: [{ ...item, available }] };
        if (url === `${prefix}/supply/volunteer-stock`) return { data: [{ ...item, available: volunteerAvailable }] };
        if (url === `${prefix}/stock`) return { data: [] };
        if (url === `${prefix}/batches`) return { data: [], total: 0 };
        throw new Error(`Unexpected ${method ?? "GET"} ${url}`);
    });
});

afterEach(() => {
    cleanup();
    clients.splice(0).forEach(client => client.clear());
});

describe("Kho đội nhận và chia hàng", () => {
    it("receives only counted goods, rejects excess, and refreshes the pending quantity", async () => {
        await openSupply();
        fireEvent.click(await screen.findByRole("button", { name: "Kiểm nhận Đợt chiều" }));
        const dialog = within(screen.getByRole("dialog", { name: "Kiểm nhận hàng" }));
        const submit = dialog.getByRole("button", { name: "Xác nhận đã nhận" });
        const quantity = dialog.getByRole("spinbutton", { name: "Số thực nhận Bánh mì" });

        expect(submit).toBeDisabled();
        fireEvent.change(quantity, { target: { value: "3" } });
        expect(submit).toBeDisabled();
        expect(writes()).toHaveLength(0);
        fireEvent.change(quantity, { target: { value: "1" } });
        fireEvent.click(submit);

        await waitFor(() => expect(notify).toHaveBeenCalledWith(expect.objectContaining({ variant: "success" })));
        expect(writes()).toEqual([expect.objectContaining({
            url: `${prefix}/supply/plans/plan-1/accept`, params: { teamId: "team-1" },
            data: { items: [{ variantId: item.variantId, quantity: 1 }], requestId: expect.any(String) },
        })]);
        expect(await screen.findByText("1 món chờ nhận")).toBeVisible();
    });

    it("hands over quantities to a selected TNV and reuses the request on retry", async () => {
        failHandover = true;
        await openSupply();
        fireEvent.click(await screen.findByRole("button", { name: "Chia hàng cho TNV" }));
        const dialog = within(screen.getByRole("dialog", { name: "Chia hàng cho TNV" }));
        const submit = dialog.getByRole("button", { name: "Xác nhận bàn giao" });
        const quantity = dialog.getByRole("spinbutton", { name: "Số thực giao Bánh mì" });

        fireEvent.change(quantity, { target: { value: "2" } });
        expect(submit).toBeDisabled();
        await dialog.findByRole("option", { name: "Minh An" });
        fireEvent.change(dialog.getByRole("combobox", { name: "TNV nhận hàng" }), { target: { value: "staff-1" } });
        fireEvent.click(submit);

        expect(await dialog.findByRole("alert")).toHaveTextContent("Chưa lưu được");
        expect(quantity).toHaveValue(2);
        fireEvent.click(dialog.getByRole("button", { name: "Đóng" }));
        fireEvent.click(await screen.findByRole("button", { name: "Chia hàng cho TNV" }));
        const reopened = within(screen.getByRole("dialog", { name: "Chia hàng cho TNV" }));
        await reopened.findByRole("option", { name: "Minh An" });
        fireEvent.change(reopened.getByRole("combobox", { name: "TNV nhận hàng" }), { target: { value: "staff-1" } });
        fireEvent.change(reopened.getByRole("spinbutton", { name: "Số thực giao Bánh mì" }), { target: { value: "2" } });
        fireEvent.click(reopened.getByRole("button", { name: "Xác nhận bàn giao" }));
        await waitFor(() => expect(notify).toHaveBeenCalledWith(expect.objectContaining({ variant: "success" })));

        const [first, retry] = writes();
        expect(first).toMatchObject({
            url: `${prefix}/supply/handover`, params: { teamId: "team-1" },
            data: { volunteerId: "staff-1", items: [{ variantId: item.variantId, quantity: 2 }], requestId: expect.any(String) },
        });
        expect(retry.data).toEqual(first.data);
    });

    it("returns good pooled stock only within the selected volunteer's returnable quantity", async () => {
        await openSupply();
        fireEvent.click(screen.getByRole("button", { name: "Thu hồi hàng" }));
        const dialog = within(screen.getByRole("dialog", { name: "Thu hồi hàng dùng được" }));
        const submit = dialog.getByRole("button", { name: "Xác nhận thu hồi" });
        expect(submit).toBeDisabled();
        await dialog.findByRole("option", { name: "Minh An" });
        fireEvent.change(dialog.getByRole("combobox", { name: "TNV trả hàng" }), { target: { value: "staff-1" } });
        const quantity = await dialog.findByRole("spinbutton", { name: "Số thực thu hồi Bánh mì" });
        expect(quantity).toHaveAttribute("max", "1");
        fireEvent.change(quantity, { target: { value: "2" } });
        expect(submit).toBeDisabled();
        fireEvent.change(quantity, { target: { value: "1" } });
        fireEvent.click(submit);

        await waitFor(() => expect(notify).toHaveBeenCalledWith(expect.objectContaining({ title: "Đã ghi nhận hàng thu hồi" })));
        expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: `${prefix}/supply/volunteer-stock`, params: { teamId: "team-1", volunteerId: "staff-1" },
        }));
        expect(writes()).toEqual([expect.objectContaining({
            url: `${prefix}/supply/return`, params: { teamId: "team-1" },
            data: { volunteerId: "staff-1", items: [{ variantId: item.variantId, quantity: 1 }], requestId: expect.any(String) },
        })]);
    });
});
