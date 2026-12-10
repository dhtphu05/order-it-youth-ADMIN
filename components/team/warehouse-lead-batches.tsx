"use client";

import { ArrowLeft, CalendarDays, ChevronDown, ChevronRight, PackageCheck } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { WarehouseBatchDetail, WarehouseBatchSummary, WarehouseOrder, WarehousePage } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { formatDateTime } from "@/src/lib/utils/team-operations";
import { useTeamWarehouseQuery } from "./warehouse-data";
import { canHandoverOrder, canReconcileHandoverOrder, type LeadAction } from "./warehouse-lead-actions";
import { LeadOrderRows } from "./warehouse-lead-orders";
import { WarehouseHandoverItems } from "./warehouse-handover-items";
import {
    useCheckWarehousePage, warehouseField, WarehouseMessage, warehousePanel, WarehousePager,
} from "./warehouse-shared";

const limit = 12;
const number = new Intl.NumberFormat("vi-VN");

export function WarehouseBatchWorkspace({ teamId, onOpenOrder, onAction }: {
    teamId: string;
    onOpenOrder: (order: WarehouseOrder) => void;
    onAction: (action: LeadAction) => void;
}) {
    const [page, setPage] = useState(1);
    const [selection, setSelection] = useState<WarehouseBatchSummary | null>(null);
    const batches = useTeamWarehouseQuery<WarehousePage<WarehouseBatchSummary>>("batches", { teamId, page, limit }, true);
    const selectedBatch = batches.data?.data.find(batch => batch.id === selection?.id) ?? selection;
    const headingId = useId();
    const lastTrigger = useRef<HTMLButtonElement | null>(null);
    const returnToQueue = useRef(false);
    useCheckWarehousePage(page, batches.data?.total, limit, setPage);

    useEffect(() => {
        if (selection || !returnToQueue.current) return;
        returnToQueue.current = false;
        lastTrigger.current?.focus();
    }, [selection]);

    if (batches.isPending) return <WarehouseMessage busy>Đang tải các đợt hàng…</WarehouseMessage>;
    if (batches.isError) return <WarehouseMessage onRetry={() => void batches.refetch()}>Chưa tải được các đợt hàng.</WarehouseMessage>;
    if (!batches.data.data.length) return <WarehouseMessage>Chưa có đợt bàn giao của bạn.</WarehouseMessage>;

    return (
        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(14rem,1fr)_minmax(0,2.7fr)] lg:items-start">
            <section className={cn(warehousePanel, selectedBatch && "hidden lg:block")} aria-labelledby={headingId}>
                <h2 id={headingId} className="px-4 pb-2 pt-4 text-base font-semibold sm:px-5">Đợt bàn giao</h2>
                <ul className="min-w-0 px-2 sm:px-3">
                    {batches.data.data.map(batch => {
                        const selected = selectedBatch?.id === batch.id;
                        const progress = batch.atLeader > 0
                            ? `${number.format(batch.atLeader)} chờ bàn giao`
                            : `${number.format(batch.delivered)} đã giao khách`;
                        return (
                            <li key={batch.id} className="border-b border-border/70 py-1 last:border-b-0">
                                <button
                                    type="button"
                                    className={cn(
                                        "flex min-h-11 w-full min-w-0 items-center justify-between gap-2 rounded-xl border-l-2 px-3 py-2.5 text-left motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                                        selected ? "border-primary bg-primary/8" : "border-transparent hover:bg-muted/60",
                                    )}
                                    aria-label={`Xem đợt ${batch.name}`}
                                    aria-current={selected || undefined}
                                    onClick={event => {
                                        lastTrigger.current = event.currentTarget;
                                        setSelection(batch);
                                    }}
                                >
                                    <span className="min-w-0">
                                        <span className={cn("block text-sm font-semibold [overflow-wrap:anywhere]", selected && "text-primary")}>{batch.name}</span>
                                        <span className="mt-1 block text-xs leading-5 text-muted-foreground tabular-nums">
                                            {number.format(batch.totalOrders)} đơn · {progress}
                                        </span>
                                    </span>
                                    <ChevronRight className={cn("size-4 shrink-0 text-muted-foreground", selected && "text-primary")} aria-hidden="true" />
                                </button>
                            </li>
                        );
                    })}
                </ul>
                <div className="px-3 py-2">
                    <WarehousePager page={page} total={batches.data.total} limit={limit} busy={batches.isFetching} onChange={setPage} />
                </div>
            </section>
            {selectedBatch ? (
                <WarehouseBatchDetails
                    key={selectedBatch.id}
                    teamId={teamId}
                    batch={selectedBatch}
                    onBack={() => {
                        returnToQueue.current = true;
                        setSelection(null);
                    }}
                    onOpenOrder={onOpenOrder}
                    onAction={onAction}
                />
            ) : (
                <div className={cn(warehousePanel, "hidden items-center justify-center px-6 py-12 text-center text-sm text-muted-foreground lg:flex")}>
                    Chọn đợt để xem đơn và số món cần bàn giao.
                </div>
            )}
        </div>
    );
}

