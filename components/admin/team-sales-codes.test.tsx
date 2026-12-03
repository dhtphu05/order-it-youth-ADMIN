import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { customInstance } from "@/lib/api/custom-instance";
import { TeamSalesCodes } from "./team-sales-codes";

vi.mock("@/lib/api/custom-instance", () => ({ customInstance: vi.fn() }));
const feedback = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock("@/components/ui/use-toast", () => ({ toast: feedback.toast }));
const request = vi.mocked(customInstance);
const member = {
  member_id: "member-a",
  user_id: "user-a",
  seller_name: "Nguyễn An",
  team_id: "team-a",
  team_name: "Đội A",
  team_active: true,
  status: "NOT_ISSUED",
  updated_at: null,
};

function renderCodes() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <TeamSalesCodes teamId="team-a" memberIds={["member-a"]} />
    </QueryClientProvider>,
  );
  return queryClient;
}

beforeEach(() => {
  request.mockReset();
  feedback.toast.mockClear();
  request.mockResolvedValue({ data: [member], total: 1 });
});

describe("team sales code provisioning", () => {
  it("summarizes only the active codes belonging to this team", async () => {
    request.mockResolvedValue({ data: [{ ...member, status: "ACTIVE" }, { ...member, member_id: "other", team_id: "other-team", status: "ACTIVE" }], total: 2 });
    renderCodes();
    expect(await screen.findByText("1 mã đang hoạt động")).toBeInTheDocument();
  });
  it("shows only credentials for the current team", async () => {
    request.mockResolvedValue({
      data: [
        member,
        {
          ...member,
          member_id: "other",
          team_id: "team-b",
          seller_name: "Đội khác",
        },
      ],
      total: 2,
    });
    renderCodes();
    expect(await screen.findByText("Nguyễn An")).toBeInTheDocument();
    expect(screen.queryByText("Đội khác")).not.toBeInTheDocument();
    expect(screen.getByText("Chưa cấp mã")).toBeInTheDocument();
  });

  it("issues a code, copies it and forgets plaintext after closing without caching it", async () => {
    request.mockImplementation(async (config) => {
      if (config.method === "POST")
        return { member_id: "member-a", code: "AB234", status: "ACTIVE" };
      return { data: [{ ...member, status: "ACTIVE" }], total: 1 };
    });
    // Initial state has no credential yet.
    request.mockResolvedValueOnce({ data: [member], total: 1 });
    const user = userEvent.setup();
    const queryClient = renderCodes();
    await user.click(
      await screen.findByRole("button", { name: "Cấp mã cho Nguyễn An" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("AB234")).toBeInTheDocument();
    expect(
      within(dialog).getByText("Mã chỉ hiển thị lần này."),
    ).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", { name: "Sao chép mã" }),
    );
    expect(await navigator.clipboard.readText()).toBe("AB234");
    await user.click(within(dialog).getByRole("button", { name: "Đã lưu mã" }));
    expect(screen.queryByText("AB234")).not.toBeInTheDocument();
    expect(
      JSON.stringify(
        queryClient
          .getQueryCache()
          .getAll()
          .map((query) => query.state.data),
      ),
    ).not.toContain("AB234");
    expect(
      JSON.stringify(
        queryClient
          .getMutationCache()
          .getAll()
          .map((mutation) => mutation.state.data),
      ),
    ).not.toContain("AB234");
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "POST",
        url: "/api/admin/sale-credentials/member-a/rotate",
      }),
    );
    expect(feedback.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "success", title: "Đã cấp mã bán hàng" }));
    expect(JSON.stringify(feedback.toast.mock.calls)).not.toContain("AB234");
  });

  it("explains a clipboard failure while keeping the one-time code visible", async () => {
    request.mockImplementation(async (config) => config.method === "POST" ? { member_id: "member-a", code: "AB234", status: "ACTIVE" } : { data: [member], total: 1 });
    const user = userEvent.setup();
    renderCodes();
    await user.click(await screen.findByRole("button", { name: "Cấp mã cho Nguyễn An" }));
    const dialog = await screen.findByRole("dialog");
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("Clipboard unavailable"));
    await user.click(within(dialog).getByRole("button", { name: "Sao chép mã" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Không thể sao chép");
    expect(within(dialog).getByText("AB234")).toBeInTheDocument();
  });

  it("requires confirmation before rotating an active code", async () => {
    request.mockResolvedValue({
      data: [{ ...member, status: "ACTIVE" }],
      total: 1,
    });
    const user = userEvent.setup();
    renderCodes();
    await user.click(
      await screen.findByRole("button", { name: "Đổi mã cho Nguyễn An" }),
    );
    const dialog = screen.getByRole("alertdialog");
    expect(
      within(dialog).getByText(/Mã cũ sẽ mất hiệu lực/),
    ).toBeInTheDocument();
    expect(
      request.mock.calls.some(([config]) => config.method === "POST"),
    ).toBe(false);
    await user.click(within(dialog).getByRole("button", { name: "Hủy" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("switches to confirmed rotation immediately even while list refresh is pending", async () => {
    request
      .mockResolvedValueOnce({ data: [member], total: 1 })
      .mockResolvedValueOnce({
        member_id: "member-a",
        code: "AB234",
        status: "ACTIVE",
      })
      .mockImplementation(() => new Promise(() => {}));
    const user = userEvent.setup();
    renderCodes();
    await user.click(
      await screen.findByRole("button", { name: "Cấp mã cho Nguyễn An" }),
    );
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: "Đã lưu mã",
      }),
    );
    await user.click(
      screen.getByRole("button", { name: "Đổi mã cho Nguyễn An" }),
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(
      request.mock.calls.filter(([config]) => config.method === "POST"),
    ).toHaveLength(1);
  });

  it("rotates only after confirmation and shows the replacement code", async () => {
    request.mockImplementation(async (config) => {
      if (config.method === "POST")
        return { member_id: "member-a", code: "CD567", status: "ACTIVE" };
      return { data: [{ ...member, status: "ACTIVE" }], total: 1 };
    });
    const user = userEvent.setup();
    renderCodes();
    await user.click(
      await screen.findByRole("button", { name: "Đổi mã cho Nguyễn An" }),
    );
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Đổi mã",
      }),
    );
    expect(await screen.findByText("CD567")).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("revokes the code after confirmation and refreshes the status", async () => {
    let revoked = false;
    request.mockImplementation(async (config) => {
      if (config.method === "DELETE") {
        revoked = true;
        return { member_id: "member-a", status: "REVOKED" };
      }
      return {
        data: [{ ...member, status: revoked ? "REVOKED" : "ACTIVE" }],
        total: 1,
      };
    });
    const user = userEvent.setup();
    renderCodes();
    await user.click(
      await screen.findByRole("button", { name: "Thu hồi mã của Nguyễn An" }),
    );
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Thu hồi mã",
      }),
    );
    expect(await screen.findByText("Đã thu hồi")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Đã thu hồi mã bán hàng của Nguyễn An.",
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Thu hồi mã của Nguyễn An" }),
    ).not.toBeInTheDocument();
  });

  it("keeps the confirmation open with an actionable error after revocation fails", async () => {
    request.mockImplementation(async (config) => {
      if (config.method === "DELETE") throw new Error("offline");
      return { data: [{ ...member, status: "ACTIVE" }], total: 1 };
    });
    const user = userEvent.setup();
    renderCodes();
    await user.click(
      await screen.findByRole("button", { name: "Thu hồi mã của Nguyễn An" }),
    );
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Thu hồi mã",
      }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Không thể thu hồi mã. Vui lòng thử lại.",
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "DELETE",
        url: "/api/admin/sale-credentials/member-a",
      }),
    );
  });

  it("prevents duplicate issue requests while the request is pending", async () => {
    request.mockImplementation(async (config) => {
      if (config.method === "POST") return new Promise(() => {});
      return { data: [member], total: 1 };
    });
    const user = userEvent.setup();
    renderCodes();
    const issue = await screen.findByRole("button", {
      name: "Cấp mã cho Nguyễn An",
    });
    await user.click(issue);
    expect(issue).toBeDisabled();
    await user.click(issue);
    expect(
      request.mock.calls.filter(([config]) => config.method === "POST"),
    ).toHaveLength(1);
  });

  it("does not issue codes for an inactive team", async () => {
    request.mockResolvedValue({
      data: [{ ...member, team_active: false }],
      total: 1,
    });
    renderCodes();
    expect(
      await screen.findByRole("button", { name: "Cấp mã cho Nguyễn An" }),
    ).toBeDisabled();
  });

  it.each([
    ["TEAM_INACTIVE", "Đội đã ngừng hoạt động"],
    ["SALE_CODE_NOT_CONFIGURED", "Chức năng cấp mã chưa được cấu hình"],
    ["UNKNOWN", "Không thể cấp mã bán hàng"],
  ])(
    "explains issuance failure %s without exposing a code",
    async (errorCode, message) => {
      request.mockImplementation(async (config) => {
        if (config.method === "POST")
          throw {
            isAxiosError: true,
            response: { data: { error_code: errorCode } },
          };
        return { data: [member], total: 1 };
      });
      const user = userEvent.setup();
      renderCodes();
      await user.click(
        await screen.findByRole("button", { name: "Cấp mã cho Nguyễn An" }),
      );
      expect(await screen.findByRole("alert")).toHaveTextContent(message);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    },
  );

  it("renders an empty state when the team has no members", async () => {
    request.mockResolvedValue({ data: [], total: 0 });
    renderCodes();
    expect(
      await screen.findByText("Đội chưa có thành viên để cấp mã."),
    ).toBeInTheDocument();
  });

  it("shows a retry action when credentials cannot be loaded", async () => {
    request.mockRejectedValueOnce(new Error("offline"));
    const user = userEvent.setup();
    renderCodes();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Không thể tải mã bán hàng.",
    );
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() =>
      expect(screen.getByText("Nguyễn An")).toBeInTheDocument(),
    );
  });
});
