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
        { id: "atLeader", label: "Giữ cho đơn", icon: Package, tone: "text-primary" },
        { id: "available", label: "Dư dùng được", icon: PackageOpen, tone: "text-emerald-700 dark:text-emerald-300" },
        { id: "atVolunteer", label: "TNV đang giữ", icon: UsersRound, tone: "text-sky-800 dark:text-sky-300" },
        { id: "pendingRecovery", label: "Chờ thu hồi", icon: Undo2, tone: "text-amber-800 dark:text-amber-300" },
    ] as const;

    const metric = "flex min-h-12 w-full min-w-0 flex-col items-start justify-center gap-0.5 px-2 py-1 text-left sm:px-3";

    return (
        <ul aria-label="Số món đội đang giữ" className="grid min-w-0 grid-cols-2 gap-y-2 lg:grid-cols-4 lg:divide-x lg:divide-border lg:border-x lg:border-border">
            {metrics.map(({ id, label, icon: Icon, tone }) => {
                const count = totals[id].toLocaleString("vi-VN");
                const content = (
                    <>
                        <span className="flex min-w-0 items-center gap-1.5 text-xs leading-5 text-muted-foreground">
                            <Icon className={cn("size-3.5 shrink-0", tone)} aria-hidden="true" />
                            <span className="min-w-0 break-words">{label}</span>
                        </span>
                        <span className="flex items-center gap-1 text-base font-semibold tabular-nums">
                            {count} <span className="text-xs font-normal text-muted-foreground">món</span>
                            {id === "pendingRecovery" && <ChevronRight className="size-4 shrink-0 text-primary" aria-hidden="true" />}
                        </span>
                    </>
                );

                return (
                    <li className="min-w-0" key={id}>
                        {id === "pendingRecovery" ? (
                            <button
                                type="button"
                                aria-label={`${label} ${count} món`}
                                className={cn(metric, "rounded-lg hover:bg-muted/55 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring")}
                                onClick={onOpenRecovery}
                            >
                                {content}
                            </button>
                        ) : <div className={metric}>{content}</div>}
                    </li>
                );
            })}
        </ul>
    );
}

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
        <>
            <ul className="grid min-w-0 gap-2 lg:hidden">
                {lines.map(line => (
                    <li key={line.variantId}>
                        <button
                            type="button"
                            className={cn(warehousePanel, "grid w-full grid-cols-2 gap-2 px-4 py-3 text-left hover:bg-muted/55 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring")}
                            aria-label={`Xem tồn món ${line.name}`}
                            onClick={() => onOpen(line)}
                        >
                            <span className="col-span-2 flex min-w-0 items-start justify-between gap-2">
                                <span className="min-w-0"><span className="block break-words text-sm font-semibold">{line.name}</span><span className="block break-all text-xs text-muted-foreground">{line.sku}</span></span>
                                <ChevronRight className="size-4 shrink-0 text-primary" aria-hidden="true" />
                            </span>
                            {stockColumns.map(([key, label]) => (
                                <span className="text-sm font-semibold tabular-nums" key={key}><span className="block text-xs font-medium text-muted-foreground">{label}</span>{line[key].toLocaleString("vi-VN")}</span>
                            ))}
                        </button>
                    </li>
                ))}
            </ul>
            <div className="hidden overflow-hidden rounded-2xl border border-border bg-card lg:block">
                <table className="w-full table-fixed border-collapse text-sm [&_td]:px-3 [&_td]:py-2 [&_th]:px-3">
                    <caption className="sr-only">Số lượng tồn theo món</caption>
                    <colgroup>
                        <col className="w-[30%]" />
                        {stockColumns.map(([key]) => <col key={key} className="w-[12%]" />)}
                        <col className="w-[10%]" />
                    </colgroup>
                    <thead className="border-b border-border bg-muted/55 text-xs text-muted-foreground">
                        <tr>
                            <th scope="col" className="py-3 text-left font-semibold">Món / SKU</th>
                            {stockColumns.map(([key, label]) => <th key={key} scope="col" className="py-3 text-right font-semibold">{label}</th>)}
                            <th scope="col" className="py-3 text-right font-semibold">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        {lines.map(line => (
                            <tr key={line.variantId} className="border-b border-border/75 last:border-b-0 hover:bg-muted/25 focus-within:bg-muted/25">
                                <td><p className="break-words text-sm font-semibold">{line.name}</p><p className="break-words text-xs text-muted-foreground">{line.sku}</p></td>
                                {stockColumns.map(([key]) => <td className="text-right font-medium tabular-nums" key={key}>{line[key].toLocaleString("vi-VN")}</td>)}
                                <td className="text-right">
                                    <button
                                        type="button"
                                        aria-label={`Xem tồn món ${line.name}`}
                                        className="inline-flex min-h-11 items-center gap-0.5 rounded-lg text-xs font-semibold whitespace-nowrap text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                                        onClick={() => onOpen(line)}
                                    >
                                        Chi tiết <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </>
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