function WarehouseBatchDetails({ teamId, batch, onBack, onOpenOrder, onAction }: {
    teamId: string;
    batch: WarehouseBatchSummary;
    onBack: () => void;
    onOpenOrder: (order: WarehouseOrder) => void;
    onAction: (action: LeadAction) => void;
}) {
    const detail = useTeamWarehouseQuery<WarehouseBatchDetail>(`batches/${encodeURIComponent(batch.id)}`, { teamId }, true);
    const [filter, setFilter] = useState("ALL");
    const heading = useRef<HTMLHeadingElement>(null);
    const summary = detail.data?.id === batch.id && detail.data.teamId === teamId ? detail.data : null;
    const progress = summary ?? batch;
    const pendingReconciliation = summary ? ordersInBatch(summary).filter(canReconcileHandoverOrder).length : 0;
    const statuses = [
        { count: progress.atLeader, label: "chờ bàn giao", tone: "bg-amber-100 text-amber-900" },
        { count: progress.atVolunteer, label: "TNV đang giữ", tone: "bg-sky-100 text-sky-900" },
        { count: progress.delivered, label: "đã giao khách", tone: "bg-emerald-100 text-emerald-900" },
        { count: progress.atCentral, label: "ở kho tổng", tone: "bg-muted text-muted-foreground", hideEmpty: true },
        { count: progress.cancelled, label: "đã hủy", tone: "bg-muted text-muted-foreground", hideEmpty: true },
    ];

    useEffect(() => {
        heading.current?.focus();
    }, []);

    return (
        <section aria-label={`Chi tiết đợt ${batch.name}`} className={cn(warehousePanel, "space-y-4 p-3 sm:p-5")}>
            <Button type="button" variant="ghost" onClick={onBack} className="lg:hidden">
                <ArrowLeft aria-hidden="true" /> Danh sách đợt
            </Button>
            <header className="space-y-3 border-b border-border/70 pb-4">
                <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold leading-tight [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-ring">{batch.name}</h2>
                    <span className="text-sm text-muted-foreground tabular-nums">{number.format(progress.totalOrders)} đơn</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <ul aria-label="Tiến độ đợt" className="flex flex-wrap gap-2">
                        {statuses.filter(status => !status.hideEmpty || status.count > 0).map(status => (
                            <li key={status.label} className={cn("rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums", status.tone)}>
                                {number.format(status.count)} {status.label}
                            </li>
                        ))}
                    </ul>
                    <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                        <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />
                        <time dateTime={batch.createdAt}>{formatDateTime(batch.createdAt)}</time>
                    </p>
                </div>
            </header>
            {detail.isPending && <WarehouseMessage busy>Đang tải chi tiết đợt hàng…</WarehouseMessage>}
            {(detail.isError || (detail.isSuccess && !summary)) && (
                <WarehouseMessage onRetry={() => void detail.refetch()}>Chưa tải được đợt hàng.</WarehouseMessage>
            )}
            {summary && !detail.isError && (
                <div className="min-w-0 space-y-5">
                    <BatchHandover detail={summary} onAction={onAction} />
                    <BatchPickList detail={summary} />
                    <div className="flex flex-wrap items-end justify-between gap-2 border-t border-border pt-4">
                        <h2 className="font-semibold">Đơn trong đợt</h2>
                        <label className="grid min-w-0 gap-1 text-sm font-medium">
                            <span className="sr-only">Lọc đơn trong đợt</span>
                            <select className={warehouseField} value={filter} onChange={event => setFilter(event.target.value)}>
                                <option value="ALL">Tất cả trạng thái</option>
                                <option value="AT_LEADER">Chờ giao TNV</option>
                                <option value="AT_VOLUNTEER">TNV đang giữ</option>
                                <option value="FAILED">Giao thất bại</option>
                                <option value="DELIVERED">Đã giao khách</option>
                                {(pendingReconciliation > 0 || filter === "RECONCILE_HANDOVER") && (
                                    <option value="RECONCILE_HANDOVER">Chờ đối soát bàn giao ({number.format(pendingReconciliation)})</option>
                                )}
                                <option value="CANCELLED">Đã hủy</option>
                            </select>
                        </label>
                    </div>
                    <BatchOrders detail={summary} filter={filter} onOpenOrder={onOpenOrder} onAction={onAction} />
                </div>
            )}
        </section>
    );
}

function BatchPickList({ detail }: { detail: WarehouseBatchDetail }) {
    if (!detail.pickList.length) return null;

    return (
        <details className="rounded-xl border border-border">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                Tổng món trong đợt
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </summary>
            <table className="w-full table-fixed border-collapse text-sm [&_td]:px-2.5 [&_td]:py-2 [&_th]:px-2.5 [&_th]:py-2 sm:[&_td]:px-3 sm:[&_th]:px-3" aria-label="Tổng món trong đợt">
                <thead className="border-y border-border/70 bg-muted/45 text-xs text-muted-foreground">
                    <tr><th scope="col" className="text-left">Món / SKU</th><th scope="col" className="w-[20%] text-right">Tổng</th><th scope="col" className="w-[28%] text-right">Còn ở kho</th></tr>
                </thead>
                <tbody>
                    {detail.pickList.map(item => (
                        <tr key={item.variantId} className="border-b border-border/70 last:border-b-0">
                            <td className="font-medium [overflow-wrap:anywhere]">{item.name}<span className="block text-xs text-muted-foreground">{item.sku}</span></td>
                            <td className="text-right tabular-nums">{number.format(item.quantity)}</td>
                            <td className="text-right tabular-nums">{number.format(item.centralRemaining)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </details>
    );
}

function ordersInBatch(detail: WarehouseBatchDetail) {
    return detail.orders.filter(order =>
        (!order.batchId || order.batchId === detail.id) && (!order.teamId || order.teamId === detail.teamId),
    );
}

function BatchOrders({ detail, filter, onOpenOrder, onAction }: {
    detail: WarehouseBatchDetail;
    filter: string;
    onOpenOrder: (order: WarehouseOrder) => void;
    onAction: (action: LeadAction) => void;
}) {
    const rows = ordersInBatch(detail).filter(order => {
        if (filter === "ALL") return true;
        if (filter === "FAILED") return order.deliveryStatus === "FAILED";
        if (filter === "RECONCILE_HANDOVER") return canReconcileHandoverOrder(order);
        return order.phase === filter;
    });

    return rows.length
        ? <LeadOrderRows orders={rows} batchId={detail.id} batchName={detail.name} onOpen={onOpenOrder} onAction={onAction} />
        : <WarehouseMessage>Không có đơn phù hợp trong đợt này.</WarehouseMessage>;
}

function BatchHandover({ detail, onAction }: { detail: WarehouseBatchDetail; onAction: (action: LeadAction) => void }) {
    const panelPrefix = useId();
    const [expandedVolunteer, setExpandedVolunteer] = useState<string | null>(null);
    const groups = new Map<string, { name: string; orders: WarehouseOrder[]; quantity: number }>();
    for (const order of ordersInBatch(detail)) {
        const afterDelivery = canReconcileHandoverOrder(order);
        if (!afterDelivery && !canHandoverOrder(order)) continue;
        const volunteerId = afterDelivery ? order.reconcileHandoverVolunteerId : order.suggestedVolunteerId;
        if (!volunteerId) continue;
        const volunteerName = afterDelivery ? order.reconcileHandoverVolunteerName : order.suggestedVolunteerName;
        const current = groups.get(volunteerId);
        groups.set(volunteerId, {
            name: current?.name ?? volunteerName ?? order.volunteerName ?? "TNV",
            orders: [...(current?.orders ?? []), order],
            quantity: (current?.quantity ?? 0) + order.items.reduce((total, item) => total + item.quantity, 0),
        });
    }
    if (!groups.size) return null;

    return (
        <section aria-label="Bàn giao theo TNV" className="min-w-0 space-y-2">
            <h3 className="text-base font-semibold">Bàn giao theo TNV</h3>
            <ul className="min-w-0 space-y-2">
                {[...groups].map(([suggestedVolunteer, group]) => {
                    const expanded = expandedVolunteer === suggestedVolunteer;
                    const panelId = `${panelPrefix}-${suggestedVolunteer}`;
                    const actionLabel = `Bàn giao ${number.format(group.orders.length)} đơn`;
                    return (
                        <li key={suggestedVolunteer} className="min-w-0 rounded-xl border border-border bg-card p-2">
                            <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                                <button
                                    type="button"
                                    aria-label={`Xem chi tiết ${group.name}`}
                                    aria-expanded={expanded}
                                    aria-controls={expanded ? panelId : undefined}
                                    className="flex min-h-11 min-w-0 basis-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-muted/55 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring sm:basis-auto sm:flex-1"
                                    onClick={() => setExpandedVolunteer(expanded ? null : suggestedVolunteer)}
                                >
                                    <span className="min-w-0">
                                        <span className="block text-sm font-semibold [overflow-wrap:anywhere]">{group.name}</span>
                                        <span className="block text-xs text-muted-foreground tabular-nums">
                                            {number.format(group.orders.length)} đơn đủ hàng · {number.format(group.quantity)} món
                                        </span>
                                    </span>
                                    <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
                                        <span>{expanded ? "Ẩn món" : "Xem món"}</span>
                                        <ChevronDown className={cn("size-4 transition-transform motion-reduce:transition-none", expanded && "rotate-180")} aria-hidden="true" />
                                    </span>
                                </button>
                                <Button
                                    type="button"
                                    size="sm"
                                    className="ml-auto"
                                    aria-label={`${actionLabel} cho ${group.name}`}
                                    onClick={() => onAction({
                                        kind: "handover",
                                        batchId: detail.id,
                                        batchName: detail.name,
                                        orders: group.orders,
                                        suggestedVolunteer,
                                        lockRecipient: true,
                                    })}
                                >
                                    <PackageCheck aria-hidden="true" />{actionLabel}
                                </Button>
                            </div>
                            {expanded && (
                                <div className="mt-2 border-t border-border/70 pt-2">
                                    <WarehouseHandoverItems id={panelId} orders={group.orders} />
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
