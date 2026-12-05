import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  SalesTeam,
  SalesVolunteer,
} from "@/src/lib/hooks/useSalesLeaderboard";
import { cn } from "@/lib/utils";
import {
  entryId,
  Currency,
  Initials,
  number,
  Rank,
  type LeaderboardTab,
  type RankedEntry,
} from "./leaderboard-presentation";
import styles from "./leaderboard-rankings.module.css";

function TeamMemberships({
  person,
  onSelectTeam,
}: {
  person: SalesVolunteer;
  onSelectTeam: (id: string) => void;
}) {
  if (!person.teams.length)
    return <span className="text-xs text-muted-foreground">Chưa có đội</span>;
  return (
    <div className={styles.memberships}>
      {person.teams.map((team) => (
        <button
          key={team.id}
          type="button"
          onClick={() => onSelectTeam(team.id)}
          className={styles.teamButton}
          aria-label={`Xem tình nguyện viên ${team.name}`}
        >
          {team.name}
          {!team.isCurrentMember && (
            <span className="text-muted-foreground"> · Trước đây</span>
          )}
        </button>
      ))}
    </div>
  );
}
function TeamButton({
  team,
  onSelectTeam,
}: {
  team: SalesTeam;
  onSelectTeam: (id: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelectTeam(team.id)}
      aria-label={`Xem tình nguyện viên ${team.name}`}
      className={styles.teamButton}
    >
      <span className={styles.personName}>{team.name}</span>
      <ArrowUpRight aria-hidden="true" />
    </button>
  );
}

export function LeaderboardRankings({
  entries,
  tab,
  onSelectTeam,
  page,
  total,
  onPageChange,
  maxRevenue,
}: {
  entries: RankedEntry[];
  tab: LeaderboardTab;
  onSelectTeam: (id: string) => void;
  page: number;
  total: number;
  onPageChange: (page: number) => void;
  maxRevenue: number;
}) {
  const totalPages = Math.max(1, Math.ceil(total / 20));
  return (
    <>
      <div className={styles.tableScroll}>
        <table className={styles.rankTable}>
          <caption className="sr-only">
            {tab === "volunteers"
              ? "Xếp hạng tình nguyện viên trên desktop"
              : "Xếp hạng đội trên desktop"}
          </caption>
          <colgroup>
            <col style={{ width: 70 }} />
            <col style={{ width: "26%" }} />
            <col style={{ width: "17%" }} />
            <col />
            <col style={{ width: 172 }} />
            <col style={{ width: 155 }} />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Hạng</th>
              <th scope="col">
                {tab === "volunteers" ? "Tình nguyện viên" : "Đội"}
              </th>
              <th scope="col">{tab === "volunteers" ? "Đội" : "Thành viên"}</th>
              <th scope="col">
                <span className="sr-only">
                  Mức doanh số so với người dẫn đầu
                </span>
              </th>
              <th scope="col" className={styles.numeric}>
                Doanh số
              </th>
              <th scope="col" className={styles.numeric}>
                Đơn đã thanh toán
              </th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entryId(entry)}>
                <td>
                  <Rank rank={entry.rank} />
                </td>
                <td>
                  <div className={styles.person}>
                    <Initials name={entry.name} />
                    <div className="min-w-0">
                      {"userId" in entry ? (
                        <p className={styles.personName}>{entry.name}</p>
                      ) : (
                        <>
                          <TeamButton
                            team={entry}
                            onSelectTeam={onSelectTeam}
                          />
                          <p className="text-xs text-muted-foreground">
                            {entry.code}
                            {!entry.isActive && " · Đã ngừng hoạt động"}
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                </td>
                <td>
                  {"userId" in entry ? (
                    <TeamMemberships
                      person={entry}
                      onSelectTeam={onSelectTeam}
                    />
                  ) : (
                    <span className="text-muted-foreground">
                      {number(entry.volunteerCount)} người
                    </span>
                  )}
                </td>
                <td>
                  <div className={styles.barTrack} aria-hidden="true">
                    <span
                      style={{
                        width: `${maxRevenue > 0 ? Math.min(100, (entry.revenueVnd / maxRevenue) * 100) : 0}%`,
                      }}
                    />
                  </div>
                </td>
                <td className={cn(styles.numeric, styles.revenue)}>
                  <Currency value={entry.revenueVnd} />
                </td>
                <td className={styles.numeric}>
                  {number(entry.paidOrders)} đơn
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul
        aria-label={
          tab === "volunteers"
            ? "Xếp hạng tình nguyện viên trên di động"
            : "Xếp hạng đội trên di động"
        }
        className={styles.mobileRanks}
      >
        {entries.map((entry) => (
          <li key={entryId(entry)} className={styles.mobileRank}>
            <Rank rank={entry.rank} />
            <Initials name={entry.name} />
            <div className={styles.mobilePerson}>
              {"userId" in entry ? (
                <>
                  <p>{entry.name}</p>
                  <TeamMemberships person={entry} onSelectTeam={onSelectTeam} />
                </>
              ) : (
                <>
                  <TeamButton team={entry} onSelectTeam={onSelectTeam} />
                  <p className="text-xs text-muted-foreground">
                    {entry.code} · {number(entry.volunteerCount)} người
                    {!entry.isActive && " · Đã ngừng hoạt động"}
                  </p>
                </>
              )}
            </div>
            <p className={styles.mobileMoney}>
              <Currency value={entry.revenueVnd} />
              <small>{number(entry.paidOrders)} đơn đã TT</small>
            </p>
          </li>
        ))}
      </ul>
      <div className={styles.pagination}>
        <div>
          <p>
            Trang {page} / {totalPages}
          </p>
          <p className="mt-1">
            {number(total)} {tab === "volunteers" ? "tình nguyện viên" : "đội"}
          </p>
        </div>
        <nav aria-label="Phân trang bảng xếp hạng" className="flex gap-2">
          <Button
            variant="outline"
            aria-label="Trang trước"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft aria-hidden="true" />
            Trước
          </Button>
          <Button
            variant="outline"
            aria-label="Trang sau"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Sau
            <ChevronRight aria-hidden="true" />
          </Button>
        </nav>
      </div>
    </>
  );
}
