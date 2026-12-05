"use client";

import { Fragment, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ChevronDown, ClipboardList, PackageCheck, Truck } from "lucide-react";
import Link from "next/link";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  warehouseRequest, type WarehouseBatchDetail, type WarehouseOrder, type WarehouseOrderPhase,
} from "@/src/lib/hooks/useWarehouseTeamFlow";
import { getErrorMessage } from "./admin-order-display";
import { adminWarehouseKey, adminWarehousePath } from "./admin-warehouse-picker";

export const warehouseTableClass = "w-full table-fixed border-collapse text-left text-sm [&_th]:border [&_th]:border-border [&_th]:bg-muted [&_th]:px-3 [&_th]:py-2.5 [&_th]:font-semibold [&_td]:border [&_td]:border-border [&_td]:px-3 [&_td]:py-2.5 [&_td]:align-top";
export const warehousePeerDialog = "inset-0 top-0 left-0 h-[100dvh] max-h-[100dvh] w-full max-w-none translate-x-0 translate-y-0 rounded-none sm:inset-auto sm:top-1/2 sm:left-1/2 sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100%-2rem)] sm:max-w-5xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl";

const number = new Intl.NumberFormat("vi-VN");
export const warehouseQuantity = (value: number) => number.format(value);

const phases: Record<WarehouseOrderPhase, { label: string; tone: string }> = {
  AT_CENTRAL: { label: "Chờ bàn giao", tone: "PENDING" },
  NEEDS_STOCK: { label: "Chờ bổ sung", tone: "PENDING" },
  AT_LEADER: { label: "Trưởng nhóm đang giữ", tone: "ASSIGNED" },
  AT_VOLUNTEER: { label: "TNV đang giữ", tone: "ASSIGNED" },
  DELIVERED: { label: "Đã giao khách", tone: "DELIVERED" },
  CANCELLED: { label: "Đã hủy", tone: "CANCELLED" },
  NOT_BATCHED: { label: "Chưa vào đợt", tone: "CREATED" },
};

export function AdminWarehousePhase({ phase }: { phase: WarehouseOrderPhase }) {
  const item = phases[phase];
  return <StatusBadge status={item?.tone} label={item?.label ?? phase} />;
}

export function WarehouseLoadError({ children, onRetry }: { children: string; onRetry: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-3">
      <p role="alert" className="text-sm text-destructive">{children}</p>
      <Button variant="outline" className="min-h-11" onClick={onRetry}>Thử lại</Button>
    </div>
  );
}

