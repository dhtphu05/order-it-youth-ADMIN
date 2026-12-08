import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TeamMyWarehouseOrders } from "./warehouse-my-orders";
import { TeamWarehouse } from "./warehouse-team";

const { network, warehouseToast } = vi.hoisted(() => ({ network: vi.fn(), warehouseToast: vi.fn() }));
vi.mock("@/components/ui/use-toast", () => ({ toast: warehouseToast }));
vi.mock("@/src/lib/hooks/useStorefrontCatalog", () => ({ useStorefrontCatalog: () => ({ products: [] }) }));
vi.mock("@/components/orders/order-payment-method-control", () => ({
    OrderPaymentMethodControl: ({ code }: { code: string }) => <div role="group" aria-label={`Sửa phương thức ${code}`} />,
}));

vi.mock("@/src/lib/hooks/useWarehouseTeamFlow", () => ({
    warehouseRequest: network,
}));
vi.mock("./order-preparation", () => ({
    OrderPreparation: ({ teamId, teamName }: { teamId: string; teamName: string }) => <p>Chuẩn bị cho {teamName} · {teamId}</p>,
}));

const item = {
    variantId: "tea", name: "Trà đào", sku: "TRA001", quantity: 2,
    teamSupply: 0, centralRemaining: 0, volunteerHeld: 2,
};
const mine = {
    id: "order-1", code: "ORD-001", customerName: "Khách An", paymentStatus: "PENDING", paymentMethod: "CASH",
    phase: "AT_VOLUNTEER", volunteerId: "staff-1", volunteerName: "Minh An",
    canDeliver: true, canConfirmPayment: true, items: [item],
};
const summary = {
    id: "batch-1", name: "Đợt sáng", createdAt: "2026-12-05T08:00:00.000Z",
    teamId: "team-1", teamName: "Đội A", leaderId: "leader-1", leaderName: "Hà",
    totalOrders: 1, atCentral: 0, atLeader: 1, atVolunteer: 0, delivered: 0, cancelled: 0,
};
const access = { teams: [{ id: "team-1", name: "Đội A", canManage: true }] };

function renderWorkspace(children: React.ReactNode) {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>);
}

async function openTracking(scope: "all" | "recovery" = "all") {
    await userEvent.click(await screen.findByRole("tab", { name: "Theo dõi" }));
    if (scope === "recovery") {
        fireEvent.click(screen.getByRole("button", { name: "Chờ thu hồi" }));
    }
}

async function openMyPaymentFilter() {
    const trigger = await screen.findByRole("button", { name: "Lọc phương thức thanh toán" });
    await userEvent.click(trigger);
    return within(await screen.findByRole("menu"));
}

async function filterMyOrdersByPayment(name: string) {
    const menu = await openMyPaymentFilter();
    await userEvent.click(menu.getByRole("menuitemradio", { name }));
}

beforeEach(() => {
    network.mockReset();
    warehouseToast.mockClear();
    network.mockImplementation(({ url, method }) => {
        if (method === "POST") return Promise.resolve({ ok: true });
        if (url.endsWith("/access")) return Promise.resolve(access);
        if (url.endsWith("/mine")) return Promise.resolve({ data: [mine], total: 1 });
        if (url.endsWith("/volunteer-holdings")) return Promise.resolve({ items: [], heldQuantity: 0, deficitQuantity: 0 });
        if (url.endsWith("/members")) return Promise.resolve({ data: [{ id: "staff-1", name: "Minh An" }] });
        if (url.endsWith("/stock")) return Promise.resolve({ data: [] });
        if (url.endsWith("/orders")) return Promise.resolve({ data: [{ ...mine, phase: "CANCELLED" }], total: 1 });
        if (url.endsWith("/batches")) return Promise.resolve({ data: [summary], total: 1 });
        if (url.endsWith("/batches/batch-1")) return Promise.resolve({
            ...summary, pickList: [], orders: [{ ...mine, phase: "AT_LEADER", volunteerId: null, volunteerName: null, items: [{ ...item, leaderHeld: 2, volunteerHeld: 0 }] }],
        });
        return Promise.reject(new Error("Unexpected request: " + url));
    });
});

afterEach(cleanup);

