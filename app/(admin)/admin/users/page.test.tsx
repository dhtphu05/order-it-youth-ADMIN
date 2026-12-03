import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminUsersPage from "./page";

const mocks = vi.hoisted(() => ({
  createUser: vi.fn(),
  listUsers: vi.fn(),
  toast: vi.fn(),
  refetch: vi.fn(),
}));
vi.mock("@/components/ui/use-toast", () => ({ toast: mocks.toast }));
vi.mock("@/src/lib/hooks/useAdminUsers", () => ({
  useAdminUsersList: mocks.listUsers,
  useCreateAdminUser: () => ({
    mutateAsync: mocks.createUser,
    isPending: false,
  }),
}));

beforeEach(() => {
  mocks.createUser.mockReset();
  mocks.toast.mockReset();
  mocks.refetch.mockReset();
  mocks.listUsers.mockReturnValue({
    data: { data: [], total: 41, page: 1, limit: 20 },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  });
});

async function fillCreateUser() {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Thêm tài khoản" }));
  await user.type(screen.getByLabelText(/^Họ tên/), "Nguyễn Văn A");
  await user.type(screen.getByLabelText(/^Email/), "a@example.com");
  await user.type(screen.getByLabelText(/^Mật khẩu/), "secret123");
  await user.click(screen.getByRole("button", { name: "Tạo tài khoản" }));
  return user;
}

describe("admin account management", () => {
  it("prevents a second submit while creation and list refresh are pending", async () => {
    mocks.createUser.mockReturnValue(new Promise(() => {}));
    render(<AdminUsersPage />);
    const user = await fillCreateUser();
    const submitButton = screen.getByRole("button", { name: /Đang tạo/ });
    expect(submitButton).toBeDisabled();
    await user.click(submitButton);
    expect(mocks.createUser).toHaveBeenCalledTimes(1);
  });

  it("paginates from API total and limit without requiring total_pages", async () => {
    render(<AdminUsersPage />);
    expect(screen.getByText(/Trang 1 \/ 3/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Sau" }));
    expect(mocks.listUsers).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2 }),
    );
    expect(screen.getByText(/Trang 2 \/ 3/)).toBeInTheDocument();
  });

  it("keeps the dialog and entered data available after a rejected create", async () => {
    mocks.createUser.mockRejectedValue({
      isAxiosError: true,
      response: { data: { message: "EMAIL_TAKEN" } },
    });
    render(<AdminUsersPage />);
    await fillCreateUser();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email này đã được sử dụng",
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Họ tên/)).toHaveValue("Nguyễn Văn A");
  });

  it("announces success and closes the dialog after creation", async () => {
    mocks.createUser.mockResolvedValue({});
    render(<AdminUsersPage />);
    await fillCreateUser();
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Đã tạo tài khoản cho Nguyễn Văn A.",
    );
    expect(mocks.createUser).toHaveBeenCalledWith({
      full_name: "Nguyễn Văn A",
      email: "a@example.com",
      password: "secret123",
      phone: undefined,
      role: "STAFF",
    });
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        variant: "success",
        title: "Đã tạo tài khoản",
      }),
    );
  });

  it("keeps identity, role, usable contact and actual creation date available in mobile cards", () => {
    mocks.listUsers.mockReturnValue({
      data: {
        data: [
          {
            id: "user-1",
            full_name: "Nguyễn Minh Anh",
            email: "anh@example.invalid",
            phone: "0901234567",
            role: "STAFF",
            created_at: "2026-12-03T02:30:00.000Z",
          },
        ],
        total: 1,
        page: 1,
        limit: 20,
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: mocks.refetch,
    });
    render(<AdminUsersPage />);
    const cards = within(
      screen.getByRole("list", { name: "Tài khoản trên di động" }),
    );
    expect(cards.getByText("Nguyễn Minh Anh")).toBeVisible();
    expect(cards.getByText("anh@example.invalid")).toBeVisible();
    expect(cards.getByText("Nhân viên")).toBeVisible();
    expect(cards.getByRole("link", { name: "0901234567" })).toHaveAttribute(
      "href",
      "tel:0901234567",
    );
    expect(cards.getByText(/03\/12\/2026/)).toHaveAttribute(
      "dateTime",
      "2026-12-03T02:30:00.000Z",
    );
  });

  it("retains server search and role filtering and clears them together", async () => {
    const user = userEvent.setup();
    render(<AdminUsersPage />);
    await user.click(screen.getByRole("button", { name: "Sau" }));
    await user.type(
      screen.getByRole("searchbox", { name: "Tìm tài khoản" }),
      "Minh",
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Vai trò" }),
      "STAFF",
    );
    expect(mocks.listUsers).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, q: "Minh", role: "STAFF" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Xóa bộ lọc tài khoản" }),
    );
    expect(mocks.listUsers).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, q: undefined, role: undefined }),
    );
    expect(
      screen.getByRole("searchbox", { name: "Tìm tài khoản" }),
    ).toHaveValue("");
  });

  it("keeps account fields grouped and validates without discarding their values", async () => {
    const user = userEvent.setup();
    render(<AdminUsersPage />);
    await user.click(screen.getByRole("button", { name: "Thêm tài khoản" }));
    expect(
      screen.getByRole("group", { name: "Thông tin cá nhân" }),
    ).toBeVisible();
    expect(
      screen.getByRole("group", { name: "Thông tin đăng nhập" }),
    ).toBeVisible();
    expect(screen.getByRole("group", { name: "Quyền truy cập" })).toBeVisible();
    await user.type(screen.getByLabelText(/^Họ tên/), "Bạn mới");
    await user.click(screen.getByRole("button", { name: "Tạo tài khoản" }));
    expect(await screen.findByText("Email chưa đúng định dạng.")).toBeVisible();
    expect(screen.getByLabelText(/^Họ tên/)).toHaveValue("Bạn mới");
    expect(mocks.createUser).not.toHaveBeenCalled();
  });

  it("offers only administrator and staff accounts for creation and filtering", async () => {
    const user = userEvent.setup();
    render(<AdminUsersPage />);
    const filter = screen.getByRole("combobox", { name: "Vai trò" });
    expect(within(filter).getAllByRole("option").map(option => option.getAttribute("value"))).toEqual(["", "ADMIN", "STAFF"]);
    await user.click(screen.getByRole("button", { name: "Thêm tài khoản" }));
    const accountRole = within(screen.getByRole("dialog")).getByRole("combobox", { name: "Vai trò" });
    expect(within(accountRole).getAllByRole("option").map(option => option.getAttribute("value"))).toEqual(["ADMIN", "STAFF"]);
  });

  it("displays a legacy delivery account as staff without offering a separate role", () => {
    mocks.listUsers.mockReturnValue({
      data: { data: [{ id: "legacy-user", full_name: "Bạn giao hàng", email: "legacy@example.invalid", role: "SHIPPER", created_at: "2026-12-03T02:30:00.000Z" }], total: 1, page: 1, limit: 20 },
      isLoading: false, isFetching: false, isError: false, refetch: mocks.refetch,
    });
    render(<AdminUsersPage />);
    const cards = within(screen.getByRole("list", { name: "Tài khoản trên di động" }));
    expect(cards.getByText("Nhân viên")).toBeVisible();
    expect(cards.queryByText("Người giao hàng")).not.toBeInTheDocument();
  });
});
