"use client";

import { useMemo, useState } from "react";
import { CircleAlert, RefreshCw, Search, Trophy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useSalesLeaderboard,
  type SalesLeaderboardView,
} from "@/src/lib/hooks/useSalesLeaderboard";
import {
  getStatsRangeDates,
  type StatsRange,
} from "@/src/lib/utils/stats-range";
import {
  LeaderboardHighlights,
  LeaderboardSummary,
  money,
  number,
  searchText,
  type LeaderboardTab,
} from "./leaderboard-presentation";
import { LeaderboardRankings } from "./leaderboard-rankings";
import {
  LeaderboardControls,
  LeaderboardTeamFilter,
} from "./leaderboard-controls";
import { LeaderboardLoading } from "./leaderboard-loading";
import styles from "./leaderboard.module.css";

export function SalesLeaderboard({
  view = "campaign",
}: {
  view?: SalesLeaderboardView;
}) {
  const [tab, setTab] = useState<LeaderboardTab>("volunteers");
  const [range, setRange] = useState<StatsRange | "all">("all");
  const [teamId, setTeamId] = useState("");
  const [includeDemo, setIncludeDemo] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const dates = useMemo(
    () => (range === "all" ? {} : getStatsRangeDates(range)),
    [range],
  );
  const query = useSalesLeaderboard({
    ...(view === "team" ? { view } : {}),
    ...dates,
    ...(teamId ? { teamId } : {}),
    includeDemo,
  });
  const response = query.data;
  const isRestricted = Boolean(
    view === "team" && response && response.scope?.kind !== "team",
  );
  const data = isRestricted ? undefined : response;
  const teams =
    data?.availableTeams ?? (view === "campaign" ? (data?.teams ?? []) : []);
  const effectiveTeamId =
    view === "team"
      ? (data?.filters.teamId ?? data?.scope.teamId ?? teamId)
      : teamId;
  const selectedTeam = teams.find((team) => team.id === effectiveTeamId);
  const activeTab = view === "team" ? "volunteers" : tab;
  const entries =
    activeTab === "volunteers" ? (data?.volunteers ?? []) : (data?.teams ?? []);
  const normalizedSearch = searchText(search);
  const filtered = entries.filter((entry) =>
    searchText(
      `${entry.name} ${"userId" in entry ? entry.teams.map((team) => `${team.name} ${team.code}`).join(" ") : entry.code}`,
    ).includes(normalizedSearch),
  );
  const currentPage = Math.min(
    page,
    Math.max(1, Math.ceil(filtered.length / 20)),
  );
  const hasFilters = Boolean(
    search || teamId || range !== "all" || !includeDemo,
  );
  const selectTeam = (id: string) => {
    if (view === "team" && !teams.some((team) => team.id === id)) return;
    setTeamId(id);
    setTab("volunteers");
    setSearch("");
    setPage(1);
  };
  const clearFilters = () => {
    setSearch("");
    setTeamId("");
    setRange("all");
    setIncludeDemo(true);
    setPage(1);
  };

  return (
    <div className={styles.page}>
      <LeaderboardControls
        view={view}
        teamName={selectedTeam?.name}
        range={range}
        onRangeChange={(value) => {
          setRange(value);
          setPage(1);
        }}
      />
      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          if (view === "campaign") setTab(value as LeaderboardTab);
          setSearch("");
          setPage(1);
        }}
        className={styles.tabs}
      >
        <TabsList
          aria-label="Loại bảng xếp hạng"
          className={`${styles.tabsList} ${view === "team" ? styles.teamTabsList : ""}`}
        >
          <TabsTrigger value="volunteers" className={styles.tabTrigger}>
            Tình nguyện viên
          </TabsTrigger>
          {view === "campaign" && (
            <TabsTrigger value="teams" className={styles.tabTrigger}>
              Đội
            </TabsTrigger>
          )}
        </TabsList>
        <TabsContent value={activeTab} className={styles.content}>
          {query.isLoading ? (
            <LeaderboardLoading />
          ) : query.isError || isRestricted ? (
            <div
              role="alert"
              className="surface flex min-h-72 flex-col items-center justify-center gap-3 p-6 text-center"
            >
              <CircleAlert
                className="size-8 text-destructive"
                aria-hidden="true"
              />
              <h2 className="font-semibold">
                {isRestricted
                  ? "Bảng xếp hạng đội chưa sẵn sàng"
                  : "Không thể tải bảng xếp hạng"}
              </h2>
              <p className="max-w-sm text-sm text-muted-foreground">
                {isRestricted
                  ? "Vui lòng thử tải lại để xem đúng dữ liệu của đội bạn."
                  : "Kiểm tra kết nối và thử lại để xem dữ liệu mới nhất."}
              </p>
              <Button
                variant="secondary"
                disabled={query.isFetching}
                onClick={() => void query.refetch()}
              >
                Thử lại
              </Button>
              {hasFilters && (
                <Button variant="outline" onClick={clearFilters}>
                  Xóa bộ lọc
                </Button>
              )}
            </div>
          ) : (
            <>
              <LeaderboardHighlights entries={entries} tab={activeTab} />
              {data && <LeaderboardSummary summary={data.summary} />}
              <section
                aria-labelledby="leaderboard-list-heading"
                aria-busy={query.isFetching}
                className={styles.listSurface}
              >
                <div className={styles.listHeader}>
                  <h2 id="leaderboard-list-heading">
                    {activeTab === "volunteers"
                      ? "Xếp hạng tình nguyện viên"
                      : "Xếp hạng đội"}
                  </h2>
                  <div className={styles.listTools}>
                    <div className={styles.search}>
                      <Search aria-hidden="true" />
                      <label htmlFor="leaderboard-search" className="sr-only">
                        Tìm tình nguyện viên hoặc đội
                      </label>
                      <Input
                        id="leaderboard-search"
                        type="search"
                        placeholder={
                          activeTab === "volunteers"
                            ? "Tìm tình nguyện viên…"
                            : "Tìm tên hoặc mã đội…"
                        }
                        value={search}
                        onChange={(event) => {
                          setSearch(event.target.value);
                          setPage(1);
                        }}
                      />
                    </div>
                    <LeaderboardTeamFilter
                      teamId={effectiveTeamId}
                      allowAll={view === "campaign"}
                      teams={teams}
                      onChange={(value) => {
                        setTeamId(value);
                        setPage(1);
                      }}
                    />
                    {hasFilters && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={clearFilters}
                        aria-label="Xóa bộ lọc"
                        title="Xóa bộ lọc"
                      >
                        <X aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                </div>
                {query.isFetching && (
                  <p
                    role="status"
                    className="px-3 pb-3 text-xs text-muted-foreground"
                  >
                    Đang cập nhật bảng xếp hạng…
                  </p>
                )}
                {!filtered.length ? (
                  <div className="flex min-h-56 flex-col items-center justify-center gap-3 px-6 pb-8 text-center">
                    <Trophy
                      className="size-8 text-primary"
                      aria-hidden="true"
                    />
                    <h3 className="font-semibold">
                      {entries.length && search
                        ? "Không tìm thấy kết quả phù hợp"
                        : "Chưa có dữ liệu xếp hạng"}
                    </h3>
                    <p className="max-w-sm text-sm leading-6 text-muted-foreground">
                      {hasFilters
                        ? "Thử từ khóa khác hoặc xóa bộ lọc để xem thêm kết quả."
                        : "Các đóng góp sẽ xuất hiện tại đây khi có dữ liệu chiến dịch."}
                    </p>
                    {hasFilters && (
                      <Button variant="secondary" onClick={clearFilters}>
                        Xóa bộ lọc
                      </Button>
                    )}
                  </div>
                ) : (
                  <LeaderboardRankings
                    entries={filtered.slice(
                      (currentPage - 1) * 20,
                      currentPage * 20,
                    )}
                    tab={activeTab}
                    page={currentPage}
                    total={filtered.length}
                    onPageChange={setPage}
                    onSelectTeam={selectTeam}
                    maxRevenue={Math.max(
                      0,
                      ...entries.map((entry) => entry.revenueVnd),
                    )}
                  />
                )}
                <p className={styles.listNote}>
                  Doanh số từ đơn đã thanh toán, không gồm đơn hủy hoặc hoàn
                  tiền.
                </p>
              </section>
            </>
          )}
        </TabsContent>
      </Tabs>
      <div className={styles.quietFooter}>
        <div className={styles.footerNote}>
          <label className={styles.demoControl}>
            <input
              type="checkbox"
              checked={includeDemo}
              onChange={(event) => {
                setIncludeDemo(event.target.checked);
                setPage(1);
              }}
            />
            Bao gồm đơn mẫu
          </label>
          {data && !query.isError && !query.isLoading && (
            <p>
              {data.filters.includeDemo
                ? data.summary.demoPaidOrders > 0
                  ? `Dữ liệu có đơn DEMO · ${number(data.summary.demoPaidOrders)} đơn`
                  : "Không có đơn DEMO trong kỳ"
                : "Đã loại trừ đơn DEMO"}
            </p>
          )}
        </div>
        <div className={styles.footerNote}>
          {data && !query.isError && !query.isLoading && (
            <p>
              {selectedTeam
                ? `Xếp hạng trong ${selectedTeam.name}`
                : view === "team"
                  ? "Xếp hạng trong đội của bạn"
                  : "Xếp hạng toàn chiến dịch"}
            </p>
          )}
          <Button
            variant="ghost"
            aria-label="Làm mới bảng xếp hạng"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
            className="text-xs"
          >
            <RefreshCw
              aria-hidden="true"
              className={
                query.isFetching
                  ? "animate-spin motion-reduce:animate-none"
                  : undefined
              }
            />
            Làm mới
          </Button>
        </div>
      </div>
      {data && !query.isError && !query.isLoading && (
        <div className={styles.explanation}>
          <p>
            Cùng doanh số được xếp đồng hạng. Chưa có doanh số sẽ chưa xếp hạng.
            Khoảng thời gian tính theo ngày tạo đơn (giờ Việt Nam).
          </p>
          {data.summary.unattributedPaidOrders > 0 && (
            <p>
              {number(data.summary.unattributedPaidOrders)} đơn chưa xác định
              người tạo · {money(data.summary.unattributedRevenueVnd)}. Đã tính
              trong tổng doanh số, chưa gắn vào xếp hạng tình nguyện viên.
            </p>
          )}
          {data.summary.unassignedTeamPaidOrders > 0 && (
            <p>
              {number(data.summary.unassignedTeamPaidOrders)} đơn chưa gắn đội ·{" "}
              {money(data.summary.unassignedTeamRevenueVnd)}. Đã tính trong tổng
              doanh số, chưa gắn vào xếp hạng đội.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
