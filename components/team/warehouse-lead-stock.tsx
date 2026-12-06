"use client";

import { ChevronRight, Package, PackageOpen, Undo2, UsersRound } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import type { WarehouseOrder, WarehousePage, WarehouseStockLine } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { useTeamWarehouseQuery } from "./warehouse-data";
import type { LeadAction } from "./warehouse-lead-actions";
import { LeadOrderRows } from "./warehouse-lead-orders";
import { useWarehouseTrigger, WarehouseDialog, WarehouseMessage, warehousePanel, WarehousePager } from "./warehouse-shared";

type StockTotals = Pick<WarehouseStockLine, "atLeader" | "available" | "atVolunteer" | "pendingRecovery">;

export function TeamStockOverview({ lines, onOpenRecovery }: { lines: WarehouseStockLine[]; onOpenRecovery: () => void }) {
    const totals = lines.reduce<StockTotals>((sum, row) => ({
        atLeader: sum.atLeader + row.atLeader,
        available: sum.available + row.available,
        atVolunteer: sum.atVolunteer + row.atVolunteer,
        pendingRecovery: sum.pendingRecovery + row.pendingRecovery,
    }), { atLeader: 0, available: 0, atVolunteer: 0, pendingRecovery: 0 });

    const metrics = [
        { id: "atLeader", label: "Đang giữ cho đơn", icon: Package, tone: "text-primary" },
        { id: "available", label: "Hàng dư dùng được", icon: PackageOpen, tone: "text-emerald-700 dark:text-emerald-300" },
        { id: "atVolunteer", label: "TNV đang giữ", icon: UsersRound, tone: "text-sky-800 dark:text-sky-300" },
        { id: "pendingRecovery", label: "Chờ thu hồi", icon: Undo2, tone: "text-amber-800 dark:text-amber-300" },
    ] as const;

    const row = "grid min-h-12 w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_1rem] items-center gap-2 px-4 py-2 text-left sm:px-5";

    return (
        <ul aria-label="Số món đội đang giữ" className="divide-y divide-border">
            {metrics.map(({ id, label, icon: Icon, tone }) => {
                const count = totals[id].toLocaleString("vi-VN");
                const content = (
                    <>
                        <span className={cn("flex min-w-0 items-center gap-2 text-sm font-medium", tone)}>
                            <Icon className="size-4 shrink-0" aria-hidden="true" />
                            <span className="min-w-0 break-words">{label}</span>
                        </span>
                        <span className="shrink-0 text-sm font-semibold tabular-nums">
                            {count} <span className="text-xs font-normal text-muted-foreground">món</span>
                        </span>
                    </>
                );

                return (
                    <li key={id}>
                        {id === "pendingRecovery" ? (
                            <button
                                type="button"
                                aria-label={`${label} ${count} món`}
                                className={cn(row, "hover:bg-muted/55 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring")}
                                onClick={onOpenRecovery}
                            >
                                {content}
                                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                            </button>
                        ) : <div className={row}>{content}</div>}
                    </li>
                );
            })}
        </ul>
    );
}

const stockGrid = "md:grid md:grid-cols-[minmax(0,1.4fr)_repeat(5,minmax(0,.6fr))_3rem] md:items-center";
const stockColumns = [
    ["atLeader", "Giữ cho đơn"],
    ["available", "Dư dùng được"],
    ["atVolunteer", "TNV giữ"],
    ["pendingRecovery", "Chờ thu hồi"],
    ["damaged", "Hàng hư"],
] as const;

export function TeamStockTable({ lines, onOpen }: { lines: WarehouseStockLine[]; onOpen: (line: WarehouseStockLine) => void }) {
    if (!lines.length) return <WarehouseMessage>Đội chưa có món đang giữ.</WarehouseMessage>;
    return (
        <div className="min-w-0 md:overflow-hidden md:rounded-xl md:border md:border-border md:bg-card">
            <div className={cn("hidden border-b border-border bg-muted/70 text-xs font-semibold text-muted-foreground md:[&>*]:p-3", stockGrid)} aria-hidden="true">
                <span>Món / SKU</span>
                {stockColumns.map(([key, label]) => <span key={key} className="text-right">{label}</span>)}
                <span />
            </div>
            <ul className="grid min-w-0 gap-2 md:gap-0 md:divide-y md:divide-border">
                {lines.map(line => (
                    <li key={line.variantId}>
                        <button
                            className={cn(warehousePanel, "grid w-full grid-cols-2 gap-2 px-3 py-3 text-left hover:bg-muted/55 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring md:gap-0 md:rounded-none md:border-0 md:p-0 md:[&>*]:h-full md:[&>*]:border-r md:[&>*]:border-border md:[&>*]:p-3 md:[&>*:last-child]:border-r-0", stockGrid)}
                            onClick={() => onOpen(line)}
                        >
                            <span className="col-span-2 min-w-0 md:col-span-1"><span className="block break-words text-sm font-semibold">{line.name}</span><span className="block break-all text-xs text-muted-foreground">{line.sku}</span></span>
                            {stockColumns.map(([key, label]) => <span className="text-sm font-semibold tabular-nums md:text-right" key={key}><span className="block text-xs font-medium text-muted-foreground md:sr-only">{label}</span>{line[key].toLocaleString("vi-VN")}</span>)}
                            <span className="flex items-center justify-end text-primary"><ChevronRight className="size-4" aria-hidden="true" /><span className="sr-only">Xem các đơn liên quan</span></span>
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}

const limit = 12;

export function StockOrdersDetails({ teamId, line, onClose, returnFocus, onOpenOrder, onAction }: {
    teamId: string;
    line: WarehouseStockLine;
    onClose: () => void;
    returnFocus: ReturnType<typeof useWarehouseTrigger>["returnFocus"];
    onOpenOrder: (order: WarehouseOrder) => void;
    onAction: (action: LeadAction) => void;
}) {
    const [page, setPage] = useState(1);
    const orders = useTeamWarehouseQuery<WarehousePage<WarehouseOrder>>("stock/orders", { teamId, variantId: line.variantId, page, limit }, true);

    return (
        <WarehouseDialog title={line.name} description={line.sku ? `${line.sku} · Đơn liên quan` : "Đơn liên quan"} onClose={onClose} returnFocus={returnFocus} widescreen>
            <div className="flex flex-wrap gap-x-4 gap-y-2 rounded-xl border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                {stockColumns.map(([key, label]) => <p key={key}>{label} <strong className="text-foreground">{line[key]}</strong></p>)}
            </div>
            {orders.isPending && <WarehouseMessage busy>Đang tải các đơn liên quan…</WarehouseMessage>}
            {orders.isError && <WarehouseMessage onRetry={() => void orders.refetch()}>Chưa tải được các đơn liên quan.</WarehouseMessage>}
            {orders.isSuccess && !orders.data.data.length && <WarehouseMessage>Không có đơn nào đang giữ món này.</WarehouseMessage>}
            {!!orders.data?.data.length && <LeadOrderRows orders={orders.data.data} onOpen={onOpenOrder} onAction={onAction} />}
            {orders.data && <WarehousePager page={page} total={orders.data.total} limit={limit} onChange={setPage} />}
        </WarehouseDialog>
    );
}
