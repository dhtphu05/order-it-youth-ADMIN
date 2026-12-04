import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { AdminCampaign2027Donations } from "./campaign-2027-donations";

const request = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/custom-instance", () => ({ customInstance: request }));

const donation = {
  id: "fixture-2027",
  transferCode: "XTN27TEST",
  amount: 50_000,
  status: "PENDING",
  donorType: "student",
  fullName: "Sinh viên Mẫu",
  studentId: "102270001",
  studentClass: "27T1",
  createdAt: "2027-01-15T08:00:00.000Z",
  confirmedAt: null,
  bankTransactionRef: null,
};

function renderScreen() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <AdminCampaign2027Donations />
    </QueryClientProvider>,
  );
}

async function findReconciliationAction() {
  const table = await screen.findByRole("table", {
    name: "Danh sách đối soát 2027",
  });
  return within(table).getByRole("button", { name: "Đối soát XTN27TEST" });
}

function fillBankStatement(dialog: HTMLElement, amount: string) {
  fireEvent.change(within(dialog).getByLabelText("Số tiền trên sao kê (₫)"), {
    target: { value: amount },
  });
  fireEvent.change(within(dialog).getByLabelText("Nội dung chuyển khoản"), {
    target: { value: " XTN27TEST " },
  });
  fireEvent.change(within(dialog).getByLabelText("Mã giao dịch ngân hàng"), {
    target: { value: " REF-TEST-2027 " },
  });
}

it("reconciles only matching statement details, then updates the 2027 list", async () => {
  let record = donation;
  request.mockImplementation(async ({ method }) => {
    if (method === "POST") {
      record = { ...record, status: "CONFIRMED" };
      return record;
    }
    return { data: [record], meta: { page: 1, limit: 20, total: 1, pages: 1 } };
  });

  renderScreen();
  const action = await findReconciliationAction();
  action.focus();
  fireEvent.click(action);

  const dialog = screen.getByRole("dialog", { name: "Xác nhận khoản ủng hộ" });
  expect(within(dialog).getByLabelText("Số tiền trên sao kê (₫)")).toHaveValue(
    "",
  );
  expect(within(dialog).getByLabelText("Nội dung chuyển khoản")).toHaveValue(
    "",
  );
  expect(within(dialog).getByLabelText("Mã giao dịch ngân hàng")).toHaveValue(
    "",
  );
  fillBankStatement(dialog, "49000");
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Xác nhận đã nhận" }),
  );
  expect(within(dialog).getByRole("alert")).toHaveTextContent(
    "Số tiền trên sao kê chưa khớp",
  );
  expect(request.mock.calls.some(([config]) => config.method === "POST")).toBe(
    false,
  );

  fillBankStatement(dialog, "50000");
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Xác nhận đã nhận" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(request).toHaveBeenCalledWith({
    url: "/api/admin/campaigns/2027/donations/fixture-2027/confirm",
    method: "POST",
    data: {
      amount: 50_000,
      transferCode: "XTN27TEST",
      bankTransactionRef: "REF-TEST-2027",
    },
  });
  const list = screen.getByRole("list", {
    name: "Danh sách khoản ủng hộ 2027",
  });
  expect(await within(list).findByText("Đã xác nhận")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Đối soát XTN27TEST" }),
  ).not.toBeInTheDocument();
});

it("keeps a rejected bank transaction open and preserves the entered details", async () => {
  request.mockImplementation(async ({ method }) => {
    if (method === "POST") {
      throw { isAxiosError: true, response: { status: 409 } };
    }
    return {
      data: [donation],
      meta: { page: 1, limit: 20, total: 1, pages: 1 },
    };
  });

  renderScreen();
  fireEvent.click(await findReconciliationAction());
  const dialog = screen.getByRole("dialog", { name: "Xác nhận khoản ủng hộ" });
  fillBankStatement(dialog, "50000");
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Xác nhận đã nhận" }),
  );

  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "Mã giao dịch có thể đã được dùng",
  );
  expect(within(dialog).getByLabelText("Mã giao dịch ngân hàng")).toHaveValue(
    " REF-TEST-2027 ",
  );
});

