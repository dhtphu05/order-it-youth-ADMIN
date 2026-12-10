"use client";

import { Fragment, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ChevronDown, ClipboardList, PackageCheck, Truck, UserRound, UsersRound, Warehouse, X } from "lucide-react";
import Link from "next/link";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { OrderItems as OrderProductItems } from "@/components/orders/order-items";
import { OrderPaymentQr } from "@/components/orders/order-payment-qr";
import { OrderPaymentMethodControl } from "@/components/orders/order-payment-method-control";
import { OrderPaymentMethodBadge } from "@/components/orders/cash-order-badge";
import { OrderDeliveryBadge, OrderWarehouseBadge } from "@/components/orders/order-delivery-badge";
import { WarehouseDeliveryHistory } from "@/components/orders/warehouse-delivery-history";
import { CASH_ORDER_REMINDER, shouldShowCashReminder } from "@/src/lib/order-payment-copy";
import { cn } from "@/lib/utils";
import {
  warehouseRequest, type WarehouseBatchDetail, type WarehouseOrder, type WarehouseOrderPhase,
} from "@/src/lib/hooks/useWarehouseTeamFlow";
import { formatDateTime, getErrorMessage } from "./admin-order-display";
import { adminWarehouseKey, adminWarehousePath } from "./admin-warehouse-picker";

export const warehouseTableClass = "w-full table-fixed border-collapse text-left text-sm [&_th]:border [&_th]:border-border [&_th]:bg-muted [&_th]:px-3 [&_th]:py-2.5 [&_th]:font-semibold [&_td]:border [&_td]:border-border [&_td]:px-3 [&_td]:py-2.5 [&_td]:align-top";
export const warehousePeerDialog = "inset-0 top-0 left-0 h-[100dvh] max-h-[100dvh] w-full max-w-none translate-x-0 translate-y-0 rounded-none sm:inset-auto sm:top-1/2 sm:left-1/2 sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100%-2rem)] sm:max-w-5xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl";

const detailTable = "w-full table-fixed border-collapse text-left text-sm [&_th]:px-3 [&_th]:py-2.5 [&_td]:px-3 [&_td]:py-2.5 [&_td]:align-middle [&_tr>*+*]:border-l [&_tr>*+*]:border-border/70 [&_thead]:bg-muted/55 [&_tbody_tr]:border-t [&_tbody_tr]:border-border/70";

const number = new Intl.NumberFormat("vi-VN");
export const warehouseQuantity = (value: number) => number.format(value);

