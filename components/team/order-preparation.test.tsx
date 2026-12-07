import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OrderPreparation } from "./order-preparation";

const state = vi.hoisted(() => ({
    orders: vi.fn(), summary: vi.fn(), refreshOrders: vi.fn(), refreshSummary: vi.fn(), clipboard: vi.fn(), toast: vi.fn(),
    listLoading: false, listError: false, listFetching: false, total: 140,
    summaryLoading: false, summaryError: false, summaryFetching: false, unresolved: false, empty: false,
    summaryCount: undefined as number | undefined,
}));

const item = { key: "variant:rice", name: "Bánh tráng Xì Lay vị cay", sku: "HIDDEN-SKU", quantity: 2, variantId: "rice", isUnresolvedCombo: false };
const order = (id: string) => ({ id, code: `OIY-${id}`, customerName: `Khách ${id}`, volunteerName: "Minh Anh", createdAt: "2026-12-05T20:00:00.000Z", orderStatus: "CREATED", paymentStatus: "PENDING", paymentMethod: "CASH", amountVnd: 30000, batched: false, items: [item] });

vi.mock("@/src/lib/hooks/useOrderPreparation", () => ({
    useOrderPreparationOrders: (...args: unknown[]) => state.orders(...args),
    useOrderPreparationSummary: (...args: unknown[]) => state.summary(...args),
}));
vi.mock("./warehouse-data", () => ({
    useTeamWarehouseQuery: () => ({ data: { data: [{ id: "staff-a", name: "Minh Anh" }] }, isPending: false, isError: false }),
}));
vi.mock("@/src/lib/hooks/useStorefrontCatalog", () => ({
    useStorefrontCatalog: () => ({ products: [{ id: "product-rice", name: item.name, imageUrl: "/rice.webp", variants: [{ id: "rice", label: item.name, sku: item.sku }] }], combos: [], isLoading: false, error: null }),
}));
vi.mock("@/components/ui/use-toast", () => ({ toast: state.toast }));

beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(state, { listLoading: false, listError: false, listFetching: false, total: 140, summaryLoading: false, summaryError: false, summaryFetching: false, unresolved: false, empty: false, summaryCount: undefined });
    state.clipboard.mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: state.clipboard } });
    state.orders.mockImplementation((_team, _filters, page) => ({
        data: state.listLoading ? undefined : { data: state.empty ? [] : page === 1 ? [order("001"), order("002")] : [order("016")], total: state.empty ? 0 : state.total, page, limit: 15 },
        isPending: state.listLoading, isLoading: state.listLoading, isError: state.listError, isFetching: state.listFetching, isSuccess: !state.listLoading && !state.listError, refetch: state.refreshOrders,
    }));
    state.summary.mockImplementation((_team, _filters, selection) => {
        const selected = selection.mode === "ALL" ? state.total - selection.excludedOrderIds.length : selection.orderIds.length;
        const count = state.summaryCount ?? selected;
        return {
            data: selected ? { orderCount: count, totalAmountVnd: count * 30000, totalQuantity: count * 2, productCount: count ? 1 : 0, unresolvedComboCount: state.unresolved ? 1 : 0, items: count ? [{ ...item, quantity: count * 2, isUnresolvedCombo: state.unresolved }] : [] } : undefined,
            isPending: state.summaryLoading, isLoading: state.summaryLoading, isError: state.summaryError, isFetching: state.summaryFetching, isSuccess: !state.summaryLoading && !state.summaryError && count > 0, refetch: state.refreshSummary,
        };
    });
});

function choose(code: string) { fireEvent.click(screen.getByRole("checkbox", { name: `Chọn đơn ${code}` })); }
function latestSelection() { return state.summary.mock.calls.at(-1)![2]; }
function filterDetails() { fireEvent.click(screen.getByRole("button", { name: "Bộ lọc chi tiết" })); }

