import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type {
  AdminDonation,
  AdminDonationListParams,
  AdminDonationListResponse,
} from "@/src/lib/hooks/useAdminDonations";
import { AdminDonations } from "./admin-donations";

const mocks = vi.hoisted(() => ({
  data: undefined as AdminDonationListResponse | undefined,
  isLoading: false,
  isFetching: false,
  error: null as unknown,
  confirm: vi.fn(),
  remove: vi.fn(),
  refetch: vi.fn(),
  params: vi.fn(),
  toast: vi.fn(),
  confirmLoading: false,
  deleteLoading: false,
}));
vi.mock("@/components/ui/use-toast", () => ({ toast: mocks.toast }));
vi.mock("@/src/lib/hooks/useAdminDonations", () => ({
  useAdminDonationsList: (params: AdminDonationListParams) => {
    mocks.params(params);
    return {
      data: mocks.data,
      isLoading: mocks.isLoading,
      isFetching: mocks.isFetching,
      error: mocks.error,
      refetch: mocks.refetch,
    };
  },
  useConfirmDonation: () => ({
    confirmDonation: mocks.confirm,
    isPending: mocks.confirmLoading,
  }),
  useDeleteDonation: () => ({
    deleteDonation: mocks.remove,
    isPending: mocks.deleteLoading,
  }),
}));
const pending: AdminDonation = {
  id: "pending",
  donation_code: "DG-PENDING",
  student_name: "Nguyễn Minh An",
  student_class: "27T1",
  mssv: "102270001",
  amount: 50000,
  payment_status: "PENDING",
  created_at: "2027-01-15T08:00:00.000Z",
};
const confirmed: AdminDonation = {
  ...pending,
  id: "confirmed",
  donation_code: "DG-CONFIRMED",
  amount: 100000,
  payment_status: "CONFIRMED",
  pvcd_points: 10,
  confirmed_at: pending.created_at,
};
const findRow = (code: string) =>
  within(
    screen.getByRole("table", { name: "Danh sách quyên góp học sinh" }),
  ).getByRole("row", { name: new RegExp(code) });

beforeEach(() => {
  mocks.data = {
    data: [pending, confirmed],
    meta: { page: 1, pages: 5, limit: 20, total: 91 },
  };
  mocks.isLoading = false;
  mocks.isFetching = false;
  mocks.error = null;
  mocks.confirmLoading = false;
  mocks.deleteLoading = false;
  mocks.confirm.mockReset().mockResolvedValue({});
  mocks.remove.mockReset().mockResolvedValue({});
  mocks.refetch.mockClear();
  mocks.params.mockClear();
  mocks.toast.mockClear();
});

