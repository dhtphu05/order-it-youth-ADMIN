"use client";

import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCheck, ListChecks, Loader2, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { warehouseRequest, type WarehousePage } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { preparationDateRange, type PreparationFilters } from "@/src/lib/order-preparation";
import { getErrorMessage } from "./admin-order-display";

const candidatePageSize = 10;
const timeOptions = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"))
  .flatMap((hour) => [`${hour}:00`, `${hour}:30`]);

export const adminWarehousePath = "/api/admin/warehouse/team-flow";
export const adminWarehouseKey = ["admin-warehouse-team"] as const;
export const warehouseSelectClass = "min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50";

export type WarehouseAdminTeam = { id: string; name: string; leaders: { id: string; name: string }[] };

type Candidate = {
  id: string;
  code: string;
  customerName: string;
  volunteerName: string | null;
  paymentStatus: string;
  legacy: boolean;
};

type CandidateFilters = Pick<PreparationFilters, "q" | "paymentStatus" | "volunteerId" | "from" | "to">;
const emptyFilters = { search: "", paymentStatus: "" as NonNullable<CandidateFilters["paymentStatus"]> | "", volunteerId: "", fromDate: "", fromTime: "", toDate: "", toTime: "" };
type Selection = { mode: "EXPLICIT"; ids: ReadonlySet<string> } | { mode: "ALL"; total: number; ids: ReadonlySet<string> };
const emptySelection: Selection = { mode: "EXPLICIT", ids: new Set() };

type CreateBatch = { name: string; teamId: string; leaderId: string } & (
  | { orderIds: string[] }
  | { selection: { mode: "ALL"; filters: CandidateFilters; excludedOrderIds: string[]; expectedCount: number; requestId: string } }
);

export function WarehousePagination({ page, pages, disabled, onPage }: {
  page: number;
  pages: number;
  disabled?: boolean;
  onPage: (page: number) => void;
}) {
  if (pages < 2 && page === 1) return null;
  return (
    <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
      <Button type="button" variant="outline" className="min-h-11" disabled={disabled || page <= 1} onClick={() => onPage(page - 1)}>
        Trước
      </Button>
      <span className="text-sm tabular-nums text-muted-foreground">{page}/{pages}</span>
      <Button type="button" variant="outline" className="min-h-11" disabled={disabled || page >= pages} onClick={() => onPage(page + 1)}>
        Sau
      </Button>
    </nav>
  );
}

