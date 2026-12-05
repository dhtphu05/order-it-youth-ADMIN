import Image from "next/image";
import { CalendarDays, ChevronDown } from "lucide-react";
import type {
  SalesLeaderboardTeamOption,
  SalesLeaderboardView,
} from "@/src/lib/hooks/useSalesLeaderboard";
import type { StatsRange } from "@/src/lib/utils/stats-range";
import styles from "./leaderboard.module.css";

export function LeaderboardControls({
  range,
  onRangeChange,
  view = "campaign",
  teamName,
}: {
  range: StatsRange | "all";
  onRangeChange: (value: StatsRange | "all") => void;
  view?: SalesLeaderboardView;
  teamName?: string;
}) {
  return (
    <header className={styles.header}>
      <div className={styles.heading}>
        <h1>{view === "team" ? "Bảng vàng của đội" : "Bảng vàng doanh số"}</h1>
        <p>
          {view === "team"
            ? teamName
              ? `${teamName} · Mỗi đơn hàng, một đóng góp của đội`
              : "Đóng góp của các tình nguyện viên trong đội bạn"
            : "Mỗi đơn hàng, một đóng góp cho chiến dịch"}
        </p>
      </div>
      <label className={styles.dateControl}>
        <span className="sr-only">Khoảng thời gian</span>
        <CalendarDays aria-hidden="true" />
        <select
          value={range}
          onChange={(event) =>
            onRangeChange(event.target.value as StatsRange | "all")
          }
        >
          <option value="all">Toàn thời gian</option>
          <option value="7d">7 ngày gần đây</option>
          <option value="30d">30 ngày gần đây</option>
        </select>
        <ChevronDown aria-hidden="true" />
      </label>
      <Image
        src="/leaderboard/paper-plane.webp"
        alt=""
        width={440}
        height={147}
        sizes="440px"
        className={styles.paperPlane}
      />
    </header>
  );
}

export function LeaderboardTeamFilter({
  teamId,
  teams,
  onChange,
  allowAll = true,
}: {
  teamId: string;
  teams: SalesLeaderboardTeamOption[];
  onChange: (id: string) => void;
  allowAll?: boolean;
}) {
  return (
    <label className={styles.teamControl}>
      <span className="sr-only">Lọc theo đội</span>
      <select value={teamId} onChange={(event) => onChange(event.target.value)}>
        {allowAll && <option value="">Tất cả đội</option>}
        {teams.map((team) => (
          <option key={team.id} value={team.id}>
            {team.name}
            {!team.isActive ? " · Ngừng hoạt động" : ""}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" />
    </label>
  );
}
