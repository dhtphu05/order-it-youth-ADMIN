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

const summary = {
  totalCount: 27,
  confirmedCount: 19,
  confirmedAmount: 920_000,
  pendingCount: 8,
  pendingAmount: 410_000,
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
  return within(table).getByRole("button", { name: "Xác nhận XTN27TEST" });
}

it("shows student emails on desktop, mobile, and in the reconciliation dialog", async () => {
  const studentEmail = "sv.certificate@example.test";
  const confirmedEmail = "confirmed.student@example.test";
  const guestEmail = "guest@example.test";
  request.mockResolvedValue({
    data: [
      { ...donation, studentEmail },
      {
        ...donation,
        id: "confirmed-student",
        transferCode: "XTN27CONFIRMED",
        status: "CONFIRMED",
        studentEmail: confirmedEmail,
      },
      { ...donation, id: "legacy", transferCode: "XTN27LEGACY" },
      {
        ...donation,
        id: "guest",
        donorType: "guest",
        transferCode: "XTN27GUEST",
        studentEmail: guestEmail,
      },
    ],
    meta: { page: 1, limit: 20, total: 4, pages: 1 },
  });

  renderScreen();
  const desktop = await screen.findByRole("table", {
    name: "Danh sách đối soát 2027",
  });
  const mobile = screen.getByRole("list", {
    name: "Danh sách khoản ủng hộ 2027",
  });
  for (const list of [desktop, mobile]) {
    expect(within(list).getByText(studentEmail)).toBeVisible();
    expect(within(list).getByText(confirmedEmail)).toBeVisible();
    expect(within(list).queryByText(guestEmail)).not.toBeInTheDocument();
  }

  fireEvent.click(await findReconciliationAction());
  const dialog = screen.getByRole("dialog", { name: "Xác nhận khoản ủng hộ" });
  expect(within(dialog).getByText("Email sinh viên")).toBeVisible();
  expect(within(dialog).getByText(studentEmail)).toBeVisible();
});