export function WarehouseOrderPicker({ teams, initialTeamId, initialLeaderId, onCreated }: {
  teams: WarehouseAdminTeam[];
  initialTeamId: string;
  initialLeaderId: string;
  onCreated: (batchId: string, trigger: HTMLButtonElement | null) => void;
}) {
  const trigger = useRef<HTMLButtonElement | null>(null);
  const listStart = useRef<HTMLDivElement | null>(null);
  const lastBulkRequest = useRef<{ signature: string; id: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [teamId, setTeamId] = useState("");
  const [leaderId, setLeaderId] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState<Selection>(emptySelection);
  const leaders = teams.find((team) => team.id === teamId)?.leaders ?? [];
  const queryClient = useQueryClient();
  const create = useMutation({
    mutationFn: (data: CreateBatch) => warehouseRequest<{ id: string }>({ url: `${adminWarehousePath}/batches`, method: "POST", data }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: adminWarehouseKey });
      void queryClient.invalidateQueries({ queryKey: ["admin-warehouse"] });
    },
  });
  let dates: Pick<CandidateFilters, "from" | "to"> = {};
  let dateError = "";
  try {
    dates = preparationDateRange(filters.fromDate, filters.toDate, filters);
  } catch (error) {
    dateError = error instanceof RangeError ? error.message : "Ngày lọc không hợp lệ.";
  }
  const candidateFilters: CandidateFilters = {
    ...dates,
    ...(filters.search.trim() ? { q: filters.search.trim() } : {}),
    ...(filters.paymentStatus ? { paymentStatus: filters.paymentStatus } : {}),
    ...(filters.volunteerId ? { volunteerId: filters.volunteerId } : {}),
  };
  const filterKey = JSON.stringify(candidateFilters);
  const candidates = useQuery<WarehousePage<Candidate>>({
    queryKey: [...adminWarehouseKey, "candidates", teamId, filterKey, page],
    placeholderData: (previous, query) =>
      query?.queryKey[2] === teamId && query.queryKey[3] === filterKey ? previous : undefined,
    enabled: open && Boolean(teamId) && !dateError,
    queryFn: ({ signal }) => warehouseRequest<WarehousePage<Candidate>>({
      url: `${adminWarehousePath}/candidates`,
      params: { teamId, page, limit: candidatePageSize, ...candidateFilters },
      signal,
    }),
  });
  const volunteers = useQuery({
    queryKey: [...adminWarehouseKey, "candidate-volunteers", teamId],
    enabled: open && Boolean(teamId),
    queryFn: ({ signal }) => warehouseRequest<{ volunteers: { id: string; name: string }[] }>({
      url: `${adminWarehousePath}/candidates/volunteers`, params: { teamId }, signal,
    }),
  });
  const orders = dateError || candidates.isPlaceholderData ? [] : candidates.data?.data ?? [];
  const total = dateError ? 0 : candidates.data?.total ?? 0;
  const selectedCount = selection.mode === "ALL" ? Math.max(0, selection.total - selection.ids.size) : selection.ids.size;
  const canSubmit = Boolean(name.trim() && teamId && leaderId && selectedCount && !dateError) && !create.isPending;
  const hasFilters = Object.values(filters).some(Boolean);
  const isSelected = (id: string) => selection.mode === "ALL" ? !selection.ids.has(id) : selection.ids.has(id);
  const pageSelected = orders.length > 0 && orders.every((order) => isSelected(order.id));

  function clearSelection() {
    lastBulkRequest.current = null;
    setSelection(emptySelection);
    create.reset();
  }

  function changeTeam(id: string, initialLeader = "") {
    setTeamId(id);
    setLeaderId(initialLeader);
    setFilters(emptyFilters);
    setPage(1);
    clearSelection();
  }

  function openDialog(next: boolean) {
    if (create.isPending) return;
    if (next) {
      const initialTeam = teams.find((team) => team.id === initialTeamId);
      changeTeam(initialTeam?.id ?? "", initialTeam?.leaders.some((leader) => leader.id === initialLeaderId) ? initialLeaderId : "");
      setName("");
    }
    setOpen(next);
  }

  function changeFilters(next: typeof filters) {
    setFilters(next);
    setPage(1);
    if (selection.mode === "ALL") clearSelection();
  }

  function toggleOrders(orderIds: string[], checked: boolean) {
    create.reset();
    setSelection((previous) => {
      const ids = new Set(previous.ids);
      const shouldStore = previous.mode === "ALL" ? !checked : checked;
      for (const id of orderIds) {
        if (shouldStore) ids.add(id);
        else ids.delete(id);
      }
      return { ...previous, ids };
    });
  }

  function selectAll() {
    clearSelection();
    setSelection({ mode: "ALL", total, ids: new Set() });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    const base = { name: name.trim(), teamId, leaderId };
    let data: CreateBatch = { ...base, orderIds: [...selection.ids] };
    if (selection.mode === "ALL") {
      const bulk = { mode: "ALL" as const, filters: candidateFilters, excludedOrderIds: [...selection.ids], expectedCount: selectedCount };
      const signature = JSON.stringify({ ...base, ...bulk });
      if (lastBulkRequest.current?.signature !== signature) {
        lastBulkRequest.current = { signature, id: crypto.randomUUID() };
      }
      data = { ...base, selection: { ...bulk, requestId: lastBulkRequest.current.id } };
    }
    create.mutate(data, {
      onSuccess: (batch) => {
        setOpen(false);
        onCreated(batch.id, trigger.current);
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={openDialog}>
      <DialogTrigger asChild>
        <Button ref={trigger} className="min-h-11"><Plus aria-hidden="true" />Chốt đợt</Button>
      </DialogTrigger>
      <DialogContent showCloseButton={!create.isPending} className="flex max-w-2xl flex-col gap-0 overflow-hidden p-0 sm:p-0">
        <DialogHeader className="shrink-0 border-b border-border px-4 py-4 pr-14 sm:px-6 sm:pr-16">
          <DialogTitle>Chốt đợt gom đơn</DialogTitle>
          <DialogDescription>Chọn đội, trưởng nhóm nhận hàng và đơn cần soạn.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex min-h-0 min-w-0 flex-col">
          <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
            <fieldset disabled={create.isPending} className="min-w-0 space-y-3">
              <label className="grid gap-1.5 text-sm font-medium">
                Tên đợt
                <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="VD. Đợt sáng 05/12" required maxLength={120} className="min-h-11" />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid min-w-0 gap-1.5 text-sm font-medium">
                  Đội bán hàng
                  <select required value={teamId} onChange={(event) => changeTeam(event.target.value)} className={warehouseSelectClass}>
                    <option value="">Chọn đội</option>
                    {teams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}
                  </select>
                </label>
                <label className="grid min-w-0 gap-1.5 text-sm font-medium">
                  Trưởng nhóm nhận
                  <select required disabled={!teamId} value={leaderId} onChange={(event) => setLeaderId(event.target.value)} className={warehouseSelectClass}>
                    <option value="">Chọn trưởng nhóm</option>
                    {leaders.map((leader) => <option value={leader.id} key={leader.id}>{leader.name}</option>)}
                  </select>
                </label>
              </div>
              {teamId && leaders.length === 0 && <p className="text-sm text-amber-900">Đội này chưa có trưởng nhóm. Hãy cập nhật vai trò trong hồ sơ đội.</p>}
              {teamId && (
                <>
                  <section aria-label="Bộ lọc đơn" className="space-y-3 rounded-xl border border-border bg-muted/35 p-3">
                    <div className="relative">
                      <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input type="search" aria-label="Tìm đơn để gom" value={filters.search} maxLength={120}
                        placeholder="Tìm mã đơn, tên khách, TNV" className="min-h-11 bg-background pl-9"
                        onChange={(event) => changeFilters({ ...filters, search: event.target.value })}
                        onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
                    </div>
                    <div className="grid gap-2 min-[380px]:grid-cols-2 sm:gap-3">
                      <label className="grid min-w-0 gap-1.5 text-sm font-medium">
                        Thanh toán
                        <select className={warehouseSelectClass} value={filters.paymentStatus}
                          onChange={(event) => changeFilters({ ...filters, paymentStatus: event.target.value as typeof filters.paymentStatus })}>
                          <option value="">Tất cả</option>
                          <option value="SUCCESS">Đã thanh toán</option>
                          <option value="PENDING">Chờ thanh toán</option>
                        </select>
                      </label>
                      <label className="grid min-w-0 gap-1.5 text-sm font-medium">
                        Tình nguyện viên
                        <select className={warehouseSelectClass} value={filters.volunteerId} disabled={!volunteers.data}
                          onChange={(event) => changeFilters({ ...filters, volunteerId: event.target.value })}>
                          <option value="">{volunteers.isPending ? "Đang tải…" : "Tất cả TNV"}</option>
                          {volunteers.data?.volunteers.map((volunteer) => <option value={volunteer.id} key={volunteer.id}>{volunteer.name}</option>)}
                        </select>
                      </label>
                    </div>
                    <fieldset className="min-w-0">
                      <legend className="mb-2 text-xs font-medium text-muted-foreground">Thời gian tạo đơn · Giờ Việt Nam (UTC+7)</legend>
                      <div className="grid gap-3 min-[380px]:grid-cols-2">
                        <div className="grid min-w-0 gap-2">
                          <label className="grid min-w-0 gap-1.5 text-sm font-medium">
                            Ngày tạo từ
                            <Input type="date" value={filters.fromDate} aria-invalid={Boolean(dateError)}
                              className="min-h-11 min-w-0 bg-background px-2 sm:px-3"
                              onChange={(event) => {
                                const fromDate = event.target.value;
                                changeFilters({ ...filters, fromDate, fromTime: fromDate ? filters.fromTime : "" });
                              }} />
                          </label>
                          <label className="grid min-w-0 gap-1.5 text-sm font-medium">
                            Giờ bắt đầu
                            <select value={filters.fromTime} disabled={!filters.fromDate} aria-invalid={Boolean(dateError)}
                              className={warehouseSelectClass}
                              onChange={(event) => changeFilters({ ...filters, fromTime: event.target.value })}>
                              <option value="">Từ đầu ngày</option>
                              {timeOptions.map((time) => <option key={time} value={time}>{time}</option>)}
                            </select>
                          </label>
                        </div>
                        <div className="grid min-w-0 gap-2">
                          <label className="grid min-w-0 gap-1.5 text-sm font-medium">
                            Ngày tạo đến
                            <Input type="date" value={filters.toDate} aria-invalid={Boolean(dateError)}
                              className="min-h-11 min-w-0 bg-background px-2 sm:px-3"
                              onChange={(event) => {
                                const toDate = event.target.value;
                                changeFilters({ ...filters, toDate, toTime: toDate ? filters.toTime : "" });
                              }} />
                          </label>
                          <label className="grid min-w-0 gap-1.5 text-sm font-medium">
                            Giờ kết thúc
                            <select value={filters.toTime} disabled={!filters.toDate} aria-invalid={Boolean(dateError)}
                              className={warehouseSelectClass}
                              onChange={(event) => changeFilters({ ...filters, toTime: event.target.value })}>
                              <option value="">Đến hết ngày</option>
                              {timeOptions.map((time) => <option key={time} value={time}>{time}</option>)}
                            </select>
                          </label>
                        </div>
                      </div>
                    </fieldset>
                    {(dateError || volunteers.isError || hasFilters) && (
                      <div className="flex flex-wrap items-center gap-x-3">
                        {dateError && <p role="alert" className="text-sm text-destructive">{dateError}</p>}
                        {volunteers.isError && <Button type="button" variant="link" className="min-h-11 p-0" onClick={() => void volunteers.refetch()}>Thử tải lại TNV</Button>}
                        {hasFilters && <Button type="button" variant="link" className="ml-auto min-h-11 p-0" onClick={() => changeFilters(emptyFilters)}>Xóa bộ lọc</Button>}
                      </div>
                    )}
                  </section>
                  {!dateError && (
                    <section aria-label="Đơn có thể gom" className="min-w-0 overflow-hidden rounded-xl border border-border">
                      <div ref={listStart} tabIndex={-1} className="space-y-2 border-b border-border bg-muted/35 p-3">
                        <p className="text-sm font-semibold">{candidates.data ? `${total.toLocaleString("vi-VN")} đơn phù hợp` : "Đơn phù hợp"}</p>
                        {total > 0 && (
                          <div className="flex flex-wrap gap-2">
                            <Button type="button" variant="outline" size="sm" className="min-h-11" disabled={!orders.length || candidates.isFetching}
                              onClick={() => toggleOrders(orders.map((order) => order.id), !pageSelected)}>
                              <ListChecks aria-hidden="true" />{pageSelected ? "Bỏ chọn cả trang" : "Chọn cả trang"}
                            </Button>
                            <Button type="button" variant="secondary" size="sm" className="min-h-11 max-w-full whitespace-normal" aria-pressed={selection.mode === "ALL"}
                              disabled={candidates.isFetching || (selection.mode === "ALL" && selectedCount === total && selection.ids.size === 0)} onClick={selectAll}>
                              <CheckCheck aria-hidden="true" />Chọn tất cả đơn phù hợp
                            </Button>
                          </div>
                        )}
                        {selection.mode === "ALL" && (
                          <p className="text-xs text-muted-foreground">
                            {selection.ids.size > 0 ? `Đã bỏ qua ${selection.ids.size.toLocaleString("vi-VN")} đơn.` : "Áp dụng cho các đơn còn phù hợp lúc chốt."} Đổi bộ lọc sẽ bỏ lựa chọn này.
                          </p>
                        )}
                      </div>
                      {(candidates.isPending || candidates.isPlaceholderData) && <p role="status" className="p-3 text-sm text-muted-foreground">Đang tải đơn…</p>}
                      {candidates.isError && <div className="flex flex-wrap items-center justify-between gap-2 p-3"><p role="alert" className="text-sm text-destructive">Không tải được đơn.</p><Button type="button" size="sm" variant="outline" onClick={() => void candidates.refetch()}>Thử lại</Button></div>}
                      {candidates.isSuccess && !candidates.isPlaceholderData && orders.length === 0 && <p className="p-3 text-sm text-muted-foreground">{total ? "Trang này không còn đơn." : "Không có đơn phù hợp."}</p>}
                      {orders.length > 0 && (
                        <ul className="divide-y divide-border">
                          {orders.map((order) => {
                            const checked = isSelected(order.id);
                            return (
                              <li key={order.id}>
                                <label className="flex min-h-11 min-w-0 cursor-pointer items-start gap-3 p-3 hover:bg-muted/70 has-checked:bg-primary/5">
                                  <input type="checkbox" aria-label={`Chọn đơn ${order.code}`} checked={checked}
                                    onChange={(event) => toggleOrders([order.id], event.target.checked)}
                                    className="mt-0.5 size-5 shrink-0 accent-primary" />
                                  <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
                                    <div className="min-w-0 wrap-anywhere text-sm">
                                      <p className="font-semibold"><span className="font-mono">{order.code}</span> · {order.customerName}</p>
                                      {order.volunteerName && <p className="text-muted-foreground">{order.volunteerName}</p>}
                                      {order.legacy && <p className="text-xs font-medium text-amber-900">Từ đợt cũ</p>}
                                    </div>
                                    <StatusBadge status={order.paymentStatus} kind="payment" />
                                  </div>
                                </label>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                      {(total > candidatePageSize || page > 1) && (
                        <div className="p-3 pt-0">
                          <WarehousePagination page={page} pages={Math.max(1, Math.ceil(total / candidatePageSize))}
                            disabled={candidates.isFetching} onPage={(next) => { setPage(next); listStart.current?.focus(); }} />
                        </div>
                      )}
                    </section>
                  )}
                </>
              )}
            </fieldset>
          </div>
          <div className="shrink-0 space-y-2 border-t border-border bg-card px-4 py-3 sm:px-6">
            {create.error && <p role="alert" className="max-h-16 overflow-y-auto break-words text-sm text-destructive">{getErrorMessage(create.error)}</p>}
            <DialogFooter className="flex-row flex-wrap items-center justify-between sm:justify-between">
              <div className="flex flex-wrap items-center gap-x-3">
                <span role="status" className="text-sm font-semibold tabular-nums">Đã chọn {selectedCount.toLocaleString("vi-VN")} đơn</span>
                {selectedCount > 0 && <Button type="button" variant="link" className="min-h-11 p-0 text-sm" disabled={create.isPending} onClick={clearSelection}>Bỏ chọn tất cả</Button>}
              </div>
              <div className="ml-auto flex gap-2">
                <Button type="button" variant="outline" className="min-h-11" onClick={() => openDialog(false)} disabled={create.isPending}>Hủy</Button>
                <Button type="submit" className="min-h-11" disabled={!canSubmit}>{create.isPending && <Loader2 aria-hidden="true" className="animate-spin" />}Chốt đợt</Button>
              </div>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
