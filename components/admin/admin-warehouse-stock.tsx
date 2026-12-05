"use client";

import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { History, PackageOpen, RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { warehouseRequest, type WarehouseOrder, type WarehousePage, type WarehouseStockLine } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { getErrorMessage } from "./admin-order-display";
import { AdminWarehousePhase, WarehouseLoadError, warehousePeerDialog, warehouseQuantity, warehouseTableClass } from "./admin-warehouse-detail";
import { adminWarehouseKey, adminWarehousePath, WarehousePagination } from "./admin-warehouse-picker";

type SettlementAction = "RETURN_CENTRAL" | "WRITE_OFF_DAMAGED";
type SettlementTarget = { line: WarehouseStockLine; action: SettlementAction };
type SettlementRequest = {
  teamId: string;
  leaderId: string;
  requestId: string;
  action: SettlementAction;
  items: { variantId: string; quantity: number }[];
};

const stockNumbers = [
  { key: "atLeader", label: "Giữ cho đơn" },
  { key: "available", label: "Hàng dư tốt" },
  { key: "atVolunteer", label: "TNV đang giữ" },
  { key: "pendingRecovery", label: "Chờ thu hồi" },
  { key: "damaged", label: "Hàng hư" },
] as const;

const lineName = (line: WarehouseStockLine) => `${line.teamId}/${line.leaderId}/${line.variantId}`;

function StockDialog({ line, onClose, trigger }: {
  line: WarehouseStockLine;
  onClose: () => void;
  trigger: React.RefObject<HTMLButtonElement | null>;
}) {
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const query = useQuery({
    queryKey: [...adminWarehouseKey, "stock-orders", lineName(line), page],
    queryFn: ({ signal }) => warehouseRequest<WarehousePage<WarehouseOrder>>({
      url: `${adminWarehousePath}/stock/orders`, signal,
      params: { teamId: line.teamId, leaderId: line.leaderId, variantId: line.variantId, page, limit: pageSize },
    }),
  });
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className={warehousePeerDialog} onCloseAutoFocus={(event) => {
        if (trigger.current?.isConnected) { event.preventDefault(); trigger.current.focus(); }
      }}>
        <DialogHeader>
          <DialogTitle className="break-words">Theo dõi {line.name}</DialogTitle>
          <DialogDescription className="break-words">{line.teamName} · Trưởng nhóm {line.leaderName}{line.sku ? ` · ${line.sku}` : ""}</DialogDescription>
        </DialogHeader>
        {query.isPending && <p role="status" className="text-sm text-muted-foreground">Đang tải đơn liên quan…</p>}
        {query.isError && <WarehouseLoadError onRetry={() => void query.refetch()}>Không tải được đơn liên quan.</WarehouseLoadError>}
        {query.data && (
          <>
            {query.data.data.length === 0 ? <p className="text-sm text-muted-foreground">Không có đơn đang giữ món này.</p> : (
              <ul className="divide-y divide-border rounded-xl border border-border">
                {query.data.data.map((order) => {
                  const item = order.items.find((entry) => entry.variantId === line.variantId);
                  const volunteerHeld = item?.volunteerHeld ?? 0;
                  const leaderHeld = item?.leaderHeld ?? 0;
                  return (
                    <li key={order.id} className="flex min-w-0 flex-wrap items-start justify-between gap-3 p-3">
                      <div className="min-w-0 space-y-1 break-words">
                        <p className="font-mono text-sm font-semibold text-primary">{order.code}</p>
                        <p className="text-sm">{order.customerName}</p>
                        {order.volunteerName && <p className="text-sm text-muted-foreground">TNV {order.volunteerName}{volunteerHeld > 0 && ` · Đang giữ ${warehouseQuantity(volunteerHeld)}`}</p>}
                        {leaderHeld > 0 && <p className="text-sm text-muted-foreground">Trưởng nhóm đang giữ {warehouseQuantity(leaderHeld)}</p>}
                      </div>
                      <AdminWarehousePhase phase={order.phase} />
                    </li>
                  );
                })}
              </ul>
            )}
            <WarehousePagination page={page} pages={Math.max(1, Math.ceil(query.data.total / pageSize))} onPage={setPage} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SettlementDialog({ target, onClose, trigger }: {
  target: SettlementTarget;
  onClose: () => void;
  trigger: React.RefObject<HTMLButtonElement | null>;
}) {
  const { line, action } = target;
  const returning = action === "RETURN_CENTRAL";
  const maximum = returning ? line.available : line.damaged;
  const [quantity, setQuantity] = useState(() => String(maximum));
  const [submitted, setSubmitted] = useState<SettlementRequest | null>(null);
  const requestId = useRef<string | null>(null);
  const queryClient = useQueryClient();
  const settle = useMutation({
    mutationFn: (data: SettlementRequest) => warehouseRequest({ url: `${adminWarehousePath}/stock/settle`, method: "POST", data }),
    onSettled: () => { void queryClient.invalidateQueries({ queryKey: adminWarehouseKey }); },
    onSuccess: onClose,
  });
  const amount = Number(quantity);
  const canSubmit = submitted !== null || (Number.isSafeInteger(amount) && amount > 0 && amount <= maximum);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit || settle.isPending) return;
    requestId.current ??= crypto.randomUUID();
    const payload = submitted ?? {
      teamId: line.teamId,
      leaderId: line.leaderId,
      action,
      requestId: requestId.current,
      items: [{ variantId: line.variantId, quantity: amount }],
    };
    setSubmitted(payload);
    settle.mutate(payload);
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !settle.isPending) onClose(); }}>
      <DialogContent showCloseButton={!settle.isPending} onCloseAutoFocus={(event) => {
        if (trigger.current?.isConnected) { event.preventDefault(); trigger.current.focus(); }
      }}>
        <DialogHeader>
          <DialogTitle>{returning ? "Nhận hàng về kho tổng" : "Chốt xử lý hàng hư"}</DialogTitle>
          <DialogDescription className="break-words">{line.name} · {line.leaderName}. {returning ? "Xác nhận số món tốt đã thực nhận." : "Xác nhận số món hư đã xử lý."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <label className="grid gap-1.5 text-sm font-medium">
            Số lượng xác nhận
            <Input
              type="number" min={1} max={maximum} step={1} value={quantity} required className="min-h-11"
              disabled={settle.isPending || Boolean(submitted)}
              onChange={(event) => setQuantity(event.target.value)}
            />
          </label>
          {settle.error && <p role="alert" className="break-words text-sm text-destructive">{getErrorMessage(settle.error)}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" className="min-h-11" onClick={onClose} disabled={settle.isPending}>Quay lại</Button>
            <Button type="submit" className="min-h-11" disabled={!canSubmit || settle.isPending}>
              {settle.isPending ? "Đang xác nhận…" : returning ? "Xác nhận đã nhận" : "Xác nhận đã xử lý"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AdminWarehouseStock({ teamId, leaderId }: { teamId: string; leaderId: string }) {
  const [selected, setSelected] = useState<WarehouseStockLine | null>(null);
  const [settlement, setSettlement] = useState<SettlementTarget | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const query = useQuery({
    queryKey: [...adminWarehouseKey, "stock", teamId, leaderId],
    queryFn: ({ signal }) => warehouseRequest<{ data: WarehouseStockLine[] }>({
      url: `${adminWarehousePath}/stock`, params: { teamId: teamId || undefined, leaderId: leaderId || undefined }, signal,
    }),
  });
  function openAction(next: SettlementTarget, button: HTMLButtonElement) {
    trigger.current = button;
    setSettlement(next);
  }
  const actions = (line: WarehouseStockLine) => (
    <div className="flex flex-wrap gap-1.5">
      <Button type="button" size="sm" variant="outline" className="min-h-11" aria-label={`Xem đơn của ${line.name}`}
        onClick={(event) => { trigger.current = event.currentTarget; setSelected(line); }}>
        <Search aria-hidden="true" />Xem đơn
      </Button>
      {line.available > 0 && <Button type="button" size="sm" variant="outline" className="min-h-11" aria-label={`Nhận lại ${line.name}`} onClick={(event) => openAction({ line, action: "RETURN_CENTRAL" }, event.currentTarget)}>
        <RotateCcw aria-hidden="true" />Nhận lại
      </Button>}
      {line.damaged > 0 && <Button type="button" size="sm" variant="outline" className="min-h-11" aria-label={`Xử lý hàng hư ${line.name}`} onClick={(event) => openAction({ line, action: "WRITE_OFF_DAMAGED" }, event.currentTarget)}>
        <History aria-hidden="true" />Chốt hàng hư
      </Button>}
    </div>
  );
  const holder = (line: WarehouseStockLine) => (
    <div className="min-w-0 break-words text-sm">
      <p className="font-semibold">{line.leaderName}</p>
      <p className="text-xs text-muted-foreground">{line.teamName}</p>
    </div>
  );
  const product = (line: WarehouseStockLine) => (
    <div className="min-w-0 break-words text-sm">
      <p className="font-semibold">{line.name}</p>
      {line.sku && <p className="break-all font-mono text-xs text-muted-foreground">{line.sku}</p>}
    </div>
  );

  return (
    <section aria-labelledby="storage-title" className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><PackageOpen aria-hidden="true" className="size-5" /></span>
        <div>
          <h2 id="storage-title" className="font-bold">Hàng theo người giữ</h2>
          <p className="mt-1 text-sm text-muted-foreground">Hàng dư tốt có thể dùng cho đợt sau. Hàng chờ thu hồi vẫn tính ở người đang giữ.</p>
        </div>
      </div>
      {query.isPending && <p role="status" className="text-sm text-muted-foreground">Đang tải hàng theo người giữ…</p>}
      {query.isError && <WarehouseLoadError onRetry={() => void query.refetch()}>Không tải được số hàng đang giữ.</WarehouseLoadError>}
      {query.data?.data.length === 0 && <p className="rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">Chưa có hàng đang giữ theo bộ lọc này.</p>}
      {!!query.data?.data.length && (
        <>
          <table aria-labelledby="storage-title" className={`hidden xl:table ${warehouseTableClass}`}>
            <colgroup><col className="w-[14%]" /><col className="w-[17%]" /><col span={5} className="w-[9%]" /><col /></colgroup>
            <thead><tr>
              <th scope="col">Người giữ</th><th scope="col">Món / SKU</th>
              {stockNumbers.map(({ label, key }) => <th scope="col" key={key} className="break-words text-right">{label}</th>)}
              <th scope="col">Thao tác</th>
            </tr></thead>
            <tbody>
              {query.data.data.map((line) => (
                <tr key={lineName(line)}>
                  <td>{holder(line)}</td><td>{product(line)}</td>
                  {stockNumbers.map(({ key }) => <td key={key} className={`text-right tabular-nums ${key === "available" ? "bg-emerald-50 font-semibold text-emerald-800" : ""}`}>{warehouseQuantity(line[key])}</td>)}
                  <td>{actions(line)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="grid gap-3 md:grid-cols-2 xl:hidden">
            {query.data.data.map((line) => (
              <li key={lineName(line)} className="min-w-0 space-y-3 rounded-xl border border-border p-3">
                {product(line)}
                {holder(line)}
                <dl className="grid min-w-0 grid-cols-2 gap-1.5 text-sm">
                  {stockNumbers.map(({ label, key }) => <div key={key} className={`min-w-0 rounded-lg px-2 py-1.5 ${key === "available" ? "bg-emerald-50 text-emerald-800" : "bg-muted"}`}><dt className="break-words text-xs">{label}</dt><dd className="font-semibold tabular-nums">{warehouseQuantity(line[key])}</dd></div>)}
                </dl>
                {actions(line)}
              </li>
            ))}
          </ul>
        </>
      )}
      {selected && <StockDialog key={lineName(selected)} line={selected} trigger={trigger} onClose={() => setSelected(null)} />}
      {settlement && <SettlementDialog key={`${lineName(settlement.line)}/${settlement.action}`} target={settlement} trigger={trigger} onClose={() => setSettlement(null)} />}
    </section>
  );
}
