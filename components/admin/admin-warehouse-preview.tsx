"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, ClipboardCopy, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { warehouseRequest } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { getErrorMessage } from "./admin-order-display";
import { emptyWarehouseDateRange, readWarehouseDateRange, WarehouseDateRangeFields, type WarehouseDateRange, type WarehouseFilterTeam } from "./admin-warehouse-filters";
import { WarehouseLoadError, warehouseQuantity, warehouseTableClass } from "./admin-warehouse-detail";
import {
  adminWarehouseKey,
  adminWarehousePath,
  warehouseSelectClass,
  type WarehouseAdminTeam,
} from "./admin-warehouse-picker";

type PreviewItem = {
  variantId: string;
  name: string;
  sku: string;
  quantity: number;
  teamSupply: number;
  centralRequired: number;
};

type PreviewTotals = {
  totalOrders: number;
  paidOrders: number;
  pendingOrders: number;
  items: PreviewItem[];
};

type PreviewTeam = PreviewTotals & {
  teamId: string;
  teamName: string;
  leaderId: string | null;
  leaderName: string | null;
  invalidOrderCodes: string[];
};

type Preview = PreviewTotals & { computedAt: string; teams: PreviewTeam[] };

const updatedTime = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});
const unitColumns = [
  ["quantity", "Tổng cần"],
  ["teamSupply", "Dùng hàng dư của đội"],
  ["centralRequired", "Kho cần chuẩn bị"],
] as const;

function clipboardCell(value: string) {
  const text = value.replace(/[\t\r\n]+/g, " ").trim();
  return /^[=+@-]/.test(text) ? `'${text}` : text;
}

function PurchaseListCopy({ text, disabled }: { text: string; disabled: boolean }) {
  const [feedback, setFeedback] = useState<"copied" | "manual">();

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback("copied");
    } catch {
      setFeedback("manual");
    }
  }

  return (
    <div className="min-w-0 space-y-2">
      <Button type="button" className="min-h-11 w-full whitespace-normal sm:w-auto" disabled={disabled} onClick={() => void copy()}>
        <ClipboardCopy aria-hidden="true" /> Sao chép danh sách đặt hàng
      </Button>
      {feedback === "copied" && <p role="status" className="text-sm text-emerald-700">Đã sao chép danh sách.</p>}
      {feedback === "manual" && !disabled && (
        <label className="grid gap-1.5 text-sm text-muted-foreground">
          Chọn nội dung để sao chép
          <textarea value={text} readOnly rows={4} onFocus={(event) => event.target.select()} className="w-full resize-y rounded-lg border border-input bg-background p-2" />
        </label>
      )}
    </div>
  );
}

