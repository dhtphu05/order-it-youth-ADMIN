"use client";

import { ChevronRight, HandCoins, PackageCheck, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { OrderDeliveryBadge, OrderWarehouseBadge } from "@/components/orders/order-delivery-badge";
import { OrderPaymentMethodBadge } from "@/components/orders/cash-order-badge";
import { OrderPaymentQr } from "@/components/orders/order-payment-qr";
import { OrderPaymentMethodControl } from "@/components/orders/order-payment-method-control";
import { WarehouseDeliveryHistory } from "@/components/orders/warehouse-delivery-history";
import { cn } from "@/lib/utils";
import type { WarehouseOrder } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { canHandoverOrder, type LeadAction } from "./warehouse-lead-actions";
import { useWarehouseTrigger, WarehouseDialog, WarehouseItemList, warehousePanel } from "./warehouse-shared";
import { formatDateTime } from "@/src/lib/utils/team-operations";

const leadGrid = "md:grid md:grid-cols-[minmax(0,.75fr)_minmax(0,.65fr)_minmax(0,1.8fr)_minmax(8rem,max-content)] md:items-stretch";

function LeadOrderProgress({ order }: { order: WarehouseOrder }) {
    return (
        <dl className="grid min-w-0 grid-cols-2 gap-x-2 gap-y-2.5 text-sm">
            <div className="min-w-0 space-y-1">
                <dt className="text-xs text-muted-foreground">Bàn giao hàng</dt>
                <dd><OrderWarehouseBadge phase={order.phase} /></dd>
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

function openHandover(order: WarehouseOrder, batchId: string, onAction: (action: LeadAction) => void) {
    onAction({
        kind: "handover",
        batchId,
        orders: [order],
        suggestedVolunteer: order.suggestedVolunteerId ?? order.volunteerId ?? undefined,
    });
}

export function LeadOrderRows({ orders, batchId, onOpen, onAction }: {
    orders: WarehouseOrder[];
    batchId?: string;
    onOpen: (order: WarehouseOrder) => void;
    onAction: (action: LeadAction) => void;
}) {
    return (
        <div className="min-w-0 md:overflow-hidden md:rounded-xl md:border md:border-border md:bg-card">
            <div className={cn("hidden border-b border-border bg-muted/70 text-xs font-semibold text-muted-foreground md:[&>*]:p-3", leadGrid)} aria-hidden="true">
                <span>Đơn hàng</span><span>TNV</span><span>Tiến độ và thanh toán</span><span>Thao tác</span>
            </div>
            <ul className="grid min-w-0 gap-2 md:gap-0 md:divide-y md:divide-border">
                {orders.map(order => {
                    const orderBatchId = batchId ?? order.batchId;
                    const stillHolding = stockStillWithVolunteer(order);
                    const canHandover = !!orderBatchId && canHandoverOrder(order);
                    return (
                        <li
                            key={order.id}
                            data-payment-method={order.paymentMethod}
                            className={cn(warehousePanel, "cash-order-row grid gap-3 p-3 md:gap-0 md:rounded-none md:border-0 md:p-0 md:[&>*]:h-full md:[&>*]:border-r md:[&>*]:border-border md:[&>*]:p-3 md:[&>*:last-child]:border-r-0", leadGrid)}
                        >
                            <div className="min-w-0">
                                <button className="min-h-11 break-all text-left font-mono text-sm font-bold text-primary hover:underline" aria-label={`Xem đơn ${order.code}`} onClick={() => onOpen(order)}>{order.code}</button>
                                <p className="break-words text-sm font-medium">{order.customerName}</p>
                            </div>
                            <div className="min-w-0 self-center">
                                <p className="break-words text-sm font-medium"><span className="sr-only">TNV · </span>{recipientName(order)}</p>
                                {stillHolding > 0 && <p className="mt-1 text-xs text-muted-foreground">{stillHolding.toLocaleString("vi-VN")} món đang giữ</p>}
                            </div>
                            <div className="min-w-0">
                                <LeadOrderProgress order={order} />
                                {order.deliveryStatus === "FAILED" && order.deliveryFailedReason && <p className="mt-2 line-clamp-2 break-words text-xs text-rose-800">{order.deliveryFailedReason}</p>}
                            </div>
                            <div className="flex min-w-0 flex-wrap items-center gap-2 md:flex-col md:items-start">
                                <OrderPaymentQr compact code={order.code} method={order.paymentMethod} paymentStatus={order.paymentStatus} orderStatus={order.phase === "CANCELLED" ? "CANCELLED" : undefined} />
                                {canHandover && orderBatchId && <Button variant="outline" size="sm" aria-label={`Bàn giao ${order.code}`} onClick={() => openHandover(order, orderBatchId, onAction)}><PackageCheck aria-hidden="true" />Bàn giao</Button>}
                                {order.phase === "AT_LEADER" && !canHandover && <p className="text-xs leading-5 text-amber-800">Chưa đủ hàng để bàn giao</p>}
                                {canRecover(order) && <Button variant="secondary" size="sm" aria-label={`Thu hồi ${order.code}`} onClick={() => onAction({ kind: "recover", order })}><Undo2 aria-hidden="true" />Thu hồi</Button>}
                                {!canRecover(order) && !canHandover && <Button variant="ghost" size="sm" onClick={() => onOpen(order)}>Xem chi tiết<ChevronRight aria-hidden="true" /></Button>}
                            </div>
                        </li>
                    );
                })}
            </ul>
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
    ].filter(event => !!event.at);
    const stillHolding = stockStillWithVolunteer(order);
    const canReport = order.canReportPaidRefusal ?? (order.paymentStatus === "SUCCESS" && order.phase === "AT_VOLUNTEER" && stillHolding > 0 && !order.refusalReason);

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
            {(canCancel(order) || canRecover(order) || canReport) && (
                <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
                    {canCancel(order) && <Button variant="outline" className="text-destructive" onClick={() => onAction({ kind: "cancel", order })}><HandCoins aria-hidden="true" />Hủy do khách bom</Button>}
                    {canReport && <Button variant="outline" onClick={() => onAction({ kind: "report", order })}>Báo admin khách từ chối</Button>}
                    {canRecover(order) && <Button onClick={() => onAction({ kind: "recover", order })}><Undo2 aria-hidden="true" />Kiểm đếm hàng trả</Button>}
                </div>
            )}
        </WarehouseDialog>
    );
}
