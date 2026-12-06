"use client";

import * as Tabs from "@radix-ui/react-tabs";
import { ClipboardCheck, ListChecks, Package, Truck } from "lucide-react";
import { useDeferredValue, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { OrderListSummary } from "@/components/orders/order-list-summary";
import type { WarehouseBatchSummary, WarehouseOrder, WarehousePage, WarehouseStockLine } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { useSelectedWarehouseTeam, useTeamWarehouseQuery } from "./warehouse-data";
import { WarehouseLeadActions, type LeadAction, type WarehouseMember } from "./warehouse-lead-actions";
import { LeadBatchList, WarehouseBatchDetails } from "./warehouse-lead-batches";
import { LeadOrderDetails, LeadOrderRows } from "./warehouse-lead-orders";
import { OrderPreparation } from "./order-preparation";
import { StockOrdersDetails, TeamStockOverview, TeamStockTable } from "./warehouse-lead-stock";
import {
    useCheckWarehousePage, useWarehouseTrigger, warehouseField, WarehouseHeading, WarehouseMessage,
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
        <div className="min-w-0 space-y-5">
            <WarehouseHeading
                title="Kho đội"
                description="Chuẩn bị đơn của đội, xác nhận bàn giao đủ hàng và theo dõi kết quả giao khách."
                icon={<Package />}
            >
                {selected && <WarehouseTeamPicker teams={teams} value={selected.id} onChange={setTeamId} />}
            </WarehouseHeading>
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
    const trackingTab = useRef<HTMLButtonElement>(null);
    const [batch, setBatch] = useState<WarehouseBatchSummary | null>(null);
    const [variantId, setVariantId] = useState<string | null>(null);
    const [order, setOrder] = useState<WarehouseOrder | null>(null);
    const [active, setActive] = useState<LeadAction | null>(null);
    const [message, setMessage] = useState("");
    const openDetail = useWarehouseTrigger();
    const openOrder = useWarehouseTrigger();
    const openAction = useWarehouseTrigger();
    const stock = useTeamWarehouseQuery<{ data: WarehouseStockLine[] }>("stock", { teamId }, tab === "batches");
    const stockLine = stock.data?.data.find(line => line.variantId === variantId);

    const selectOrder = (value: WarehouseOrder) => { openOrder.remember(); setOrder(value); };
    const selectAction = (value: LeadAction) => { openAction.remember(); setActive(value); };
    const selectBatch = (value: WarehouseBatchSummary) => { openDetail.remember(); setBatch(value); };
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
                            className="flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-t-lg border-b-2 border-transparent px-1.5 py-2 text-center text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted/55 hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[state=active]:border-primary data-[state=active]:bg-primary/5 data-[state=active]:text-primary sm:gap-2 sm:px-3"
                        >
                            <Icon className="size-4 shrink-0" aria-hidden="true" />{title}
                        </Tabs.Trigger>
                    ))}
                </Tabs.List>

                <p role="status" aria-live="polite" className={cn("mt-4 rounded-xl border border-emerald-700/20 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-800 dark:text-emerald-300", !message && "sr-only")}>{message}</p>

                <Tabs.Content value="preparation" className="min-w-0 pt-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                    <OrderPreparation key={teamId} teamId={teamId} teamName={teamName} />
                </Tabs.Content>
                <Tabs.Content value="batches" className="min-w-0 space-y-6 pt-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)] lg:gap-5">
                        <section aria-labelledby="warehouse-batches-heading" className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card">
                            <div className="border-b border-border px-4 py-4 sm:px-5">
                                <h2 id="warehouse-batches-heading" className="text-base font-semibold">Đợt bàn giao</h2>
                                <p className="mt-1 text-sm text-muted-foreground">Mở đợt để kiểm món và bàn giao cho TNV.</p>
                            </div>
                            <div className="p-3 sm:p-4">
                                <LeadBatchList teamId={teamId} onOpen={selectBatch} />
                            </div>
                        </section>
                        <section aria-labelledby="warehouse-stock-heading" className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card">
                            <div className="border-b border-border px-4 py-4 sm:px-5">
                                <h2 id="warehouse-stock-heading" className="text-base font-semibold">Tồn kho đội</h2>
                            </div>
                            {stock.isPending && <div className="p-3"><WarehouseMessage busy>Đang tải tồn kho đội…</WarehouseMessage></div>}
                            {stock.isError && <div className="p-3"><WarehouseMessage onRetry={() => void stock.refetch()}>Chưa tải được tồn kho đội.</WarehouseMessage></div>}
                            {stock.data && <TeamStockOverview lines={stock.data.data} onOpenRecovery={openRecovery} />}
                        </section>
                    </div>
                    {stock.data && (
                        <section aria-labelledby="stock-table-heading" className="min-w-0 space-y-3 border-t border-border pt-5">
                            <h2 id="stock-table-heading" className="text-base font-semibold">Tồn theo món</h2>
                            <TeamStockTable lines={stock.data.data} onOpen={selectStock} />
                        </section>
                    )}
                </Tabs.Content>
                <Tabs.Content value="tracking" className="min-w-0 space-y-4 pt-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                    <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
                        <div className="min-w-0">
                            <h2 className="text-base font-semibold">{scope === "recovery" ? "Thu hồi hàng" : "Theo dõi giao hàng"}</h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                {scope === "recovery" ? "Kiểm tra và ghi nhận hàng nhận lại từ TNV." : "Xem ai đang giữ hàng và tiến độ giao của từng đơn."}
                            </p>
                        </div>
                        <label className="grid min-w-0 gap-1 text-sm font-medium sm:w-48">
                            Phạm vi xử lý
                            <select className={warehouseField} value={scope} onChange={event => setScope(event.target.value)}>
                                <option value="all">Tất cả đơn</option>
                                <option value="recovery">Chờ thu hồi</option>
                            </select>
                        </label>
                    </div>
                    <LeadOrdersQueue key={scope} teamId={teamId} recovery={scope === "recovery"} onOpen={selectOrder} onAction={selectAction} />
                </Tabs.Content>
            </Tabs.Root>
            {batch && <WarehouseBatchDetails key={batch.id} batch={batch} teamId={teamId} returnFocus={openDetail.returnFocus} onClose={() => setBatch(null)} onOpenOrder={selectOrder} onAction={selectAction} />}
            {stockLine && <StockOrdersDetails key={stockLine.variantId} line={stockLine} teamId={teamId} returnFocus={openDetail.returnFocus} onClose={() => setVariantId(null)} onOpenOrder={selectOrder} onAction={selectAction} />}
            {order && <LeadOrderDetails order={order} teamId={teamId} returnFocus={openOrder.returnFocus} onClose={() => setOrder(null)} onAction={selectAction} />}
            {active && <WarehouseLeadActions
                active={active}
                teamId={teamId}
                returnFocus={openAction.returnFocus}
                onClose={() => setActive(null)}
                onSuccess={result => { setActive(null); setOrder(null); setMessage(result); }}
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

    return (
        <>
            <div className={cn("grid min-w-0 gap-2 sm:grid-cols-2", recovery ? "xl:grid-cols-[minmax(0,1fr)_minmax(0,13rem)_minmax(0,14rem)]" : "xl:grid-cols-[minmax(0,1fr)_minmax(0,13rem)_minmax(0,13rem)_minmax(0,14rem)]")}>
                <WarehouseSearch value={query} onChange={value => { setQuery(value); setPage(1); }} />
                <label className="min-w-0">
                    <span className="sr-only">Lọc theo TNV</span>
                    <select className={warehouseField} value={volunteerId} onChange={event => { setVolunteer(event.target.value); setPage(1); }}>
                        <option value="">Tất cả TNV</option>
                        {members.data?.data.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
                    </select>
                </label>
                {!recovery && (
                    <label className="min-w-0">
                        <span className="sr-only">Lọc theo bàn giao hàng</span>
                        <select className={warehouseField} value={phase} onChange={event => { setPhase(event.target.value); setPage(1); }}>
                            <option value="">Tất cả bàn giao</option>
                            {leadPhases.map(value => <option key={value.id} value={value.id}>{value.title}</option>)}
                        </select>
                    </label>
                )}
                <label className="min-w-0">
                    <span className="sr-only">Phương thức thanh toán</span>
                    <select className={warehouseField} value={paymentMethod} onChange={event => { setPaymentMethod(event.target.value); setPage(1); }}>
                        <option value="">Tất cả phương thức</option>
                        <option value="CASH">Thanh toán khi nhận hàng</option>
                        <option value="TRANSFER">Chuyển khoản</option>
                    </select>
                </label>
            </div>
            <OrderListSummary data={orders.data} loading={orders.isPending} refreshing={orders.isFetching} error={orders.isError} />
            {members.isError && <WarehouseMessage onRetry={() => void members.refetch()}>Chưa tải được bộ lọc TNV.</WarehouseMessage>}
            {orders.isPending && <WarehouseMessage busy>Đang tải danh sách đơn…</WarehouseMessage>}
            {orders.isError && <WarehouseMessage onRetry={() => void orders.refetch()}>Chưa tải được danh sách đơn.</WarehouseMessage>}
            {orders.isSuccess && !orders.data.data.length && <WarehouseMessage>{recovery ? "Không có đơn phù hợp cần thu hồi." : "Không có đơn phù hợp."}</WarehouseMessage>}
            {!!orders.data?.data.length && <LeadOrderRows orders={orders.data.data} onOpen={onOpen} onAction={onAction} />}
            {orders.data && <WarehousePager page={page} total={orders.data.total} limit={ordersPageSize} onChange={setPage} />}
        </>
    );
}
