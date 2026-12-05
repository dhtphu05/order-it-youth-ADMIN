import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SalesLeaderboard } from "./sales-leaderboard";
import { leaderboardFixture } from "./fixtures";
import { getStatsRangeDates } from "@/src/lib/utils/stats-range";

const { query, refetch } = vi.hoisted(() => ({
  query: vi.fn(),
  refetch: vi.fn(),
}));
vi.mock("@/src/lib/hooks/useSalesLeaderboard", () => ({
  useSalesLeaderboard: query,
}));

const ready = (data = leaderboardFixture) => ({
  data,
  isLoading: false,
  isFetching: false,
  isError: false,
  refetch,
});
const table = () => screen.getByRole("table");
const rankCells = () =>
  within(table())
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]);
beforeEach(() => {
  query.mockReturnValue(ready());
  refetch.mockReset();
});

describe("sales leaderboard", () => {
  it("limits the staff view to scoped volunteers and owned team choices", () => {
    const ownTeam = leaderboardFixture.teams[0];
    query.mockReturnValue(
      ready({
        ...leaderboardFixture,
        scope: { kind: "team", teamId: ownTeam.id },
        availableTeams: [leaderboardFixture.availableTeams[0]],
        filters: { teamId: ownTeam.id, includeDemo: true },
        summary: {
          ...leaderboardFixture.summary,
          revenueVnd: 200000,
          volunteerCount: 1,
          teamCount: 1,
        },
        volunteers: [leaderboardFixture.volunteers[0]],
        teams: [ownTeam],
      }),
    );
    render(<SalesLeaderboard view="team" />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Bảng vàng của đội" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Đội" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: "Tất cả đội" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Lọc theo đội" })).toHaveValue(
      ownTeam.id,
    );
    expect(screen.queryByText("Đội Thanh niên")).not.toBeInTheDocument();
    expect(screen.queryByText("Đặng Thảo Nguyên")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Xếp hạng toàn chiến dịch"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "Tổng doanh số đã thanh toán" }),
    ).toHaveTextContent("200.000");
    expect(query).toHaveBeenLastCalledWith({ view: "team", includeDemo: true });
  });

  it.each(["legacy", "campaign"])(
    "does not render campaign names or totals for staff from a %s response",
    (kind) => {
      const { scope: _scope, ...legacy } = leaderboardFixture;
      query.mockReturnValue(
        ready(
          kind === "legacy"
            ? (legacy as typeof leaderboardFixture)
            : leaderboardFixture,
        ),
      );
      render(<SalesLeaderboard view="team" />);
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Bảng xếp hạng đội chưa sẵn sàng",
      );
      expect(screen.queryByRole("table")).not.toBeInTheDocument();
      expect(
        screen.queryByLabelText("Tổng quan doanh số"),
      ).not.toBeInTheDocument();
      expect(screen.queryByText("Nguyễn Minh Ánh")).not.toBeInTheDocument();
      expect(screen.queryByText("Đội Công nghệ")).not.toBeInTheDocument();
      expect(
        screen.queryByText("Xếp hạng toàn chiến dịch"),
      ).not.toBeInTheDocument();
    },
  );

  it("lets staff switch between owned teams without exposing an all-team aggregate", async () => {
    const user = userEvent.setup();
    const anotherOwnTeam = {
      id: "5cb7db42-34e5-400f-ae49-60ff5a68b0ae",
      code: "ST",
      name: "Đội Sáng tạo",
      isActive: true,
    };
    query.mockImplementation((params) =>
      ready({
        ...leaderboardFixture,
        scope: {
          kind: "team",
          teamId: params.teamId || leaderboardFixture.teams[0].id,
        },
        availableTeams: [leaderboardFixture.availableTeams[0], anotherOwnTeam],
        filters: {
          teamId: params.teamId || leaderboardFixture.teams[0].id,
          includeDemo: true,
        },
        summary: {
          ...leaderboardFixture.summary,
          revenueVnd: params.teamId ? 100000 : 200000,
        },
        volunteers: [
          {
            ...leaderboardFixture.volunteers[0],
            name: params.teamId ? "Bạn đội Sáng tạo" : "Nguyễn Minh Ánh",
          },
        ],
        teams: [leaderboardFixture.teams[0]],
      }),
    );
    render(<SalesLeaderboard view="team" />);
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Lọc theo đội" }),
      anotherOwnTeam.id,
    );
    expect(query).toHaveBeenLastCalledWith({
      view: "team",
      includeDemo: true,
      teamId: anotherOwnTeam.id,
    });
    expect(within(table()).getByText("Bạn đội Sáng tạo")).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "Tổng doanh số đã thanh toán" }),
    ).toHaveTextContent("100.000");
    expect(
      screen.queryByRole("option", { name: "Tất cả đội" }),
    ).not.toBeInTheDocument();
  });
  it("recovers from an unavailable team scope by clearing the filters from the error state", async () => {
    const user = userEvent.setup();
    query.mockImplementation((params) =>
      params.teamId ? { ...ready(), data: undefined, isError: true } : ready(),
    );
    render(<SalesLeaderboard />);
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Lọc theo đội" }),
      leaderboardFixture.teams[0].id,
    );
    const error = screen.getByRole("alert");
    await user.click(within(error).getByRole("button", { name: "Xóa bộ lọc" }));
    expect(query).toHaveBeenLastCalledWith({ includeDemo: true });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(within(table()).getByText("Đặng Thảo Nguyên")).toBeInTheDocument();
  });
  it("shows real totals, visible DEMO count and every volunteer including unranked zero revenue", () => {
    render(<SalesLeaderboard />);
    expect(
      screen.getByRole("heading", { name: "Bảng vàng doanh số", level: 1 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Bao gồm đơn mẫu" }),
    ).toBeChecked();
    expect(screen.getByText(/Dữ liệu có đơn DEMO/)).toHaveTextContent("2 đơn");
    expect(
      screen.getByRole("group", { name: "Tổng doanh số đã thanh toán" }),
    ).toHaveTextContent("350.000");
    const nam = within(table()).getByRole("row", { name: /Lê Hoàng Nam/ });
    expect(within(nam).getByText("Chưa xếp hạng")).toBeInTheDocument();
    expect(within(nam).getByText(/0 ₫/)).toBeInTheDocument();
    expect(
      screen.getByText(/1 đơn chưa xác định người tạo/),
    ).toBeInTheDocument();
    expect(
      within(screen.getByLabelText("Nhóm dẫn đầu")).queryByText("Lê Hoàng Nam"),
    ).not.toBeInTheDocument();
  });

  it("searches Vietnamese names without accents, including đ, without changing original ranks", async () => {
    const user = userEvent.setup();
    render(<SalesLeaderboard />);
    await user.type(
      screen.getByRole("searchbox", { name: "Tìm tình nguyện viên hoặc đội" }),
      "dang thao",
    );
    expect(within(table()).getByText("Đặng Thảo Nguyên")).toBeInTheDocument();
    expect(
      within(table()).queryByText("Nguyễn Minh Ánh"),
    ).not.toBeInTheDocument();
    expect(rankCells()[0]).toHaveTextContent("Hạng 2");
  });

  it("drills into a team with server-scoped totals while preserving all team choices", async () => {
    const user = userEvent.setup();
    query.mockImplementation((params) =>
      ready(
        params.teamId
          ? {
              ...leaderboardFixture,
              filters: { includeDemo: true, teamId: params.teamId },
              volunteers: [leaderboardFixture.volunteers[0]],
              teams: [leaderboardFixture.teams[0]],
              summary: {
                ...leaderboardFixture.summary,
                revenueVnd: 200000,
                volunteerCount: 1,
              },
            }
          : leaderboardFixture,
      ),
    );
    render(<SalesLeaderboard />);
    await user.click(screen.getByRole("tab", { name: "Đội" }));
    await user.click(
      within(table()).getByRole("button", {
        name: "Xem tình nguyện viên Đội Công nghệ",
      }),
    );
    expect(
      screen.getByRole("tab", { name: "Tình nguyện viên" }),
    ).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("combobox", { name: "Lọc theo đội" })).toHaveValue(
      leaderboardFixture.teams[0].id,
    );
    expect(
      screen.getByRole("option", { name: /Đội Thanh niên/ }),
    ).toBeInTheDocument();
    expect(query).toHaveBeenLastCalledWith(
      expect.objectContaining({ teamId: leaderboardFixture.teams[0].id }),
    );
    expect(
      screen.getByRole("group", { name: "Tổng doanh số đã thanh toán" }),
    ).toHaveTextContent("200.000");
    expect(
      within(table()).queryByText("Đặng Thảo Nguyên"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/Xếp hạng trong Đội Công nghệ/),
    ).toBeInTheDocument();
  });

  it("changes period and DEMO scope through the API, and refreshes explicitly", async () => {
    const user = userEvent.setup();
    vi.spyOn(Date, "now").mockReturnValue(
      new Date("2026-12-05T08:00:00Z").getTime(),
    );
    render(<SalesLeaderboard />);
    expect(query).toHaveBeenLastCalledWith({ includeDemo: true });
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Khoảng thời gian" }),
      "7d",
    );
    expect(query).toHaveBeenLastCalledWith({
      includeDemo: true,
      ...getStatsRangeDates("7d"),
    });
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Khoảng thời gian" }),
      "30d",
    );
    expect(query).toHaveBeenLastCalledWith({
      includeDemo: true,
      ...getStatsRangeDates("30d"),
    });
    await user.click(screen.getByRole("checkbox", { name: "Bao gồm đơn mẫu" }));
    expect(query).toHaveBeenLastCalledWith({
      includeDemo: false,
      ...getStatsRangeDates("30d"),
    });
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Khoảng thời gian" }),
      "all",
    );
    expect(query).toHaveBeenLastCalledWith({ includeDemo: false });
    await user.click(
      screen.getByRole("button", { name: "Làm mới bảng xếp hạng" }),
    );
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("paginates all volunteers in groups of 20 and resets pagination when searching", async () => {
    const user = userEvent.setup();
    query.mockReturnValue(
      ready({
        ...leaderboardFixture,
        volunteers: Array.from({ length: 84 }, (_, index) => ({
          ...leaderboardFixture.volunteers[0],
          userId: `volunteer-${index}`,
          name: `Thành viên ${index + 1}`,
          rank: index + 1,
        })),
      }),
    );
    render(<SalesLeaderboard />);
    expect(within(table()).getAllByRole("row")).toHaveLength(21);
    expect(
      within(table()).queryByText("Thành viên 21"),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Trang sau" }));
    expect(within(table()).getByText("Thành viên 21")).toBeInTheDocument();
    await user.type(screen.getByRole("searchbox"), "Thành viên 84");
    expect(within(table()).getByText("Thành viên 84")).toBeInTheDocument();
    expect(screen.getByText("Trang 1 / 1")).toBeInTheDocument();
  });

  it("keeps tied API ranks honest and does not create a podium for zero revenue", () => {
    query.mockReturnValue(
      ready({
        ...leaderboardFixture,
        volunteers: leaderboardFixture.volunteers.map((person, index) => ({
          ...person,
          rank: index < 2 ? 1 : null,
          revenueVnd: index < 2 ? 200000 : 0,
        })),
      }),
    );
    const view = render(<SalesLeaderboard />);
    rankCells()
      .slice(0, 2)
      .forEach((cell) => expect(cell).toHaveTextContent("Hạng 1"));
    expect(
      screen.getByText(/Cùng doanh số được xếp đồng hạng/),
    ).toBeInTheDocument();
    query.mockReturnValue(
      ready({
        ...leaderboardFixture,
        volunteers: leaderboardFixture.volunteers.map((person) => ({
          ...person,
          rank: null,
          revenueVnd: 0,
          paidOrders: 0,
        })),
      }),
    );
    view.rerender(<SalesLeaderboard />);
    expect(screen.queryByLabelText("Nhóm dẫn đầu")).not.toBeInTheDocument();
    expect(within(table()).getAllByText("Chưa xếp hạng")).toHaveLength(3);
  });

  it("keeps a large tie compact while disclosing the remaining leaders", () => {
    query.mockReturnValue(
      ready({
        ...leaderboardFixture,
        volunteers: Array.from({ length: 20 }, (_, index) => ({
          ...leaderboardFixture.volunteers[0],
          userId: `tied-${index}`,
          name: `Đồng hạng ${index + 1}`,
          rank: 1,
        })),
      }),
    );
    render(<SalesLeaderboard />);
    const highlights = screen.getByLabelText("Nhóm dẫn đầu");
    expect(within(highlights).getAllByRole("article")).toHaveLength(3);
    expect(
      within(highlights).getByText(/Còn 17 tình nguyện viên đồng hạng/),
    ).toBeInTheDocument();
    expect(rankCells()).toHaveLength(20);
    rankCells().forEach((cell) => expect(cell).toHaveTextContent("Hạng 1"));
  });

  it("distinguishes loading, errors with retry, empty data, search empty and refreshing", async () => {
    const user = userEvent.setup();
    query.mockReturnValue({ ...ready(), data: undefined, isLoading: true });
    const view = render(<SalesLeaderboard />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Đang tải bảng xếp hạng",
    );
    expect(screen.queryByLabelText("Nhóm dẫn đầu")).not.toBeInTheDocument();
    query.mockReturnValue({ ...ready(), data: undefined, isError: true });
    view.rerender(<SalesLeaderboard />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Không thể tải bảng xếp hạng",
    );
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(refetch).toHaveBeenCalledTimes(1);
    query.mockReturnValue(
      ready({ ...leaderboardFixture, volunteers: [], teams: [] }),
    );
    view.rerender(<SalesLeaderboard />);
    expect(screen.getByText("Chưa có dữ liệu xếp hạng")).toBeInTheDocument();
    query.mockReturnValue({ ...ready(), isFetching: true });
    view.rerender(<SalesLeaderboard />);
    expect(
      screen.getByRole("button", { name: "Làm mới bảng xếp hạng" }),
    ).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Đang cập nhật");
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "không tìm thấy" },
    });
    expect(
      screen.getByText("Không tìm thấy kết quả phù hợp"),
    ).toBeInTheDocument();
  });
});
