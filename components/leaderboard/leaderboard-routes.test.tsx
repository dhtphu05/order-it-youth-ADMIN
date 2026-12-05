import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import TeamLeaderboardPage from "@/app/(team)/team/leaderboard/page";
import AdminLeaderboardPage from "@/app/(admin)/admin/leaderboard/page";

const { guard } = vi.hoisted(() => ({ guard: vi.fn() }));
vi.mock("@/components/auth/RoleGuard", () => ({
  RoleGuard: ({
    allowedRoles,
    children,
  }: {
    allowedRoles: string[];
    children: ReactNode;
  }) => {
    guard(allowedRoles);
    return children;
  },
}));
vi.mock("./sales-leaderboard", () => ({
  SalesLeaderboard: ({ view }: { view: string }) => (
    <p>Leaderboard view: {view}</p>
  ),
}));
describe("leaderboard route boundaries", () => {
  it("restricts the team route to STAFF and passes the team view explicitly", () => {
    render(<TeamLeaderboardPage />);
    expect(guard).toHaveBeenCalledWith(["STAFF"]);
    expect(screen.getByText("Leaderboard view: team")).toBeInTheDocument();
  });
  it("keeps the admin route on the campaign view", () => {
    render(<AdminLeaderboardPage />);
    expect(screen.getByText("Leaderboard view: campaign")).toBeInTheDocument();
  });
});
