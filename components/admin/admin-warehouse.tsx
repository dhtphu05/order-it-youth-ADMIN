"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Boxes, ChevronRight, ClipboardList, Clock3, History, PackageSearch } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import {
  warehouseRequest, type WarehouseBatchSummary, type WarehousePage,
} from "@/src/lib/hooks/useWarehouseTeamFlow";
import { WarehouseBatchDialog, WarehouseLoadError, warehouseQuantity, warehouseTableClass } from "./admin-warehouse-detail";
import { emptyWarehouseDateRange, type WarehouseFilterTeam } from "./admin-warehouse-filters";
import { AdminWarehouseLegacy } from "./admin-warehouse-legacy";
import {
  adminWarehouseKey, adminWarehousePath, WarehouseOrderPicker, WarehousePagination, warehouseSelectClass, type WarehouseAdminTeam,
} from "./admin-warehouse-picker";
import { AdminWarehouseStock } from "./admin-warehouse-stock";
import { AdminWarehousePreview } from "./admin-warehouse-preview";
import { AdminWarehouseSales } from "./admin-warehouse-sales";
import { AdminWarehouseSupply } from "./admin-warehouse-supply";

const tabOptions = [
  { id: "supply", label: "Lấy hàng theo mốc giờ", icon: Clock3 },
  { id: "preview", label: "Xem trước gom đơn", icon: PackageSearch },
  { id: "batches", label: "Đợt bàn giao", icon: ClipboardList },
  { id: "sales", label: "Số lượng bán", icon: BarChart3 },
  { id: "stock", label: "Hàng theo người giữ", icon: Boxes },
  { id: "legacy", label: "Lịch sử cũ", icon: History },
] as const;
type WarehouseTab = (typeof tabOptions)[number]["id"];

const batchPageSize = 10;
const date = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

