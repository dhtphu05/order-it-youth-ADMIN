"use client";

import { ChevronDown, Package } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { useTeamWarehouseQuery } from "./warehouse-data";
import { WarehouseMessage, warehouseField } from "./warehouse-shared";

type VolunteerMember = { id: string; name: string };
type Holding = {
    key: string;
    variantId: string | null;
    name: string;
    balance: number;
    pendingOrders: { code: string; quantity: number }[];
};
type VolunteerHoldings = {
    items: Holding[];
    heldQuantity: number;
    deficitQuantity: number;
};

const number = new Intl.NumberFormat("vi-VN");

export function useVolunteerHoldings(teamId: string, volunteerId?: string, enabled = true) {
    return useTeamWarehouseQuery<VolunteerHoldings>(
        "volunteer-holdings",
        { teamId, ...(volunteerId && { volunteerId }) },
        enabled,
    );
}

function HoldingLines({ items }: { items: Holding[] }) {
    return (
        <ul className="divide-y divide-border/75" aria-label="Số dư theo mặt hàng">
            {items.map(item => (
                <li key={item.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 py-2.5 text-sm">
                    <p className="break-words font-medium">{item.name}</p>
                    <p className={cn("text-right font-semibold tabular-nums", item.balance < 0 && "text-amber-800 dark:text-amber-300")}>
                        {number.format(item.balance)} món
                    </p>
                    {item.pendingOrders.length > 0 && (
                        <div className="col-span-2 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                            <span>Đã giao, chưa ghi nhận bàn giao</span>
                            <ul className="flex flex-wrap gap-1" aria-label={`Đơn đã giao thiếu ghi nhận bàn giao của ${item.name}`}>
                                {item.pendingOrders.map(order => (
                                    <li key={order.code} className="rounded-md bg-muted px-1.5 py-0.5 font-medium">
                                        {order.code} · {number.format(order.quantity)} món
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </li>
            ))}
        </ul>
    );
}

export function VolunteerHoldingsPanel({ teamId, manager = false }: { teamId: string; manager?: boolean }) {
    const selectorId = useId();
    const [selectedId, setSelectedId] = useState("");
    const members = useTeamWarehouseQuery<{ data: VolunteerMember[] }>("members", { teamId }, manager);
    const volunteers = members.data?.data ?? [];
    const volunteerId = manager ? volunteers.find(volunteer => volunteer.id === selectedId)?.id : undefined;
    const shouldReadHoldings = !manager || !!volunteerId;
    const holdings = useVolunteerHoldings(teamId, volunteerId, shouldReadHoldings);
    const title = manager ? "Đối soát hàng TNV" : "Hàng tôi đang giữ";
    const items = holdings.data?.items;

    return (
        <section aria-label={title}>
            <details className="group rounded-2xl border border-border bg-card">
                <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-2xl px-3 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden sm:px-4">
                    <Package className="hidden size-4 shrink-0 text-primary min-[360px]:block" aria-hidden="true" />
                    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5 sm:gap-x-3">
                        <span className="text-sm font-semibold">{title}</span>
                        {holdings.data && (
                            <span aria-live="polite" className="flex flex-wrap items-center gap-1.5 text-xs tabular-nums sm:gap-2">
                                <span className="text-muted-foreground">{number.format(holdings.data.heldQuantity)} món đang giữ</span>
                                {holdings.data.deficitQuantity > 0 && (
                                    <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-950 dark:bg-amber-950/50 dark:text-amber-200">
                                        Chờ đối soát {number.format(holdings.data.deficitQuantity)} món
                                    </span>
                                )}
                            </span>
                        )}
                    </span>
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="space-y-2 border-t border-border px-3 py-3 sm:px-4">
                    {manager && (
                        <>
                            {members.isPending && <WarehouseMessage busy>Đang tải danh sách TNV…</WarehouseMessage>}
                            {members.isError && <WarehouseMessage onRetry={() => void members.refetch()}>Chưa tải được danh sách TNV.</WarehouseMessage>}
                            {members.isSuccess && volunteers.length === 0 && <WarehouseMessage>Đội chưa có TNV để đối soát.</WarehouseMessage>}
                            {volunteers.length > 0 && (
                                <div className="grid max-w-72 gap-1 text-sm">
                                    <label htmlFor={selectorId} className="font-medium">TNV cần đối soát</label>
                                    <select id={selectorId} className={warehouseField} value={volunteerId ?? ""} onChange={event => setSelectedId(event.target.value)}>
                                        <option value="">Chọn tình nguyện viên</option>
                                        {volunteers.map(volunteer => <option key={volunteer.id} value={volunteer.id}>{volunteer.name}</option>)}
                                    </select>
                                </div>
                            )}
                        </>
                    )}
                    {shouldReadHoldings && (
                        <>
                            {holdings.isPending && <WarehouseMessage busy>Đang tải số hàng đang giữ…</WarehouseMessage>}
                            {holdings.isError && <WarehouseMessage onRetry={() => void holdings.refetch()}>Chưa tải được số hàng đang giữ.</WarehouseMessage>}
                            {items?.length === 0 && <WarehouseMessage>Chưa có số dư hàng theo mặt hàng.</WarehouseMessage>}
                            {!!items?.length && (
                                <>
                                    {items.some(item => item.pendingOrders.length > 0) && (
                                        <p className="text-xs text-muted-foreground">Các lần bàn giao được cộng chung theo từng mặt hàng, kể cả khác đợt.</p>
                                    )}
                                    <HoldingLines items={items} />
                                </>
                            )}
                        </>
                    )}
                </div>
            </details>
        </section>
    );
}
