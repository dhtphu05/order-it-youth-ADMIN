import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { AxiosRequestConfig } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminWarehouse } from "./admin-warehouse";

const request = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/custom-instance", () => ({ customInstance: request }));

const root = "/api/admin/warehouse/supply";
const cutoff = "2026-12-08T07:30:00.000Z";
const preview = {
  cutoff, orderCount: 2, orderCodes: ["OLD-1", "NEW-1"],
  invalidOrderCodes: [] as string[], version: "server-version",
  lines: [{ variantId: "tea", name: "Trà đào", sku: "TRA-01", demand: 12, volunteerHeld: 4, legacyCovered: 1, teamAvailable: 3, incoming: 2, required: 2 }],
};
const plan = {
  id: "picked-1", name: "Lấy hàng chiều", cutoff, createdAt: cutoff, closed: false,
  lines: [{ variantId: "tea", name: "Trà đào", sku: "TRA-01", ordered: 5, received: 1, accepted: 0 }],
};

function openWorkspace() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><AdminWarehouse /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Lấy hàng theo mốc giờ" }));
}

async function chooseTeam() {
  const select = await screen.findByRole("combobox", { name: "Đội bán hàng" });
  fireEvent.change(select, { target: { value: "team-1" } });
}

async function calculatePreview() {
  await chooseTeam();
  fireEvent.change(screen.getByLabelText("Ngày chốt"), { target: { value: "2026-12-08" } });
  fireEvent.change(screen.getByLabelText("Giờ chốt"), { target: { value: "14:30" } });
  fireEvent.click(screen.getByRole("button", { name: "Tính nhu cầu" }));
}

beforeEach(() => {
  request.mockReset().mockImplementation(async ({ url, method }: AxiosRequestConfig) => {
    if (url?.endsWith("/options")) return { teams: [{ id: "team-1", name: "Đội A", leaders: [{ id: "leader-1", name: "Nguyễn An" }] }] };
    if (url?.endsWith("/batches")) return { data: [], total: 0 };
    if (url === `${root}/preview`) return preview;
    if (url === `${root}/plans`) return method === "POST" ? { id: plan.id } : { data: [plan] };
    if (url === `${root}/plans/${plan.id}/receive`) return { ok: true };
    throw new Error(`Unexpected request ${method} ${url}`);
  });
});

