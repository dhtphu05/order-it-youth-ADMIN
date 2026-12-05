import Image from "next/image";
import { ShoppingBag, ShoppingCart, UsersRound } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  SalesLeaderboardResponse,
  SalesTeam,
  SalesVolunteer,
} from "@/src/lib/hooks/useSalesLeaderboard";
import styles from "./leaderboard.module.css";

export const money = (value: number) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
export function displayMoney(value: number) {
  if (value < 1_000_000_000) return money(value);
  const scale = value >= 1e15 ? 1e15 : value >= 1e12 ? 1e12 : 1e9;
  const unit = scale === 1e15 ? "triệu tỷ" : scale === 1e12 ? "nghìn tỷ" : "tỷ";
  return `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(value / scale)} ${unit} ₫`;
}

export function Currency({ value }: { value: number }) {
  const full = money(value);
  const visible = displayMoney(value);
  return (
    <span title={full}>
      {visible === full ? (
        full
      ) : (
        <>
          <span aria-hidden="true">{visible}</span>
          <span className="sr-only">{full}</span>
        </>
      )}
    </span>
  );
}
export const number = (value: number) =>
  new Intl.NumberFormat("vi-VN").format(value);
export const searchText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLocaleLowerCase("vi-VN")
    .trim();
export type LeaderboardTab = "volunteers" | "teams";
export type RankedEntry = SalesVolunteer | SalesTeam;
export const entryId = (entry: RankedEntry) =>
  "userId" in entry ? entry.userId : entry.id;
const medalForRank = (rank: number) =>
  `/leaderboard/medal-${rank === 1 ? "gold" : rank === 2 ? "silver" : "bronze"}.webp`;

export function Rank({ rank }: { rank: number | null }) {
  if (rank === null)
    return <span className={styles.unranked}>Chưa xếp hạng</span>;
  return (
    <span className={styles.rank}>
      <span className="sr-only">Hạng </span>
      {rank <= 3 ? (
        <>
          <Image src={medalForRank(rank)} alt="" width={36} height={42} />
          <span className="sr-only">{rank}</span>
        </>
      ) : (
        <span>{rank}</span>
      )}
    </span>
  );
}

export function Initials({
  name,
  winner = false,
  className,
}: {
  name: string;
  winner?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        styles.initials,
        winner && styles.winnerInitials,
        className,
      )}
    >
      {name
        .trim()
        .split(/\s+/)
        .slice(-2)
        .map((part) => part[0])
        .join("")
        .toLocaleUpperCase("vi-VN")}
    </span>
  );
}

export function LeaderboardHighlights({
  entries,
  tab,
}: {
  entries: RankedEntry[];
  tab: LeaderboardTab;
}) {
  const leaders = entries.filter(
    (entry) => entry.revenueVnd > 0 && entry.rank !== null && entry.rank <= 3,
  );
  if (!leaders.length) return null;
  const visible = leaders.slice(0, 3);
  const uniqueChampion =
    leaders.filter((entry) => entry.rank === 1).length === 1;
  return (
    <section
      aria-label="Nhóm dẫn đầu"
      className={styles.podium}
      data-count={visible.length}
      data-unique-champion={uniqueChampion && visible.length === 3}
    >
      {visible.map((entry, index) => (
        <article
          key={entryId(entry)}
          data-position={index}
          className={cn(styles.podiumCard, entry.rank === 1 && styles.champion)}
        >
          <span className="sr-only">Hạng {entry.rank}</span>
          {entry.rank !== 1 && (
            <Image
              src={medalForRank(entry.rank!)}
              alt=""
              width={48}
              height={58}
              className={styles.podiumMedal}
            />
          )}
          <div className={styles.podiumIdentity}>
            {entry.rank === 1 && (
              <Image
                src="/leaderboard/champion-frame.webp"
                alt=""
                width={136}
                height={136}
                className={styles.championFrame}
              />
            )}
            <Initials
              name={entry.name}
              winner={entry.rank === 1}
              className={styles.podiumAvatar}
            />
          </div>
          <div className={styles.podiumDetails}>
            <h2>{entry.name}</h2>
            <p className={styles.podiumTeam}>
              {"userId" in entry
                ? entry.teams.map((team) => team.name).join(" · ") ||
                  "Chưa có đội"
                : `${number(entry.volunteerCount)} tình nguyện viên`}
            </p>
            <p className={styles.podiumRevenue}>
              <Currency value={entry.revenueVnd} />
            </p>
          </div>
        </article>
      ))}
      {leaders.length > 3 && (
        <p className={styles.tieNote}>
          Còn {number(leaders.length - 3)}{" "}
          {tab === "volunteers" ? "tình nguyện viên" : "đội"} đồng hạng trong
          nhóm dẫn đầu. Xem đầy đủ trong danh sách bên dưới.
        </p>
      )}
    </section>
  );
}

export function LeaderboardSummary({
  summary,
}: {
  summary: SalesLeaderboardResponse["summary"];
}) {
  const items = [
    {
      id: "revenue",
      shortLabel: "Doanh số",
      label: "Tổng doanh số đã thanh toán",
      value: money(summary.revenueVnd),
      shortValue: money(summary.revenueVnd),
      icon: ShoppingCart,
    },
    {
      id: "orders",
      shortLabel: "Đơn đã TT",
      label: "Đơn đã thanh toán",
      value: `${number(summary.paidOrders)} đơn`,
      shortValue: `${number(summary.paidOrders)} đơn`,
      icon: ShoppingBag,
    },
    {
      id: "volunteers",
      shortLabel: "TNV",
      label: "Tổng số tình nguyện viên",
      value: `${number(summary.volunteerCount)} bạn`,
      shortValue: number(summary.volunteerCount),
      icon: UsersRound,
    },
  ];
  return (
    <dl aria-label="Tổng quan doanh số" className={styles.summary}>
      {items.map(({ id, label, shortLabel, value, shortValue, icon: Icon }) => (
        <div
          key={id}
          role="group"
          aria-labelledby={`leaderboard-summary-${id}`}
          className={styles.metric}
        >
          <dt id={`leaderboard-summary-${id}`}>
            <span className={styles.metricIcon}>
              <Icon aria-hidden="true" />
            </span>
            <span aria-hidden="true" className={styles.mobileOnly}>
              {shortLabel}
            </span>
            <span className={styles.metricLabel}>{label}</span>
          </dt>
          <dd>
            {id === "revenue" ? (
              <Currency value={summary.revenueVnd} />
            ) : (
              <>
                <span aria-hidden="true" className={styles.mobileOnly}>
                  {shortValue}
                </span>
                <span className={styles.metricValue}>{value}</span>
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