function PreviewItems({ items }: { items: PreviewItem[] }) {
  if (!items.length) {
    return <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">Chưa có món đủ dữ liệu để tổng hợp.</p>;
  }

  return (
    <>
      <table aria-labelledby="warehouse-preview-items" className={`hidden md:table ${warehouseTableClass}`}>
        <colgroup><col className="w-[40%]" /><col span={3} className="w-[20%]" /></colgroup>
        <thead>
          <tr>
            <th scope="col">Món / SKU</th>
            {unitColumns.map(([key, title]) => <th key={key} scope="col" className="text-right">{title}</th>)}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.variantId}>
              <td><p className="break-words font-medium">{item.name}</p><p className="break-all font-mono text-xs text-muted-foreground">{item.sku}</p></td>
              {unitColumns.map(([key]) => (
                <td key={key} className={`text-right tabular-nums ${key === "centralRequired" ? "bg-primary/5 font-bold text-primary" : ""}`}>
                  {warehouseQuantity(item[key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="grid gap-2 sm:grid-cols-2 md:hidden" aria-labelledby="warehouse-preview-items">
        {items.map((item) => (
          <li key={item.variantId} className="min-w-0 rounded-xl border border-border">
            <div className="min-w-0 p-3">
              <p className="break-words text-sm font-semibold">{item.name}</p>
              <p className="mt-0.5 break-all font-mono text-xs text-muted-foreground">{item.sku}</p>
            </div>
            <dl className="grid grid-cols-2 border-t border-border text-sm">
              {unitColumns.map(([key, title]) => (
                <div key={key} className={`min-w-0 px-3 py-2 ${key === "centralRequired" ? "col-span-2 rounded-b-xl border-t border-border bg-primary/5 text-primary" : ""}`}>
                  <dt className="text-xs">{title}</dt>
                  <dd className="mt-1 font-semibold tabular-nums">{warehouseQuantity(item[key])}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

function PreviewScope({
  preview, teamId, teams, selectedLeaders, onTeamChange, onLeaderChange, isFetching, rangeDescription,
}: {
  preview: Preview;
  teamId: string;
  teams: WarehouseAdminTeam[];
  selectedLeaders: Record<string, string>;
  onTeamChange: (team: WarehouseFilterTeam | null) => void;
  onLeaderChange: (teamId: string, leaderId: string) => void;
  isFetching: boolean;
  rangeDescription: string;
}) {
  const selected = preview.teams.find((team) => team.teamId === teamId);
  const totals = teamId
    ? selected ?? { totalOrders: 0, paidOrders: 0, pendingOrders: 0, items: [] }
    : preview;
  const currentTeam = teams.find((team) => team.id === teamId);
  const selectedLeader = currentTeam?.leaders.find((leader) => leader.id === selectedLeaders[teamId]);
  const scopedTeams = teamId ? (selected ? [selected] : []) : preview.teams;
  const withoutLeader = scopedTeams.filter((team) => team.totalOrders && !team.leaderId);
  const invalidCodes = scopedTeams.flatMap((team) => team.invalidOrderCodes);
  const toOrder = totals.items.filter((item) => item.centralRequired > 0);
  const centralQuantity = toOrder.reduce((sum, item) => sum + item.centralRequired, 0);
  const stockNote = withoutLeader.length
    ? `Chưa trừ hàng dư: ${withoutLeader.map((team) => team.teamName).join(", ")}.`
    : "";
  const invalidNote = invalidCodes.length
    ? `Cần kiểm tra dữ liệu món trước khi đặt: ${invalidCodes.join(", ")}.`
    : "";
  const copyText = [
    `Danh sách đặt hàng – ${currentTeam?.name ?? "Toàn đợt"}`,
    rangeDescription && `Thời gian tạo đơn (giờ Việt Nam) ${rangeDescription}`,
    `Cập nhật ${updatedTime.format(new Date(preview.computedAt))}`,
    "SKU\tMón\tKho cần chuẩn bị",
    ...toOrder.map((item) => [clipboardCell(item.sku), clipboardCell(item.name), item.centralRequired].join("\t")),
    stockNote, invalidNote,
  ].filter(Boolean).join("\n");

  return (
    <div className="min-w-0 space-y-5">
      {currentTeam && (
        <div className="flex min-w-0 flex-wrap items-end gap-x-4 gap-y-2 rounded-xl border border-border bg-muted/30 p-3">
          {currentTeam.leaders.length > 1 ? (
            <label className="grid min-w-0 w-full gap-1.5 text-sm font-medium sm:max-w-64">
              Trưởng nhóm nhận
              <select className={warehouseSelectClass} value={selectedLeader?.id ?? ""} onChange={(event) => onLeaderChange(currentTeam.id, event.target.value)}>
                <option value="">Chọn trưởng nhóm</option>
                {currentTeam.leaders.map((leader) => <option key={leader.id} value={leader.id}>{leader.name}</option>)}
              </select>
            </label>
          ) : (
            <p className="break-words text-sm text-muted-foreground">
              {currentTeam.leaders.length ? `Trưởng nhóm nhận · ${currentTeam.leaders[0].name}` : "Đội này chưa có trưởng nhóm."}
            </p>
          )}
        </div>
      )}

      <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {([
          ["Đơn chờ gom", totals.totalOrders],
          ["Đã thanh toán", totals.paidOrders],
          ["Chờ thanh toán", totals.pendingOrders],
          ["Món kho cần chuẩn bị", centralQuantity],
        ] as const).map(([label, value]) => (
          <div key={label} className="min-w-0 rounded-xl border border-border bg-muted/30 p-3">
            <dt className="text-xs leading-snug text-muted-foreground sm:text-sm">{label}</dt>
            <dd className="mt-1 break-words text-xl font-semibold tabular-nums">{warehouseQuantity(value)}</dd>
          </div>
        ))}
      </dl>

      {!!(stockNote || invalidNote) && (
        <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          {stockNote && <p className="break-words">{stockNote}</p>}
          {invalidNote && <p className="break-words">{invalidNote}</p>}
        </div>
      )}

      {totals.totalOrders === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">Chưa có đơn chờ gom trong phạm vi này.</p>
      ) : (
        <section className="min-w-0 space-y-3" aria-labelledby="warehouse-preview-items">
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
            <h3 id="warehouse-preview-items" className="pt-2 font-semibold">Số lượng cần chuẩn bị</h3>
            <PurchaseListCopy key={copyText} text={copyText} disabled={!toOrder.length || isFetching} />
          </div>
          <PreviewItems items={totals.items} />
        </section>
      )}

      {!teamId && !!preview.teams.length && (
        <section className="space-y-2" aria-labelledby="warehouse-preview-teams">
          <h3 id="warehouse-preview-teams" className="font-semibold">Theo từng đội</h3>
          <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {preview.teams.map((team) => (
              <li key={team.teamId} className="min-w-0">
                <button type="button" aria-label={`Xem đội ${team.teamName}`} onClick={() => onTeamChange({ id: team.teamId, name: team.teamName, isActive: true })} className="flex min-h-11 w-full min-w-0 items-start justify-between gap-2 rounded-xl border border-border p-3 text-left hover:border-primary/40 hover:bg-muted/30 focus-visible:outline-2 focus-visible:outline-ring">
                  <span className="min-w-0">
                    <span className="block break-words text-sm font-semibold">{team.teamName}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{warehouseQuantity(team.totalOrders)} đơn · {warehouseQuantity(team.paidOrders)} đã thanh toán · {warehouseQuantity(team.pendingOrders)} chờ thanh toán</span>
                  </span>
                  <ChevronRight className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function AdminWarehousePreview({
  teams, selectedTeam, selectedLeaders, dateRange, onDateRangeChange, onTeamChange, onLeaderChange, reloadTeams,
}: {
  teams: WarehouseAdminTeam[];
  selectedTeam: WarehouseFilterTeam | null;
  selectedLeaders: Record<string, string>;
  dateRange: WarehouseDateRange;
  onDateRangeChange: (value: WarehouseDateRange) => void;
  onTeamChange: (team: WarehouseFilterTeam | null) => void;
  onLeaderChange: (teamId: string, leaderId: string) => void;
  reloadTeams: () => void;
}) {
  const teamId = selectedTeam?.id ?? "";
  const historicalTeam = selectedTeam?.isActive === false ? selectedTeam : null;
  const extraTeam = selectedTeam && !teams.some((team) => team.id === selectedTeam.id) ? selectedTeam : null;
  const leaders = teams.flatMap((team) => {
    const leaderId = selectedLeaders[team.id];
    return team.leaders.some((leader) => leader.id === leaderId) ? [{ teamId: team.id, leaderId }] : [];
  });
  const { dates, error: dateError } = readWarehouseDateRange(dateRange);
  const rangeKey = JSON.stringify(dates);
  const rangeDescription = [
    dates.from && `từ ${updatedTime.format(new Date(dates.from))}`,
    dates.to && `đến ${updatedTime.format(new Date(dates.to))}`,
  ].filter(Boolean).join(" ");
  const query = useQuery<Preview>({
    queryKey: [...adminWarehouseKey, "preview", rangeKey, leaders],
    enabled: !dateError && !historicalTeam,
    queryFn: ({ signal }) => warehouseRequest<Preview>({ url: `${adminWarehousePath}/preview`, method: "POST", data: { leaders, ...dates }, signal }),
    placeholderData: (previous, previousQuery) => previousQuery?.queryKey[2] === rangeKey ? previous : undefined,
    retry: false,
  });
  const preview = dateError || historicalTeam ? undefined : query.data;
  const refresh = () => {
    reloadTeams();
    void query.refetch();
  };

  return (
    <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5" aria-labelledby="warehouse-preview-title" aria-busy={query.isFetching}>
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="warehouse-preview-title" className="text-lg font-bold">Xem trước gom đơn</h2>
          <p className="mt-1 text-sm text-muted-foreground">Chỉ tính đơn đủ điều kiện chờ gom. Đơn đang giao và đã giao được tính ở Số lượng bán.</p>
          {preview && <p className="mt-1 text-xs text-muted-foreground">Cập nhật lúc <time dateTime={preview.computedAt}>{updatedTime.format(new Date(preview.computedAt))}</time></p>}
        </div>
        <Button type="button" variant="outline" className="min-h-11" disabled={query.isFetching || Boolean(dateError || historicalTeam)} onClick={refresh}>
          <RefreshCw className={query.isFetching ? "animate-spin" : ""} aria-hidden="true" /> Làm mới
        </Button>
      </div>
      <div className="grid min-w-0 gap-4 rounded-xl border border-border bg-muted/35 p-3 sm:p-4 lg:grid-cols-[minmax(0,14rem)_minmax(0,32rem)]">
        <label className="grid min-w-0 gap-1.5 self-start text-sm font-medium">
          Phạm vi xem
          <select className={warehouseSelectClass} value={teamId} onChange={(event) => {
            const team = teams.find((option) => option.id === event.target.value);
            onTeamChange(team ? { id: team.id, name: team.name, isActive: true } : null);
          }}>
            <option value="">Toàn đợt</option>
            {extraTeam && <option value={extraTeam.id}>{extraTeam.name}{!extraTeam.isActive && " · Ngừng hoạt động"}</option>}
            {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
          </select>
        </label>
        <div className="min-w-0 space-y-2">
          <WarehouseDateRangeFields value={dateRange} onChange={onDateRangeChange} invalid={Boolean(dateError)} />
          {(dateError || Object.values(dateRange).some(Boolean)) && (
            <div className="flex flex-wrap items-center gap-x-3">
              {dateError && <p role="alert" className="text-sm text-destructive">{dateError}</p>}
              <Button type="button" variant="link" className="ml-auto min-h-11 p-0" onClick={() => onDateRangeChange(emptyWarehouseDateRange)}>
                Xóa khoảng thời gian
              </Button>
            </div>
          )}
        </div>
      </div>
      {historicalTeam && <p className="text-sm text-muted-foreground">Đội đã ngừng hoạt động. Bạn có thể đối chiếu số liệu lịch sử ở tab Số lượng bán.</p>}
      {!historicalTeam && query.isFetching && <p role="status" className="text-sm text-muted-foreground">{preview ? "Đang cập nhật số lượng…" : "Đang tính số lượng cần chuẩn bị…"}</p>}
      {!dateError && !historicalTeam && query.isError && <WarehouseLoadError onRetry={refresh}>{getErrorMessage(query.error)}</WarehouseLoadError>}
      {preview && !query.isError && (
        <PreviewScope preview={preview} teamId={teamId} teams={teams} selectedLeaders={selectedLeaders} onTeamChange={onTeamChange} onLeaderChange={onLeaderChange} isFetching={query.isFetching} rangeDescription={rangeDescription} />
      )}
    </section>
  );
}