describe("admin warehouse supply", () => {
  it("uses the chosen Vietnam cutoff and confirms only an unchanged server preview", async () => {
    openWorkspace();
    await calculatePreview();
    expect(await screen.findByRole("table", { name: "Nhu cầu theo từng món" })).toBeVisible();
    expect(request).toHaveBeenCalledWith(expect.objectContaining({
      url: `${root}/preview`, params: { teamId: "team-1", leaderId: "leader-1", cutoff },
    }));
    expect(screen.getByRole("table", { name: "Nhu cầu theo từng món" })).toHaveTextContent("Cần lấy thêm");
    fireEvent.click(screen.getByRole("button", { name: "Chốt phiếu lấy hàng" }));
    const dialog = within(screen.getByRole("dialog", { name: "Chốt phiếu lấy hàng" }));
    fireEvent.change(dialog.getByLabelText("Tên phiếu"), { target: { value: "Đợt chiều 8/12" } });
    expect(request.mock.calls.some(([config]) => config.method === "POST")).toBe(false);
    fireEvent.click(dialog.getByRole("button", { name: "Xác nhận chốt phiếu" }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({
      url: `${root}/plans`, method: "POST",
      data: { teamId: "team-1", leaderId: "leader-1", cutoff, name: "Đợt chiều 8/12", expectedVersion: preview.version, requestId: expect.any(String) },
    })));
  });

  it("requires confirmation for receiving actual pieces and allows closing a short remainder explicitly", async () => {
    openWorkspace();
    await chooseTeam();
    fireEvent.click(await screen.findByRole("button", { name: /Ghi nhận nhập.*Lấy hàng chiều/ }));
    const dialog = within(screen.getByRole("dialog", { name: "Ghi nhận hàng thực nhập" }));
    const quantity = dialog.getByRole("spinbutton", { name: "Số thực nhập Trà đào" });
    fireEvent.change(quantity, { target: { value: "5" } });
    expect(dialog.getByRole("button", { name: "Xác nhận nhập hàng" })).toBeDisabled();
    fireEvent.change(quantity, { target: { value: "2" } });
    fireEvent.click(dialog.getByRole("button", { name: "Xác nhận nhập hàng" }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({
      url: `${root}/plans/picked-1/receive`, method: "POST",
      data: { items: [{ variantId: "tea", quantity: 2 }], requestId: expect.any(String) },
    })));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Ghi nhận hàng thực nhập" })).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /Ghi nhận nhập.*Lấy hàng chiều/ }));
    const close = within(screen.getByRole("dialog", { name: "Ghi nhận hàng thực nhập" }));
    fireEvent.click(close.getByRole("checkbox", { name: "Đóng phần còn thiếu" }));
    fireEvent.click(close.getByRole("button", { name: "Xác nhận đóng phiếu" }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({
      url: `${root}/plans/picked-1/receive`, method: "POST",
      data: { items: [], close: true, requestId: expect.any(String) },
    })));
  });

  it("lists unresolved order codes and blocks closing incomplete demand", async () => {
    const original = request.getMockImplementation()!;
    request.mockImplementation(async (config) => config.url === `${root}/preview`
      ? { ...preview, invalidOrderCodes: ["CHECK-SKU"] } : original(config));
    openWorkspace();
    await calculatePreview();
    expect(await screen.findByText("CHECK-SKU")).toBeVisible();
    expect(screen.getByRole("button", { name: "Chốt phiếu lấy hàng" })).toBeDisabled();
  });

  it("shows historical deficits separately without adding to or blocking the calculated purchase", async () => {
    const original = request.getMockImplementation()!;
    request.mockImplementation(async config => config.url === `${root}/preview`
      ? { ...preview, reconciliation: [{ variantId: "tea", name: "Trà đào", quantity: 3 }] }
      : original(config));
    openWorkspace();
    await calculatePreview();
    const warning = within(await screen.findByRole("region", { name: "Hàng cần đối soát" }));
    expect(warning.getByText("Trà đào")).toBeVisible();
    expect(warning.getByText("TRA-01")).toBeVisible();
    expect(warning.getByText("3 món")).toBeVisible();
    expect(warning.getByText(/Kiểm tra bàn giao trong Kho đội/)).toBeVisible();
    expect(screen.getByText("Cần lấy thêm 2 món")).toBeVisible();
    expect(screen.getByRole("button", { name: "Chốt phiếu lấy hàng" })).toBeEnabled();
  });

  it("retries an ambiguous receipt with the same request ID", async () => {
    const original = request.getMockImplementation()!;
    const attempts: string[] = [];
    request.mockImplementation(async (config) => {
      if (config.url === `${root}/plans/${plan.id}/receive`) {
        attempts.push(config.data.requestId);
        if (attempts.length === 1) throw new Error("Mất kết nối. Thử lại để kiểm tra lần nhập.");
      }
      return original(config);
    });
    openWorkspace();
    await chooseTeam();
    fireEvent.click(await screen.findByRole("button", { name: /Ghi nhận nhập.*Lấy hàng chiều/ }));
    const dialog = within(screen.getByRole("dialog", { name: "Ghi nhận hàng thực nhập" }));
    fireEvent.change(dialog.getByRole("spinbutton", { name: "Số thực nhập Trà đào" }), { target: { value: "2" } });
    fireEvent.click(dialog.getByRole("button", { name: "Xác nhận nhập hàng" }));
    expect(await dialog.findByRole("alert")).toHaveTextContent("Mất kết nối");
    fireEvent.click(dialog.getByRole("button", { name: "Xác nhận nhập hàng" }));
    await waitFor(() => expect(attempts).toHaveLength(2));
    expect(attempts[0]).toBe(attempts[1]);
  });
});
