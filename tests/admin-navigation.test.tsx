import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { route, logout, session, push } = vi.hoisted(() => ({
  route: { pathname: "/admin", query: "tab=orders" },
  logout: vi.fn(),
  push: vi.fn(),
  session: {
    user: { full_name: "Người quản trị", email: "audit@example.invalid" } as {
      full_name?: string;
      email?: string;
    } | null,
  },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
  useSearchParams: () => new URLSearchParams(route.query),
  useRouter: () => ({ push }),
}));
vi.mock("@/components/admin/admin-notifications", () => ({
  AdminNotifications: () => <button>Việc cần xử lý</button>,
}));
vi.mock("@/src/lib/useCurrentUser", () => ({
  useCurrentUser: () => ({ user: session.user, logout }),
}));

import { AdminShell } from "@/components/admin/admin-shell";

beforeEach(() => {
  route.pathname = "/admin";
  route.query = "tab=orders";
  session.user = {
    full_name: "Người quản trị",
    email: "audit@example.invalid",
  };
  logout.mockReset();
  push.mockReset();
});

describe("admin navigation", () => {
  it("opens a named mobile menu containing every management destination", async () => {
    render(
      <AdminShell>
        <p>Nội dung</p>
      </AdminShell>,
    );
    expect(
      screen.queryByRole("dialog", { name: "Điều hướng quản trị" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mở menu điều hướng" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Điều hướng quản trị",
    });
    const navigation = within(dialog).getByRole("navigation", {
      name: "Điều hướng quản trị trên di động",
    });
    const destinations = [
      ["Tổng quan", "/admin?tab=statistics"],
      ["Bảng vàng", "/admin/leaderboard"],
      ["Đơn hàng", "/admin?tab=orders"],
      ["Bàn giao kho", "/admin/warehouse"],
      ["Ủng hộ", "/admin?tab=donations"],
      ["Ủng hộ 2027", "/admin/campaigns/2027/donations"],
      ["Sản phẩm", "/admin?tab=products"],
      ["Đội bán hàng", "/admin/teams"],
      ["Tài khoản", "/admin/users"],
    ];
    expect(within(navigation).getAllByRole("link")).toHaveLength(
      destinations.length,
    );
    destinations.forEach(([label, href]) => {
      expect(
        within(navigation).getByRole("link", { name: label }),
      ).toHaveAttribute("href", href);
    });
  });

  it("closes the mobile menu after a destination is selected", async () => {
    render(
      <AdminShell>
        <p>Nội dung</p>
      </AdminShell>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Mở menu điều hướng" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Điều hướng quản trị",
    });
    const link = within(dialog).getByRole("link", { name: "Đội bán hàng" });
    link.addEventListener("click", (event) => event.preventDefault(), {
      once: true,
    });
    fireEvent.click(link);
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Điều hướng quản trị" }),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("main")).toBeVisible();
  });

  it("returns keyboard focus to the menu button after closing the dialog", async () => {
    render(
      <AdminShell>
        <p>Nội dung</p>
      </AdminShell>,
    );
    const trigger = screen.getByRole("button", { name: "Mở menu điều hướng" });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = await screen.findByRole("dialog", {
      name: "Điều hướng quản trị",
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Đóng" }));
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(
      screen.queryByRole("dialog", { name: "Điều hướng quản trị" }),
    ).not.toBeInTheDocument();
  });
  it("links to people and teams and exposes the content skip destination", () => {
    render(
      <AdminShell>
        <p>Nội dung đơn hàng</p>
      </AdminShell>,
    );
    expect(screen.getByText("Nội dung đơn hàng")).toBeVisible();
    expect(
      screen.getAllByRole("link", { name: "Đơn hàng" })[0],
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getAllByRole("link", { name: "Đội bán hàng" })[0],
    ).toHaveAttribute("href", "/admin/teams");
    expect(
      screen.getAllByRole("link", { name: "Tài khoản" })[0],
    ).toHaveAttribute("href", "/admin/users");
    expect(
      screen.getByRole("link", { name: "Đến nội dung chính" }),
    ).toHaveAttribute("href", "#main-content");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(screen.getByRole("main")).toHaveAttribute("tabindex", "-1");
  });

  it.each([
    ["/admin", "tab=statistics", "Tổng quan"],
    ["/admin", "tab=donations", "Ủng hộ"],
    ["/admin", "tab=products", "Sản phẩm"],
    ["/admin/warehouse", "tab=orders", "Bàn giao kho"],
    ["/admin/teams", "tab=orders", "Đội bán hàng"],
    ["/admin/teams/team-1", "", "Đội bán hàng"],
    ["/admin/users", "tab=orders", "Tài khoản"],
    ["/admin/leaderboard", "tab=orders", "Bảng vàng"],
  ])(
    "reflects URL %s?%s in the desktop navigation and mobile menu",
    async (pathname, query, label) => {
      route.pathname = pathname;
      route.query = query;
      render(
        <AdminShell>
          <p>Nội dung</p>
        </AdminShell>,
      );
      const selected = screen.getAllByRole("link", { current: "page" });
      expect(selected).toHaveLength(1);
      expect(selected[0]).toHaveTextContent(label);
      expect(
        screen.getByRole("navigation", { name: "Điều hướng quản trị" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("navigation", {
          name: "Điều hướng quản trị trên di động",
        }),
      ).not.toBeInTheDocument();
      fireEvent.click(
        screen.getByRole("button", { name: "Mở menu điều hướng" }),
      );
      const dialog = await screen.findByRole("dialog", {
        name: "Điều hướng quản trị",
      });
      const mobileNavigation = within(dialog).getByRole("navigation", {
        name: "Điều hướng quản trị trên di động",
      });
      expect(
        within(mobileNavigation).getByRole("link", { current: "page" }),
      ).toHaveTextContent(label);
    },
  );

  it.each(["", "tab=unsupported"])(
    "falls back to statistics when the tab is absent or unsupported: %s",
    (query) => {
      route.query = query;
      render(
        <AdminShell>
          <p>Nội dung</p>
        </AdminShell>,
      );
      screen
        .getAllByRole("link", { current: "page" })
        .forEach((link) => expect(link).toHaveTextContent("Tổng quan"));
    },
  );

  it("keeps all sign-out controls connected to the same session action", () => {
    render(
      <AdminShell>
        <p>Nội dung</p>
      </AdminShell>,
    );
    const signOutButtons = screen.getAllByRole("button", { name: "Đăng xuất" });
    expect(signOutButtons).toHaveLength(2);
    signOutButtons.forEach((button) => fireEvent.click(button));
    expect(logout).toHaveBeenCalledTimes(2);
  });

  it("uses the account email when a display name is unavailable", () => {
    session.user = { email: "audit@example.invalid" };
    render(
      <AdminShell>
        <p>Nội dung</p>
      </AdminShell>,
    );
    expect(screen.getAllByText("audit@example.invalid")[0]).toBeVisible();
  });

  it("keeps navigation available while profile data is unavailable", () => {
    session.user = null;
    render(
      <AdminShell>
        <p>Nội dung</p>
      </AdminShell>,
    );
    expect(
      screen.getByText("Quản trị viên", { selector: "[title]" }),
    ).toBeVisible();
    expect(screen.getAllByRole("link", { name: "Đội bán hàng" })).toHaveLength(
      1,
    );
  });

  it("opens matching orders from the global search without discarding the entered query", () => {
    render(
      <AdminShell>
        <p>Nội dung</p>
      </AdminShell>,
    );
    fireEvent.change(screen.getByRole("searchbox", { name: "Tìm đơn hàng" }), {
      target: { value: "  Nguyễn An  " },
    });
    fireEvent.submit(
      screen.getByRole("search", { name: "Tìm đơn hàng toàn hệ thống" }),
    );
    expect(push).toHaveBeenCalledWith("/admin?tab=orders&q=Nguy%E1%BB%85n+An");
  });
});