function BatchList({ teamId, leaderId, page, onPage, onOpen }: {
  teamId: string;
  leaderId: string;
  page: number;
  onPage: (page: number) => void;
  onOpen: (id: string, button: HTMLButtonElement) => void;
}) {
  const query = useQuery({
    queryKey: [...adminWarehouseKey, "batches", teamId, leaderId, page],
    queryFn: ({ signal }) => warehouseRequest<WarehousePage<WarehouseBatchSummary>>({
      url: `${adminWarehousePath}/batches`,
      params: { page, limit: batchPageSize, teamId: teamId || undefined, leaderId: leaderId || undefined },
      signal,
    }),
  });
  const batchButton = (batch: WarehouseBatchSummary, mobile = false) => {
    const created = new Date(batch.createdAt);
    return (
      <button
        type="button"
        aria-label={`Mở đợt ${batch.name}`}
        className={`group flex min-h-11 w-full min-w-0 items-start justify-between gap-2 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-ring ${mobile ? "p-3" : ""}`}
        onClick={(event) => onOpen(batch.id, event.currentTarget)}
      >
        <span className="min-w-0 break-words">
          <span className="block text-sm font-semibold group-hover:text-primary">{batch.name}</span>
          {!Number.isNaN(created.getTime()) && <span className="mt-1 block text-xs text-muted-foreground">{date.format(created)}</span>}
          {mobile && <span className="mt-2 block text-sm text-muted-foreground">{batch.teamName} · {batch.leaderName}</span>}
        </span>
        <ChevronRight aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
      </button>
    );
  };

  return (
    <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5" aria-labelledby="warehouse-batches-title">
      <div>
        <h2 id="warehouse-batches-title" className="font-bold">Các đợt đã chốt</h2>
        {query.data && <p className="mt-0.5 text-sm text-muted-foreground">{warehouseQuantity(query.data.total)} đợt bàn giao</p>}
      </div>
      {query.isPending && <p role="status" className="text-sm text-muted-foreground">Đang tải các đợt…</p>}
      {query.isError && <WarehouseLoadError onRetry={() => void query.refetch()}>Không tải được các đợt đã chốt.</WarehouseLoadError>}
      {query.data?.data.length === 0 && <p className="rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">Chưa có đợt bàn giao theo bộ lọc này.</p>}
      {!!query.data?.data.length && (
        <>
          <table aria-labelledby="warehouse-batches-title" className={`hidden lg:table ${warehouseTableClass}`}>
            <colgroup><col className="w-[27%]" /><col className="w-[25%]" /><col span={4} className="w-[12%]" /></colgroup>
            <thead><tr><th scope="col">Đợt</th><th scope="col">Đội / Trưởng nhóm</th><th scope="col" className="text-right">Tổng đơn</th><th scope="col" className="text-right">Chờ kho</th><th scope="col" className="text-right">Đang ở đội</th><th scope="col" className="text-right">Đã giao khách</th></tr></thead>
            <tbody>
              {query.data.data.map((batch) => (
                <tr key={batch.id} className="hover:bg-muted/40">
                  <td>{batchButton(batch)}</td>
                  <td className="break-words"><p>{batch.teamName}</p><p className="mt-1 text-xs text-muted-foreground">{batch.leaderName}</p></td>
                  <td className="text-right tabular-nums">{warehouseQuantity(batch.totalOrders)}</td>
                  <td className="text-right tabular-nums">{warehouseQuantity(batch.atCentral)}</td>
                  <td className="text-right tabular-nums">{warehouseQuantity(batch.atLeader + batch.atVolunteer)}</td>
                  <td className="text-right tabular-nums">{warehouseQuantity(batch.delivered)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="grid gap-2 sm:grid-cols-2 lg:hidden">
            {query.data.data.map((batch) => (
              <li key={batch.id} className="min-w-0 rounded-xl border border-border">
                {batchButton(batch, true)}
                <dl className="grid grid-cols-3 gap-1 border-t border-border bg-muted/40 p-2 text-center text-xs">
                  <div className="min-w-0"><dt className="break-words text-muted-foreground">Chờ kho</dt><dd className="mt-1 font-bold tabular-nums">{warehouseQuantity(batch.atCentral)}</dd></div>
                  <div className="min-w-0"><dt className="break-words text-muted-foreground">Đang ở đội</dt><dd className="mt-1 font-bold tabular-nums">{warehouseQuantity(batch.atLeader + batch.atVolunteer)}</dd></div>
                  <div className="min-w-0"><dt className="break-words text-muted-foreground">Đã giao khách</dt><dd className="mt-1 font-bold tabular-nums">{warehouseQuantity(batch.delivered)}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
      {query.data && <WarehousePagination page={page} pages={Math.max(1, Math.ceil(query.data.total / batchPageSize))} onPage={onPage} />}
    </section>
  );
}

export function AdminWarehouse() {
  const [tab, setTab] = useState<WarehouseTab>("batches");
  const [selectedTeam, setSelectedTeam] = useState<WarehouseFilterTeam | null>(null);
  const [leaderId, setLeaderId] = useState("");
  const [previewLeaders, setPreviewLeaders] = useState<Record<string, string>>({});
  const [dateRange, setDateRange] = useState(emptyWarehouseDateRange);
  const [page, setPage] = useState(1);
  const [selectedBatch, setSelectedBatch] = useState<string | null>(null);
  const batchTrigger = useRef<HTMLButtonElement | null>(null);
  const options = useQuery({
    queryKey: [...adminWarehouseKey, "options"],
    queryFn: ({ signal }) => warehouseRequest<{ teams: WarehouseAdminTeam[] }>({ url: `${adminWarehousePath}/options`, signal }),
  });
  const teams = options.data?.teams ?? [];
  const teamId = selectedTeam?.isActive ? selectedTeam.id : "";
  const leaders = teams.find((team) => team.id === teamId)?.leaders ?? [];
  const previewLeader = leaders.find((leader) => leader.id === previewLeaders[teamId]);
  const isComparisonTab = tab === "preview" || tab === "sales";
  const pickerLeaderId = isComparisonTab
    ? previewLeader?.id ?? (leaders.length === 1 ? leaders[0].id : "")
    : leaderId;

  function changeTeam(team: WarehouseFilterTeam | null) {
    setSelectedTeam(team);
    setLeaderId("");
    setPage(1);
  }

  function changeActiveTeam(id: string) {
    const team = teams.find((option) => option.id === id);
    changeTeam(team ? { id: team.id, name: team.name, isActive: true } : null);
  }

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <PageHeader
        title="Gom đơn & bàn giao kho"
        description="Soạn theo món, giao cho trưởng nhóm và theo dõi hàng đang ở từng đội."
        actions={tab !== "supply" && options.data && <WarehouseOrderPicker teams={teams} initialTeamId={teamId} initialLeaderId={pickerLeaderId}
          initialDates={isComparisonTab ? dateRange : undefined} onCreated={(id, trigger) => {
          setTab("batches");
          setPage(1);
          batchTrigger.current = trigger;
          setSelectedBatch(id);
        }} />}
      />

      <nav aria-label="Màn bàn giao kho" className="flex min-w-0 flex-wrap gap-2">
        {tabOptions.map(({ id, label, icon: Icon }) => (
          <button type="button" aria-pressed={tab === id} key={id} onClick={() => setTab(id)}
            className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-left text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-primary/25 aria-pressed:bg-primary/10 aria-pressed:text-primary">
            <Icon aria-hidden="true" className="size-4 shrink-0" />{label}
          </button>
        ))}
      </nav>

      {(tab === "batches" || tab === "stock") && (
        <div className="grid min-w-0 gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-[minmax(0,16rem)_minmax(0,16rem)]">
          <label className="grid min-w-0 gap-1.5 text-sm font-medium">Đội bán hàng
            <select className={warehouseSelectClass} value={teamId} disabled={options.isPending || options.isError} onChange={(event) => changeActiveTeam(event.target.value)}>
              <option value="">Tất cả đội</option>
              {teams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}
            </select>
          </label>
          <label className="grid min-w-0 gap-1.5 text-sm font-medium">Trưởng nhóm
            <select className={warehouseSelectClass} value={leaderId} disabled={!teamId || options.isError} onChange={(event) => { setLeaderId(event.target.value); setPage(1); }}>
              <option value="">Tất cả trưởng nhóm</option>
              {leaders.map((leader) => <option value={leader.id} key={leader.id}>{leader.name}</option>)}
            </select>
          </label>
          {options.isError && <div className="sm:col-span-2"><WarehouseLoadError onRetry={() => void options.refetch()}>Không tải được danh sách đội và trưởng nhóm.</WarehouseLoadError></div>}
        </div>
      )}

      {tab === "supply" && options.isPending && <p role="status" className="text-sm text-muted-foreground">Đang tải danh sách đội…</p>}
      {tab === "supply" && options.isError && (
        <WarehouseLoadError onRetry={() => void options.refetch()}>Không tải được danh sách đội và trưởng nhóm.</WarehouseLoadError>
      )}
      {tab === "supply" && options.data && <AdminWarehouseSupply teams={teams} />}
      {tab === "batches" && <BatchList teamId={teamId} leaderId={leaderId} page={page} onPage={setPage} onOpen={(id, button) => {
        batchTrigger.current = button;
        setSelectedBatch(id);
      }} />}
      {tab === "preview" && options.isError && (
        <WarehouseLoadError onRetry={() => void options.refetch()}>Không tải được danh sách đội và trưởng nhóm.</WarehouseLoadError>
      )}
      {tab === "preview" && (
        <AdminWarehousePreview teams={teams} selectedTeam={selectedTeam} selectedLeaders={previewLeaders}
          dateRange={dateRange} onDateRangeChange={setDateRange}
          onTeamChange={changeTeam}
          onLeaderChange={(id, leader) => setPreviewLeaders((current) => ({ ...current, [id]: leader }))}
          reloadTeams={() => void options.refetch()}
        />
      )}
      {tab === "sales" && <AdminWarehouseSales selectedTeam={selectedTeam} onTeamChange={changeTeam}
        dateRange={dateRange} onDateRangeChange={setDateRange} />}
      {tab === "stock" && <AdminWarehouseStock teamId={teamId} leaderId={leaderId} />}
      {tab === "legacy" && <AdminWarehouseLegacy />}
      <WarehouseBatchDialog batchId={selectedBatch} onClose={() => setSelectedBatch(null)} trigger={batchTrigger} />
    </div>
  );
}
