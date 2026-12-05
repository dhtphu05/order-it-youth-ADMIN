import { SalesLeaderboard } from "@/components/leaderboard/sales-leaderboard";
import { RoleGuard } from "@/components/auth/RoleGuard";

export default function TeamLeaderboardPage() {
  return (
    <RoleGuard allowedRoles={["STAFF"]}>
      <SalesLeaderboard view="team" />
    </RoleGuard>
  );
}