it("confirms the selected donation without statement inputs and refreshes the 2027 list", async () => {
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
  expect(request.mock.calls.some(([config]) => config.method === "POST")).toBe(
    false,
  );
  expect(within(dialog).queryByRole("textbox")).not.toBeInTheDocument();
  expect(within(dialog).getByText(donation.fullName)).toBeInTheDocument();
  expect(within(dialog).getByText(/102270001/)).toBeInTheDocument();
  expect(within(dialog).getByText(/^50\.000\s₫$/)).toBeInTheDocument();

  fireEvent.click(
    within(dialog).getByRole("button", { name: "Xác nhận đã nhận" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  const [[confirm]] = request.mock.calls.filter(([config]) => config.method === "POST");
  expect(confirm).toMatchObject({
    url: "/api/admin/campaigns/2027/donations/fixture-2027/confirm",
    method: "POST",
  });
  expect(confirm).not.toHaveProperty("data");
  const list = screen.getByRole("list", {
    name: "Danh sách khoản ủng hộ 2027",
  });
  expect(await within(list).findByText("Đã xác nhận")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Xác nhận XTN27TEST" }),
  ).not.toBeInTheDocument();
});

it("keeps a rejected confirmation open and can be cancelled without retrying", async () => {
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
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Xác nhận đã nhận" }),
  );

  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "Khoản ủng hộ đã thay đổi",
  );
  fireEvent.click(within(dialog).getByRole("button", { name: "Hủy" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(request.mock.calls.filter(([config]) => config.method === "POST")).toHaveLength(1);
});

it("keeps the student transfer content and unique donation code visible", async () => {
  const transferContent = "102270001_27T1_NguyenTranThanhTung_UngHoXTN2027";
  request.mockResolvedValue({
    data: [{ ...donation, transferContent }],
    meta: { page: 1, limit: 20, total: 1, pages: 1 },
  });

  renderScreen();
  const action = await findReconciliationAction();
  const row = within(action.closest("tr")!);
  expect(row.getByText("XTN27TEST")).toBeInTheDocument();
  expect(row.getByText(transferContent)).toBeInTheDocument();
  const mobile = screen.getByRole("list", {
    name: "Danh sách khoản ủng hộ 2027",
  });
  expect(within(mobile).getByText(transferContent)).toBeInTheDocument();
  fireEvent.click(action);

  const dialog = screen.getByRole("dialog", { name: "Xác nhận khoản ủng hộ" });
  expect(within(dialog).getByText(transferContent)).toBeInTheDocument();
});

it.each(["XTN27TEST", "Sinh viên Mẫu", "102270001"])("searches for %s with the selected status and resets the page", async (search) => {
  request.mockImplementation(async ({ params }) => ({
    data: params.search ? [] : [donation],
    summary,
    meta: {
      page: params.page,
      limit: 20,
      total: params.search ? 0 : summary.totalCount,
      pages: params.search ? 1 : 2,
    },
  }));

  renderScreen();
  fireEvent.click(await screen.findByRole("button", { name: "Trang sau" }));
  await screen.findByText("Trang 2 / 2");
  const totals = within(screen.getByRole("region", { name: "Thống kê toàn chiến dịch 2027" }));
  expect(totals.getByText("27")).toBeVisible();
  await waitFor(() =>
    expect(request).toHaveBeenLastCalledWith(
      expect.objectContaining({
        url: "/api/admin/campaigns/2027/donations",
        params: expect.objectContaining({ page: 2 }),
      }),
    ),
  );
  fireEvent.change(screen.getByLabelText("Tìm khoản ủng hộ"), {
    target: { value: ` ${search} ` },
  });
  fireEvent.change(screen.getByLabelText("Trạng thái"), {
    target: { value: "PENDING" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Tìm kiếm" }));

  expect(
    await screen.findByText("Không tìm thấy khoản ủng hộ phù hợp."),
  ).toBeInTheDocument();
  expect(screen.getByText("0 kết quả")).toBeVisible();
  expect(screen.getByRole("button", { name: "Xuất Excel" })).toBeEnabled();
  expect(totals.getByText("27")).toBeVisible();
  expect(totals.getByText(/^920\.000\s₫$/)).toBeVisible();
  expect(totals.getByText(/^410\.000\s₫$/)).toBeVisible();
  expect(request).toHaveBeenLastCalledWith(
    expect.objectContaining({
      url: "/api/admin/campaigns/2027/donations",
      params: { page: 1, limit: 20, search, status: "PENDING" },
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

it("shows campaign totals from the API and keeps paginated table and mobile card details", async () => {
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
    meta: { page: 1, limit: 20, total: summary.totalCount, pages: 2 },
    summary,
  });
  renderScreen();
  const summaries = await screen.findByRole("region", {
    name: "Thống kê toàn chiến dịch 2027",
  });
  await waitFor(() =>
    expect(within(summaries).getByText(/^920\.000\s₫$/)).toBeVisible(),
  );
  expect(within(summaries).getByText(/^410\.000\s₫$/)).toBeVisible();
  expect(within(summaries).getByText("19 khoản đã xác nhận")).toBeVisible();
  expect(within(summaries).getByText("8 khoản cần kiểm tra sao kê")).toBeVisible();
  expect(within(summaries).getByText("27")).toBeVisible();
  expect(screen.queryByText(/trang này|trang danh sách hiện tại/i)).not.toBeInTheDocument();
  const mobile = screen.getByRole("list", {
    name: "Danh sách khoản ủng hộ 2027",
  });
  expect(within(mobile).getByText("XTN27TEST")).toBeVisible();
  expect(within(mobile).getByText(/REF-DONE/)).toBeVisible();
  expect(
    within(mobile).queryByRole("button", { name: "Xác nhận XTN27DONE" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("table", { name: "Danh sách đối soát 2027" }),
  ).toBeInTheDocument();
});

it("does not present page totals as campaign totals when the API omits the summary", async () => {
  request.mockResolvedValue({
    data: [donation],
    meta: { page: 1, limit: 20, total: 27, pages: 2 },
  });
  renderScreen();
  await findReconciliationAction();
  const totals = within(screen.getByRole("region", { name: "Thống kê toàn chiến dịch 2027" }));
  expect(totals.getAllByText("—")).toHaveLength(3);
});

it("hides stale totals after a failed refresh", async () => {
  request.mockResolvedValueOnce({
    data: [donation],
    meta: { page: 1, limit: 20, total: summary.totalCount, pages: 2 },
    summary,
  }).mockRejectedValueOnce(new Error("Offline"));
  renderScreen();
  const totals = within(screen.getByRole("region", { name: "Thống kê toàn chiến dịch 2027" }));
  expect(await totals.findByText("27")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Làm mới" }));
  await screen.findByRole("alert");
  expect(totals.getAllByText("—")).toHaveLength(3);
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
    within(mobile).getByRole("button", { name: "Xác nhận XTN27TEST" }),
  );
  const dialog = screen.getByRole("dialog", { name: "Xác nhận khoản ủng hộ" });
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Xác nhận đã nhận" }),
  );
  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "Bạn không có quyền đối soát khoản ủng hộ.",
  );
});

it("keeps the dialog open and prevents duplicate requests while confirmation is pending", async () => {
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
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Xác nhận đã nhận" }),
  );
  expect(
    await within(dialog).findByRole("button", { name: "Đang xác nhận…" }),
  ).toBeDisabled();
  expect(within(dialog).getByRole("button", { name: "Hủy" })).toBeDisabled();
  fireEvent.keyDown(dialog, { key: "Escape" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Đang xác nhận…" }));
  expect(
    screen.getByRole("dialog", { name: "Xác nhận khoản ủng hộ" }),
  ).toBeInTheDocument();
  expect(
    request.mock.calls.filter(([config]) => config.method === "POST"),
  ).toHaveLength(1);
});

it("can cancel a confirmed donation deletion, then removes it and returns to a valid page", async () => {
  const confirmed = { ...donation, status: "CONFIRMED" };
  let deleted = false;
  request.mockImplementation(async ({ method, params }) => {
    if (method === "DELETE") {
      deleted = true;
      return;
    }
    return {
      data: params.page === 2
        ? deleted ? [] : [confirmed]
        : [{ ...donation, id: "another", transferCode: "XTN27OTHER" }],
      meta: { page: params.page, limit: 20, total: deleted ? 20 : 21, pages: deleted ? 1 : 2 },
    };
  });
  renderScreen();
  fireEvent.click(await screen.findByRole("button", { name: "Trang sau" }));
  const table = await screen.findByRole("table", { name: "Danh sách đối soát 2027" });
  const desktopAction = within(table).getByRole("button", { name: "Xóa khoản ủng hộ XTN27TEST" });
  fireEvent.click(desktopAction);
  const dialog = screen.getByRole("alertdialog", { name: "Xóa khoản ủng hộ" });
  expect(within(dialog).getByText(/sao kê công khai/)).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole("button", { name: "Hủy" }));
  expect(request.mock.calls.some(([config]) => config.method === "DELETE")).toBe(false);

  const mobile = screen.getByRole("list", { name: "Danh sách khoản ủng hộ 2027" });
  fireEvent.click(within(mobile).getByRole("button", { name: "Xóa khoản ủng hộ XTN27TEST" }));
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Xóa khoản ủng hộ" }));

  await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({
    url: "/api/admin/campaigns/2027/donations/fixture-2027",
    method: "DELETE",
  })));
  expect(await screen.findByText("Đã xóa khoản ủng hộ XTN27TEST.")).toBeInTheDocument();
  const refreshed = await screen.findByRole("table", { name: "Danh sách đối soát 2027" });
  await waitFor(() => expect(within(refreshed).getByText("XTN27OTHER")).toBeInTheDocument());
  expect(screen.queryByText("Trang 2 / 1")).not.toBeInTheDocument();
});

it("keeps the deletion dialog open when deleting a pending donation fails", async () => {
  request.mockImplementation(async ({ method }) => {
    if (method === "DELETE") {
      throw { isAxiosError: true, response: { status: 403 } };
    }
    return { data: [donation], meta: { page: 1, limit: 20, total: 1, pages: 1 } };
  });
  renderScreen();
  const table = await screen.findByRole("table", { name: "Danh sách đối soát 2027" });
  fireEvent.click(within(table).getByRole("button", { name: "Xóa khoản ủng hộ XTN27TEST" }));
  const dialog = screen.getByRole("alertdialog", { name: "Xóa khoản ủng hộ" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Xóa khoản ủng hộ" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent("Bạn không có quyền xóa khoản ủng hộ.");
  expect(within(dialog).getByRole("button", { name: "Hủy" })).toBeEnabled();
});