it("filters by code and status and uses only the campaign-scoped list endpoint", async () => {
  request.mockImplementation(async ({ params }) => ({
    data: params.search ? [] : [donation],
    meta: {
      page: params.page,
      limit: 20,
      total: params.search ? 0 : 21,
      pages: params.search ? 1 : 2,
    },
  }));

  renderScreen();
  fireEvent.click(await screen.findByRole("button", { name: "Trang sau" }));
  await waitFor(() =>
    expect(request).toHaveBeenLastCalledWith(
      expect.objectContaining({
        url: "/api/admin/campaigns/2027/donations",
        params: expect.objectContaining({ page: 2 }),
      }),
    ),
  );
  fireEvent.change(screen.getByLabelText("Tìm khoản ủng hộ"), {
    target: { value: " XTN27TEST " },
  });
  fireEvent.change(screen.getByLabelText("Trạng thái"), {
    target: { value: "PENDING" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Tìm kiếm" }));

  expect(
    await screen.findByText("Không tìm thấy khoản ủng hộ phù hợp."),
  ).toBeInTheDocument();
  expect(request).toHaveBeenLastCalledWith(
    expect.objectContaining({
      url: "/api/admin/campaigns/2027/donations",
      params: { page: 1, limit: 20, search: "XTN27TEST", status: "PENDING" },
    }),
  );
});

it("dismisses reconciliation with Escape and returns focus without confirming", async () => {
  request.mockResolvedValue({
    data: [donation],
    meta: { page: 1, limit: 20, total: 1, pages: 1 },
  });
  renderScreen();
  const action = await findReconciliationAction();
  action.focus();
  fireEvent.click(action);
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  await waitFor(() => expect(action).toHaveFocus());
  expect(request.mock.calls.some(([config]) => config.method === "POST")).toBe(
    false,
  );
});

it("keeps finance summaries scoped to the visible page and provides both table and mobile card details", async () => {
  request.mockResolvedValue({
    data: [
      donation,
      {
        ...donation,
        id: "confirmed",
        transferCode: "XTN27DONE",
        amount: 100000,
        status: "CONFIRMED",
        confirmedAt: donation.createdAt,
        bankTransactionRef: "REF-DONE",
      },
    ],
    meta: { page: 1, limit: 20, total: 91, pages: 5 },
  });
  renderScreen();
  const summaries = await screen.findByRole("region", {
    name: "Chỉ số khoản ủng hộ trên trang hiện tại",
  });
  await waitFor(() =>
    expect(within(summaries).getByText(/^100\.000\s₫$/)).toBeVisible(),
  );
  expect(within(summaries).getByText(/^50\.000\s₫$/)).toBeVisible();
  expect(within(summaries).getByText(/^150\.000\s₫$/)).toBeVisible();
  const mobile = screen.getByRole("list", {
    name: "Danh sách khoản ủng hộ 2027",
  });
  expect(within(mobile).getByText("XTN27TEST")).toBeVisible();
  expect(within(mobile).getByText(/REF-DONE/)).toBeVisible();
  expect(
    within(mobile).queryByRole("button", { name: "Đối soát XTN27DONE" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("table", { name: "Danh sách đối soát 2027" }),
  ).toBeInTheDocument();
});

it("uses the same manual reconciliation from a mobile record and preserves permission errors", async () => {
  request.mockImplementation(async ({ method }) => {
    if (method === "POST")
      throw { isAxiosError: true, response: { status: 403 } };
    return {
      data: [donation],
      meta: { page: 1, limit: 20, total: 1, pages: 1 },
    };
  });
  renderScreen();
  const mobile = await screen.findByRole("list", {
    name: "Danh sách khoản ủng hộ 2027",
  });
  fireEvent.click(
    within(mobile).getByRole("button", { name: "Đối soát XTN27TEST" }),
  );
  const dialog = screen.getByRole("dialog", { name: "Xác nhận khoản ủng hộ" });
  fillBankStatement(dialog, "50000");
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Xác nhận đã nhận" }),
  );
  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "Bạn không có quyền đối soát khoản ủng hộ.",
  );
  expect(within(dialog).getByLabelText("Mã giao dịch ngân hàng")).toHaveValue(
    " REF-TEST-2027 ",
  );
});

it("keeps the statement form open and prevents duplicate requests while confirmation is pending", async () => {
  request.mockImplementation(({ method }) =>
    method === "POST"
      ? new Promise(() => {})
      : Promise.resolve({
          data: [donation],
          meta: { page: 1, limit: 20, total: 1, pages: 1 },
        }),
  );
  renderScreen();
  fireEvent.click(await findReconciliationAction());
  const dialog = screen.getByRole("dialog", { name: "Xác nhận khoản ủng hộ" });
  fillBankStatement(dialog, "50000");
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Xác nhận đã nhận" }),
  );
  expect(
    await within(dialog).findByRole("button", { name: "Đang xác nhận…" }),
  ).toBeDisabled();
  expect(within(dialog).getByRole("button", { name: "Hủy" })).toBeDisabled();
  expect(
    within(dialog).getByLabelText("Số tiền trên sao kê (₫)"),
  ).toBeDisabled();
  fireEvent.keyDown(dialog, { key: "Escape" });
  fireEvent.submit(
    within(dialog).getByLabelText("Số tiền trên sao kê (₫)").closest("form")!,
  );
  expect(
    screen.getByRole("dialog", { name: "Xác nhận khoản ủng hộ" }),
  ).toBeInTheDocument();
  expect(
    request.mock.calls.filter(([config]) => config.method === "POST"),
  ).toHaveLength(1);
});