describe("student donation workspace", () => {
  it("labels summaries as page-scoped and shows both desktop records and mobile details", () => {
    render(<AdminDonations />);
    const summaries = screen.getByRole("region", {
      name: "Chỉ số quyên góp trên trang hiện tại",
    });
    expect(within(summaries).getByText(/^100\.000\s₫$/)).toBeVisible();
    expect(within(summaries).getByText(/^50\.000\s₫$/)).toBeVisible();
    expect(within(summaries).getByText("2")).toBeVisible();
    expect(within(summaries).getByText("10 điểm")).toBeVisible();
    const mobile = screen.getByRole("list", {
      name: "Quyên góp học sinh trên thiết bị di động",
    });
    expect(within(mobile).getByText("DG-PENDING")).toBeVisible();
    expect(
      within(mobile).getAllByText("102270001", { exact: false }),
    ).toHaveLength(2);
  });

  it("keeps confirmation pending-only and sends the selected donation id", async () => {
    render(<AdminDonations />);
    const action = within(findRow("DG-PENDING")).getByRole("button", {
      name: "Xác nhận",
    });
    expect(
      within(findRow("DG-CONFIRMED")).getByRole("button", { name: "Xác nhận" }),
    ).toBeDisabled();
    action.focus();
    fireEvent.click(action);
    const dialog = screen.getByRole("dialog", { name: "Xác nhận quyên góp" });
    expect(
      within(dialog).getByText("DG-PENDING", { exact: false }),
    ).toBeVisible();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Xác nhận ngay" }),
    );
    await waitFor(() => expect(mocks.confirm).toHaveBeenCalledWith("pending"));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("requires explicit deletion confirmation and preserves cancel semantics", async () => {
    render(<AdminDonations />);
    const action = within(findRow("DG-PENDING")).getByRole("button", {
      name: "Xoá",
    });
    fireEvent.click(action);
    let dialog = screen.getByRole("alertdialog", { name: "Xoá quyên góp" });
    expect(within(dialog).getByText(/không thể hoàn tác/)).toBeVisible();
    fireEvent.click(within(dialog).getByRole("button", { name: "Huỷ" }));
    expect(mocks.remove).not.toHaveBeenCalled();
    fireEvent.click(action);
    dialog = screen.getByRole("alertdialog", { name: "Xoá quyên góp" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Xoá ngay" }));
    await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith("pending"));
  });

  it("does not apply invalid dates and keeps the existing filter contract", () => {
    render(<AdminDonations />);
    fireEvent.change(screen.getByLabelText("Từ ngày"), {
      target: { value: "2027-02-10" },
    });
    fireEvent.change(screen.getByLabelText("Đến ngày"), {
      target: { value: "2027-02-01" },
    });
    expect(
      screen.getByRole("button", { name: "Áp dụng bộ lọc" }),
    ).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Đến ngày"), {
      target: { value: "2027-02-20" },
    });
    fireEvent.change(screen.getByLabelText("MSSV"), {
      target: { value: " 102270001 " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Áp dụng bộ lọc" }));
    expect(mocks.params).toHaveBeenLastCalledWith({
      page: 1,
      limit: 20,
      mssv: "102270001",
      startDate: "2027-02-10",
      endDate: "2027-02-20",
    });
  });

  it("shows a retry instead of presenting failed loading as an empty list", () => {
    mocks.data = undefined;
    mocks.error = new Error("offline");
    render(<AdminDonations />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Không thể tải dữ liệu quyên góp.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(mocks.refetch).toHaveBeenCalledOnce();
    expect(
      screen.queryByText("Không có bản ghi quyên góp phù hợp với bộ lọc."),
    ).not.toBeInTheDocument();
  });

  it("preserves a rejected confirmation in its dialog so the operator can retry", async () => {
    mocks.confirm.mockRejectedValue(new Error("offline"));
    render(<AdminDonations />);
    fireEvent.click(
      within(findRow("DG-PENDING")).getByRole("button", { name: "Xác nhận" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Xác nhận quyên góp" });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Xác nhận ngay" }),
    );
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Không thể xác nhận.",
    );
    expect(
      within(dialog).getByRole("button", { name: "Xác nhận ngay" }),
    ).toBeEnabled();
  });

  it("distinguishes loading and an empty filtered result", () => {
    mocks.data = undefined;
    mocks.isLoading = true;
    mocks.isFetching = true;
    const view = render(<AdminDonations />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Đang tải dữ liệu quyên góp",
    );
    expect(
      screen.getByRole("button", { name: "Áp dụng bộ lọc" }),
    ).toBeDisabled();
    mocks.isLoading = false;
    mocks.isFetching = false;
    mocks.data = { data: [], meta: { page: 1, limit: 20, pages: 1, total: 0 } };
    view.rerender(<AdminDonations />);
    expect(
      screen.getByText("Không có bản ghi quyên góp phù hợp với bộ lọc."),
    ).toBeVisible();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("opens the same confirmation from a mobile card without bypassing its guard", () => {
    render(<AdminDonations />);
    const mobile = screen.getByRole("list", {
      name: "Quyên góp học sinh trên thiết bị di động",
    });
    const pendingCard = within(mobile).getByText("DG-PENDING").closest("li")!;
    const confirmedCard = within(mobile)
      .getByText("DG-CONFIRMED")
      .closest("li")!;
    expect(
      within(confirmedCard).getByRole("button", { name: "Xác nhận" }),
    ).toBeDisabled();
    fireEvent.click(
      within(pendingCard).getByRole("button", { name: "Xác nhận" }),
    );
    expect(
      screen.getByRole("dialog", { name: "Xác nhận quyên góp" }),
    ).toBeVisible();
    expect(mocks.confirm).not.toHaveBeenCalled();
  });
});