describe("team custody workspace", () => {
    it("shows three warehouse work areas and opens the recovery scope from the stock shortcut", async () => {
        const respond = network.getMockImplementation()!;
        network.mockImplementation(config => config.url.endsWith("/stock")
            ? Promise.resolve({ data: [{
                variantId: item.variantId, name: item.name, sku: item.sku,
                atLeader: 2, available: 0, atVolunteer: 0, pendingRecovery: 1, damaged: 0,
            }] })
            : respond(config));
        renderWorkspace(<TeamWarehouse />);
        const tabs = within(await screen.findByRole("tablist"));
        expect(tabs.getAllByRole("tab")).toHaveLength(3);
        expect(tabs.getByRole("tab", { name: "Chuẩn bị" })).toBeVisible();
        expect(tabs.getByRole("tab", { name: "Bàn giao" })).toHaveAttribute("aria-selected", "true");
        const tracking = tabs.getByRole("tab", { name: "Theo dõi" });
        expect(tracking).toHaveAttribute("aria-selected", "false");
        expect(await within(screen.getByRole("tabpanel")).findByRole("heading", { name: "Tồn theo món" })).toBeVisible();

        const stock = within(await screen.findByRole("list", { name: "Số món đội đang giữ" }));
        fireEvent.click(stock.getByRole("button", { name: "Chờ thu hồi 1 món" }));
        expect(tracking).toHaveAttribute("aria-selected", "true");
        const scope = within(screen.getByRole("group", { name: "Phạm vi xử lý" }));
        expect(scope.getByRole("button", { name: "Chờ thu hồi" })).toHaveAttribute("aria-pressed", "true");
        await waitFor(() => expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/orders",
            params: expect.objectContaining({ teamId: "team-1", pendingRecovery: true, page: 1 }),
        })));

        fireEvent.click(scope.getByRole("button", { name: "Tất cả đơn" }));
        expect(scope.getByRole("button", { name: "Tất cả đơn" })).toHaveAttribute("aria-pressed", "true");
        await waitFor(() => expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/orders",
            params: expect.not.objectContaining({ pendingRecovery: true }),
        })));

        const keyboard = userEvent.setup();
        await keyboard.click(tracking);
        await keyboard.keyboard("{ArrowRight}");
        await waitFor(() => expect(tabs.getByRole("tab", { name: "Chuẩn bị" })).toHaveFocus());
    });

    it("shows my server totals across all filtered pages and updates them for receipt and transfer", async () => {
        const respond = network.getMockImplementation()!;
        network.mockImplementation(config => config.url.endsWith("/mine")
            ? Promise.resolve({ data: [{ ...mine, amountVnd: 25000 }], ...(config.params.paymentMethod === "CASH"
                ? { total: 18, totalAmountVnd: 1800000 }
                : config.params.paymentMethod === "TRANSFER"
                    ? { total: 22, totalAmountVnd: 900000 }
                    : { total: 40, totalAmountVnd: 2700000 }) })
            : respond(config));
        renderWorkspace(<TeamMyWarehouseOrders />);
        const totals = within(await screen.findByRole("region", { name: "Tổng quan danh sách đơn" }));
        await waitFor(() => expect(totals.getByText("40 đơn")).toBeVisible());
        expect(totals.getByText(/2\.700\.000\s*đ/)).toBeVisible();
        expect(totals.queryByText(/25\.000\s*đ/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
        await waitFor(() => expect(network).toHaveBeenCalledWith(expect.objectContaining({ params: expect.objectContaining({ page: 2 }) })));
        await waitFor(() => expect(totals.getByText(/2\.700\.000\s*đ/)).toBeVisible());
        await filterMyOrdersByPayment("Thanh toán khi nhận hàng");
        await waitFor(() => expect(totals.getByText("18 đơn")).toBeVisible());
        expect(totals.getByText(/1\.800\.000\s*đ/)).toBeVisible();
        await filterMyOrdersByPayment("Chuyển khoản");
        await waitFor(() => expect(totals.getByText("22 đơn")).toBeVisible());
        expect(totals.getByText(/900\.000\s*đ/)).toBeVisible();
        await filterMyOrdersByPayment("Tất cả phương thức");
        await waitFor(() => expect(totals.getByText("40 đơn")).toBeVisible());
        expect(totals.getByText(/2\.700\.000\s*đ/)).toBeVisible();
    });

    it.each(["all", "recovery"] as const)("uses full server totals in the lead %s scope when filtering and paging", async scope => {
        const respond = network.getMockImplementation()!;
        network.mockImplementation(config => config.url.endsWith("/orders")
            ? Promise.resolve({ data: [{ ...mine, amountVnd: 10000 }], ...(config.params.paymentMethod === "CASH"
                ? { total: 25, totalAmountVnd: 1800000 }
                : { total: 40, totalAmountVnd: 3400000 }) })
            : respond(config));
        renderWorkspace(<TeamWarehouse />);
        await openTracking(scope);
        const totals = within(await screen.findByRole("region", { name: "Tổng quan danh sách đơn" }));
        await waitFor(() => expect(totals.getByText("40 đơn")).toBeVisible());
        expect(totals.getByText(/3\.400\.000\s*đ/)).toBeVisible();
        fireEvent.change(screen.getByRole("combobox", { name: "Phương thức thanh toán" }), { target: { value: "CASH" } });
        await waitFor(() => expect(totals.getByText("25 đơn")).toBeVisible());
        expect(totals.getByText(/1\.800\.000\s*đ/)).toBeVisible();
        expect(totals.queryByText(/10\.000\s*đ/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
        await waitFor(() => expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/orders", params: expect.objectContaining({ page: 2, paymentMethod: "CASH", ...(scope === "recovery" && { pendingRecovery: true }) }),
        })));
        await waitFor(() => expect(totals.getByText(/1\.800\.000\s*đ/)).toBeVisible());
    });

    it("keeps a warehouse legacy amount unknown instead of showing the current page value or zero", async () => {
        const respond = network.getMockImplementation()!;
        network.mockImplementation(config => config.url.endsWith("/mine")
            ? Promise.resolve({ data: [{ ...mine, amountVnd: 25000 }], total: 40, totalAmountVnd: null })
            : respond(config));
        renderWorkspace(<TeamMyWarehouseOrders />);
        const totals = within(await screen.findByRole("region", { name: "Tổng quan danh sách đơn" }));
        await waitFor(() => expect(totals.getByText("40 đơn")).toBeVisible());
        expect(totals.getByText("Chưa đủ dữ liệu")).toBeVisible();
        expect(totals.queryByText(/25\.000\s*đ|^0\s*đ$/)).not.toBeInTheDocument();
    });

    it("hides previous warehouse totals while the new filter loads and after it fails", async () => {
        const respond = network.getMockImplementation()!;
        let rejectFilter!: (reason: Error) => void;
        network.mockImplementation(config => config.url.endsWith("/mine")
            ? config.params.paymentMethod
                ? new Promise((_, reject) => { rejectFilter = reject; })
                : Promise.resolve({ data: [mine], total: 40, totalAmountVnd: 2700000 })
            : respond(config));
        renderWorkspace(<TeamMyWarehouseOrders />);
        const totals = within(await screen.findByRole("region", { name: "Tổng quan danh sách đơn" }));
        await waitFor(() => expect(totals.getByText(/2\.700\.000\s*đ/)).toBeVisible());
        await filterMyOrdersByPayment("Thanh toán khi nhận hàng");
        await waitFor(() => expect(totals.queryByText(/2\.700\.000\s*đ/)).not.toBeInTheDocument());
        await waitFor(() => expect(rejectFilter).toBeTypeOf("function"));
        rejectFilter(new Error("Offline"));
        await waitFor(() => expect(totals.getByText("Chưa tải được thống kê.")).toBeVisible());
        expect(totals.queryByText("40 đơn")).not.toBeInTheDocument();
    });

    it("filters my orders by payment preference before pagination while keeping the search and focus", async () => {
        const respond = network.getMockImplementation()!;
        network.mockImplementation(config => config.url.endsWith("/mine")
            ? Promise.resolve({ data: [mine], total: 40 })
            : respond(config));
        renderWorkspace(<TeamMyWarehouseOrders initialSearch="ORD" />);
        fireEvent.click(await screen.findByRole("button", { name: "Cần giao" }));
        fireEvent.click(await screen.findByRole("button", { name: "Trang sau" }));
        await waitFor(() => expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/mine", params: expect.objectContaining({ page: 2 }),
        })));
        await filterMyOrdersByPayment("Thanh toán khi nhận hàng");
        await waitFor(() => expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/mine",
            params: expect.objectContaining({ teamId: "team-1", page: 1, q: "ORD", focus: "DELIVERY", paymentMethod: "CASH" }),
        })));
        await filterMyOrdersByPayment("Chuyển khoản");
        await waitFor(() => expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/mine", params: expect.objectContaining({ paymentMethod: "TRANSFER", q: "ORD", focus: "DELIVERY" }),
        })));
        await filterMyOrdersByPayment("Tất cả phương thức");
        const paymentFilter = await openMyPaymentFilter();
        expect(paymentFilter.getByRole("menuitemradio", { name: "Tất cả phương thức", checked: true })).toBeVisible();
        expect(paymentFilter.getByRole("menuitemradio", { name: "Thanh toán khi nhận hàng", checked: false })).toBeVisible();
        expect(paymentFilter.getByRole("menuitemradio", { name: "Chuyển khoản", checked: false })).toBeVisible();
        await userEvent.keyboard("{Escape}");
        expect(screen.getByRole("searchbox")).toHaveValue("ORD");
        expect(screen.getByRole("button", { name: "Cần giao" })).toHaveAttribute("aria-pressed", "true");
    });

    it("loads completed orders from page one and keeps the search and payment method", async () => {
        const respond = network.getMockImplementation()!;
        const delivered = { ...mine, id: "completed", code: "ORD-002", phase: "DELIVERED", canDeliver: false };
        network.mockImplementation(config => config.url.endsWith("/mine")
            ? config.params.focus === "COMPLETED"
                ? Promise.resolve({ data: [delivered], total: 1, totalAmountVnd: 25000 })
                : Promise.resolve({ data: [mine], total: 40, totalAmountVnd: 900000 })
            : respond(config));
        renderWorkspace(<TeamMyWarehouseOrders initialSearch="ORD" />);
        await filterMyOrdersByPayment("Thanh toán khi nhận hàng");
        fireEvent.click(await screen.findByRole("button", { name: "Trang sau" }));
        await waitFor(() => expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/mine", params: expect.objectContaining({ page: 2, paymentMethod: "CASH" }),
        })));

        const completed = screen.getByRole("button", { name: "Đã hoàn tất" });
        fireEvent.click(completed);
        expect(completed).toHaveAttribute("aria-pressed", "true");
        await waitFor(() => expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/mine",
            params: expect.objectContaining({ page: 1, teamId: "team-1", q: "ORD", focus: "COMPLETED", paymentMethod: "CASH" }),
        })));
        expect(await screen.findByRole("button", { name: "Xem chi tiết đơn ORD-002" })).toBeVisible();
        expect(screen.queryByRole("button", { name: "Xem chi tiết đơn ORD-001" })).not.toBeInTheDocument();
        expect(screen.getByText("Đã giao khách")).toBeVisible();
        const totals = within(screen.getByRole("region", { name: "Tổng quan danh sách đơn" }));
        expect(totals.getByText("1 đơn")).toBeVisible();
        expect(totals.getByText(/25\.000\s*đ/)).toBeVisible();
    });

    it("combines the lead payment filter with volunteer, phase and search and resets pagination", async () => {
        const respond = network.getMockImplementation()!;
        network.mockImplementation(config => config.url.endsWith("/orders")
            ? Promise.resolve({ data: [mine], total: 40 })
            : respond(config));
        renderWorkspace(<TeamWarehouse />);
        await openTracking();
        const volunteerFilter = await screen.findByRole("combobox", { name: "Lọc theo TNV" });
        await within(volunteerFilter).findByRole("option", { name: "Minh An" });
        fireEvent.change(volunteerFilter, { target: { value: "staff-1" } });
        fireEvent.change(screen.getByRole("combobox", { name: "Lọc theo bàn giao hàng" }), { target: { value: "AT_VOLUNTEER" } });
        fireEvent.change(screen.getByRole("searchbox"), { target: { value: "ORD" } });
        fireEvent.click(await screen.findByRole("button", { name: "Trang sau" }));
        await waitFor(() => expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/orders", params: expect.objectContaining({ page: 2 }),
        })));
        fireEvent.change(screen.getByRole("combobox", { name: "Phương thức thanh toán" }), { target: { value: "CASH" } });
        await waitFor(() => expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/orders", params: expect.objectContaining({
                teamId: "team-1", page: 1, q: "ORD", volunteerId: "staff-1", phase: "AT_VOLUNTEER", paymentMethod: "CASH",
            }),
        })));
        fireEvent.change(screen.getByRole("combobox", { name: "Phương thức thanh toán" }), { target: { value: "TRANSFER" } });
        await waitFor(() => expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/orders", params: expect.objectContaining({ paymentMethod: "TRANSFER", volunteerId: "staff-1", phase: "AT_VOLUNTEER" }),
        })));
        fireEvent.change(screen.getByRole("combobox", { name: "Phương thức thanh toán" }), { target: { value: "" } });
        expect(screen.getByRole("combobox", { name: "Phương thức thanh toán" })).toHaveValue("");
        expect(screen.getByRole("combobox", { name: "Lọc theo TNV" })).toHaveValue("staff-1");
        expect(screen.getByRole("combobox", { name: "Lọc theo bàn giao hàng" })).toHaveValue("AT_VOLUNTEER");
        expect(screen.getByRole("searchbox")).toHaveValue("ORD");
    });

    it("keeps pending recovery scoped when a lead opens mobile filters", async () => {
        renderWorkspace(<TeamWarehouse />);
        await openTracking("recovery");
        await userEvent.click(screen.getByRole("button", { name: "Lọc đơn theo dõi" }));
        const filters = within(await screen.findByRole("dialog", { name: "Lọc đơn theo dõi" }));
        await filters.findByRole("option", { name: "Minh An" });
        fireEvent.change(filters.getByRole("combobox", { name: "Lọc theo TNV" }), { target: { value: "staff-1" } });
        fireEvent.change(filters.getByRole("combobox", { name: "Phương thức thanh toán" }), { target: { value: "TRANSFER" } });
        expect(filters.queryByRole("combobox", { name: "Lọc theo bàn giao hàng" })).not.toBeInTheDocument();
        await waitFor(() => expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/orders", params: expect.objectContaining({
                teamId: "team-1", pendingRecovery: true, volunteerId: "staff-1", paymentMethod: "TRANSFER", page: 1,
            }),
        })));
    });

    it("opens the preparation workspace only inside a managed team", async () => {
        renderWorkspace(<TeamWarehouse />);
        const tab = await screen.findByRole("tab", { name: "Chuẩn bị" });
        expect(await screen.findByRole("list", { name: "Số món đội đang giữ" })).toBeVisible();
        await userEvent.click(tab);
        expect(tab).toHaveAttribute("aria-selected", "true");
        expect(within(screen.getByRole("tabpanel")).getByText("Chuẩn bị cho Đội A · team-1")).toBeVisible();
        expect(screen.queryByRole("list", { name: "Số món đội đang giữ" })).not.toBeInTheDocument();
        expect(network.mock.calls.some(([config]) => config.method === "POST")).toBe(false);
    });

    it("offers the same order QR when a team lead opens an order from its batch", async () => {
        renderWorkspace(<TeamWarehouse />);
        fireEvent.click(await screen.findByRole("button", { name: "Xem đợt Đợt sáng" }));
        const batch = within(await screen.findByRole("region", { name: "Chi tiết đợt Đợt sáng" }));
        fireEvent.click(await batch.findByRole("button", { name: "Chi tiết đơn ORD-001" }));
        const detail = within(screen.getByRole("dialog", { name: "ORD-001" }));
        expect(detail.getByText("Thanh toán khi nhận hàng")).toBeVisible();
        expect(detail.getByRole("button", { name: "QR của đơn" })).toBeEnabled();
        expect(network.mock.calls.some(([config]) => config.method === "POST")).toBe(false);
    });

    it("lets the lead open after-delivery handover from the order detail", async () => {
        const respond = network.getMockImplementation()!;
        network.mockImplementation(config => config.url.endsWith("/orders")
            ? Promise.resolve({ data: [{
                ...mine, batchId: "batch-1", phase: "DELIVERED", deliveryStatus: "DELIVERED",
                volunteerId: null, volunteerName: null, reconcileHandoverVolunteerId: "staff-1", reconcileHandoverVolunteerName: "Minh An",
                items: [{ ...item, leaderHeld: item.quantity, volunteerHeld: 0 }],
            }], total: 1 })
            : respond(config));
        renderWorkspace(<TeamWarehouse />);
        await openTracking();
        fireEvent.click(await screen.findByRole("button", { name: "Chi tiết đơn ORD-001" }));
        const detail = within(screen.getByRole("dialog", { name: "ORD-001" }));
        expect(detail.getByText("Đã giao khách")).toBeVisible();
        expect(detail.getByText("Chờ đối soát bàn giao")).toBeVisible();
        fireEvent.click(detail.getByRole("button", { name: "Bàn giao sau giao khách" }));
        expect(screen.getByRole("dialog", { name: "Bàn giao sau giao khách" })).toBeVisible();
        expect(network.mock.calls.some(([config]) => config.method === "POST")).toBe(false);
    });

    it("keeps the cash label without asking for remittance on a cancelled warehouse order", async () => {
        const respond = network.getMockImplementation()!;
        network.mockImplementation(config => config.url.endsWith("/mine")
            ? Promise.resolve({ data: [{ ...mine, phase: "CANCELLED", canDeliver: false, canConfirmPayment: false }], total: 1 })
            : respond(config));
        renderWorkspace(<TeamMyWarehouseOrders />);
        fireEvent.click(await screen.findByRole("button", { name: "Xem chi tiết đơn ORD-001" }));
        const dialog = within(screen.getByRole("dialog", { name: "ORD-001" }));
        expect(dialog.getByText("Thanh toán khi nhận hàng")).toBeVisible();
        expect(dialog.queryByText(/Nếu đã thu tiền mặt của khách/)).not.toBeInTheDocument();
    });

    it("keeps cash and QR in warehouse order details without initiating a payment", async () => {
        const respond = network.getMockImplementation()!;
        network.mockImplementation(config => config.url.endsWith("/mine")
            ? Promise.resolve({ data: [{ ...mine, paymentMethod: "CASH", phase: "DELIVERED", paymentStatus: "SUCCESS", canDeliver: false, canConfirmPayment: false }], total: 1 })
            : respond(config));
        renderWorkspace(<TeamMyWarehouseOrders />);
        fireEvent.click(await screen.findByRole("button", { name: "Xem chi tiết đơn ORD-001" }));
        const dialog = within(screen.getByRole("dialog", { name: "ORD-001" }));
        expect(dialog.getByText("Thanh toán khi nhận hàng")).toBeVisible();
        expect(dialog.getByRole("button", { name: "QR của đơn" })).toBeEnabled();
        expect(network.mock.calls.some(([config]) => config.method === "POST")).toBe(false);
    });

    it("uses the selected team and order code from a deep link", async () => {
        network.mockImplementationOnce(() => Promise.resolve({ teams: [
            { id: "team-1", name: "Đội A", canManage: true },
            { id: "team-2", name: "Đội B", canManage: false },
        ] }));
        renderWorkspace(<TeamMyWarehouseOrders initialTeamId="team-2" initialSearch="ORD-001" />);
        expect(await screen.findByRole("searchbox")).toHaveValue("ORD-001");
        await waitFor(() => expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/mine",
            params: expect.objectContaining({ teamId: "team-2", q: "ORD-001" }),
        })));
    });

    it("does not request warehouse records for a TNV without a lead team", async () => {
        network.mockImplementationOnce(() => Promise.resolve({ teams: [{ id: "team-1", name: "Đội A", canManage: false }] }));
        renderWorkspace(<TeamWarehouse />);
        expect(await screen.findByText("Kho đội dành cho trưởng nhóm đang phụ trách một đội bán hàng.")).toBeInTheDocument();
        expect(network.mock.calls.map(([request]) => request.url)).toEqual(["/api/team/warehouse/access"]);
    });

    it("sends customer delivery independently of payment while the order is unpaid", async () => {
        renderWorkspace(<TeamMyWarehouseOrders />);
        const deliver = await screen.findByRole("button", { name: "Xác nhận giao đơn ORD-001" });
        fireEvent.click(deliver);
        const cancelled = within(screen.getByRole("dialog", { name: "Xác nhận đã giao khách" }));
        expect(network.mock.calls.some(([request]) => request.method === "POST")).toBe(false);
        fireEvent.click(cancelled.getByRole("button", { name: /Hủy|Quay lại/ }));
        expect(screen.queryByRole("dialog", { name: "Xác nhận đã giao khách" })).not.toBeInTheDocument();
        expect(network.mock.calls.some(([request]) => request.method === "POST")).toBe(false);

        fireEvent.click(deliver);
        const dialog = screen.getByRole("dialog", { name: "Xác nhận đã giao khách" });
        fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận đã giao" }));
        await waitFor(() => expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/orders/order-1/delivered", method: "POST", params: { teamId: "team-1" },
        })));
        expect(network.mock.calls.some(([request]) => request.url.endsWith("/confirm-payment"))).toBe(false);
    });

    it("records TNV payment with its own confirmation and optional reference", async () => {
        const respond = network.getMockImplementation()!;
        network.mockImplementation(config => config.url.endsWith("/mine")
            ? Promise.resolve({ data: [{ ...mine, phase: "DELIVERED", canDeliver: false }], total: 1 })
            : respond(config));
        renderWorkspace(<TeamMyWarehouseOrders />);
        fireEvent.click(await screen.findByRole("button", { name: "Xác nhận tiền đơn ORD-001" }));
        const dialog = screen.getByRole("dialog", { name: "Xác nhận thanh toán" });
        fireEvent.change(within(dialog).getByLabelText("Mã giao dịch (nếu có)"), { target: { value: " BANK123 " } });
        fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận đã thanh toán" }));
        await waitFor(() => expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/orders/ORD-001/confirm-payment", method: "POST",
            data: { method: "MANUAL_TRANSFER", transactionId: "BANK123" },
        })));
        expect(network.mock.calls.some(([request]) => request.url.endsWith("/delivered"))).toBe(false);
    });

    it("shows item quantities and confirms handing over all goods to a selected team member", async () => {
        const respond = network.getMockImplementation()!;
        let finishHandover!: (result: { ok: boolean }) => void;
        network.mockImplementation(config => config.url.endsWith("/handover")
            ? new Promise(resolve => { finishHandover = resolve; })
            : respond(config));
        renderWorkspace(<TeamWarehouse />);
        expect(network.mock.calls.some(([request]) => request.url.endsWith("/batches/batch-1"))).toBe(false);
        fireEvent.click(await screen.findByRole("button", { name: "Xem đợt Đợt sáng" }));
        const batch = await screen.findByRole("region", { name: "Chi tiết đợt Đợt sáng" });
        fireEvent.click(await within(batch).findByRole("button", { name: "Bàn giao ORD-001" }));
        const dialog = screen.getByRole("dialog", { name: "Bàn giao cho TNV" });
        await within(dialog).findByRole("option", { name: "Minh An" });
        const confirm = within(dialog).getByRole("button", { name: "Xác nhận bàn giao đủ hàng" });
        const quantities = within(dialog).getByRole("list", { name: "Món cần kiểm đếm" });
        expect(quantities).toHaveTextContent("Trà đào");
        expect(quantities).toHaveTextContent("2/2");
        expect(confirm).toBeDisabled();
        fireEvent.change(within(dialog).getByLabelText("TNV nhận hàng"), { target: { value: "staff-1" } });
        expect(network.mock.calls.some(([request]) => request.method === "POST")).toBe(false);
        fireEvent.click(confirm);
        await waitFor(() => expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/batches/batch-1/handover", method: "POST", params: { teamId: "team-1" },
            data: { orderIds: ["order-1"], volunteerId: "staff-1" },
        })));
        expect(warehouseToast).not.toHaveBeenCalled();
        finishHandover({ ok: true });
        await waitFor(() => expect(warehouseToast).toHaveBeenCalledWith(expect.objectContaining({
            variant: "success", title: expect.stringContaining("Đã bàn giao đủ hàng"),
        })));
    });

    it("keeps incomplete quantities from being handed over in a batch", async () => {
        const respond = network.getMockImplementation()!;
        network.mockImplementation(config => config.url.endsWith("/batches/batch-1")
            ? Promise.resolve({ ...summary, pickList: [], orders: [{ ...mine, phase: "AT_LEADER", volunteerId: null, volunteerName: null, items: [{ ...item, leaderHeld: 1, volunteerHeld: 0 }] }] })
            : respond(config));

        renderWorkspace(<TeamWarehouse />);
        fireEvent.click(await screen.findByRole("button", { name: "Xem đợt Đợt sáng" }));
        const batch = within(await screen.findByRole("region", { name: "Chi tiết đợt Đợt sáng" }));
        expect(await batch.findByText("Chưa đủ hàng để bàn giao")).toBeVisible();
        expect(batch.queryByRole("button", { name: "Bàn giao ORD-001" })).not.toBeInTheDocument();
        expect(network.mock.calls.some(([request]) => request.method === "POST")).toBe(false);
    });

    it.each([
        ["PENDING", "Hủy do khách bom", "Báo admin khách từ chối"],
        ["SUCCESS", "Báo admin khách từ chối", "Hủy do khách bom"],
    ])("shows failed delivery separately from %s payment and retained goods", async (paymentStatus, available, unavailable) => {
        const respond = network.getMockImplementation()!;
        network.mockImplementation(config => config.url.endsWith("/orders")
            ? Promise.resolve({ data: [{
                ...mine, batchId: "batch-1", deliveryStatus: "FAILED", paymentStatus,
                paymentSource: paymentStatus === "SUCCESS" ? "VOLUNTEER_CONFIRMATION" : undefined,
                canReportPaidRefusal: paymentStatus === "SUCCESS",
                deliveryAttempts: 2, deliveryFailedReason: "Khách hẹn ngày mai", deliveryFailedAt: "2026-12-05T09:00:00Z",
            }], total: 1 })
            : config.url.endsWith("/delivery-history")
                ? Promise.resolve({ data: [] })
                : respond(config));

        renderWorkspace(<TeamWarehouse />);
        await openTracking();
        const open = await screen.findByRole("button", { name: "Chi tiết đơn ORD-001" });
        const row = within(open.closest("tr")!);
        expect(row.getByText("Giao thất bại")).toBeVisible();
        expect(row.getByText("2 lần giao thất bại")).toBeVisible();
        expect(row.getByText("Minh An")).toBeVisible();
        expect(row.getByText("2 món đang giữ")).toBeVisible();
        if (paymentStatus === "SUCCESS") expect(row.getByText("TNV xác nhận")).toBeVisible();
        else expect(row.queryByText("TNV xác nhận")).not.toBeInTheDocument();
        fireEvent.click(open);
        const detail = within(await screen.findByRole("dialog", { name: "ORD-001" }));
        expect(detail.getByText("Khách hẹn ngày mai")).toBeVisible();
        expect(detail.getByRole("button", { name: available })).toBeVisible();
        expect(detail.queryByRole("button", { name: unavailable })).not.toBeInTheDocument();
        expect(detail.queryByRole("button", { name: "Giao lại" })).not.toBeInTheDocument();
    });

    it("honors the server refusal-report permission when a paid order still has goods with the volunteer", async () => {
        const respond = network.getMockImplementation()!;
        network.mockImplementation(config => config.url.endsWith("/orders")
            ? Promise.resolve({ data: [{
                ...mine, paymentStatus: "SUCCESS", deliveryStatus: "FAILED", canReportPaidRefusal: false,
            }], total: 1 })
            : respond(config));

        renderWorkspace(<TeamWarehouse />);
        await openTracking();
        fireEvent.click(await screen.findByRole("button", { name: "Chi tiết đơn ORD-001" }));
        const detail = within(screen.getByRole("dialog", { name: "ORD-001" }));
        expect(detail.getByText("Giao thất bại")).toBeVisible();
        expect(detail.queryByRole("button", { name: "Báo admin khách từ chối" })).not.toBeInTheDocument();
    });

    it("reports a paid failed delivery with the current revision and retains its history after the volunteer retries", async () => {
        const respond = network.getMockImplementation()!;
        const updatedAt = "2026-12-05T09:00:00Z";
        let retried = false;
        network.mockImplementation(config => {
            if (config.url.endsWith("/report-refusal")) {
                retried = true;
                return Promise.resolve({ ok: true });
            }
            if (config.url.endsWith("/orders")) return Promise.resolve({ data: [{
                ...mine, batchId: "batch-1", paymentStatus: "SUCCESS", updatedAt, canReportPaidRefusal: true,
                deliveryAttempts: 1, deliveryStatus: retried ? "READY" : "FAILED",
                deliveryFailedReason: retried ? null : "Khách chưa có mặt",
            }], total: 1 });
            if (config.url.endsWith("/delivery-history")) return Promise.resolve({ data: retried ? [
                { id: "failed", kind: "FAILED", actorName: "Minh An", reason: "Khách chưa có mặt", createdAt: updatedAt },
                { id: "escalated", kind: "ESCALATED", actorName: "Trưởng nhóm Hà", reason: "Nhờ admin theo dõi", createdAt: "2026-12-05T09:05:00Z" },
                { id: "retried", kind: "RETRY", actorName: "Minh An", reason: null, createdAt: "2026-12-05T09:10:00Z" },
            ] : [] });
            return respond(config);
        });

        renderWorkspace(<TeamWarehouse />);
        await openTracking();
        fireEvent.click(await screen.findByRole("button", { name: "Chi tiết đơn ORD-001" }));
        fireEvent.click(within(screen.getByRole("dialog", { name: "ORD-001" })).getByRole("button", { name: "Báo admin khách từ chối" }));
        const report = within(screen.getByRole("dialog", { name: "Báo admin khách từ chối nhận" }));
        fireEvent.change(report.getByLabelText("Lý do khách từ chối"), { target: { value: "Nhờ admin theo dõi" } });
        fireEvent.click(report.getByRole("button", { name: "Gửi báo cáo" }));

        await screen.findByText("Sẵn sàng giao");
        expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/orders/order-1/report-refusal", method: "POST",
            params: { teamId: "team-1" }, data: { reason: "Nhờ admin theo dõi", expectedUpdatedAt: updatedAt },
        }));
        fireEvent.click(screen.getByRole("button", { name: "Chi tiết đơn ORD-001" }));
        const detail = within(screen.getByRole("dialog", { name: "ORD-001" }));
        const history = within(await detail.findByRole("region", { name: "Lịch sử giao khách" }));
        expect(await history.findByText("Đã báo admin")).toBeVisible();
        expect(history.getByText("Khách chưa có mặt")).toBeVisible();
        expect(history.getByText("Nhờ admin theo dõi")).toBeVisible();
        expect(history.getByText("Mở lại để giao")).toBeVisible();
        expect(detail.getByText("1 lần giao thất bại")).toBeVisible();
        expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/orders/order-1/delivery-history", params: { teamId: "team-1" },
        }));
    });

    it("does not let a team lead collect more than was held", async () => {
        renderWorkspace(<TeamWarehouse />);
        await openTracking("recovery");
        fireEvent.click(await screen.findByRole("button", { name: "Thu hồi ORD-001" }));
        const dialog = screen.getByRole("dialog", { name: "Kiểm đếm hàng thu hồi" });
        fireEvent.change(within(dialog).getByLabelText("Hàng tốt Trà đào"), { target: { value: "2" } });
        fireEvent.change(within(dialog).getByLabelText("Hàng hư Trà đào"), { target: { value: "1" } });
        expect(within(dialog).getByRole("button", { name: "Xác nhận đã nhận" })).toBeDisabled();
        expect(within(dialog).getByRole("alert")).toHaveTextContent("không được vượt số TNV đang giữ");
    });

    it("submits actual good and damaged quantities when collecting a cancelled order", async () => {
        renderWorkspace(<TeamWarehouse />);
        await openTracking("recovery");
        fireEvent.click(await screen.findByRole("button", { name: "Thu hồi ORD-001" }));
        const dialog = screen.getByRole("dialog", { name: "Kiểm đếm hàng thu hồi" });
        fireEvent.change(within(dialog).getByLabelText("Hàng tốt Trà đào"), { target: { value: "1" } });
        fireEvent.change(within(dialog).getByLabelText("Hàng hư Trà đào"), { target: { value: "1" } });
        fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận đã nhận" }));
        await waitFor(() => expect(network).toHaveBeenCalledWith(expect.objectContaining({
            url: "/api/team/warehouse/orders/order-1/recover", method: "POST",
            data: { requestId: expect.any(String), items: [{ variantId: "tea", good: 1, damaged: 1 }] },
        })));
    });
});
