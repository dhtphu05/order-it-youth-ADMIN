"use client";

import { ClipboardCheck, ListChecks, Package, Undo2, UsersRound } from "lucide-react";
import { useDeferredValue, useState, type KeyboardEvent } from "react";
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
    { id: "preparation", title: "Chuẩn bị đặt đồ", icon: ListChecks },
    { id: "batches", title: "Đợt hàng", icon: ClipboardCheck },
    { id: "volunteers", title: "TNV", icon: UsersRound },
    { id: "recovery", title: "Thu hồi", icon: Undo2 },
] as const;

type Tab = typeof tabs[number]["id"];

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
    const [tab, setTab] = useState<Tab>("batches");
    const [batch, setBatch] = useState<WarehouseBatchSummary | null>(null);
    const [variantId, setVariantId] = useState<string | null>(null);
    const [order, setOrder] = useState<WarehouseOrder | null>(null);
    const [active, setActive] = useState<LeadAction | null>(null);
    const [message, setMessage] = useState("");
    const openDetail = useWarehouseTrigger();
    const openOrder = useWarehouseTrigger();
    const openAction = useWarehouseTrigger();
    const stock = useTeamWarehouseQuery<{ data: WarehouseStockLine[] }>("stock", { teamId }, tab !== "preparation");
    const stockLine = stock.data?.data.find(line => line.variantId === variantId);

    const selectOrder = (value: WarehouseOrder) => { openOrder.remember(); setOrder(value); };
    const selectAction = (value: LeadAction) => { openAction.remember(); setActive(value); };
    const selectBatch = (value: WarehouseBatchSummary) => { openDetail.remember(); setBatch(value); };
    const selectStock = (value: WarehouseStockLine) => { openDetail.remember(); setVariantId(value.variantId); };

    function navigateTabs(event: KeyboardEvent<HTMLButtonElement>, index: number) {
        if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
        setTab(tabs[next].id);
        document.getElementById(`warehouse-tab-${tabs[next].id}`)?.focus();
    }

    return (
        <div className="space-y-4">
            {tab !== "preparation" && stock.isPending && <WarehouseMessage busy>Đang tải số hàng đội đang giữ…</WarehouseMessage>}
            {tab !== "preparation" && stock.isError && <WarehouseMessage onRetry={() => void stock.refetch()}>Chưa tải được tồn kho đội.</WarehouseMessage>}
            {tab !== "preparation" && stock.data && <TeamStockOverview lines={stock.data.data} onOpenRecovery={() => {
                setTab("recovery");
                document.getElementById("warehouse-tab-recovery")?.focus();
            }} />}
            <div role="tablist" aria-label="Kho đội" className="grid grid-cols-2 gap-1 rounded-2xl bg-muted/45 p-1 sm:grid-cols-4">
                {tabs.map(({ id, title, icon: Icon }, index) => (
                    <button
                        key={id}
                        id={`warehouse-tab-${id}`}
                        type="button"
                        role="tab"
                        aria-selected={tab === id}
                        aria-controls={`warehouse-panel-${id}`}
                        tabIndex={tab === id ? 0 : -1}
                        onClick={() => setTab(id)}
                        onKeyDown={event => navigateTabs(event, index)}
                        className={cn("flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl px-1.5 text-center text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring sm:px-3 sm:text-sm", tab === id ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:bg-card/80")}
                    >
                        <Icon className="size-4 shrink-0" aria-hidden="true" />{title}
                    </button>
                ))}
            </div>
            <p role="status" aria-live="polite" className={cn("text-sm font-medium text-emerald-800", !message && "sr-only")}>{message}</p>
            <section id={`warehouse-panel-${tab}`} aria-labelledby={`warehouse-tab-${tab}`} role="tabpanel" tabIndex={0} className="min-w-0 space-y-4">
                {tab === "preparation" ? <OrderPreparation key={teamId} teamId={teamId} teamName={teamName} /> : tab === "batches" ? (
                    <>
                        <LeadBatchList teamId={teamId} onOpen={selectBatch} />
                        {stock.data && (
                            <section aria-labelledby="stock-table-heading" className="space-y-2 pt-2">
                                <h2 id="stock-table-heading" className="font-semibold">Tồn theo món</h2>
                                <TeamStockTable lines={stock.data.data} onOpen={selectStock} />
                            </section>
                        )}
                    </>
                ) : <LeadOrdersQueue key={tab} teamId={teamId} recovery={tab === "recovery"} onOpen={selectOrder} onAction={selectAction} />}
            </section>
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
