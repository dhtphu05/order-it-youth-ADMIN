"use client";

import * as Tabs from "@radix-ui/react-tabs";
import { ChevronRight, ClipboardCheck, ListChecks, Package, SlidersHorizontal, Truck } from "lucide-react";
import { useDeferredValue, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "@/components/ui/use-toast";
import { OrderListSummary } from "@/components/orders/order-list-summary";
import type { WarehouseOrder, WarehousePage, WarehouseStockLine } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { useSelectedWarehouseTeam, useTeamWarehouseQuery } from "./warehouse-data";
import { WarehouseLeadActions, type LeadAction, type WarehouseMember } from "./warehouse-lead-actions";
import { WarehouseBatchWorkspace } from "./warehouse-lead-batches";
import { LeadOrderDetails, LeadOrderRows } from "./warehouse-lead-orders";
import { OrderPreparation } from "./order-preparation";
import { VolunteerHoldingsPanel } from "./warehouse-volunteer-holdings";
import { WarehouseSupply } from "./warehouse-supply";
import { StockOrdersDetails, TeamStockOverview, TeamStockTable } from "./warehouse-lead-stock";
import {
    useCheckWarehousePage, useWarehouseTrigger, warehouseField, WarehouseMessage,
    WarehousePager, WarehouseSearch, WarehouseTeamPicker,
} from "./warehouse-shared";

const tabs = [
    { id: "preparation", title: "Chuẩn bị", icon: ListChecks },
    { id: "batches", title: "Bàn giao", icon: ClipboardCheck },
    { id: "tracking", title: "Theo dõi", icon: Truck },
] as const;

export function TeamWarehouse() {
    const { access, teams, selected, setTeamId } = useSelectedWarehouseTeam(true);

    return (
        <div className="min-w-0 space-y-4 sm:space-y-5">
            <header className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                    <span className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary sm:flex" aria-hidden="true">
                        <Package className="size-5" />
                    </span>
                    <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Kho đội</h1>
                </div>
                {selected && <WarehouseTeamPicker teams={teams} value={selected.id} onChange={setTeamId} />}
            </header>
            {access.isPending && <WarehouseMessage busy>Đang tải quyền truy cập…</WarehouseMessage>}
            {access.isError && <WarehouseMessage onRetry={() => void access.refetch()}>Chưa tải được quyền truy cập.</WarehouseMessage>}
            {access.isSuccess && !selected && <WarehouseMessage>Kho đội dành cho trưởng nhóm đang phụ trách một đội bán hàng.</WarehouseMessage>}
            {selected && <TeamWarehouseContent key={selected.id} teamId={selected.id} teamName={selected.name} />}
        </div>
    );
}

function TeamWarehouseContent({ teamId, teamName }: { teamId: string; teamName: string }) {
    const [tab, setTab] = useState("batches");
    const [scope, setScope] = useState("all");
    const [showSupply, setShowSupply] = useState(false);
    const trackingTab = useRef<HTMLButtonElement>(null);
    const [variantId, setVariantId] = useState<string | null>(null);
    const [order, setOrder] = useState<WarehouseOrder | null>(null);
    const [active, setActive] = useState<LeadAction | null>(null);
    const openDetail = useWarehouseTrigger();
    const openOrder = useWarehouseTrigger();
    const openAction = useWarehouseTrigger();
    const stock = useTeamWarehouseQuery<{ data: WarehouseStockLine[] }>("stock", { teamId }, tab === "batches" && !showSupply);
    const stockLine = stock.data?.data.find(line => line.variantId === variantId);

    const selectOrder = (value: WarehouseOrder) => { openOrder.remember(); setOrder(value); };
    const selectAction = (value: LeadAction) => { openAction.remember(); setActive(value); };
    const selectStock = (value: WarehouseStockLine) => { openDetail.remember(); setVariantId(value.variantId); };

    function openRecovery() {
        setScope("recovery");
        setTab("tracking");
        trackingTab.current?.focus();
    }

    return (
        <div className="min-w-0">
            <Tabs.Root value={tab} onValueChange={setTab}>
                <Tabs.List aria-label="Kho đội" className="grid min-w-0 grid-cols-3 gap-1 border-b border-border sm:gap-4">
                    {tabs.map(({ id, title, icon: Icon }) => (
                        <Tabs.Trigger
                            key={id}
                            value={id}
                            ref={id === "tracking" ? trackingTab : undefined}
                            className="flex min-h-12 min-w-0 items-center justify-center gap-1 rounded-t-xl border-b-2 border-transparent px-1 py-2 text-center text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted/55 hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none data-[state=active]:border-primary data-[state=active]:bg-primary/5 data-[state=active]:text-primary sm:gap-2 sm:px-3 sm:text-sm"
                        >
                            <Icon className="size-4 shrink-0" aria-hidden="true" />{title}
                        </Tabs.Trigger>
                    ))}
                </Tabs.List>

                <Tabs.Content value="preparation" className="min-w-0 pt-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                    <OrderPreparation key={teamId} teamId={teamId} teamName={teamName} />
                </Tabs.Content>
                <Tabs.Content value="batches" className="min-w-0 space-y-4 pt-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring sm:space-y-5">
                    <div className="flex justify-start">
                        <Button type="button" variant="outline" className="min-h-11" aria-expanded={showSupply} onClick={() => setShowSupply(value => !value)}>
                            <Package aria-hidden="true" />
                            {showSupply ? "Xem đợt bàn giao theo đơn" : "Nhận và chia hàng theo món"}
                        </Button>
                    </div>
                    {showSupply ? <WarehouseSupply teamId={teamId} /> : <>
                        <section aria-labelledby="warehouse-stock-heading" className="grid min-w-0 items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-5 lg:px-5">
                            <h2 id="warehouse-stock-heading" className="text-base font-semibold">Tồn kho đội</h2>
                            {stock.isPending && <WarehouseMessage busy>Đang tải tồn kho đội…</WarehouseMessage>}
                            {stock.isError && <WarehouseMessage onRetry={() => void stock.refetch()}>Chưa tải được tồn kho đội.</WarehouseMessage>}
                            {stock.data && (
                                <>
                                    <TeamStockOverview lines={stock.data.data} onOpenRecovery={openRecovery} />
                                    <a href="#stock-table-heading" className="inline-flex min-h-11 w-fit items-center gap-1 rounded-lg text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring">
                                        Tồn theo món <ChevronRight className="size-4" aria-hidden="true" />
                                    </a>
                                </>
                            )}
                        </section>
                        <WarehouseBatchWorkspace teamId={teamId} onOpenOrder={selectOrder} onAction={selectAction} />
                        {stock.data && (
                            <section aria-labelledby="stock-table-heading" className="min-w-0 space-y-3 border-t border-border pt-5">
                                <h2 id="stock-table-heading" className="scroll-mt-24 text-base font-semibold">Tồn theo món</h2>
                                <TeamStockTable lines={stock.data.data} onOpen={selectStock} />
                            </section>
                        )}
                    </>}
                </Tabs.Content>
                <Tabs.Content value="tracking" className="min-w-0 space-y-4 pt-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                    <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <h2 className="text-lg font-semibold tracking-tight sm:text-xl">{scope === "recovery" ? "Thu hồi hàng" : "Theo dõi giao hàng"}</h2>
                        <div role="group" aria-label="Phạm vi xử lý" className="grid grid-cols-2 rounded-xl border border-border bg-card p-0.5 sm:min-w-64">
                            <Button type="button" size="sm" variant={scope === "all" ? "secondary" : "ghost"} aria-pressed={scope === "all"} onClick={() => setScope("all")}>Tất cả đơn</Button>
                            <Button type="button" size="sm" variant={scope === "recovery" ? "secondary" : "ghost"} aria-pressed={scope === "recovery"} onClick={() => setScope("recovery")}>Chờ thu hồi</Button>
                        </div>
                    </div>
                    {scope === "all" && <VolunteerHoldingsPanel teamId={teamId} manager />}
                    <LeadOrdersQueue key={scope} teamId={teamId} recovery={scope === "recovery"} onOpen={selectOrder} onAction={selectAction} />
                </Tabs.Content>
            </Tabs.Root>
            {stockLine && <StockOrdersDetails key={stockLine.variantId} line={stockLine} teamId={teamId} returnFocus={openDetail.returnFocus} onClose={() => setVariantId(null)} onOpenOrder={selectOrder} onAction={selectAction} />}
            {order && <LeadOrderDetails order={order} teamId={teamId} returnFocus={openOrder.returnFocus} onClose={() => setOrder(null)} onAction={selectAction} />}
            {active && <WarehouseLeadActions
                active={active}
                teamId={teamId}
                returnFocus={openAction.returnFocus}
                onClose={() => setActive(null)}
                onSuccess={title => {
                    setActive(null);
                    setOrder(null);
                    toast({ variant: "success", title });
                }}
            />}
        </div>
    );
}

const ordersPageSize = 18;
const leadPhases = [
    { id: "AT_LEADER", title: "Chờ giao TNV" },
    { id: "AT_VOLUNTEER", title: "TNV đang giữ" },
    { id: "DELIVERED", title: "Đã giao khách" },
    { id: "CANCELLED", title: "Đã hủy" },
] as const;

function LeadOrdersQueue({ teamId, recovery, onOpen, onAction }: { teamId: string; recovery: boolean; onOpen: (order: WarehouseOrder) => void; onAction: (action: LeadAction) => void }) {
    const [page, setPage] = useState(1);
    const [query, setQuery] = useState("");
    const [volunteerId, setVolunteer] = useState("");
    const [phase, setPhase] = useState("");
    const [paymentMethod, setPaymentMethod] = useState("");
    const q = useDeferredValue(query.trim());
    const members = useTeamWarehouseQuery<{ data: WarehouseMember[] }>("members", { teamId }, true);
    const orders = useTeamWarehouseQuery<WarehousePage<WarehouseOrder>>("orders", {
        teamId, page, limit: ordersPageSize, q: q || undefined,
        pendingRecovery: recovery || undefined,
        volunteerId: volunteerId || undefined,
        phase: phase || undefined,
        paymentMethod: paymentMethod || undefined,
    }, true);
    useCheckWarehousePage(page, orders.data?.total, ordersPageSize, setPage);

    const filters = (
        <>
            <label className="min-w-0 space-y-1">
                <span className="text-xs font-medium lg:sr-only">Lọc theo TNV</span>
                <select className={cn(warehouseField, "bg-card")} value={volunteerId} onChange={event => { setVolunteer(event.target.value); setPage(1); }}>
                    <option value="">Tất cả TNV</option>
                    {members.data?.data.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
                </select>
            </label>
            {!recovery && (
                <label className="min-w-0 space-y-1">
                    <span className="text-xs font-medium lg:sr-only">Lọc theo bàn giao hàng</span>
                    <select className={cn(warehouseField, "bg-card")} value={phase} onChange={event => { setPhase(event.target.value); setPage(1); }}>
                        <option value="">Tất cả bàn giao</option>
                        {leadPhases.map(value => <option key={value.id} value={value.id}>{value.title}</option>)}
                    </select>
                </label>
            )}
            <label className="min-w-0 space-y-1">
                <span className="text-xs font-medium lg:sr-only">Phương thức thanh toán</span>
                <select className={cn(warehouseField, "bg-card")} value={paymentMethod} onChange={event => { setPaymentMethod(event.target.value); setPage(1); }}>
                    <option value="">Tất cả phương thức</option>
                    <option value="CASH">Thanh toán khi nhận hàng</option>
                    <option value="TRANSFER">Chuyển khoản</option>
                </select>
            </label>
        </>
    );
    const filterCount = [volunteerId, phase, paymentMethod].filter(Boolean).length;

    return (
        <>
            <div className={cn(
                "grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-2 lg:gap-3",
                recovery ? "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.15fr)]" : "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.15fr)]",
            )}>
                <WarehouseSearch value={query} placeholder="Tìm mã đơn, tên khách" onChange={value => { setQuery(value); setPage(1); }} />
                <div className="hidden lg:contents">{filters}</div>
                <Popover>
                    <PopoverTrigger asChild>
                        <Button
                            type="button"
                            variant={filterCount ? "secondary" : "outline"}
                            className="border border-border shadow-none lg:hidden"
                            aria-label="Lọc đơn theo dõi"
                            aria-description={filterCount ? `${filterCount} bộ lọc đang áp dụng` : undefined}
                        >
                            <SlidersHorizontal aria-hidden="true" /> Lọc
                            {filterCount > 0 && <span className="rounded-full bg-card px-1.5 text-xs tabular-nums" aria-hidden="true">{filterCount}</span>}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent align="end" aria-label="Lọc đơn theo dõi" className="grid max-w-[calc(100vw-2rem)] gap-3 rounded-2xl lg:hidden">
                        {filters}
                    </PopoverContent>
                </Popover>
            </div>
            <OrderListSummary variant="compact" data={orders.data} loading={orders.isPending} refreshing={orders.isFetching} error={orders.isError} />
            {members.isError && <WarehouseMessage onRetry={() => void members.refetch()}>Chưa tải được bộ lọc TNV.</WarehouseMessage>}
            {orders.isPending && <WarehouseMessage busy>Đang tải danh sách đơn…</WarehouseMessage>}
            {orders.isError && <WarehouseMessage onRetry={() => void orders.refetch()}>Chưa tải được danh sách đơn.</WarehouseMessage>}
            {orders.isSuccess && !orders.data.data.length && <WarehouseMessage>{recovery ? "Không có đơn phù hợp cần thu hồi." : "Không có đơn phù hợp."}</WarehouseMessage>}
            {!!orders.data?.data.length && <LeadOrderRows orders={orders.data.data} onOpen={onOpen} onAction={onAction} />}
            {orders.data && <WarehousePager numbered busy={orders.isFetching} page={page} total={orders.data.total} limit={ordersPageSize} onChange={setPage} />}
        </>
    );
}
