"use client";

import { ChevronRight, HandCoins, PackageCheck, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { getOrderWarehouseLabel, OrderDeliveryBadge, OrderWarehouseBadge } from "@/components/orders/order-delivery-badge";
import { OrderPaymentMethodBadge } from "@/components/orders/cash-order-badge";
import { OrderPaymentQr } from "@/components/orders/order-payment-qr";
import { OrderPaymentMethodControl } from "@/components/orders/order-payment-method-control";
import { WarehouseDeliveryHistory } from "@/components/orders/warehouse-delivery-history";
import { cn } from "@/lib/utils";
import type { WarehouseOrder } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { canHandoverOrder, canReconcileHandoverOrder, type LeadAction } from "./warehouse-lead-actions";
import { useWarehouseTrigger, WarehouseDialog, WarehouseItemList } from "./warehouse-shared";
import { formatCurrency, formatDateTime } from "@/src/lib/utils/team-operations";

const leadColumns = [
    { label: "Đơn hàng", width: "18%" },
    { label: "TNV", width: "14%" },
    { label: "Giao khách", width: "19%" },
    { label: "Thanh toán", width: "17%" },
    { label: "Tổng tiền", width: "12%", numeric: true },
    { label: "Thao tác", width: "20%" },
];
const reconcileHandoverLabel = "Bàn giao sau giao khách";

function LeadOrderProgress({ order }: { order: WarehouseOrder }) {
    return (
        <dl className="grid min-w-0 grid-cols-2 gap-x-2 gap-y-2.5 text-sm">
            <div className="min-w-0 space-y-1">
                <dt className="text-xs text-muted-foreground">Bàn giao hàng</dt>
                <dd>{order.reconcileHandoverVolunteerId
                    ? <StatusBadge status="PENDING" label="Chờ đối soát bàn giao" />
                    : <OrderWarehouseBadge phase={order.phase} />}</dd>
                {order.bombedAt && <dd className="text-xs font-semibold text-rose-800">Khách bom</dd>}
            </div>
            <div className="min-w-0 space-y-1">
                <dt className="text-xs text-muted-foreground">Giao khách</dt>
                <dd><OrderDeliveryBadge status={order.deliveryStatus} /></dd>
                {!!order.deliveryAttempts && <dd className="text-xs text-muted-foreground">{order.deliveryAttempts.toLocaleString("vi-VN")} lần giao thất bại</dd>}
            </div>
            <div className="min-w-0 space-y-1">
                <dt className="text-xs text-muted-foreground">Phương thức thanh toán</dt>
                <dd><OrderPaymentMethodBadge method={order.paymentMethod} /></dd>
            </div>
            <div className="min-w-0 space-y-1">
                <dt className="text-xs text-muted-foreground">Trạng thái thanh toán</dt>
                <dd><StatusBadge status={order.paymentStatus} kind="payment" /></dd>
                {order.paymentSource === "VOLUNTEER_CONFIRMATION" && <dd className="text-xs text-muted-foreground">TNV xác nhận</dd>}
            </div>
        </dl>
    );
}

function recipientName(order: WarehouseOrder) {
    if (order.reconcileHandoverVolunteerId) {
        return order.reconcileHandoverVolunteerName ??
            (order.reconcileHandoverVolunteerId === order.suggestedVolunteerId ? order.suggestedVolunteerName : null) ??
            "TNV đã giao khách";
    }
    return order.volunteerName ?? order.suggestedVolunteerName ?? "Chưa chọn TNV";
}

export function stockStillWithVolunteer(order: WarehouseOrder) {
    return order.items.reduce((sum, item) => sum + item.volunteerHeld, 0);
}

function canRecover(order: WarehouseOrder) {
    return order.canRecover ?? (order.phase === "CANCELLED" && stockStillWithVolunteer(order) > 0);
}

function canCancel(order: WarehouseOrder) {
    return order.canCancelBomb ?? (order.paymentStatus === "PENDING" && order.phase === "AT_VOLUNTEER");
}

function orderHandoverAction(order: WarehouseOrder, batchId = order.batchId, batchName?: string): Extract<LeadAction, { kind: "handover" }> | undefined {
    const reconcileDelivery = canReconcileHandoverOrder(order);
    if (!batchId || !(canHandoverOrder(order) || reconcileDelivery)) return undefined;

    return {
        kind: "handover", batchId, batchName, orders: [order],
        ...(reconcileDelivery
            ? { reconcileDelivery: true, lockRecipient: true, suggestedVolunteer: order.reconcileHandoverVolunteerId ?? undefined }
            : { suggestedVolunteer: order.suggestedVolunteerId ?? order.volunteerId ?? undefined }),
    };
}

function LeadDeliveryStatus({ order, canHandover }: { order: WarehouseOrder; canHandover: boolean }) {
    const custody = order.reconcileHandoverVolunteerId ? "Chờ đối soát bàn giao" : getOrderWarehouseLabel(order.phase);

    return (
        <div className="min-w-0 space-y-1">
            <OrderDeliveryBadge status={order.deliveryStatus} label={order.deliveryStatus === "WAITING_HANDOVER" ? "Chờ bàn giao" : undefined} />
            {custody && !(order.phase === "CANCELLED" && order.deliveryStatus === "CANCELLED") && (
                <p className={cn("text-xs leading-5", order.reconcileHandoverVolunteerId ? "font-medium text-amber-800 dark:text-amber-300" : "text-muted-foreground")}>{custody}</p>
            )}
            {order.phase === "AT_LEADER" && !canHandover && <p className="text-xs text-amber-800">Chưa đủ hàng để bàn giao</p>}
            {order.bombedAt && <p className="text-xs font-semibold text-rose-800">Khách bom</p>}
            {!!order.deliveryAttempts && <p className="text-xs text-muted-foreground">{order.deliveryAttempts.toLocaleString("vi-VN")} lần giao thất bại</p>}
            {order.deliveryStatus === "FAILED" && order.deliveryFailedReason && (
                <p className="line-clamp-2 text-xs text-rose-800 [overflow-wrap:anywhere]" title={order.deliveryFailedReason}>{order.deliveryFailedReason}</p>
            )}
        </div>
    );
}

function LeadRowActions({ order, handover, onOpen, onAction }: {
    order: WarehouseOrder;
    handover?: Extract<LeadAction, { kind: "handover" }>;
    onOpen: (order: WarehouseOrder) => void;
    onAction: (action: LeadAction) => void;
}) {
    const recover = canRecover(order);
    const pendingPayment = order.paymentStatus === "PENDING" && order.phase !== "CANCELLED";
    const handoverLabel = handover?.reconcileDelivery ? reconcileHandoverLabel : "Bàn giao";

    return (
        <div className="min-w-0 space-y-1 @min-[54rem]:w-fit">
            <div className="grid grid-cols-2 gap-1.5 @min-[54rem]:flex">
                <OrderPaymentQr
                    compact showLabel code={order.code} method={order.paymentMethod} paymentStatus={order.paymentStatus}
                    orderStatus={order.phase === "CANCELLED" ? "CANCELLED" : undefined}
                    buttonVariant={pendingPayment ? "secondary" : "outline"}
                    className={cn("gap-1.5 rounded-lg border px-2.5 shadow-none @min-[54rem]:text-xs @min-[68rem]:text-sm", pendingPayment ? "border-primary/20" : "border-border")}
                />
                <Button
                    type="button" variant="ghost" size="sm"
                    className="gap-1 px-2 text-primary @min-[54rem]:px-1 @min-[54rem]:text-xs @min-[68rem]:text-sm"
                    aria-label={`Chi tiết đơn ${order.code}`} onClick={() => onOpen(order)}
                >
                    Chi tiết <ChevronRight className="size-3.5" aria-hidden="true" />
                </Button>
            </div>
            {(handover || recover) && (
                <div className="flex flex-wrap gap-1.5">
                    {handover && (
                        <Button type="button" variant="outline" size="sm" className={handover.reconcileDelivery ? "h-auto min-h-9 max-w-full whitespace-normal text-left" : undefined}
                            aria-label={`${handoverLabel} ${order.code}`} onClick={() => onAction(handover)}>
                            <PackageCheck aria-hidden="true" />{handoverLabel}
                        </Button>
                    )}
                    {recover && <Button type="button" variant="secondary" size="sm" aria-label={`Thu hồi ${order.code}`} onClick={() => onAction({ kind: "recover", order })}><Undo2 aria-hidden="true" />Thu hồi</Button>}
                </div>
            )}
        </div>
    );
}

type LeadOrderRowsProps = {
    orders: WarehouseOrder[];
    batchId?: string;
    batchName?: string;
    onOpen: (order: WarehouseOrder) => void;
    onAction: (action: LeadAction) => void;
};

function LeadOrderRow({ order, batchId, batchName, onOpen, onAction }: Omit<LeadOrderRowsProps, "orders"> & { order: WarehouseOrder }) {
    const stillHolding = stockStillWithVolunteer(order);
    const handover = orderHandoverAction(order, batchId, batchName);

    return (
        <tr role="row" data-payment-method={order.paymentMethod} className="cash-order-row grid min-w-0 grid-cols-2 gap-x-3 gap-y-2 rounded-xl border border-border bg-card p-3 focus-within:bg-muted/25 @min-[54rem]:table-row @min-[54rem]:rounded-none @min-[54rem]:border-0 @min-[54rem]:border-b @min-[54rem]:border-border/75 @min-[54rem]:last:border-b-0 @min-[54rem]:hover:bg-muted/25">
            <td role="cell" className="col-start-1 row-start-1 min-w-0">
                <p className="font-semibold leading-5 text-foreground [overflow-wrap:anywhere]">{order.customerName}</p>
                <p className="mt-1 text-xs font-semibold text-primary [overflow-wrap:anywhere]">{order.code}</p>
            </td>
            <td role="cell" className="col-span-2 row-start-2 min-w-0">
                <p className="text-sm font-medium [overflow-wrap:anywhere]">{recipientName(order)}</p>
                {stillHolding > 0 && <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{stillHolding.toLocaleString("vi-VN")} món đang giữ</p>}
            </td>
            <td role="cell" className="col-start-1 row-start-3 min-w-0"><LeadDeliveryStatus order={order} canHandover={!!handover} /></td>
            <td role="cell" className="col-start-2 row-start-3 min-w-0">
                <div className="space-y-1">
                    <StatusBadge status={order.paymentStatus} kind="payment" />
                    {order.paymentMethod === "CASH"
                        ? <p className="text-xs leading-5 text-primary"><span aria-hidden="true">Khi nhận hàng</span><span className="sr-only">Thanh toán khi nhận hàng</span></p>
                        : <p className="text-xs leading-5"><OrderPaymentMethodBadge method={order.paymentMethod} /></p>}
                    {order.paymentSource === "VOLUNTEER_CONFIRMATION" && <p className="text-xs text-muted-foreground">TNV xác nhận</p>}
                </div>
            </td>
            <td role="cell" className="col-start-2 row-start-1 min-w-0 text-right font-bold tabular-nums [overflow-wrap:anywhere]">{formatCurrency(order.amountVnd ?? undefined)}</td>
            <td role="cell" className="col-span-2 row-start-4 min-w-0 border-t border-border/70 pt-2 @min-[54rem]:border-t-0">
                <LeadRowActions order={order} handover={handover} onOpen={onOpen} onAction={onAction} />
            </td>
        </tr>
    );
}

export function LeadOrderRows({ orders, ...props }: LeadOrderRowsProps) {
    return (
        <div className="@container min-w-0">
            <div className="min-w-0 @min-[54rem]:overflow-hidden @min-[54rem]:rounded-xl @min-[54rem]:border @min-[54rem]:border-border @min-[54rem]:bg-card">
                <table role="table" className="block w-full table-fixed border-collapse text-left text-sm @min-[54rem]:table @min-[54rem]:[&_td]:table-cell @min-[54rem]:[&_td]:px-3 @min-[54rem]:[&_td]:py-3 @min-[54rem]:[&_td]:align-middle">
                    <caption className="sr-only">Danh sách theo dõi đơn hàng của kho đội</caption>
                    <colgroup className="hidden @min-[54rem]:table-column-group">
                        {leadColumns.map(column => <col key={column.label} style={{ width: column.width }} />)}
                    </colgroup>
                    <thead role="rowgroup" className="sr-only border-b border-border bg-muted/55 text-xs text-muted-foreground @min-[54rem]:not-sr-only @min-[54rem]:table-header-group">
                        <tr role="row">
                            {leadColumns.map(column => (
                                <th role="columnheader" key={column.label} scope="col" className={cn("px-3 py-3 font-semibold", column.numeric && "text-right")}>
                                    {column.label}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody role="rowgroup" className="grid gap-3 @min-[54rem]:table-row-group">
                        {orders.map(order => <LeadOrderRow key={order.id} order={order} {...props} />)}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export function LeadOrderDetails({ order, teamId, onClose, returnFocus, onAction }: {
    order: WarehouseOrder;
    teamId: string;
    onClose: () => void;
    returnFocus: ReturnType<typeof useWarehouseTrigger>["returnFocus"];
    onAction: (action: LeadAction) => void;
}) {
    const suppliedByTeam = order.items.length > 0 && order.items.every(item => item.teamSupply === item.quantity);
    const timeline = [
        { at: order.leaderHandedOverAt, label: suppliedByTeam ? "Đã giữ đủ hàng tại đội" : "Kho tổng đã giao trưởng nhóm" },
        { at: order.volunteerHandedOverAt, label: `Đã giao TNV · ${recipientName(order)}` },
        { at: order.customerHandedOverAt, label: "TNV xác nhận đã giao khách" },
        { at: order.bombedAt, label: "Trưởng nhóm đã hủy do khách bom" },
    ].filter(event => !!event.at).sort((left, right) => Date.parse(left.at ?? "") - Date.parse(right.at ?? ""));
    const stillHolding = stockStillWithVolunteer(order);
    const canReport = order.canReportPaidRefusal ?? (order.paymentStatus === "SUCCESS" && order.phase === "AT_VOLUNTEER" && stillHolding > 0 && !order.refusalReason);
    const handover = orderHandoverAction(order);
    const lateHandover = handover?.reconcileDelivery ? handover : undefined;

    return (
        <WarehouseDialog title={order.code} description={order.customerName} onClose={onClose} returnFocus={returnFocus}>
            <div className="rounded-xl border border-border bg-muted/25 p-3"><LeadOrderProgress order={order} /></div>
            <div className="min-w-0 space-y-1 text-sm">
                <p className="break-words"><span className="font-semibold">TNV · </span>{recipientName(order)}</p>
                {stillHolding > 0 && <p className="text-muted-foreground">{stillHolding.toLocaleString("vi-VN")} món vẫn đang ở TNV.</p>}
                {order.deliveryStatus === "FAILED" && order.deliveryFailedReason && (
                    <div className="space-y-1 rounded-xl bg-rose-50 p-3 text-rose-900">
                        <p className="font-semibold">Lý do giao thất bại</p>
                        <p className="break-words">{order.deliveryFailedReason}</p>
                        {order.deliveryFailedAt && <p className="text-xs">{formatDateTime(order.deliveryFailedAt)}</p>}
                    </div>
                )}
                {order.refusalReason && <p className="break-words text-amber-800">Đã báo admin · {order.refusalReason}</p>}
                {order.cancelledReason && <p className="break-words text-muted-foreground">Lý do hủy · {order.cancelledReason}</p>}
            </div>
            <WarehouseItemList items={order.items} />
            <OrderPaymentMethodControl code={order.code} method={order.paymentMethod} paymentStatus={order.paymentStatus} orderStatus={order.phase === "CANCELLED" ? "CANCELLED" : undefined} />
            <OrderPaymentQr code={order.code} method={order.paymentMethod} paymentStatus={order.paymentStatus} orderStatus={order.phase === "CANCELLED" ? "CANCELLED" : undefined} />
            {!!timeline.length && (
                <ol className="flex min-w-0 flex-col gap-3 border-l border-border pl-3">
                    {timeline.map(event => (
                        <li key={event.label} className="min-w-0 break-words text-sm">
                            <p className="font-medium">{event.label}</p>
                            <p className="text-xs text-muted-foreground">{formatDateTime(event.at ?? undefined)}</p>
                        </li>
                    ))}
                </ol>
            )}
            {order.batchId && <WarehouseDeliveryHistory orderId={order.id} teamId={teamId} />}
            {(lateHandover || canCancel(order) || canRecover(order) || canReport) && (
                <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
                    {lateHandover && <Button onClick={() => onAction(lateHandover)}><PackageCheck aria-hidden="true" />{reconcileHandoverLabel}</Button>}
                    {canCancel(order) && <Button variant="outline" className="text-destructive" onClick={() => onAction({ kind: "cancel", order })}><HandCoins aria-hidden="true" />Hủy do khách bom</Button>}
                    {canReport && <Button variant="outline" onClick={() => onAction({ kind: "report", order })}>Báo admin khách từ chối</Button>}
                    {canRecover(order) && <Button onClick={() => onAction({ kind: "recover", order })}><Undo2 aria-hidden="true" />Kiểm đếm hàng trả</Button>}
                </div>
            )}
        </WarehouseDialog>
    );
}