describe("team order preparation", () => {
    it("keeps unpaid cash orders selectable and labels quantities without exposing product codes", () => {
        render(<OrderPreparation teamId="team-a" teamName="Nhóm Một" />);
        expect(screen.getByRole("checkbox", { name: "Chọn đơn OIY-001" })).toBeEnabled();
        expect(screen.getAllByText("Thanh toán khi nhận hàng").length).toBeGreaterThan(0);
        expect(screen.getByText(/chưa trừ tồn kho/)).toBeVisible();
        expect(screen.queryByText("HIDDEN-SKU")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Sao chép danh sách" })).toBeDisabled();
    });

    it("filters payment on receipt with the compatible CASH value", async () => {
        render(<OrderPreparation teamId="team-a" />);
        filterDetails();
        const method = screen.getByRole("combobox", { name: "Phương thức" });
        expect(within(method).getByRole("option", { name: "Thanh toán khi nhận hàng" })).toHaveValue("CASH");
        fireEvent.change(method, { target: { value: "CASH" } });
        fireEvent.click(screen.getByRole("button", { name: "Áp dụng bộ lọc" }));
        await waitFor(() => expect(state.orders.mock.calls.at(-1)![1]).toMatchObject({ paymentMethod: "CASH" }));
    });

    it("toggles rows and the current page with an indeterminate page checkbox", () => {
        render(<OrderPreparation teamId="team-a" />);
        choose("OIY-001");
        expect(latestSelection()).toEqual({ mode: "EXPLICIT", orderIds: ["001"] });
        expect(screen.getByRole("checkbox", { name: "Chọn trang này" })).toHaveAttribute("aria-checked", "mixed");
        fireEvent.click(screen.getByRole("checkbox", { name: "Chọn trang này" }));
        expect(latestSelection().orderIds).toEqual(["001", "002"]);
        fireEvent.click(screen.getByRole("checkbox", { name: "Chọn trang này" }));
        expect(latestSelection().orderIds).toEqual([]);
    });

    it("keeps explicit choices when moving between pages", () => {
        render(<OrderPreparation teamId="team-a" />);
        choose("OIY-001");
        fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
        choose("OIY-016");
        expect(latestSelection().orderIds).toEqual(["001", "016"]);
        fireEvent.click(screen.getByRole("button", { name: "Trang trước" }));
        expect(screen.getByRole("checkbox", { name: "Chọn đơn OIY-001" })).toBeChecked();
    });

    it("links to selected product totals without displaying a stale quantity", () => {
        const view = render(<OrderPreparation teamId="team-a" />);
        expect(screen.queryByRole("link", { name: "Xem tổng món" })).not.toBeInTheDocument();
        choose("OIY-001");

        const shortcut = screen.getByRole("region", { name: "Tổng món đã chọn" });
        expect(within(shortcut).getByRole("link", { name: "Xem tổng món" })).toHaveAttribute("href", "#preparation-summary");
        expect(shortcut).toHaveTextContent("1 đơn · 2 món");
        expect(screen.getByRole("complementary", { name: "Mặt hàng chuẩn bị" })).toHaveAttribute("id", "preparation-summary");

        state.summaryFetching = true;
        view.rerender(<OrderPreparation teamId="team-a" />);
        expect(shortcut).toHaveTextContent("1 đơn");
        expect(shortcut).not.toHaveTextContent("2 món");
    });

    it("selects every matching order beyond 100 rows and can exclude a row on another page", () => {
        render(<OrderPreparation teamId="team-a" />);
        fireEvent.click(screen.getByRole("button", { name: "Chọn tất cả 140 đơn phù hợp" }));
        expect(latestSelection()).toEqual({ mode: "ALL", excludedOrderIds: [] });
        fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
        choose("OIY-016");
        expect(latestSelection()).toEqual({ mode: "ALL", excludedOrderIds: ["016"] });
        expect(screen.getByRole("checkbox", { name: "Chọn đơn OIY-016" })).not.toBeChecked();
        fireEvent.click(screen.getByRole("button", { name: "Bỏ chọn tất cả" }));
        expect(latestSelection()).toEqual({ mode: "EXPLICIT", orderIds: [] });
    });

    it("applies filters deliberately and clears selections across all pages", () => {
        render(<OrderPreparation teamId="team-a" />);
        choose("OIY-001");
        fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
        fireEvent.change(screen.getByLabelText("Tìm đơn hàng"), { target: { value: "  khách an  " } });
        expect(latestSelection().orderIds).toEqual(["001"]);
        filterDetails();
        fireEvent.change(screen.getByLabelText("Thanh toán"), { target: { value: "PENDING" } });
        fireEvent.change(screen.getByLabelText("Phương thức"), { target: { value: "CASH" } });
        fireEvent.change(screen.getByLabelText("TNV tạo đơn"), { target: { value: "staff-a" } });
        fireEvent.change(screen.getByLabelText("Mặt hàng trong đơn"), { target: { value: "rice" } });
        fireEvent.click(screen.getByRole("button", { name: "Áp dụng bộ lọc" }));
        expect(latestSelection()).toEqual({ mode: "EXPLICIT", orderIds: [] });
        expect(state.orders.mock.calls.at(-1)).toEqual(expect.arrayContaining(["team-a", expect.objectContaining({ q: "khách an", paymentStatus: "PENDING", paymentMethod: "CASH", volunteerId: "staff-a", variantId: "rice" }), 1]));
        expect(screen.getByRole("status")).toHaveTextContent(/đã xóa lựa chọn/i);
        expect(screen.getByText(/vẫn gồm đủ mặt hàng/)).toBeVisible();
    });

    it("does not reuse selections when the selected team changes", () => {
        const view = render(<OrderPreparation teamId="team-a" />);
        choose("OIY-001");
        view.rerender(<OrderPreparation teamId="team-b" />);
        expect(latestSelection()).toEqual({ mode: "EXPLICIT", orderIds: [] });
        expect(state.orders.mock.calls.at(-1)![0]).toBe("team-b");
    });

    it("validates date ranges and sends complete Vietnam calendar days", () => {
        render(<OrderPreparation teamId="team-a" />);
        filterDetails();
        fireEvent.change(screen.getByLabelText("Từ ngày"), { target: { value: "2026-12-06" } });
        fireEvent.change(screen.getByLabelText("Đến ngày"), { target: { value: "2026-12-05" } });
        fireEvent.click(screen.getByRole("button", { name: "Áp dụng bộ lọc" }));
        expect(screen.getByRole("alert")).toHaveTextContent(/ngày/i);
        fireEvent.change(screen.getByLabelText("Đến ngày"), { target: { value: "2026-12-06" } });
        fireEvent.click(screen.getByRole("button", { name: "Áp dụng bộ lọc" }));
        expect(state.orders.mock.calls.at(-1)![1]).toMatchObject({ from: "2026-12-05T17:00:00.000Z", to: "2026-12-06T16:59:59.999Z" });
    });

    it("uses half-hour dropdowns and shares the applied Vietnam time range with select-all totals", () => {
        render(<OrderPreparation teamId="team-a" />);
        filterDetails();
        const fromTime = screen.getByRole("combobox", { name: "Từ giờ" });
        const toTime = screen.getByRole("combobox", { name: "Đến giờ" });
        expect(fromTime).toBeDisabled();
        expect(toTime).toBeDisabled();
        fireEvent.change(screen.getByLabelText("Từ ngày"), { target: { value: "2026-12-07" } });
        fireEvent.change(screen.getByLabelText("Đến ngày"), { target: { value: "2026-12-07" } });
        const hours = within(fromTime).getAllByRole("option").slice(1).map(option => option.textContent);
        expect(hours).toHaveLength(48);
        expect(hours.slice(0, 4)).toEqual(["00:00", "00:30", "01:00", "01:30"]);
        expect(hours.at(-1)).toBe("23:30");

        fireEvent.change(fromTime, { target: { value: "07:30" } });
        fireEvent.change(toTime, { target: { value: "08:00" } });
        expect(state.orders.mock.calls.at(-1)![1]).toEqual({});
        fireEvent.click(screen.getByRole("button", { name: "Áp dụng bộ lọc" }));
        const range = { from: "2026-12-07T00:30:00.000Z", to: "2026-12-07T01:00:59.999Z" };
        expect(state.orders.mock.calls.at(-1)).toEqual(["team-a", range, 1]);
        fireEvent.click(screen.getByRole("button", { name: "Chọn tất cả 140 đơn phù hợp" }));
        expect(state.summary.mock.calls.at(-1)).toEqual(["team-a", range, { mode: "ALL", excludedOrderIds: [] }, true]);

        filterDetails();
        fireEvent.change(screen.getByLabelText("Từ ngày"), { target: { value: "" } });
        expect(fromTime).toBeDisabled();
        expect(fromTime).toHaveValue("");
        fireEvent.click(screen.getByRole("button", { name: "Xóa bộ lọc" }));
        expect(toTime).toHaveValue("");
        expect(state.orders.mock.calls.at(-1)![1]).toEqual({});
    });

    it("keeps selected orders and shows an error if the end time comes before the start time", () => {
        render(<OrderPreparation teamId="team-a" />);
        choose("OIY-001");
        filterDetails();
        fireEvent.change(screen.getByLabelText("Từ ngày"), { target: { value: "2026-12-07" } });
        fireEvent.change(screen.getByLabelText("Đến ngày"), { target: { value: "2026-12-07" } });
        fireEvent.change(screen.getByRole("combobox", { name: "Từ giờ" }), { target: { value: "08:30" } });
        fireEvent.change(screen.getByRole("combobox", { name: "Đến giờ" }), { target: { value: "08:00" } });
        fireEvent.click(screen.getByRole("button", { name: "Áp dụng bộ lọc" }));
        expect(screen.getByRole("alert")).toHaveTextContent(/giờ kết thúc/i);
        expect(latestSelection()).toEqual({ mode: "EXPLICIT", orderIds: ["001"] });
        expect(state.orders.mock.calls.at(-1)![1]).toEqual({});
    });

    it("clears filters and selections with a single action", () => {
        render(<OrderPreparation teamId="team-a" />);
        fireEvent.change(screen.getByLabelText("Tìm đơn hàng"), { target: { value: "ABC" } });
        fireEvent.click(screen.getByRole("button", { name: "Áp dụng bộ lọc" }));
        choose("OIY-001");
        fireEvent.click(screen.getByRole("button", { name: "Xóa bộ lọc" }));
        expect(screen.getByLabelText("Tìm đơn hàng")).toHaveValue("");
        expect(latestSelection()).toEqual({ mode: "EXPLICIT", orderIds: [] });
        expect(state.orders.mock.calls.at(-1)![1].q).toBeUndefined();
    });

    it.each(["loading", "error", "fetching"])("does not copy stale summary while the newest summary is %s", (kind) => {
        const view = render(<OrderPreparation teamId="team-a" />);
        choose("OIY-001");
        Object.assign(state, { summaryLoading: kind === "loading", summaryError: kind === "error", summaryFetching: kind === "fetching" });
        view.rerender(<OrderPreparation teamId="team-a" />);
        expect(screen.getByRole("button", { name: "Sao chép danh sách" })).toBeDisabled();
    });

    it("warns about unresolved combos and copies only the successful server summary", async () => {
        state.unresolved = true;
        render(<OrderPreparation teamId="team-a" teamName="Nhóm Một" />);
        choose("OIY-001");
        const summary = screen.getByRole("complementary", { name: "Mặt hàng chuẩn bị" });
        expect(within(summary).getByText(/combo.*chưa.*tách/i)).toBeVisible();
        expect(within(summary).getByText("Giá trị đơn hàng")).toBeVisible();
        fireEvent.click(screen.getByRole("button", { name: "Sao chép danh sách" }));
        await waitFor(() => expect(state.clipboard).toHaveBeenCalledOnce());
        expect(state.toast).toHaveBeenCalledExactlyOnceWith({ variant: "success", title: "Đã sao chép danh sách mặt hàng", description: "1 đơn · 2 món" });
        expect(state.clipboard.mock.calls[0][0]).toContain("Nhóm Một");
        expect(state.clipboard.mock.calls[0][0]).toContain(item.name);
        expect(state.clipboard.mock.calls[0][0]).not.toContain("HIDDEN-SKU");
    });

    it("shows a recoverable copy failure without discarding the selection", async () => {
        state.clipboard.mockRejectedValueOnce(new Error("denied"));
        render(<OrderPreparation teamId="team-a" />);
        choose("OIY-001");
        fireEvent.click(screen.getByRole("button", { name: "Sao chép danh sách" }));
        await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/chưa sao chép/i));
        expect(latestSelection().orderIds).toEqual(["001"]);
    });

    it("shows list loading, a retryable error and an honest empty state", () => {
        state.listLoading = true;
        const view = render(<OrderPreparation teamId="team-a" />);
        expect(screen.getByText("Đang tải đơn hàng…")).toBeVisible();
        Object.assign(state, { listLoading: false, listError: true });
        view.rerender(<OrderPreparation teamId="team-a" />);
        fireEvent.click(screen.getByRole("button", { name: "Tải lại danh sách" }));
        expect(state.refreshOrders).toHaveBeenCalledOnce();
        Object.assign(state, { listError: false, empty: true });
        view.rerender(<OrderPreparation teamId="team-a" />);
        expect(screen.getByText("Không có đơn phù hợp với bộ lọc.")).toBeVisible();
        expect(screen.queryByRole("button", { name: /Chọn tất cả 0/ })).not.toBeInTheDocument();
    });

    it("refreshes both list and selected totals on request", () => {
        render(<OrderPreparation teamId="team-a" />);
        choose("OIY-001");
        fireEvent.click(screen.getByRole("button", { name: "Làm mới dữ liệu" }));
        expect(state.refreshOrders).toHaveBeenCalledOnce();
        expect(state.refreshSummary).toHaveBeenCalledOnce();
    });

    it("returns to a valid page when refreshed orders no longer fill the current page", () => {
        const view = render(<OrderPreparation teamId="team-a" />);
        fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
        Object.assign(state, { total: 1, listFetching: true });
        view.rerender(<OrderPreparation teamId="team-a" />);
        expect(state.orders.mock.calls.at(-1)![2]).toBe(2);
        state.listFetching = false;
        view.rerender(<OrderPreparation teamId="team-a" />);
        expect(state.orders.mock.calls.at(-1)![2]).toBe(1);
        expect(screen.getByText("Trang 1/1 · 1 đơn")).toBeVisible();
    });

    it("does not export items for selected orders the server has since excluded", () => {
        render(<OrderPreparation teamId="team-a" />);
        choose("OIY-001");
        state.summaryCount = 0;
        fireEvent.click(screen.getByRole("checkbox", { name: "Chọn đơn OIY-002" }));
        expect(screen.getByText(/Các đơn đã chọn không còn phù hợp/)).toBeVisible();
        expect(screen.getByRole("button", { name: "Sao chép danh sách" })).toBeDisabled();
    });

    it.each(["resolve", "reject"])("ignores outdated clipboard %s after the selected orders change", async (result) => {
        let settle!: () => void;
        state.clipboard.mockImplementationOnce(() => new Promise<void>((resolve, reject) => { settle = () => result === "resolve" ? resolve() : reject(new Error("denied")); }));
        render(<OrderPreparation teamId="team-a" />);
        choose("OIY-001");
        fireEvent.click(screen.getByRole("button", { name: "Sao chép danh sách" }));
        choose("OIY-002");
        await act(async () => settle());
        expect(state.toast).not.toHaveBeenCalled();
        expect(screen.queryByText(/Chưa sao chép được danh sách/)).not.toBeInTheDocument();
        expect(latestSelection().orderIds).toEqual(["001", "002"]);
        expect(screen.getByRole("button", { name: "Sao chép danh sách" })).toBeEnabled();
    });

    it("ignores an old clipboard success while the selected summary is refreshing", async () => {
        let settle!: () => void;
        state.clipboard.mockImplementationOnce(() => new Promise<void>(resolve => { settle = resolve; }));
        const view = render(<OrderPreparation teamId="team-a" />);
        choose("OIY-001");
        fireEvent.click(screen.getByRole("button", { name: "Sao chép danh sách" }));
        state.summaryFetching = true;
        view.rerender(<OrderPreparation teamId="team-a" />);
        await act(async () => settle());
        expect(state.toast).not.toHaveBeenCalled();
        expect(screen.getByRole("button", { name: "Sao chép danh sách" })).toBeDisabled();
    });
});