export function AdminWarehousePhase({ phase }: { phase: WarehouseOrderPhase }) {
  return <OrderWarehouseBadge phase={phase} />;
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
  const remaining = batch.pickList.reduce((sum, item) => sum + item.centralRemaining, 0);

  return (
    <details open={remaining > 0} className="group/pick min-w-0 overflow-hidden rounded-2xl border border-border">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 hover:bg-muted/40 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-4 [&::-webkit-details-marker]:hidden">
        <h3 id="warehouse-v2-pick-list" className="flex min-w-0 items-center gap-2 text-sm font-semibold sm:text-base">
          <ClipboardList aria-hidden="true" className="size-5 shrink-0 text-primary" />
          Số lượng cần soạn
        </h3>
        <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium tabular-nums sm:gap-2">
          {batch.pickList.length > 0 && (
            <span className={remaining > 0 ? "text-primary" : "text-muted-foreground"}>
              {remaining > 0 ? `Còn ${warehouseQuantity(remaining)} món` : "Đã soạn đủ"}
            </span>
          )}
          <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground group-open/pick:rotate-180" />
        </span>
      </summary>
      {batch.pickList.length === 0 ? (
        <p className="border-t border-border px-4 py-3 text-sm text-muted-foreground">Đợt này chưa có dữ liệu món.</p>
      ) : (
        <>
          <table aria-labelledby="warehouse-v2-pick-list" className={`hidden border-t border-border sm:table ${detailTable}`}>
            <colgroup><col /><col span={4} className="w-[15%]" /></colgroup>
            <thead>
              <tr className="text-xs text-muted-foreground">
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
                  <th scope="row" className="break-words font-medium">
                    {item.name}
                    {item.sku && <span className="block break-all font-mono text-xs font-normal text-muted-foreground">{item.sku}</span>}
                  </th>
                  <td className="text-right tabular-nums">{warehouseQuantity(item.quantity)}</td>
                  <td className="text-right tabular-nums text-muted-foreground">{warehouseQuantity(item.teamSupply)}</td>
                  <td className="text-right tabular-nums">{warehouseQuantity(item.centralRequired)}</td>
                  <td className={cn("text-right font-semibold tabular-nums", item.centralRemaining > 0 ? "bg-primary/5 text-primary" : "text-muted-foreground")}>
                    {warehouseQuantity(item.centralRemaining)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="divide-y divide-border border-t border-border sm:hidden">
            {batch.pickList.map((item) => (
              <li key={item.variantId} className="min-w-0 space-y-2 p-3">
                <div>
                  <p className="break-words text-sm font-semibold">{item.name}</p>
                  {item.sku && <p className="break-all font-mono text-xs text-muted-foreground">{item.sku}</p>}
                </div>
                <dl className="grid grid-cols-4 gap-2 text-sm tabular-nums">
                  {([
                    ["Cần", item.quantity],
                    ["Đội có", item.teamSupply],
                    ["Kho xuất", item.centralRequired],
                    ["Còn soạn", item.centralRemaining],
                  ] as const).map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{label}</dt>
                      <dd className="break-words font-semibold">{warehouseQuantity(value)}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
    </details>
  );
}

type DispatchAction = "DISPATCH" | "NEEDS_STOCK" | "READY";
type DispatchInput = { orderIds: string[]; action: DispatchAction };
type OrderControls = {
  disabled: boolean;
  onDispatch: (ids: string[], trigger: HTMLButtonElement) => void;
  onStatus: (data: DispatchInput) => void;
};

function warehouseActionPhase(order: WarehouseOrder): WarehouseOrderPhase {
  if (order.dispatchStatus === "WAITING") return "AT_CENTRAL";
  if (order.dispatchStatus === "NEEDS_STOCK") return "NEEDS_STOCK";
  if (order.phase === "DELIVERED" && order.reconcileHandoverVolunteerId) return "AT_LEADER";
  return order.phase;
}

function OrderActions({ order, controls }: { order: WarehouseOrder; controls: OrderControls }) {
  const phase = warehouseActionPhase(order);
  if (phase === "NEEDS_STOCK") {
    return <Button type="button" variant="outline" size="sm" className="min-h-11" disabled={controls.disabled} aria-label={`Đã bổ sung ${order.code}`} onClick={() => controls.onStatus({ orderIds: [order.id], action: "READY" })}>Đã bổ sung</Button>;
  }
  if (phase !== "AT_CENTRAL") return null;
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
      {Boolean(order.deliveryAttempts || order.deliveryFailedReason) && (
        <div className="space-y-1 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
          <p className="font-semibold">{order.deliveryAttempts ? `${warehouseQuantity(order.deliveryAttempts)} lần thất bại` : "Ghi nhận giao thất bại"}</p>
          {order.deliveryFailedReason && <p className="whitespace-pre-wrap break-words">{order.deliveryFailedReason}</p>}
          {order.deliveryFailedAt && <time className="block text-xs" dateTime={order.deliveryFailedAt}>{formatDateTime(order.deliveryFailedAt)}</time>}
        </div>
      )}
      {order.batchId && order.amountVnd != null && order.deliveryStatus && (
        <WarehouseDeliveryHistory orderId={order.id} admin />
      )}
      <section aria-label={`Món của đơn ${order.code}`}>
        <OrderProductItems compact items={order.items.map((item) => ({
          title: item.name,
          variant_id: item.variantId,
          sku: item.sku,
          quantity: item.quantity,
        }))} />
      </section>
      {shouldShowCashReminder(order.paymentMethod, order.paymentStatus, order.phase) && <p className="rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-950">{CASH_ORDER_REMINDER}</p>}
      <OrderPaymentMethodControl code={order.code} method={order.paymentMethod} paymentStatus={order.paymentStatus} orderStatus={order.phase === "CANCELLED" ? "CANCELLED" : undefined} />
      <OrderPaymentQr code={order.code} method={order.paymentMethod} paymentStatus={order.paymentStatus} orderStatus={order.phase === "CANCELLED" ? "CANCELLED" : undefined} />
      <Button asChild variant="link" className="min-h-11 px-0">
        <Link href={`/admin?tab=orders&q=${encodeURIComponent(order.code)}`}>Mở trong Đơn hàng <ArrowRight aria-hidden="true" /></Link>
      </Button>
    </div>
  );
}

function OrderVolunteer({ order }: { order: WarehouseOrder }) {
  const recipient = order.volunteerName?.trim();
  const linkedVolunteer = order.suggestedVolunteerName?.trim();
  const name = recipient || linkedVolunteer;
  const awaitingRecipient = needsWarehouseAction(order) || order.phase === "AT_LEADER";
  if (!name) return <p className="text-sm text-muted-foreground">Chưa xác định TNV</p>;

  return (
    <div className="flex min-w-0 items-start gap-2.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted/60 text-muted-foreground">
        <UserRound aria-hidden="true" className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="break-words text-sm font-medium">{name}</p>
        <p className="text-xs text-muted-foreground">
          {recipient ? "Đã nhận bàn giao" : awaitingRecipient ? "Theo đơn · Chưa nhận hàng" : "Theo đơn"}
        </p>
      </div>
    </div>
  );
}

function needsWarehouseAction(order: WarehouseOrder) {
  const phase = warehouseActionPhase(order);
  return phase === "AT_CENTRAL" || phase === "NEEDS_STOCK";
}

function OrderList({ orders, controls }: { orders: WarehouseOrder[]; controls: OrderControls }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  if (!orders.length) return <p className="text-sm text-muted-foreground">Đợt này chưa có đơn.</p>;
  const hasActions = orders.some(needsWarehouseAction);
  const orderButton = (order: WarehouseOrder) => (
    <button
      type="button"
      className="inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-md text-left font-mono text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
      aria-expanded={expanded === order.id}
      onClick={() => setExpanded((id) => id === order.id ? null : order.id)}
    >
      <span className="break-all">{order.code}</span>
      <ChevronDown aria-hidden="true" className={`size-4 shrink-0 ${expanded === order.id ? "rotate-180" : ""}`} />
    </button>
  );
  return (
    <>
      <div className="hidden overflow-hidden rounded-2xl border border-border lg:block">
        <table aria-label="Đơn trong đợt" className={detailTable}>
          <colgroup>
            <col className={hasActions ? "w-[20%]" : "w-[25%]"} />
            <col className={hasActions ? "w-[17%]" : "w-[21%]"} />
            <col className={hasActions ? "w-[16%]" : "w-[18%]"} />
            <col className={hasActions ? "w-[15%]" : "w-[18%]"} />
            <col className={hasActions ? "w-[14%]" : "w-[18%]"} />
            {hasActions && <col />}
          </colgroup>
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th scope="col">Đơn / Khách</th><th scope="col">TNV</th><th scope="col">Thanh toán</th><th scope="col">Bàn giao hàng</th><th scope="col">Giao khách</th>
              {hasActions && <th scope="col">Thao tác</th>}
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <Fragment key={order.id}>
                <tr data-payment-method={order.paymentMethod} className="cash-order-row hover:bg-muted/20">
                  <td><div className="flex items-center justify-between gap-2">{orderButton(order)}<OrderPaymentQr compact code={order.code} method={order.paymentMethod} paymentStatus={order.paymentStatus} orderStatus={order.phase === "CANCELLED" ? "CANCELLED" : undefined} /></div><p className="break-words text-xs text-muted-foreground">{order.customerName}</p></td>
                  <td><OrderVolunteer order={order} /></td>
                  <td><div className="flex flex-col items-start gap-1.5"><StatusBadge status={order.paymentStatus} kind="payment" /><OrderPaymentMethodBadge method={order.paymentMethod} /></div></td>
                  <td><AdminWarehousePhase phase={warehouseActionPhase(order)} /></td>
                  <td><OrderDeliveryBadge status={order.deliveryStatus} /></td>
                  {hasActions && <td><OrderActions order={order} controls={controls} /></td>}
                </tr>
                {expanded === order.id && <tr><td colSpan={hasActions ? 6 : 5}><OrderItems order={order} /></td></tr>}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-2.5 lg:hidden">
        {orders.map((order) => (
          <li key={order.id} data-payment-method={order.paymentMethod} className="cash-order-card min-w-0 space-y-3 rounded-2xl border border-border bg-card p-3 sm:p-4">
            <div>
              <div className="flex items-center justify-between gap-2">{orderButton(order)}<OrderPaymentQr compact code={order.code} method={order.paymentMethod} paymentStatus={order.paymentStatus} orderStatus={order.phase === "CANCELLED" ? "CANCELLED" : undefined} /></div>
              <p className="break-words text-sm text-muted-foreground">{order.customerName}</p>
            </div>
            <dl className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <dt className="mb-1 text-xs text-muted-foreground">Phương thức thanh toán</dt>
                <dd><OrderPaymentMethodBadge method={order.paymentMethod} /></dd>
              </div>
              <div className="min-w-0">
                <dt className="mb-1 text-xs text-muted-foreground">Trạng thái thanh toán</dt>
                <dd><StatusBadge status={order.paymentStatus} kind="payment" /></dd>
              </div>
              <div className="min-w-0">
                <dt className="mb-1 text-xs text-muted-foreground">Bàn giao hàng</dt>
                <dd><AdminWarehousePhase phase={warehouseActionPhase(order)} /></dd>
              </div>
              <div className="min-w-0">
                <dt className="mb-1 text-xs text-muted-foreground">Giao khách</dt>
                <dd><OrderDeliveryBadge status={order.deliveryStatus} /></dd>
              </div>
            </dl>
            <div className="border-t border-border/70 pt-3"><OrderVolunteer order={order} /></div>
            {needsWarehouseAction(order) && <OrderActions order={order} controls={controls} />}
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
    onSettled: (_result, error) => {
      void client.invalidateQueries({ queryKey: adminWarehouseKey });
      if (!error) {
        void client.invalidateQueries({
          predicate: ({ queryKey: [path] }) =>
            typeof path === "string" && (path === "/api/admin/orders" || path.startsWith("/api/admin/orders/")),
        });
      }
    },
  });
  const readyIds = batch.orders.filter((order) => warehouseActionPhase(order) === "AT_CENTRAL").map((order) => order.id);
  const shortCount = batch.orders.filter((order) => warehouseActionPhase(order) === "NEEDS_STOCK").length;
  const controls: OrderControls = {
    disabled: dispatch.isPending,
    onDispatch: (orderIds, trigger) => { dispatch.reset(); confirmTrigger.current = trigger; setPendingIds(orderIds); },
    onStatus: (data) => dispatch.mutate(data),
  };

  return (
    <>
      <div className="space-y-5 sm:space-y-6">
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Tiến độ đợt">
          {[
            { label: "Chờ kho", count: batch.atCentral, Icon: Warehouse },
            { label: "Trưởng nhóm giữ", count: batch.atLeader, Icon: UsersRound },
            { label: "TNV đang giữ", count: batch.atVolunteer, Icon: Truck },
            { label: "Đã giao khách", count: batch.delivered, Icon: PackageCheck },
          ].map(({ label, count, Icon }) => (
            <div key={label} className={cn("min-w-0 rounded-xl border px-3 py-2.5", count > 0 ? "border-primary/20 bg-primary/5" : "border-border bg-muted/25")}>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Icon aria-hidden="true" className={cn("size-4 shrink-0", count > 0 && "text-primary")} />{label}
              </dt>
              <dd className={cn("mt-1 text-xl font-semibold tabular-nums", count === 0 && "text-muted-foreground")}>{warehouseQuantity(count)}</dd>
            </div>
          ))}
        </dl>
        <PickList batch={batch} />
        <section className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex flex-wrap items-center gap-2 font-semibold">Đơn trong đợt <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">{warehouseQuantity(batch.totalOrders)}</span></h3>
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
      <DialogContent
        showCloseButton={false}
        className={cn(warehousePeerDialog, "flex flex-col gap-0 p-0 sm:max-w-6xl sm:p-0")}
        onCloseAutoFocus={(event) => {
          if (trigger.current?.isConnected) { event.preventDefault(); trigger.current.focus(); }
        }}
      >
        <DialogHeader className="sticky top-0 z-10 shrink-0 gap-1 border-b border-border bg-card px-4 py-4 pr-16 sm:px-7 sm:py-5 sm:pr-16">
          <DialogTitle className="break-words text-xl sm:text-2xl">{query.data?.name ?? "Chi tiết đợt kho"}</DialogTitle>
          <DialogDescription className="break-words">
            {query.data ? <>{query.data.teamName} · Trưởng nhóm {query.data.leaderName}</> : "Đợt bàn giao cho trưởng nhóm"}
          </DialogDescription>
          <DialogClose asChild>
            <Button type="button" variant="ghost" size="icon" className="absolute right-3 top-3 size-11 rounded-xl sm:right-5 sm:top-4" aria-label="Đóng chi tiết đợt">
              <X aria-hidden="true" />
            </Button>
          </DialogClose>
        </DialogHeader>
        <div className="min-w-0 space-y-4 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 sm:px-7 sm:pb-7 sm:pt-5">
          {query.isPending && <p role="status" className="text-sm text-muted-foreground">Đang tải chi tiết đợt…</p>}
          {query.isError && <WarehouseLoadError onRetry={() => void query.refetch()}>Không tải được chi tiết đợt.</WarehouseLoadError>}
          {query.data && <BatchBody key={query.data.id} batch={query.data} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
