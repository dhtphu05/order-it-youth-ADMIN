import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { AxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminWarehouse } from "./admin-warehouse";

const request = vi.hoisted(() => vi.fn());
vi.mock("@/components/orders/order-payment-method-control", () => ({
    OrderPaymentMethodControl: ({ code }: { code: string }) => <div role="group" aria-label={`Sửa phương thức ${code}`} />,
}));

vi.mock("@/lib/api/custom-instance", () => ({ customInstance: request }));

const team = { id: "team-1", name: "Đội A", leaders: [{ id: "leader-1", name: "Nguyễn An" }] };
const secondTeam = {
  id: "team-2", name: "Đội B",
  leaders: [{ id: "leader-2", name: "Lê Mai" }, { id: "leader-3", name: "Phạm Tâm" }],
};

function previewLine(quantity: number, teamSupply: number) {
  return { variantId: "tea", name: "Trà đào", sku: "TRA-01", quantity, teamSupply, centralRequired: quantity - teamSupply };
}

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
  request.mockImplementation(async ({ url, method, params, data }: AxiosRequestConfig) => {
    if (url === "/api/admin/warehouse/batches") {
      return { data: [{ id: "legacy-1", name: "Đợt bàn giao cũ", total_orders: 1, handed_over: 0 }], total: 1, page: 1, limit: 6 };
    }
    if (url === "/api/admin/warehouse/batches/legacy-1") {
      return { id: "legacy-1", name: "Đợt bàn giao cũ", orders: [{
        id: "legacy-order", code: "ORD-V1", customer_name: "Khách cũ", recipient_name: "TNV cũ",
        team_name: team.name, status: "WAITING", payment_status: "SUCCESS", paymentMethod: "CASH", items: [],
      }] };
    }
    if (url?.endsWith("/options")) return { teams: [team, secondTeam] };
    if (url?.endsWith("/preview") && method === "POST") {
      const leaderSelected = data.leaders.some(({ leaderId }: { leaderId: string }) => leaderId === "leader-2");
      return {
        computedAt: "2026-12-05T08:00:00.000Z",
        totalOrders: 4, paidOrders: 2, pendingOrders: 2,
        items: [previewLine(9, leaderSelected ? 3 : 2), {
          ...previewLine(1, 1), variantId: "water", name: "Nước", sku: "NUOC-01",
        }],
        teams: [
          { teamId: team.id, teamName: team.name, leaderId: "leader-1", leaderName: "Nguyễn An",
            totalOrders: 2, paidOrders: 1, pendingOrders: 1, invalidOrderCodes: [], items: [previewLine(6, 2)] },
          { teamId: secondTeam.id, teamName: secondTeam.name,
            leaderId: leaderSelected ? "leader-2" : null, leaderName: leaderSelected ? "Lê Mai" : null,
            totalOrders: 2, paidOrders: 1, pendingOrders: 1, invalidOrderCodes: ["ORD-CŨ"],
            items: [previewLine(3, leaderSelected ? 1 : 0)] },
        ],
      };
    }
    if (url === "/api/admin/statistics/items") {
      return {
        teams: [
          { id: team.id, name: team.name, isActive: true },
          { id: secondTeam.id, name: secondTeam.name, isActive: true },
          { id: "retired-team", name: "Đội cũ", isActive: false },
        ],
        items: [
          { id: "variant:tea", kind: "variant", name: "Trà đào", sku: "TRA-01", paidQuantity: 8, pendingQuantity: 3, totalQuantity: 11 },
          { id: "combo:set", kind: "combo", name: "Combo trà", sku: null, paidQuantity: 2, pendingQuantity: 0, totalQuantity: 2 },
        ],
      };
    }
    if (url?.endsWith("/candidates/volunteers")) return { volunteers: [{ id: "volunteer-1", name: "Nguyễn Bình" }] };
    if (url?.endsWith("/candidates")) {
      const index = params.page === 1 ? 1 : 2;
      return { data: [{ id: `candidate-${index}`, code: `ORD-00${index}`, customerName: "Khách đặt", paymentStatus: "PENDING", legacy: index === 1, delivered: index === 1 }], total: 16 };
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

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("warehouse preparation and item sales", () => {
  it("copies only the positive quantities shown in the all-team preview with unresolved notes", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { clipboard: { writeText } }));
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Xem trước gom đơn" }));
    const table = await screen.findByRole("table", { name: "Số lượng cần chuẩn bị" });
    expect(screen.getByText(/Đơn đã giao khách vẫn nằm trong tổng của đợt/)).toBeVisible();
    const tea = within(table).getByRole("row", { name: /Trà đào/ });
    expect(within(tea).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["Trà đàoTRA-01", "9", "2", "7"]);
    fireEvent.click(screen.getByRole("button", { name: "Sao chép danh sách đặt hàng" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
    const [text] = writeText.mock.calls[0];
    expect(text).toContain("TRA-01");
    expect(text).toContain("ORD-CŨ");
    expect(text).toContain("Chưa trừ hàng dư");
    expect(text).not.toContain("NUOC-01");
  });

  it("filters preview quantities by Vietnam time and carries the range into a new batch", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { clipboard: { writeText } }));
    const fetch = request.getMockImplementation()!;
    request.mockImplementation(async (config: AxiosRequestConfig) => {
      const result = await fetch(config);
      return config.url?.endsWith("/preview") && config.data.to === "2026-12-07T04:00:59.999Z"
        ? { ...result, totalOrders: 1, paidOrders: 1, pendingOrders: 0, items: [previewLine(3, 0)] }
        : result;
    });
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Xem trước gom đơn" }));
    await screen.findByRole("table", { name: "Số lượng cần chuẩn bị" });
    fireEvent.change(screen.getByLabelText("Ngày tạo từ"), { target: { value: "2026-12-07" } });
    fireEvent.change(screen.getByLabelText("Ngày tạo đến"), { target: { value: "2026-12-07" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Giờ bắt đầu" }), { target: { value: "08:30" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Giờ kết thúc" }), { target: { value: "11:00" } });
    const bounds = { from: "2026-12-07T01:30:00.000Z", to: "2026-12-07T04:00:59.999Z" };
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({
      url: "/api/admin/warehouse/team-flow/preview", data: { leaders: [], ...bounds },
    })));
    const table = await screen.findByRole("table", { name: "Số lượng cần chuẩn bị" });
    const tea = within(table).getByRole("row", { name: /Trà đào/ });
    expect(within(tea).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["Trà đàoTRA-01", "3", "0", "3"]);
    fireEvent.click(screen.getByRole("button", { name: "Sao chép danh sách đặt hàng" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/Thời gian tạo đơn \(giờ Việt Nam\).*08:30.*11:00/)));

    fireEvent.click(screen.getByRole("button", { name: "Chốt đợt" }));
    const dialog = within(screen.getByRole("dialog", { name: "Chốt đợt gom đơn" }));
    fireEvent.change(dialog.getByLabelText("Đội bán hàng"), { target: { value: team.id } });
    expect(dialog.getByLabelText("Giờ bắt đầu")).toHaveValue("08:30");
    expect(dialog.getByLabelText("Giờ kết thúc")).toHaveValue("11:00");
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({
      url: "/api/admin/warehouse/team-flow/candidates", params: expect.objectContaining({ teamId: team.id, ...bounds }),
    })));
  });

  it("hides quantities and disables refresh for an invalid preview range", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Xem trước gom đơn" }));
    await screen.findByRole("table", { name: "Số lượng cần chuẩn bị" });
    fireEvent.change(screen.getByLabelText("Ngày tạo từ"), { target: { value: "2026-12-07" } });
    fireEvent.change(screen.getByLabelText("Ngày tạo đến"), { target: { value: "2026-12-06" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Ngày kết thúc phải từ ngày bắt đầu trở đi.");
    expect(screen.queryByRole("table", { name: "Số lượng cần chuẩn bị" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Làm mới" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Xóa khoảng thời gian" }));
    expect(await screen.findByRole("table", { name: "Số lượng cần chuẩn bị" })).toBeVisible();
  });

  it("keeps each catalog item on one copyable row when the clipboard is unavailable", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("Clipboard unavailable"));
    vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { clipboard: { writeText } }));
    const originalRequest = request.getMockImplementation()!;
    request.mockImplementation(async (config: AxiosRequestConfig) => {
      const result = await originalRequest(config);
      return config.url?.endsWith("/preview") ? {
        ...result,
        items: [{ ...previewLine(2, 0), sku: "-SALE", name: "=Trà\nĐào\tLớn" }],
      } : result;
    });
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Xem trước gom đơn" }));
    fireEvent.click(await screen.findByRole("button", { name: "Sao chép danh sách đặt hàng" }));
    const fallback = await screen.findByRole("textbox", { name: "Chọn nội dung để sao chép" });
    expect((fallback as HTMLTextAreaElement).value).toContain("'-SALE\t'=Trà Đào Lớn\t2");
  });

  it("drills into a team, recalculates after selecting a leader, and prefills the existing batch picker", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Xem trước gom đơn" }));
    fireEvent.click(await screen.findByRole("button", { name: /Xem đội Đội B/ }));
    expect(screen.getByLabelText("Phạm vi xem")).toHaveValue("team-2");
    fireEvent.change(screen.getByLabelText("Trưởng nhóm nhận"), { target: { value: "leader-2" } });
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({
      url: "/api/admin/warehouse/team-flow/preview",
      method: "POST",
      data: { leaders: [{ teamId: "team-2", leaderId: "leader-2" }] },
    })));
    await waitFor(() => {
      const table = screen.getByRole("table", { name: "Số lượng cần chuẩn bị" });
      const tea = within(table).getByRole("row", { name: /Trà đào/ });
      expect(within(tea).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["Trà đàoTRA-01", "3", "1", "2"]);
    });
    fireEvent.click(screen.getByRole("button", { name: "Chốt đợt" }));
    const dialog = within(screen.getByRole("dialog", { name: "Chốt đợt gom đơn" }));
    expect(dialog.getByLabelText("Đội bán hàng")).toHaveValue("team-2");
    expect(dialog.getByLabelText("Trưởng nhóm nhận")).toHaveValue("leader-2");
    expect(request.mock.calls.some(([config]) => config.url.endsWith("/batches") && config.method === "POST")).toBe(false);
  });

  it("keeps the selected team and date-time range in both directions between preview and sales", async () => {
    setup();
    await screen.findByRole("button", { name: "Chốt đợt" });
    fireEvent.click(screen.getByRole("button", { name: "Xem trước gom đơn" }));
    fireEvent.change(screen.getByLabelText("Phạm vi xem"), { target: { value: team.id } });
    fireEvent.change(screen.getByLabelText("Ngày tạo từ"), { target: { value: "2026-12-07" } });
    fireEvent.change(screen.getByLabelText("Ngày tạo đến"), { target: { value: "2026-12-07" } });
    fireEvent.change(screen.getByLabelText("Giờ bắt đầu"), { target: { value: "08:30" } });
    fireEvent.change(screen.getByLabelText("Giờ kết thúc"), { target: { value: "11:00" } });

    fireEvent.click(screen.getByRole("button", { name: "Số lượng bán" }));
    await screen.findByRole("table", { name: "Số lượng bán theo mặt hàng" });
    expect(screen.getByLabelText("Đội bán hàng")).toHaveValue(team.id);
    expect(screen.getByLabelText("Ngày tạo từ")).toHaveValue("2026-12-07");
    expect(screen.getByLabelText("Giờ bắt đầu")).toHaveValue("08:30");
    expect(screen.getByLabelText("Ngày tạo đến")).toHaveValue("2026-12-07");
    expect(screen.getByLabelText("Giờ kết thúc")).toHaveValue("11:00");
    expect(request).toHaveBeenCalledWith(expect.objectContaining({
      url: "/api/admin/statistics/items",
      params: { teamId: team.id, from: "2026-12-07T01:30:00.000Z", to: "2026-12-07T04:00:59.999Z" },
    }));
    fireEvent.click(screen.getByRole("button", { name: "Chốt đợt" }));
    const dialog = within(screen.getByRole("dialog", { name: "Chốt đợt gom đơn" }));
    expect(dialog.getByLabelText("Đội bán hàng")).toHaveValue(team.id);
    expect(dialog.getByLabelText("Giờ kết thúc")).toHaveValue("11:00");
    fireEvent.click(dialog.getByRole("button", { name: "Hủy" }));

    fireEvent.change(screen.getByLabelText("Đội bán hàng"), { target: { value: secondTeam.id } });
    fireEvent.change(screen.getByLabelText("Giờ kết thúc"), { target: { value: "11:30" } });

    fireEvent.click(screen.getByRole("button", { name: "Xem trước gom đơn" }));
    expect(screen.getByLabelText("Phạm vi xem")).toHaveValue(secondTeam.id);
    expect(screen.getByLabelText("Giờ kết thúc")).toHaveValue("11:30");
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({
      url: "/api/admin/warehouse/team-flow/preview",
      data: { leaders: [], from: "2026-12-07T01:30:00.000Z", to: "2026-12-07T04:30:59.999Z" },
    })));
    fireEvent.click(screen.getByRole("button", { name: "Xóa khoảng thời gian" }));
    fireEvent.click(screen.getByRole("button", { name: "Số lượng bán" }));
    await screen.findByRole("table", { name: "Số lượng bán theo mặt hàng" });
    expect(screen.getByLabelText("Đội bán hàng")).toHaveValue(secondTeam.id);
    expect(screen.getByLabelText("Ngày tạo từ")).toHaveValue("");
    expect(screen.getByLabelText("Giờ kết thúc")).toHaveValue("");
  });

  it("keeps an inactive sales team selected and explains its preview scope", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Số lượng bán" }));
    await screen.findByRole("option", { name: "Đội cũ · Ngừng hoạt động" });
    fireEvent.change(screen.getByLabelText("Đội bán hàng"), { target: { value: "retired-team" } });
    fireEvent.click(screen.getByRole("button", { name: "Xem trước gom đơn" }));
    expect(screen.getByLabelText("Phạm vi xem")).toHaveValue("retired-team");
    expect(screen.getByText(/Đội đã ngừng hoạt động.*Số lượng bán/)).toBeVisible();
    expect(screen.queryByRole("table", { name: "Số lượng cần chuẩn bị" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Số lượng bán" }));
    expect(screen.getByLabelText("Đội bán hàng")).toHaveValue("retired-team");
    await screen.findByRole("table", { name: "Số lượng bán theo mặt hàng" });
  });

  it("shows paid and pending quantities and filters sales by Vietnam time and team", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Số lượng bán" }));
    const table = await screen.findByRole("table", { name: "Số lượng bán theo mặt hàng" });
    expect(within(table).getByRole("row", { name: /Trà đào/ })).toHaveTextContent("8311");
    expect(within(table).getByRole("row", { name: /Combo trà/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Đội cũ · Ngừng hoạt động" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Đội bán hàng"), { target: { value: "retired-team" } });
    fireEvent.change(screen.getByLabelText("Ngày tạo từ"), { target: { value: "2026-12-07" } });
    const start = screen.getByRole("combobox", { name: "Giờ bắt đầu" });
    fireEvent.change(start, { target: { value: "08:30" } });
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({
      url: "/api/admin/statistics/items", params: { teamId: "retired-team", from: "2026-12-07T01:30:00.000Z" },
    })));
    fireEvent.change(screen.getByLabelText("Ngày tạo đến"), { target: { value: "2026-12-07" } });
    const end = screen.getByRole("combobox", { name: "Giờ kết thúc" });
    fireEvent.change(end, { target: { value: "11:30" } });
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({
      url: "/api/admin/statistics/items", params: { teamId: "retired-team", from: "2026-12-07T01:30:00.000Z", to: "2026-12-07T04:30:59.999Z" },
    })));
    fireEvent.change(end, { target: { value: "08:00" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Giờ kết thúc phải từ giờ bắt đầu trở đi.");
    expect(screen.queryByRole("table", { name: "Số lượng bán theo mặt hàng" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Xóa bộ lọc" }));
    expect(await screen.findByRole("table", { name: "Số lượng bán theo mặt hàng" })).toBeVisible();
  });
});

describe("warehouse team workflow for admins", () => {
  it("shows a failed delivery and the TNV still holding the order separately from payment", async () => {
    const baseRequest = request.getMockImplementation();
    request.mockImplementation(async (config: AxiosRequestConfig) => {
      if (config.url?.endsWith("/batches/batch-1")) {
        return {
          ...detail,
          orders: [{
            ...detail.orders[0],
            batchId: "batch-1",
            amountVnd: 45000,
            phase: "AT_VOLUNTEER",
            deliveryStatus: "FAILED",
            deliveryAttempts: 2,
            deliveryFailedReason: "Khách hẹn chiều mai",
          }],
        };
      }
      if (config.url?.endsWith("/delivery-history")) return {
        data: [{
          id: "event-1",
          kind: "FAILED",
          reason: "Khách chưa có mặt lần đầu",
          createdAt: "2026-12-06T05:30:00Z",
          actorName: "Bình",
        }],
      };
      return baseRequest?.(config);
    });
    setup();
    fireEvent.click((await screen.findAllByRole("button", { name: /Mở đợt Đợt sáng/ }))[0]);
    const table = await screen.findByRole("table", { name: "Đơn trong đợt" });
    const row = within(table).getByRole("row", { name: /ORD-001/ });
    expect(within(row).getByText("Giao thất bại")).toBeVisible();
    expect(within(row).getByText("Đã thanh toán")).toBeVisible();
    expect(within(row).getByText("TNV đang giữ hàng")).toBeVisible();
    expect(within(row).getByText("Bình")).toBeVisible();
    fireEvent.click(within(row).getByRole("button", { name: "ORD-001" }));
    expect(within(table).getByText("Khách hẹn chiều mai")).toBeVisible();
    expect(within(table).getByText(/2 lần thất bại/)).toBeVisible();
    expect(await within(table).findByText("Khách chưa có mặt lần đầu")).toBeVisible();
  });

  it("offers each batch order's QR in the expanded product details", async () => {
    setup();
    fireEvent.click((await screen.findAllByRole("button", { name: /Mở đợt Đợt sáng/ }))[0]);
    const dialog = within(await screen.findByRole("dialog", { name: "Đợt sáng" }));
    for (const code of ["ORD-001", "ORD-002", "ORD-003"]) {
      fireEvent.click((await dialog.findAllByRole("button", { name: code }))[0]);
      expect(dialog.getAllByRole("button", { name: "QR của đơn" }).length).toBeGreaterThan(0);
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
    expect(dialog.getByText("Đã giao khách")).toBeInTheDocument();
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

  it("selects and clears the current page without losing selections on other pages", async () => {
    setup();
    fireEvent.click(await screen.findByRole("button", { name: "Chốt đợt" }));
    const dialog = within(screen.getByRole("dialog", { name: "Chốt đợt gom đơn" }));
    fireEvent.change(dialog.getByLabelText("Đội bán hàng"), { target: { value: team.id } });
    fireEvent.click(await dialog.findByRole("button", { name: "Chọn cả trang" }));
    expect(dialog.getByRole("checkbox", { name: "Chọn đơn ORD-001" })).toBeChecked();
    fireEvent.click(dialog.getByRole("button", { name: "Sau" }));
    await dialog.findByRole("checkbox", { name: "Chọn đơn ORD-002" });
    fireEvent.click(dialog.getByRole("button", { name: "Chọn cả trang" }));
    expect(dialog.getByText("Đã chọn 2 đơn")).toBeVisible();
    fireEvent.click(dialog.getByRole("button", { name: "Bỏ chọn cả trang" }));
    expect(dialog.getByText("Đã chọn 1 đơn")).toBeVisible();
    fireEvent.click(dialog.getByRole("button", { name: "Trước" }));
    expect(await dialog.findByRole("checkbox", { name: "Chọn đơn ORD-001" })).toBeChecked();
    fireEvent.change(dialog.getByLabelText("Ngày tạo từ"), { target: { value: "2026-12-07" } });
    expect(await dialog.findByRole("checkbox", { name: "Chọn đơn ORD-001" })).not.toBeChecked();
  });

  it("submits all filtered orders across pages with per-order exceptions, including more than 200", async () => {
    const fetch = request.getMockImplementation()!;
    request.mockImplementation(async (config: AxiosRequestConfig) => {
      const response = await fetch(config);
      return config.url?.endsWith("/candidates") ? { ...response, total: 205 } : response;
    });
    setup();
    fireEvent.click(await screen.findByRole("button", { name: "Chốt đợt" }));
    const dialog = within(screen.getByRole("dialog", { name: "Chốt đợt gom đơn" }));
    fireEvent.change(dialog.getByLabelText("Tên đợt"), { target: { value: "Đợt sáng" } });
    fireEvent.change(dialog.getByLabelText("Đội bán hàng"), { target: { value: team.id } });
    fireEvent.change(dialog.getByLabelText("Trưởng nhóm nhận"), { target: { value: summary.leaderId } });
    fireEvent.change(dialog.getByLabelText("Thanh toán"), { target: { value: "PENDING" } });
    await dialog.findByRole("option", { name: "Nguyễn Bình" });
    fireEvent.change(dialog.getByLabelText("Tình nguyện viên"), { target: { value: "volunteer-1" } });
    fireEvent.change(dialog.getByLabelText("Ngày tạo từ"), { target: { value: "2026-12-06" } });
    fireEvent.change(dialog.getByLabelText("Ngày tạo đến"), { target: { value: "2026-12-07" } });
    const startTime = dialog.getByRole<HTMLSelectElement>("combobox", { name: "Giờ bắt đầu" });
    const endTime = dialog.getByRole<HTMLSelectElement>("combobox", { name: "Giờ kết thúc" });
    for (const select of [startTime, endTime]) {
      const minutes = Array.from(select.options).slice(1).map(({ value }) => {
        const [hour, minute] = value.split(":").map(Number);
        return hour * 60 + minute;
      });
      expect(minutes).toEqual(Array.from({ length: 48 }, (_, index) => index * 30));
    }
    fireEvent.change(startTime, { target: { value: "06:30" } });
    fireEvent.change(endTime, { target: { value: "11:00" } });
    const filters = { paymentStatus: "PENDING", volunteerId: "volunteer-1", from: "2026-12-05T23:30:00.000Z", to: "2026-12-07T04:00:59.999Z" };
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({
      url: "/api/admin/warehouse/team-flow/candidates",
      params: expect.objectContaining({ ...filters, teamId: team.id, page: 1 }),
    })));
    fireEvent.click(await dialog.findByRole("button", { name: "Chọn tất cả đơn phù hợp" }));
    expect(dialog.getByText("Đã chọn 205 đơn")).toBeVisible();
    fireEvent.click(dialog.getByRole("button", { name: "Sau" }));
    const order = await dialog.findByRole("checkbox", { name: "Chọn đơn ORD-002" });
    expect(order).toBeChecked();
    fireEvent.click(order);
    expect(dialog.getByText("Đã chọn 204 đơn")).toBeVisible();
    fireEvent.click(dialog.getByRole("button", { name: "Chốt đợt" }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({
      method: "POST", data: { name: "Đợt sáng", teamId: team.id, leaderId: summary.leaderId,
        selection: { mode: "ALL", filters, excludedOrderIds: ["candidate-2"], expectedCount: 204, requestId: expect.any(String) } },
    })));
  });

  it("clears filter-wide selections when filters change and blocks an inverted date range", async () => {
    setup();
    fireEvent.click(await screen.findByRole("button", { name: "Chốt đợt" }));
    const dialog = within(screen.getByRole("dialog", { name: "Chốt đợt gom đơn" }));
    fireEvent.change(dialog.getByLabelText("Đội bán hàng"), { target: { value: team.id } });
    fireEvent.click(await dialog.findByRole("button", { name: "Chọn tất cả đơn phù hợp" }));
    expect(dialog.getByText("Đã chọn 16 đơn")).toBeVisible();
    fireEvent.change(dialog.getByLabelText("Ngày tạo từ"), { target: { value: "2026-12-07" } });
    expect(dialog.getByText("Đã chọn 0 đơn")).toBeVisible();
    fireEvent.change(dialog.getByLabelText("Ngày tạo đến"), { target: { value: "2026-12-06" } });
    expect(dialog.getByText("Ngày kết thúc phải từ ngày bắt đầu trở đi.")).toBeVisible();
    expect(dialog.getByRole("button", { name: "Chốt đợt" })).toBeDisabled();
    expect(dialog.queryByRole("button", { name: "Chọn tất cả đơn phù hợp" })).not.toBeInTheDocument();
    fireEvent.change(dialog.getByLabelText("Ngày tạo đến"), { target: { value: "2026-12-07" } });
    fireEvent.change(dialog.getByLabelText("Giờ bắt đầu"), { target: { value: "12:30" } });
    fireEvent.change(dialog.getByLabelText("Giờ kết thúc"), { target: { value: "11:00" } });
    expect(dialog.getByText("Giờ kết thúc phải từ giờ bắt đầu trở đi.")).toBeVisible();
    expect(dialog.queryByRole("button", { name: "Chọn tất cả đơn phù hợp" })).not.toBeInTheDocument();
  });

  it("dispatches warehouse-ready orders including completed deliveries and excludes shortages", async () => {
    const fetch = request.getMockImplementation()!;
    request.mockImplementation(async (config: AxiosRequestConfig) => {
      if (!config.url?.endsWith("/batches/batch-1")) return fetch(config);
      return {
        ...detail,
        orders: [...detail.orders, {
          ...detail.orders[0], id: "delivered", code: "ORD-004",
          phase: "DELIVERED", deliveryStatus: "DELIVERED", dispatchStatus: "WAITING",
        }],
      };
    });
    setup();
    const batch = await screen.findAllByRole("button", { name: /Mở đợt Đợt sáng/ });
    expect(request.mock.calls.some(([config]) => config.url.endsWith("/batches/batch-1"))).toBe(false);
    fireEvent.click(batch[0]);
    const dialog = within(await screen.findByRole("dialog", { name: "Đợt sáng" }));
    expect(await dialog.findByRole("table", { name: "Số lượng cần soạn" })).toBeInTheDocument();
    const orderTable = within(dialog.getByRole("table", { name: "Đơn trong đợt" }));
    const delivered = within(orderTable.getByRole("row", { name: /ORD-004/ }));
    expect(delivered.getByText("Đã giao khách")).toBeVisible();
    expect(delivered.getByRole("button", { name: "Bàn giao ORD-004" })).toBeVisible();
    fireEvent.click(dialog.getByRole("button", { name: "Bàn giao các đơn đủ hàng" }));
    const confirm = within(screen.getByRole("alertdialog", { name: "Xác nhận bàn giao cho trưởng nhóm" }));
    fireEvent.click(confirm.getByRole("button", { name: "Xác nhận bàn giao" }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({ data: {
      orderIds: ["ready", "delivered"], action: "DISPATCH",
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
    expect(dialog.getByText("Thanh toán khi nhận hàng")).toBeVisible();
    expect(dialog.getByRole("button", { name: "QR của đơn ORD-V1" })).toBeEnabled();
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
