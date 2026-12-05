import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { AxiosRequestConfig } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminWarehouse } from "./admin-warehouse";

const request = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/custom-instance", () => ({ customInstance: request }));

const team = { id: "team-1", name: "Đội A", leaders: [{ id: "leader-1", name: "Nguyễn An" }] };
const summary = {
  id: "batch-1", name: "Đợt sáng", createdAt: "2026-12-05T08:00:00.000Z",
  teamId: team.id, teamName: team.name, leaderId: team.leaders[0].id,
  leaderName: team.leaders[0].name, totalOrders: 3, atCentral: 2, atLeader: 1,
  atVolunteer: 0, delivered: 0, cancelled: 0,
};
const pick = { variantId: "tea", name: "Trà đào", sku: "TRA-01", quantity: 6, teamSupply: 2, centralRequired: 4, centralRemaining: 3 };
const detail = {
  ...summary,
  pickList: [pick],
  orders: [
    { id: "ready", code: "ORD-001", customerName: "Khách A", volunteerName: "Bình", paymentStatus: "SUCCESS", phase: "AT_CENTRAL", items: [{ ...pick, volunteerHeld: 0 }] },
    { id: "shortage", code: "ORD-002", customerName: "Khách B", paymentStatus: "PENDING", phase: "NEEDS_STOCK", items: [] },
    { id: "dispatched", code: "ORD-003", customerName: "Khách C", paymentStatus: "PENDING", phase: "AT_LEADER", items: [] },
  ],
};

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><AdminWarehouse /></QueryClientProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  request.mockImplementation(async ({ url, method, params }: AxiosRequestConfig) => {
    if (url === "/api/admin/warehouse/batches") {
      return { data: [{ id: "legacy-1", name: "Đợt bàn giao cũ", total_orders: 1, handed_over: 0 }], total: 1, page: 1, limit: 6 };
    }
    if (url === "/api/admin/warehouse/batches/legacy-1") {
      return { id: "legacy-1", name: "Đợt bàn giao cũ", orders: [{
        id: "legacy-order", code: "ORD-V1", customer_name: "Khách cũ", recipient_name: "TNV cũ",
        team_name: team.name, status: "WAITING", payment_status: "SUCCESS", paymentMethod: "CASH", items: [],
      }] };
    }
    if (url?.endsWith("/options")) return { teams: [team] };
    if (url?.endsWith("/candidates")) {
      const index = params.page === 1 ? 1 : 2;
      return { data: [{ id: `candidate-${index}`, code: `ORD-00${index}`, customerName: "Khách đặt", paymentStatus: "PENDING", legacy: index === 1 }], total: 16 };
    }
    if (url?.endsWith("/batches") && method === "POST") return { id: summary.id };
    if (url?.endsWith("/batches")) return { data: [summary], total: 1 };
    if (url?.endsWith("/batches/batch-1")) return detail;
    if (url?.endsWith("/stock/orders")) return { data: [{
      id: "recovery", code: "ORD-BOM", customerName: "Khách bom", volunteerName: "Bình", phase: "CANCELLED",
      items: [{ ...pick, volunteerHeld: 2, leaderHeld: 1 }],
    }], total: 1 };
    if (url?.endsWith("/stock")) return { data: [{ ...pick, teamId: team.id, teamName: team.name, leaderId: summary.leaderId, leaderName: summary.leaderName, atLeader: 4, available: 2, atVolunteer: 3, pendingRecovery: 1, damaged: 1 }] };
    if (url?.endsWith("/dispatch") || url?.endsWith("/stock/settle")) return { ok: true };
    throw new Error(`Unexpected request ${method} ${url}`);
  });
});

