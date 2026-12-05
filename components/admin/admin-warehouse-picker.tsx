"use client";

import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { warehouseRequest, type WarehousePage } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { getErrorMessage } from "./admin-order-display";

const maxBatchOrders = 200;
const candidatePageSize = 10;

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

type CreateBatch = { name: string; teamId: string; leaderId: string; orderIds: string[] };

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
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [teamId, setTeamId] = useState("");
  const [leaderId, setLeaderId] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const leaders = teams.find((team) => team.id === teamId)?.leaders ?? [];
  const queryClient = useQueryClient();
  const create = useMutation({
    mutationFn: (data: CreateBatch) => warehouseRequest<{ id: string }>({ url: `${adminWarehousePath}/batches`, method: "POST", data }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: adminWarehouseKey });
      void queryClient.invalidateQueries({ queryKey: ["admin-warehouse"] });
    },
  });
  const candidates = useQuery({
    queryKey: [...adminWarehouseKey, "candidates", teamId, page, search.trim()],
    enabled: open && Boolean(teamId),
    queryFn: ({ signal }) => warehouseRequest<WarehousePage<Candidate>>({
      url: `${adminWarehousePath}/candidates`,
      params: { teamId, page, limit: candidatePageSize, q: search.trim() || undefined },
      signal,
    }),
  });

  function openDialog(next: boolean) {
    if (create.isPending) return;
    if (next) {
      const initialTeam = teams.find((team) => team.id === initialTeamId);
      setTeamId(initialTeam?.id ?? "");
      setLeaderId(initialTeam?.leaders.some((leader) => leader.id === initialLeaderId) ? initialLeaderId : "");
      setName("");
      setSearch("");
      setPage(1);
      setSelected([]);
      create.reset();
    }
    setOpen(next);
  }

  function changeTeam(id: string) {
    setTeamId(id);
    setLeaderId("");
    setSearch("");
    setPage(1);
    setSelected([]);
    create.reset();
  }

  const canSubmit = Boolean(name.trim() && teamId && leaderId && selected.length) && !create.isPending;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    create.mutate({ name: name.trim(), teamId, leaderId, orderIds: selected }, {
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
      <DialogContent showCloseButton={!create.isPending} className="max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Chốt đợt gom đơn</DialogTitle>
          <DialogDescription>Chọn đội, trưởng nhóm nhận hàng và đơn cần soạn.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="min-w-0 space-y-4">
          <fieldset disabled={create.isPending} className="space-y-3">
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
              <Input
                type="search"
                aria-label="Tìm đơn để gom"
                value={search}
                maxLength={120}
                placeholder="Tìm mã đơn, tên khách, TNV"
                className="min-h-11"
                onChange={(event) => { setSearch(event.target.value); setPage(1); }}
                onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
              />
            )}
            {teamId && (
              <div className="max-h-[min(32dvh,21rem)] min-w-0 overflow-y-auto overscroll-contain rounded-xl border border-border" aria-label="Đơn có thể gom">
                {candidates.isPending && <p role="status" className="p-3 text-sm text-muted-foreground">Đang tải đơn…</p>}
                {candidates.isError && <div className="flex flex-wrap items-center justify-between gap-2 p-3"><p role="alert" className="text-sm text-destructive">Không tải được đơn.</p><Button type="button" size="sm" variant="outline" onClick={() => void candidates.refetch()}>Thử lại</Button></div>}
                {candidates.data?.data.length === 0 && <p className="p-3 text-sm text-muted-foreground">Không có đơn phù hợp.</p>}
                {!!candidates.data?.data.length && (
                  <ul className="divide-y divide-border">
                    {candidates.data.data.map((order) => {
                      const checked = selected.includes(order.id);
                      return (
                        <li key={order.id}>
                          <label className="flex min-h-11 min-w-0 cursor-pointer items-start gap-3 p-3 hover:bg-muted/70">
                            <input type="checkbox" aria-label={`Chọn đơn ${order.code}`} checked={checked} disabled={!checked && selected.length >= maxBatchOrders}
                              onChange={() => setSelected((previous) => checked ? previous.filter((id) => id !== order.id) : [...previous, order.id])}
                              className="mt-0.5 size-5 shrink-0 accent-primary" />
                            <div className="flex min-w-0 flex-1 flex-wrap justify-between gap-x-3 gap-y-1.5">
                              <div className="min-w-0 break-words text-sm">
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
              </div>
            )}
          </fieldset>
          {candidates.data && <WarehousePagination page={page} pages={Math.max(1, Math.ceil(candidates.data.total / candidatePageSize))} onPage={setPage} disabled={create.isPending} />}
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
            <span role="status">Đã chọn {selected.length.toLocaleString("vi-VN")} đơn{selected.length === maxBatchOrders && " · Đã đạt giới hạn của đợt"}</span>
            {selected.length > 0 && <Button type="button" size="sm" variant="link" onClick={() => setSelected([])} disabled={create.isPending}>Bỏ chọn tất cả</Button>}
          </div>
          {create.error && <p role="alert" className="break-words text-sm text-destructive">{getErrorMessage(create.error)}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => openDialog(false)} disabled={create.isPending}>Hủy</Button>
            <Button type="submit" className="min-h-11" disabled={!canSubmit}>{create.isPending && <Loader2 aria-hidden="true" className="animate-spin" />}Chốt đợt</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
