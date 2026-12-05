import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminWarehouse } from "./admin-warehouse";

const api = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  candidates: vi.fn(),
}));

vi.mock("@/src/lib/hooks/useAdminWarehouse", () => ({
  useWarehouseBatches: () => result({ data: [summary], total: 1, page: 1, limit: 6 }),
  useWarehouseCandidates: (page: number, q: string, enabled: boolean) => {
    api.candidates(page, q, enabled);
    return result({
      data: [candidates[page - 1]],
      total: 2,
      page,
      limit: 1,
    });
  },
  useWarehouseBatch: (id: string | null) => result(id ? detail : undefined),
  useCreateWarehouseBatch: () => ({ mutateAsync: api.create, isPending: false }),
  useUpdateWarehouseBatch: () => ({ mutateAsync: api.update, isPending: false }),
}));

const createdAt = "2026-12-05T08:00:00.000Z";
const summary = {
  id: "batch-1",
  name: "Đợt sáng",
  created_at: createdAt,
  total_orders: 4,
  handed_over: 0,
  needs_stock: 1,
};
const pick = { key: "tea", name: "Trà đào", sku: "TRA-01", quantity: 6 };
const row = {
  id: "row-1",
  code: "ORD-001",
  customer_name: "Anh Sơn",
  team_name: "Đội A",
  recipient_id: "seller-1",
  recipient_name: "Minh An",
  payment_status: "SUCCESS",
  status: "WAITING",
  handed_over_at: null,
  handed_over_by: null,
  items: [{ ...pick, quantity: 2 }],
  unavailable: false,
};
const detail = {
  ...summary,
  pick_list: [pick],
  orders: [
    row,
    { ...row, id: "row-2", code: "ORD-002", status: "NEEDS_STOCK" },
    { ...row, id: "row-3", code: "ORD-003", recipient_id: null, recipient_name: null, items: [{ ...pick, quantity: 1 }] },
    { ...row, id: "row-4", code: "ORD-004", unavailable: true, items: [{ ...pick, quantity: 1 }] },
  ],
};
const candidates = [
  { ...row, id: "order-1", created_at: createdAt },
  { ...row, id: "order-2", code: "ORD-002", created_at: createdAt },
];
function result(data: unknown) {
  return { data, isPending: false, isError: false, refetch: vi.fn() };
}
function openBatch() {
  render(<AdminWarehouse />);
  fireEvent.click(screen.getByRole("button", { name: /Đợt sáng/ }));
}

describe("warehouse batches", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.create.mockResolvedValue(detail);
    api.update.mockResolvedValue(detail);
  });

  it("retains selection across pages and sends the named batch", async () => {
    render(<AdminWarehouse />);
    fireEvent.click(screen.getByRole("button", { name: "Chốt đợt" }));
    const dialog = screen.getByRole("dialog", { name: "Chốt đợt gom đơn" });
    fireEvent.change(within(dialog).getByLabelText("Tên đợt"), { target: { value: "Đợt sáng" } });
    fireEvent.click(within(dialog).getByRole("checkbox", { name: "Chọn đơn ORD-001" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Sau" }));
    fireEvent.click(within(dialog).getByRole("checkbox", { name: "Chọn đơn ORD-002" }));
    fireEvent.change(within(dialog).getByRole("searchbox", { name: "Tìm đơn để gom" }), { target: { value: "ORD-001" } });
    expect(api.candidates).toHaveBeenLastCalledWith(1, "ORD-001", true);
    expect(within(dialog).getByRole("checkbox", { name: "Chọn đơn ORD-001" })).toBeChecked();
    fireEvent.click(within(dialog).getByRole("button", { name: "Chốt đợt" }));
    await waitFor(() => expect(api.create).toHaveBeenCalledWith({
      name: "Đợt sáng",
      orderIds: ["order-1", "order-2"],
    }));
    expect(await screen.findByText("Số lượng cần soạn")).toBeInTheDocument();
  });

  it("lists pick quantities and hands over only waiting rows in a group", async () => {
    openBatch();
    const pickList = screen.getByRole("table", { name: "Số lượng cần soạn" });
    expect(pickList).toHaveClass("data-table");
    expect(within(pickList).getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Món / SKU", "Tổng", "Còn soạn",
    ]);
    expect(within(pickList).getByText("TRA-01")).toBeInTheDocument();
    expect(within(pickList).getByText("6")).toBeInTheDocument();
    expect(within(pickList).getByText("5")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Giao cả nhóm" }));
    const dialog = screen.getByRole("dialog", { name: "Xác nhận bàn giao kho" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận đã giao" }));
    await waitFor(() => expect(api.update).toHaveBeenCalledWith({
      batchId: "batch-1",
      rowIds: ["row-1"],
      status: "HANDED_OVER",
    }));
  });

  it("flags a shortage and returns supplemented orders to waiting", async () => {
    openBatch();
    fireEvent.click(screen.getByRole("button", { name: "Chờ bổ sung ORD-001" }));
    await waitFor(() => expect(api.update).toHaveBeenCalledWith({
      batchId: "batch-1", rowIds: ["row-1"], status: "NEEDS_STOCK",
    }));
    fireEvent.click(screen.getByRole("button", { name: "Đã bổ sung ORD-002" }));
    await waitFor(() => expect(api.update).toHaveBeenLastCalledWith({
      batchId: "batch-1", rowIds: ["row-2"], status: "WAITING",
    }));
    expect(screen.queryByRole("button", { name: "Xác nhận đã giao ORD-002" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xác nhận đã giao ORD-004" })).not.toBeInTheDocument();
  });

  it("requires a TNV name for an order without an identified recipient", async () => {
    openBatch();
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận đã giao ORD-003" }));
    const dialog = screen.getByRole("dialog", { name: "Xác nhận bàn giao kho" });
    const submit = within(dialog).getByRole("button", { name: "Xác nhận đã giao" });
    expect(submit).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText("Tên TNV nhận hàng"), { target: { value: "Bảo Ngọc" } });
    fireEvent.click(submit);
    await waitFor(() => expect(api.update).toHaveBeenCalledWith({
      batchId: "batch-1", rowIds: ["row-3"], status: "HANDED_OVER", recipientName: "Bảo Ngọc",
    }));
  });
});