describe("warehouse team workflow for admins", () => {
  it("offers each batch order's QR in the expanded product details", async () => {
    setup();
    fireEvent.click((await screen.findAllByRole("button", { name: /Mở đợt Đợt sáng/ }))[0]);
    const dialog = within(await screen.findByRole("dialog", { name: "Đợt sáng" }));
    for (const code of ["ORD-001", "ORD-002", "ORD-003"]) {
      fireEvent.click((await dialog.findAllByRole("button", { name: code }))[0]);
      expect(dialog.getAllByRole("button", { name: "Xem mã QR" }).length).toBeGreaterThan(0);
    }
    expect(request.mock.calls.some(([config]) => config.url.endsWith("/payment-intent"))).toBe(false);
  });

  it("creates a team batch with the manager and selections from multiple pages", async () => {
    setup();
    fireEvent.click(await screen.findByRole("button", { name: "Chốt đợt" }));
    const dialog = within(screen.getByRole("dialog", { name: "Chốt đợt gom đơn" }));
    fireEvent.change(dialog.getByLabelText("Tên đợt"), { target: { value: "Đợt sáng" } });
    fireEvent.change(dialog.getByLabelText("Đội bán hàng"), { target: { value: team.id } });
    fireEvent.change(dialog.getByLabelText("Trưởng nhóm nhận"), { target: { value: team.leaders[0].id } });
    fireEvent.click(await dialog.findByRole("checkbox", { name: "Chọn đơn ORD-001" }));
    expect(dialog.getByText("Từ đợt cũ")).toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: "Sau" }));
    fireEvent.click(await dialog.findByRole("checkbox", { name: "Chọn đơn ORD-002" }));
    fireEvent.change(dialog.getByRole("searchbox"), { target: { value: "ORD-001" } });
    expect(await dialog.findByRole("checkbox", { name: "Chọn đơn ORD-001" })).toBeChecked();
    fireEvent.click(dialog.getByRole("button", { name: "Chốt đợt" }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({
      method: "POST", data: { name: "Đợt sáng", teamId: team.id, leaderId: summary.leaderId, orderIds: ["candidate-1", "candidate-2"] },
    })));
    expect(await screen.findByRole("dialog", { name: "Đợt sáng" })).toBeInTheDocument();
  });

  it("opens details only on click and excludes shortages from dispatching ready orders", async () => {
    setup();
    const batch = await screen.findAllByRole("button", { name: /Mở đợt Đợt sáng/ });
    expect(request.mock.calls.some(([config]) => config.url.endsWith("/batches/batch-1"))).toBe(false);
    fireEvent.click(batch[0]);
    const dialog = within(await screen.findByRole("dialog", { name: "Đợt sáng" }));
    expect(await dialog.findByRole("table", { name: "Số lượng cần soạn" })).toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: "Bàn giao các đơn đủ hàng" }));
    const confirm = within(screen.getByRole("alertdialog", { name: "Xác nhận bàn giao cho trưởng nhóm" }));
    fireEvent.click(confirm.getByRole("button", { name: "Xác nhận bàn giao" }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({ data: {
      orderIds: ["ready"], action: "DISPATCH",
    } })));
    fireEvent.click(dialog.getAllByRole("button", { name: "Đã bổ sung ORD-002" })[0]);
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({ data: {
      orderIds: ["shortage"], action: "READY",
    } })));
  });

  it("shows the linked TNV before receipt and omits the action column once the batch is handed over", async () => {
    const fetch = request.getMockImplementation()!;
    request.mockImplementation(async (config: AxiosRequestConfig) => {
      if (!config.url?.endsWith("/batches/batch-1")) return fetch(config);
      return {
        ...summary, atCentral: 0, atLeader: 2, atVolunteer: 1,
        pickList: [{ ...pick, centralRemaining: 0 }],
        orders: [
          { ...detail.orders[0], phase: "AT_LEADER", volunteerName: null, suggestedVolunteerName: "TNV gắn với đơn" },
          { ...detail.orders[1], phase: "AT_VOLUNTEER", volunteerName: "Người đã nhận", suggestedVolunteerName: "Người bán khác" },
          { ...detail.orders[2], phase: "AT_LEADER", volunteerName: null, suggestedVolunteerName: null },
        ],
      };
    });
    setup();
    fireEvent.click((await screen.findAllByRole("button", { name: /Mở đợt Đợt sáng/ }))[0]);
    const dialog = within(await screen.findByRole("dialog", { name: "Đợt sáng" }));
    const orders = within(await dialog.findByRole("table", { name: "Đơn trong đợt" }));
    const waiting = within(orders.getByRole("row", { name: /ORD-001/ }));
    expect(waiting.getByText("TNV gắn với đơn")).toBeInTheDocument();
    expect(waiting.getByText("Theo đơn · Chưa nhận hàng")).toBeInTheDocument();
    const received = within(orders.getByRole("row", { name: /ORD-002/ }));
    expect(received.getByText("Người đã nhận")).toBeInTheDocument();
    expect(received.queryByText("Người bán khác")).not.toBeInTheDocument();
    expect(orders.getByText("Chưa xác định TNV")).toBeInTheDocument();
    expect(orders.queryByRole("columnheader", { name: "Thao tác" })).not.toBeInTheDocument();
  });

  it("filters batch results by warehouse team and leader", async () => {
    setup();
    await screen.findByRole("option", { name: team.name });
    fireEvent.change(screen.getByLabelText("Đội bán hàng"), { target: { value: team.id } });
    await waitFor(() => expect(screen.getByRole("option", { name: "Nguyễn An" })).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("Trưởng nhóm"), { target: { value: team.leaders[0].id } });
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({
      url: "/api/admin/warehouse/team-flow/batches",
      params: expect.objectContaining({ teamId: team.id, leaderId: team.leaders[0].id, page: 1 }),
    })));
  });

  it("shows the canceled orders still holding stock, balanced by holder", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Hàng theo người giữ" }));
    fireEvent.click((await screen.findAllByRole("button", { name: "Xem đơn của Trà đào" }))[0]);
    const dialog = within(screen.getByRole("dialog", { name: "Theo dõi Trà đào" }));
    expect(await dialog.findByText("ORD-BOM")).toBeInTheDocument();
    expect(dialog.getByText("TNV Bình · Đang giữ 2")).toBeInTheDocument();
    expect(dialog.getByText("Trưởng nhóm đang giữ 1")).toBeInTheDocument();
    expect(request).toHaveBeenCalledWith(expect.objectContaining({
      params: expect.objectContaining({ teamId: team.id, leaderId: summary.leaderId, variantId: "tea" }),
    }));
  });

  it("opens legacy batches for read-only history", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Lịch sử cũ" }));
    fireEvent.click(await screen.findByRole("button", { name: "Đợt bàn giao cũ 0/1 đã giao" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Đợt bàn giao cũ" }));
    expect(await dialog.findByText("ORD-V1")).toBeInTheDocument();
    expect(dialog.getByText("Tiền mặt")).toBeVisible();
    expect(dialog.getByRole("button", { name: "Xem mã QR" })).toBeEnabled();
    expect(dialog.queryByRole("button", { name: /giao|bổ sung/ })).not.toBeInTheDocument();
  });

  it("retries the same settlement request after a network failure", async () => {
    const implementation = request.getMockImplementation()!;
    let failures = 0;
    request.mockImplementation((config: AxiosRequestConfig) => {
      if (config.url?.endsWith("/stock/settle") && failures++ === 0) return Promise.reject(new Error("Mất kết nối"));
      return implementation(config);
    });
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Hàng theo người giữ" }));
    fireEvent.click((await screen.findAllByRole("button", { name: "Nhận lại Trà đào" }))[0]);
    const dialog = within(screen.getByRole("dialog", { name: "Nhận hàng về kho tổng" }));
    fireEvent.change(dialog.getByRole("spinbutton", { name: "Số lượng xác nhận" }), { target: { value: "1" } });
    fireEvent.click(dialog.getByRole("button", { name: "Xác nhận đã nhận" }));
    expect(await dialog.findByRole("alert")).toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: "Xác nhận đã nhận" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const settlements = request.mock.calls.map(([value]) => value).filter(({ url }) => url.endsWith("/stock/settle"));
    expect(settlements).toHaveLength(2);
    expect(settlements[0].data).toEqual(settlements[1].data);
    expect(settlements[0].data).toMatchObject({
      teamId: team.id, leaderId: summary.leaderId, action: "RETURN_CENTRAL",
      items: [{ variantId: "tea", quantity: 1 }],
    });
  });
});