function PickList({ batch }: { batch: WarehouseBatchDetail }) {
  return (
    <section className="min-w-0 space-y-3" aria-labelledby="warehouse-v2-pick-list">
      <h3 id="warehouse-v2-pick-list" className="flex items-center gap-2 font-bold">
        <ClipboardList aria-hidden="true" className="size-5 shrink-0 text-primary" /> Số lượng cần soạn
      </h3>
      {batch.pickList.length === 0 ? <p className="text-sm text-muted-foreground">Đợt này chưa có dữ liệu món.</p> : (
        <>
          <table aria-labelledby="warehouse-v2-pick-list" className={`hidden sm:table ${warehouseTableClass}`}>
            <colgroup><col /><col span={4} className="w-[15%]" /></colgroup>
            <thead>
              <tr>
                <th scope="col">Món / SKU</th>
                <th scope="col" className="text-right">Cần</th>
                <th scope="col" className="text-right">Đội có</th>
                <th scope="col" className="text-right">Kho xuất</th>
                <th scope="col" className="text-right">Còn soạn</th>
              </tr>
            </thead>
            <tbody>
              {batch.pickList.map((item) => (
                <tr key={item.variantId}>
                  <th scope="row" className="break-words">
                    {item.name}
                    {item.sku && <span className="block break-all font-mono text-xs font-normal text-muted-foreground">{item.sku}</span>}
                  </th>
                  <td className="text-right tabular-nums">{warehouseQuantity(item.quantity)}</td>
                  <td className="text-right tabular-nums text-muted-foreground">{warehouseQuantity(item.teamSupply)}</td>
                  <td className="text-right tabular-nums">{warehouseQuantity(item.centralRequired)}</td>
                  <td className="bg-primary/5 text-right font-bold tabular-nums text-primary">{warehouseQuantity(item.centralRemaining)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="space-y-2 sm:hidden">
            {batch.pickList.map((item) => (
              <li key={item.variantId} className="min-w-0 rounded-xl border border-border p-3">
                <p className="break-words text-sm font-semibold">{item.name}</p>
                {item.sku && <p className="break-all font-mono text-xs text-muted-foreground">{item.sku}</p>}
                <dl className="mt-2 grid grid-cols-2 gap-2 text-sm tabular-nums">
                  <div className="rounded-lg bg-muted p-2"><dt className="text-xs text-muted-foreground">Cần</dt><dd>{warehouseQuantity(item.quantity)}</dd></div>
                  <div className="rounded-lg bg-muted p-2"><dt className="text-xs text-muted-foreground">Đội có</dt><dd>{warehouseQuantity(item.teamSupply)}</dd></div>
                  <div className="rounded-lg bg-muted p-2"><dt className="text-xs text-muted-foreground">Kho xuất</dt><dd>{warehouseQuantity(item.centralRequired)}</dd></div>
                  <div className="rounded-lg bg-primary/10 p-2"><dt className="text-xs text-primary">Còn soạn</dt><dd className="font-bold text-primary">{warehouseQuantity(item.centralRemaining)}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

type DispatchAction = "DISPATCH" | "NEEDS_STOCK" | "READY";
type DispatchInput = { orderIds: string[]; action: DispatchAction };
type OrderControls = {
  disabled: boolean;
  onDispatch: (ids: string[], trigger: HTMLButtonElement) => void;
  onStatus: (data: DispatchInput) => void;
};

function OrderActions({ order, controls }: { order: WarehouseOrder; controls: OrderControls }) {
  if (order.phase === "NEEDS_STOCK") {
    return <Button type="button" variant="outline" size="sm" className="min-h-11" disabled={controls.disabled} aria-label={`Đã bổ sung ${order.code}`} onClick={() => controls.onStatus({ orderIds: [order.id], action: "READY" })}>Đã bổ sung</Button>;
  }
  if (order.phase !== "AT_CENTRAL") return <span className="text-sm text-muted-foreground">—</span>;
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" size="sm" className="min-h-11" disabled={controls.disabled} aria-label={`Bàn giao ${order.code}`} onClick={(event) => controls.onDispatch([order.id], event.currentTarget)}>Bàn giao</Button>
      <Button type="button" variant="outline" size="sm" className="min-h-11" disabled={controls.disabled} aria-label={`Chờ bổ sung ${order.code}`} onClick={() => controls.onStatus({ orderIds: [order.id], action: "NEEDS_STOCK" })}>Báo thiếu</Button>
    </div>
  );
}

function OrderItems({ order }: { order: WarehouseOrder }) {
  return (
    <div className="space-y-3 rounded-lg bg-muted/60 p-3">
      {order.cancelledReason && <p className="break-words rounded-lg bg-rose-50 p-2 text-sm text-rose-800"><strong>Lý do hủy</strong> · {order.cancelledReason}</p>}
      <ul className="divide-y divide-border text-sm" aria-label={`Món của đơn ${order.code}`}>
        {order.items.map((item) => (
          <li className="flex min-w-0 items-start justify-between gap-3 py-2" key={item.variantId}>
            <div className="min-w-0 break-words">{item.name}{item.sku && <span className="block break-all font-mono text-xs text-muted-foreground">{item.sku}</span>}</div>
            <span className="shrink-0 font-semibold tabular-nums">{warehouseQuantity(item.quantity)}</span>
          </li>
        ))}
      </ul>
      <Button asChild variant="link" className="min-h-11 px-0">
        <Link href={`/admin?tab=orders&q=${encodeURIComponent(order.code)}`}>Mở trong Đơn hàng <ArrowRight aria-hidden="true" /></Link>
      </Button>
    </div>
  );
}

function OrderList({ orders, controls }: { orders: WarehouseOrder[]; controls: OrderControls }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  if (!orders.length) return <p className="text-sm text-muted-foreground">Đợt này chưa có đơn.</p>;
  const orderButton = (order: WarehouseOrder) => (
    <button
      type="button"
      className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-md text-left font-mono text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
      aria-expanded={expanded === order.id}
      onClick={() => setExpanded((id) => id === order.id ? null : order.id)}
    >
      <span className="break-all">{order.code}</span>
      <ChevronDown aria-hidden="true" className={`size-4 shrink-0 ${expanded === order.id ? "rotate-180" : ""}`} />
    </button>
  );
  return (
    <>
      <table aria-label="Đơn trong đợt" className={`hidden lg:table ${warehouseTableClass}`}>
        <colgroup><col className="w-[22%]" /><col className="w-[19%]" /><col className="w-[17%]" /><col className="w-[18%]" /><col /></colgroup>
        <thead><tr><th scope="col">Đơn / Khách</th><th scope="col">TNV</th><th scope="col">Thanh toán</th><th scope="col">Bàn giao</th><th scope="col">Thao tác</th></tr></thead>
        <tbody>
          {orders.map((order) => (
            <Fragment key={order.id}>
              <tr>
                <td>{orderButton(order)}<p className="break-words text-xs text-muted-foreground">{order.customerName}</p></td>
                <td className="break-words">{order.volunteerName || "—"}</td>
                <td><StatusBadge status={order.paymentStatus} kind="payment" /></td>
                <td><AdminWarehousePhase phase={order.phase} /></td>
                <td><OrderActions order={order} controls={controls} /></td>
              </tr>
              {expanded === order.id && <tr><td colSpan={5}><OrderItems order={order} /></td></tr>}
            </Fragment>
          ))}
        </tbody>
      </table>
      <ul className="space-y-2 lg:hidden">
        {orders.map((order) => (
          <li key={order.id} className="min-w-0 space-y-3 rounded-xl border border-border p-3">
            <div>
              {orderButton(order)}
              <p className="break-words text-sm text-muted-foreground">{order.customerName}{order.volunteerName && ` · TNV ${order.volunteerName}`}</p>
            </div>
            <div className="flex flex-wrap gap-2"><AdminWarehousePhase phase={order.phase} /><StatusBadge status={order.paymentStatus} kind="payment" /></div>
            {(order.phase === "AT_CENTRAL" || order.phase === "NEEDS_STOCK") && <OrderActions order={order} controls={controls} />}
            {expanded === order.id && <OrderItems order={order} />}
          </li>
        ))}
      </ul>
    </>
  );
}

function BatchBody({ batch }: { batch: WarehouseBatchDetail }) {
  const [pendingIds, setPendingIds] = useState<string[] | null>(null);
  const confirmTrigger = useRef<HTMLButtonElement | null>(null);
  const client = useQueryClient();
  const dispatch = useMutation({
    mutationFn: (data: DispatchInput) => warehouseRequest({
      url: `${adminWarehousePath}/batches/${encodeURIComponent(batch.id)}/dispatch`, method: "POST", data,
    }),
    onSettled: () => { void client.invalidateQueries({ queryKey: adminWarehouseKey }); },
  });
  const readyIds = batch.orders.filter((order) => order.phase === "AT_CENTRAL").map((order) => order.id);
  const shortCount = batch.orders.filter((order) => order.phase === "NEEDS_STOCK").length;
  const controls: OrderControls = {
    disabled: dispatch.isPending,
    onDispatch: (orderIds, trigger) => { dispatch.reset(); confirmTrigger.current = trigger; setPendingIds(orderIds); },
    onStatus: (data) => dispatch.mutate(data),
  };

  return (
    <>
      <div className="space-y-6">
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Tiến độ đợt">
          {[
            ["Chờ kho", batch.atCentral],
            ["Trưởng nhóm giữ", batch.atLeader],
            ["TNV đang giữ", batch.atVolunteer],
            ["Đã giao khách", batch.delivered],
          ].map(([label, count]) => (
            <div key={label} className="min-w-0 rounded-xl border border-border bg-muted/40 p-3">
              <dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-0.5 text-lg font-bold tabular-nums">{count}</dd>
            </div>
          ))}
        </dl>
        <PickList batch={batch} />
        <section className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold">Đơn trong đợt</h3>
              {shortCount > 0 && <p className="text-sm text-amber-900">{warehouseQuantity(shortCount)} đơn chờ bổ sung</p>}
            </div>
            {readyIds.length > 0 && <Button className="min-h-11 max-w-full whitespace-normal" disabled={dispatch.isPending}
              onClick={(event) => controls.onDispatch(readyIds, event.currentTarget)}>
              <Truck aria-hidden="true" /> Bàn giao các đơn đủ hàng
            </Button>}
          </div>
          {!pendingIds && dispatch.error && <p role="alert" className="break-words rounded-lg bg-destructive/5 p-3 text-sm text-destructive">{getErrorMessage(dispatch.error)}</p>}
          <OrderList orders={batch.orders} controls={controls} />
        </section>
      </div>
      <AlertDialog open={pendingIds !== null} onOpenChange={(open) => { if (!open && !dispatch.isPending) { setPendingIds(null); dispatch.reset(); } }}>
        <AlertDialogContent onCloseAutoFocus={(event) => {
          if (confirmTrigger.current?.isConnected) { event.preventDefault(); confirmTrigger.current.focus(); }
        }}>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận bàn giao cho trưởng nhóm</AlertDialogTitle>
            <AlertDialogDescription>
              Xác nhận kho đã giao hàng của {warehouseQuantity(pendingIds?.length ?? 0)} đơn cho {batch.leaderName}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {dispatch.error && <p role="alert" className="break-words text-sm text-destructive">{getErrorMessage(dispatch.error)}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11" disabled={dispatch.isPending}>Quay lại</AlertDialogCancel>
            <AlertDialogAction className="min-h-11" disabled={dispatch.isPending} onClick={(event) => {
              event.preventDefault();
              if (pendingIds) dispatch.mutate({ orderIds: pendingIds, action: "DISPATCH" }, { onSuccess: () => setPendingIds(null) });
            }}><PackageCheck aria-hidden="true" />{dispatch.isPending ? "Đang bàn giao…" : "Xác nhận bàn giao"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function WarehouseBatchDialog({ batchId, onClose, trigger }: {
  batchId: string | null;
  onClose: () => void;
  trigger: React.RefObject<HTMLButtonElement | null>;
}) {
  const query = useQuery({
    queryKey: [...adminWarehouseKey, "batch", batchId],
    enabled: Boolean(batchId),
    queryFn: ({ signal }) => warehouseRequest<WarehouseBatchDetail>({
      url: `${adminWarehousePath}/batches/${encodeURIComponent(batchId ?? "")}`, signal,
    }),
  });
  return (
    <Dialog open={batchId !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className={warehousePeerDialog} onCloseAutoFocus={(event) => {
        if (trigger.current?.isConnected) { event.preventDefault(); trigger.current.focus(); }
      }}>
        <DialogHeader>
          <DialogTitle className="break-words text-xl sm:text-2xl">{query.data?.name ?? "Chi tiết đợt kho"}</DialogTitle>
          <DialogDescription className="break-words">
            {query.data ? <>{query.data.teamName} · Trưởng nhóm {query.data.leaderName}</> : "Đợt bàn giao cho trưởng nhóm"}
          </DialogDescription>
        </DialogHeader>
        {query.isPending && <p role="status" className="text-sm text-muted-foreground">Đang tải chi tiết đợt…</p>}
        {query.isError && <WarehouseLoadError onRetry={() => void query.refetch()}>Không tải được chi tiết đợt.</WarehouseLoadError>}
        {query.data && <BatchBody key={query.data.id} batch={query.data} />}
      </DialogContent>
    </Dialog>
  );
}
