"use client";

import { CalendarDays, ChevronDown, ChevronRight, PackageCheck } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { WarehouseBatchDetail, WarehouseBatchSummary, WarehouseOrder, WarehousePage } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { formatDateTime } from "@/src/lib/utils/team-operations";
import { useTeamWarehouseQuery } from "./warehouse-data";
import { canHandoverOrder, type LeadAction } from "./warehouse-lead-actions";
import { LeadOrderRows } from "./warehouse-lead-orders";
import { WarehouseHandoverItems } from "./warehouse-handover-items";
import {
    useWarehouseTrigger, WarehouseDialog, warehouseField, WarehouseMessage,
    WarehousePager, warehouseTable,
} from "./warehouse-shared";

const limit = 12;

export function LeadBatchList({ teamId, onOpen }: { teamId: string; onOpen: (batch: WarehouseBatchSummary) => void }) {
    const [page, setPage] = useState(1);
    const batches = useTeamWarehouseQuery<WarehousePage<WarehouseBatchSummary>>("batches", { teamId, page, limit }, true);

    if (batches.isPending) return <WarehouseMessage busy>Đang tải các đợt hàng…</WarehouseMessage>;
    if (batches.isError) return <WarehouseMessage onRetry={() => void batches.refetch()}>Chưa tải được các đợt hàng.</WarehouseMessage>;
    if (!batches.data.data.length) return <WarehouseMessage>Chưa có đợt bàn giao của bạn.</WarehouseMessage>;

    return (
        <div className="space-y-3">
            <ul className="min-w-0 divide-y divide-border rounded-xl border border-border">
                {batches.data.data.map(batch => (
                    <li key={batch.id} className="first:rounded-t-xl last:rounded-b-xl">
                        <button type="button" className="flex min-h-11 w-full min-w-0 flex-col gap-2 rounded-[inherit] px-3 py-3 text-left transition-colors hover:bg-muted/55 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-4" aria-label={`Xem đợt ${batch.name}`} onClick={() => onOpen(batch)}>
                            <span className="flex w-full min-w-0 items-center justify-between gap-2">
                                <span className="min-w-0">
                                    <span className="block break-words font-bold">{batch.name}</span>
                                    <span className="mt-1 flex flex-wrap items-center gap-1 text-xs font-medium text-muted-foreground"><CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />{formatDateTime(batch.createdAt)}</span>
                                </span>
                                <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
                                    <span className="hidden sm:inline">Xem đợt</span>
                                    <ChevronRight className="size-4" aria-hidden="true" />
                                </span>
                            </span>
                            <span className="flex w-full flex-wrap gap-x-3 gap-y-1 border-t border-border pt-2 text-xs leading-5 text-muted-foreground tabular-nums">
                                <span><strong className="font-semibold text-foreground">{batch.totalOrders}</strong> đơn</span>
                                <span className={cn(batch.atLeader > 0 && "font-semibold text-primary")}><strong>{batch.atLeader}</strong> chờ bàn giao</span>
                                <span><strong className="font-semibold text-foreground">{batch.atVolunteer}</strong> TNV đang giữ</span>
                                <span><strong className="font-semibold text-foreground">{batch.delivered}</strong> đã giao khách</span>
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
            <WarehousePager page={page} total={batches.data.total} limit={limit} onChange={setPage} />
        </div>
    );
}

export function WarehouseBatchDetails({ teamId, batch, onClose, onOpenOrder, onAction, returnFocus }: {
    teamId: string;
    batch: WarehouseBatchSummary;
    onClose: () => void;
    onOpenOrder: (order: WarehouseOrder) => void;
    onAction: (action: LeadAction) => void;
    returnFocus: ReturnType<typeof useWarehouseTrigger>["returnFocus"];
}) {
    const detail = useTeamWarehouseQuery<WarehouseBatchDetail>(`batches/${encodeURIComponent(batch.id)}`, { teamId }, true);
    const [filter, setFilter] = useState("ALL");

    return (
        <WarehouseDialog
            title={batch.name}
            description={`${batch.teamName} · ${batch.totalOrders} đơn · ${formatDateTime(batch.createdAt)}`}
            onClose={onClose}
            returnFocus={returnFocus}
            widescreen
        >
            {detail.isPending && <WarehouseMessage busy>Đang tải chi tiết đợt hàng…</WarehouseMessage>}
            {detail.isError && <WarehouseMessage onRetry={() => void detail.refetch()}>Chưa tải được đợt hàng.</WarehouseMessage>}
            {detail.data && (
                <div className="min-w-0 space-y-5">
                    <BatchPickList detail={detail.data} />
                    <BatchHandover detail={detail.data} onAction={onAction} />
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
                                <option value="CANCELLED">Đã hủy</option>
                            </select>
                        </label>
                    </div>
                    <BatchOrders detail={detail.data} filter={filter} onOpenOrder={onOpenOrder} onAction={onAction} />
                </div>
            )}
        </WarehouseDialog>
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
            <table className={warehouseTable} aria-label="Tổng món trong đợt">
                <thead><tr><th scope="col" className="text-left">Món / SKU</th><th scope="col" className="w-20 text-right">Tổng</th><th scope="col" className="w-24 text-right">Còn ở kho</th></tr></thead>
                <tbody>
                    {detail.pickList.map(item => (
                        <tr key={item.variantId}>
                            <td className="break-all font-medium">{item.name}<span className="block text-xs text-muted-foreground">{item.sku}</span></td>
                            <td className="text-right tabular-nums">{item.quantity}</td>
                            <td className="text-right tabular-nums">{item.centralRemaining}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </details>
    );
}

function BatchOrders({ detail, filter, onOpenOrder, onAction }: {
    detail: WarehouseBatchDetail;
    filter: string;
    onOpenOrder: (order: WarehouseOrder) => void;
    onAction: (action: LeadAction) => void;
}) {
    const rows = detail.orders.filter(order => filter === "ALL" || (filter === "FAILED" ? order.deliveryStatus === "FAILED" : order.phase === filter));

    return rows.length
        ? <LeadOrderRows orders={rows} batchId={detail.id} onOpen={onOpenOrder} onAction={onAction} />
        : <WarehouseMessage>Không có đơn phù hợp trong đợt này.</WarehouseMessage>;
}

function BatchHandover({ detail, onAction }: { detail: WarehouseBatchDetail; onAction: (action: LeadAction) => void }) {
    const panelPrefix = useId();
    const [expandedVolunteer, setExpandedVolunteer] = useState<string | null>(null);
    const groups = new Map<string, { name: string; orders: WarehouseOrder[] }>();
    for (const order of detail.orders) {
        if (!canHandoverOrder(order) || !order.suggestedVolunteerId) continue;
        const current = groups.get(order.suggestedVolunteerId);
        groups.set(order.suggestedVolunteerId, {
            name: order.suggestedVolunteerName ?? order.volunteerName ?? "TNV",
            orders: [...(current?.orders ?? []), order],
        });
    }
    if (!groups.size) return null;

    return (
        <section aria-label="Bàn giao theo TNV" className="space-y-2 rounded-xl border border-border bg-muted/40 p-3">
            <h2 className="text-sm font-semibold">Bàn giao theo TNV</h2>
            <ul className="divide-y divide-border">
                {[...groups].map(([suggestedVolunteer, group]) => {
                    const expanded = expandedVolunteer === suggestedVolunteer;
                    const panelId = `${panelPrefix}-${suggestedVolunteer}`;
                    const actionLabel = group.orders.length > 1 ? "Giao cả nhóm" : "Bàn giao";
                    return (
                        <li key={suggestedVolunteer} className="min-w-0 space-y-2 py-2">
                            <div className="flex min-w-0 items-center gap-2">
                                <button
                                    type="button"
                                    aria-label={`Xem chi tiết ${group.name}`}
                                    aria-expanded={expanded}
                                    aria-controls={expanded ? panelId : undefined}
                                    className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                                    onClick={() => setExpandedVolunteer(expanded ? null : suggestedVolunteer)}
                                >
                                    <span className="min-w-0">
                                        <span className="block text-sm font-semibold [overflow-wrap:anywhere]">{group.name}</span>
                                        <span className="block text-xs text-muted-foreground">{group.orders.length} đơn đủ hàng</span>
                                    </span>
                                    <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
                                        <span className="hidden sm:inline">{expanded ? "Ẩn món" : "Xem món"}</span>
                                        <ChevronDown className={cn("size-4 transition-transform motion-reduce:transition-none", expanded && "rotate-180")} aria-hidden="true" />
                                    </span>
                                </button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="min-h-11 shrink-0"
                                    aria-label={`${actionLabel} cho ${group.name}`}
                                    onClick={() => onAction({ kind: "handover", batchId: detail.id, orders: group.orders, suggestedVolunteer })}
                                >
                                    <PackageCheck aria-hidden="true" />{actionLabel}
                                </Button>
                            </div>
                            {expanded && <WarehouseHandoverItems id={panelId} orders={group.orders} />}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
