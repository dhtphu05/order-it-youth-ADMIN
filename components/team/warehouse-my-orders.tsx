"use client";

import { ChevronDown, ChevronRight, CircleAlert, CreditCard, Ellipsis, SlidersHorizontal } from "lucide-react";
import { isAxiosError } from "axios";
import { useDeferredValue, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup,
    DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StatusBadge } from "@/components/ui/status-badge";
import { toast } from "@/components/ui/use-toast";
import { OrderPaymentQr } from "@/components/orders/order-payment-qr";
import { OrderPaymentMethodControl } from "@/components/orders/order-payment-method-control";
import { OrderPaymentMethodBadge } from "@/components/orders/cash-order-badge";
import { getOrderWarehouseLabel, OrderDeliveryBadge, OrderWarehouseBadge } from "@/components/orders/order-delivery-badge";
import { WarehouseDeliveryHistory } from "@/components/orders/warehouse-delivery-history";
import { OrderListSummary } from "@/components/orders/order-list-summary";
import { CASH_ORDER_REMINDER, shouldShowCashReminder } from "@/src/lib/order-payment-copy";
import { cn } from "@/lib/utils";
import type { WarehouseOrder, WarehousePage } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { formatCurrency } from "@/src/lib/utils/team-operations";
import { useSelectedWarehouseTeam, useTeamWarehouseQuery, useWarehouseTeamAction } from "./warehouse-data";
import { useVolunteerHoldings, VolunteerHoldingsPanel } from "./warehouse-volunteer-holdings";
import {
    useCheckWarehousePage, useWarehouseTrigger, WarehouseDialog, warehouseErrorMessage,
    warehouseField, WarehouseItemList, WarehouseMessage, warehousePanel, WarehousePager,
    WarehousePayment, WarehouseSearch, WarehouseTeamPicker,
} from "./warehouse-shared";

type Focus = "DELIVERY" | "PAYMENT" | "COMPLETED" | "ALL";
type OrderAction = { order: WarehouseOrder; kind: "detail" | "deliver" | "pay" | "fail" | "retry" };
type OpenOrderAction = (kind: OrderAction["kind"], control: HTMLButtonElement | null) => void;
type StockShortage = { variantId: string; name: string; missing: number };

const filters: { id: Focus; name: string }[] = [
    { id: "ALL", name: "Tất cả" },
    { id: "DELIVERY", name: "Cần giao" },
    { id: "PAYMENT", name: "Chờ thanh toán" },
    { id: "COMPLETED", name: "Đã hoàn tất" },
];
const paymentOptions = [
    { value: "", label: "Tất cả phương thức" },
    { value: "CASH", label: "Thanh toán khi nhận hàng" },
    { value: "TRANSFER", label: "Chuyển khoản" },
];
const pageSize = 16;
const orderGrid = "lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,.92fr)_minmax(5.75rem,.57fr)_16.5rem] lg:items-center lg:gap-x-4 lg:px-5 xl:gap-x-6";
const pooledDeliveryLabel = "Đã tính vào số dư hàng";

function deliveryStatusOf(order: WarehouseOrder) {
    if (order.deliveryStatus) return order.deliveryStatus;
    if (order.phase === "DELIVERED" || order.phase === "CANCELLED") return order.phase;
    if (order.canRecordDeliveryBeforeHandover) return "WAITING_HANDOVER";
    return order.canDeliver ? "READY" : "WAITING_HANDOVER";
}

function isDeliveredAwaitingHandover(order: WarehouseOrder) {
    return deliveryStatusOf(order) === "DELIVERED" && order.deliveryHandoverPending;
}

function orderStockShortages(order: WarehouseOrder, balances?: ReadonlyMap<string, number>): StockShortage[] | undefined {
    // Older item and combo snapshots can have fallback keys instead of variant IDs.
    if (!balances || !(order.canDeliver || order.canRecordDeliveryBeforeHandover) ||
        !order.items.length || order.items.some(item => !item.variantId || item.variantId.includes(":"))) return;

    return order.items.flatMap(({ variantId, name, quantity }) => {
        const available = Math.max(0, balances.get(variantId) ?? 0);
        return available < quantity ? [{ variantId, name, missing: quantity - available }] : [];
    });
}

function StockShortages({ items }: { items: StockShortage[] }) {
    return (
        <ul aria-label="Món còn thiếu theo số dư" className="space-y-1 text-sm text-amber-900 dark:text-amber-300">
            {items.map(({ variantId, name, missing }) => <li key={variantId}>{name} · thiếu {missing}</li>)}
        </ul>
    );
}

function OrderFact({ label, children, compact }: { label: string; children: ReactNode; compact?: boolean }) {
    return (
        <dl className="min-w-0 space-y-1.5">
            <dt className={compact ? "sr-only" : "text-xs font-medium text-muted-foreground"}>{label}</dt>
            <dd className="min-w-0">{children}</dd>
        </dl>
    );
}

function OrderDelivery({ order, shortages }: { order: WarehouseOrder; shortages?: StockShortage[] }) {
    const status = deliveryStatusOf(order);
    const missing = shortages?.reduce((total, item) => total + item.missing, 0) ?? 0;
    const inventoryBadge = missing > 0
        ? <StatusBadge status="PENDING" label={`Thiếu ${missing} món`} />
        : shortages && order.canRecordDeliveryBeforeHandover
            ? <StatusBadge status="IN_STOCK" label="Đủ món đang giữ" />
            : null;
    const unknownStock = status === "READY" && shortages === undefined;
    const earlyDelivery = status === "WAITING_HANDOVER" && order.canRecordDeliveryBeforeHandover;
    return (
        <div className="space-y-1.5">
            {(!inventoryBadge || status === "IN_TRANSIT") && (
                unknownStock ? <StatusBadge label="Chưa đối chiếu được hàng" />
                    : earlyDelivery ? <StatusBadge label="Có thể ghi nhận giao" /> : <OrderDeliveryBadge status={status} />
            )}
            {inventoryBadge}
            {status === "FAILED" && (
                <div className="space-y-0.5 text-xs text-muted-foreground">
                    {order.deliveryFailedReason && <p className="break-words">{order.deliveryFailedReason}</p>}
                    <p>{order.deliveryAttempts ?? 0} lần giao thất bại</p>
                </div>
            )}
        </div>
    );
}

export function TeamMyWarehouseOrders({ initialSearch = "", initialTeamId = "" }: { initialSearch?: string; initialTeamId?: string } = {}) {
    const { access, teams, selected, setTeamId } = useSelectedWarehouseTeam(false, initialTeamId);

    return (
        <div className="min-w-0 space-y-4 sm:space-y-5">
            <header className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Đơn của tôi</h1>
                {selected && <WarehouseTeamPicker teams={teams} value={selected.id} onChange={setTeamId} />}
            </header>
            {access.isPending && <WarehouseMessage busy>Đang tải đội bán hàng…</WarehouseMessage>}
            {access.isError && <WarehouseMessage onRetry={() => void access.refetch()}>Chưa tải được quyền truy cập.</WarehouseMessage>}
            {access.isSuccess && !selected && <WarehouseMessage>Bạn chưa tham gia đội bán hàng nào.</WarehouseMessage>}
            {selected && (
                <>
                    <VolunteerHoldingsPanel key={selected.id} teamId={selected.id} />
                    <TeamMyOrderList key={`${selected.id}:${initialSearch}`} teamId={selected.id} initialSearch={initialSearch} />
                </>
            )}
        </div>
    );
}

function TeamMyOrderList({ teamId, initialSearch }: { teamId: string; initialSearch: string }) {
    const [focus, setFocus] = useState<Focus>("ALL");
    const [page, setPage] = useState(1);
    const [query, setQuery] = useState(initialSearch);
    const [paymentMethod, setPaymentMethod] = useState("");
    const [active, setActive] = useState<OrderAction | null>(null);
    const q = useDeferredValue(query.trim());
    const paymentFilterLabel = paymentOptions.find(option => option.value === paymentMethod)?.label;
    const trigger = useWarehouseTrigger();
    const orders = useTeamWarehouseQuery<WarehousePage<WarehouseOrder>>("mine", { teamId, page, limit: pageSize, focus, q: q || undefined, paymentMethod: paymentMethod || undefined }, true);
    const holdings = useVolunteerHoldings(teamId);
    const balances = holdings.data && new Map(holdings.data.items.flatMap(item => item.variantId ? [[item.variantId, item.balance] as const] : []));
    useCheckWarehousePage(page, orders.data?.total, pageSize, setPage);

    const open = (order: WarehouseOrder, kind: OrderAction["kind"], control: HTMLButtonElement | null) => {
        trigger.returnFocus.current = control;
        setActive({ order, kind });
    };

    return (
        <section aria-label="Danh sách đơn của tôi" className="space-y-4">
            <div className="flex min-w-0 flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                <div role="group" aria-label="Lọc đơn của tôi" className="grid min-w-0 grid-cols-4 rounded-xl border border-border bg-card p-0.5 lg:flex">
                    {filters.map(filter => (
                        <Button
                            key={filter.id}
                            type="button"
                            variant={focus === filter.id ? "secondary" : "ghost"}
                            aria-pressed={focus === filter.id}
                            size="sm"
                            className="h-auto min-h-11 min-w-0 rounded-[0.625rem] px-1.5 text-center text-xs leading-tight whitespace-normal sm:px-4 sm:text-sm"
                            onClick={() => { setFocus(filter.id); setPage(1); }}
                        >
                            {filter.name}
                        </Button>
                    ))}
                </div>
                <div className="-order-1 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 lg:order-none lg:w-full lg:max-w-lg lg:grid-cols-[auto_minmax(0,1fr)]">
                    <div className="min-w-0 lg:col-start-2 lg:row-start-1">
                        <WarehouseSearch placeholder="Tìm mã đơn, tên khách" value={query} onChange={value => { setQuery(value); setPage(1); }} />
                    </div>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                type="button"
                                variant={paymentMethod ? "secondary" : "outline"}
                                className="border border-border shadow-none lg:col-start-1 lg:row-start-1"
                                aria-label="Lọc phương thức thanh toán"
                                aria-description={paymentFilterLabel}
                            >
                                <SlidersHorizontal className="lg:hidden" aria-hidden="true" />
                                <span className="lg:hidden">Lọc</span>
                                {paymentMethod && <span className="size-1.5 rounded-full bg-current lg:hidden" aria-hidden="true" />}
                                <span className="hidden lg:inline">{paymentMethod ? paymentFilterLabel : "Phương thức"}</span>
                                <ChevronDown className="hidden lg:block" aria-hidden="true" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="rounded-xl">
                            <DropdownMenuRadioGroup value={paymentMethod} onValueChange={value => { setPaymentMethod(value); setPage(1); }}>
                                {paymentOptions.map(option => (
                                    <DropdownMenuRadioItem key={option.value} value={option.value} className="min-h-11 rounded-lg">
                                        {option.label}
                                    </DropdownMenuRadioItem>
                                ))}
                            </DropdownMenuRadioGroup>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>
            {focus === "DELIVERY" && (
                <p className="text-sm text-muted-foreground">Bạn có thể giao các đơn được phân công theo thứ tự thuận tiện. Đơn giao thất bại vẫn ở đây để hẹn giao lại.</p>
            )}
            <OrderListSummary variant="compact" data={orders.data} loading={orders.isPending} refreshing={orders.isFetching} error={orders.isError} />
            {orders.isPending && <WarehouseMessage busy>Đang tải đơn hàng…</WarehouseMessage>}
            {orders.isError && <WarehouseMessage onRetry={() => void orders.refetch()}>Chưa tải được danh sách đơn.</WarehouseMessage>}
            {orders.isSuccess && !orders.data.data.length && <WarehouseMessage>Không có đơn phù hợp.</WarehouseMessage>}
            {!!orders.data?.data.length && (
                <div className="min-w-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-border lg:bg-card">
                    <div className={cn("hidden border-b border-border bg-muted/55 py-3 text-xs font-semibold text-muted-foreground", orderGrid)} aria-hidden="true">
                        <span>Đơn hàng</span>
                        <span>Giao khách</span>
                        <span>Thanh toán</span>
                        <span className="text-right">Tổng tiền</span>
                        <span className="text-right">Thao tác</span>
                    </div>
                    <ul className="grid min-w-0 gap-3 lg:gap-0">
                        {orders.data.data.map(order => (
                            <MyOrderRow key={order.id} order={order} shortages={orderStockShortages(order, balances)} onOpen={(kind, control) => open(order, kind, control)} />
                        ))}
                    </ul>
                </div>
            )}
            {orders.data && <WarehousePager numbered page={page} total={orders.data.total} limit={pageSize} onChange={setPage} />}
            {active && <MyOrderAction
                active={active}
                shortages={orderStockShortages(active.order, balances)}
                teamId={teamId}
                returnFocus={trigger.returnFocus}
                refetchOrderList={() => orders.refetch()}
                onClose={() => setActive(null)}
                onSuccess={title => {
                    setActive(null);
                    toast({ variant: "success", title, description: `Đơn ${active.order.code}` });
                }}
            />}
        </section>
    );
}

function MyOrderRow({ order, shortages, onOpen }: { order: WarehouseOrder; shortages?: StockShortage[]; onOpen: OpenOrderAction }) {
    const handoff = isDeliveredAwaitingHandover(order) ? pooledDeliveryLabel : getOrderWarehouseLabel(order.phase);

    return (
        <li
            data-payment-method={order.paymentMethod}
            className={cn(
                warehousePanel,
                "cash-order-row grid grid-cols-2 items-start gap-x-3 gap-y-2 p-3 lg:min-h-20 lg:rounded-none lg:border-x-0 lg:border-t-0 lg:py-2.5 lg:last:border-b-0 lg:hover:bg-muted/25",
                "[grid-template-areas:'identity_total'_'delivery_payment'_'actions_actions'] lg:[grid-template-areas:'identity_delivery_payment_total_actions']",
                orderGrid,
            )}
        >
            <div className="min-w-0 [grid-area:identity]">
                <p className="line-clamp-2 font-semibold leading-snug break-words" title={order.customerName}>{order.customerName}</p>
                <button
                    type="button"
                    className="-mb-2 inline-flex min-h-11 max-w-full items-center gap-1 rounded-md text-left text-xs font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm"
                    aria-label={`Xem chi tiết đơn ${order.code}`}
                    onClick={event => onOpen("detail", event.currentTarget)}
                >
                    <span className="min-w-0 truncate">{order.code}</span>
                    <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="shrink-0">Chi tiết</span>
                </button>
            </div>
            <div className="min-w-0 [grid-area:delivery]">
                <OrderFact label="Giao khách" compact>
                    <div className="space-y-1">
                        <OrderDelivery order={order} shortages={shortages} />
                        {handoff && order.phase !== "CANCELLED" && (
                            <p className="text-xs leading-5 text-muted-foreground">{handoff}</p>
                        )}
                    </div>
                </OrderFact>
            </div>
            <div className="min-w-0 [grid-area:payment]">
                <OrderFact label="Thanh toán" compact>
                    <div className="space-y-1">
                        <WarehousePayment order={{ paymentStatus: order.paymentStatus, paymentMethod: null, paymentSource: null }} />
                        {order.paymentMethod === "CASH" ? (
                            <p className="text-xs font-medium leading-5 text-primary"><span aria-hidden="true">Khi nhận hàng</span><span className="sr-only">Thanh toán khi nhận hàng</span></p>
                        ) : <OrderPaymentMethodBadge method={order.paymentMethod} />}
                    </div>
                </OrderFact>
            </div>
            <p className="text-right text-sm font-bold tabular-nums break-words [grid-area:total] sm:text-base">
                <span className="sr-only">Tổng tiền </span>{formatCurrency(order.amountVnd ?? undefined)}
            </p>
            <MyOrderRowActions order={order} onOpen={onOpen} />
        </li>
    );
}

const primaryOrderActions = {
    deliver: { label: "Xác nhận giao", accessibleLabel: "Xác nhận giao đơn" },
    retry: { label: "Giao lại", accessibleLabel: "Giao lại" },
    pay: { label: "Xác nhận tiền", accessibleLabel: "Xác nhận tiền đơn" },
};

function MyOrderRowActions({ order, onOpen }: { order: WarehouseOrder; onOpen: OpenOrderAction }) {
    const status = deliveryStatusOf(order);
    const readyToDeliver = order.canDeliver && (status === "READY" || status === "IN_TRANSIT");
    const canDeliver = readyToDeliver || order.canRecordDeliveryBeforeHandover;
    const canReport = order.canReportDeliveryFailure && canDeliver;
    const canRetry = order.canRetryDelivery && status === "FAILED";
    const primary = canDeliver ? "deliver" : canRetry ? "retry" : order.canConfirmPayment ? "pay" : null;
    const canPayFromMenu = order.canConfirmPayment && primary !== "pay";
    const moreButton = useRef<HTMLButtonElement>(null);
    const openingDialog = useRef(false);

    function selectAction(kind: OrderAction["kind"]) {
        openingDialog.current = true;
        onOpen(kind, moreButton.current);
    }

    return (
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 border-t border-border/70 pt-2.5 [grid-area:actions] sm:gap-2 lg:flex-nowrap lg:border-0 lg:pt-0">
            {primary && (
                <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="mr-auto text-xs min-[360px]:text-sm lg:mr-0 lg:text-xs xl:text-sm"
                    aria-label={`${primaryOrderActions[primary].accessibleLabel} ${order.code}`}
                    onClick={event => onOpen(primary, event.currentTarget)}
                >
                    {primaryOrderActions[primary].label}
                </Button>
            )}
            <OrderPaymentQr
                compact
                showLabel
                buttonVariant={order.paymentStatus === "PENDING" && order.phase !== "CANCELLED" ? "secondary" : "outline"}
                code={order.code}
                method={order.paymentMethod}
                paymentStatus={order.paymentStatus}
                orderStatus={order.phase === "CANCELLED" ? "CANCELLED" : undefined}
                className="border border-border shadow-none lg:text-xs xl:text-sm"
            />
            <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                    <Button
                        ref={moreButton}
                        type="button"
                        size="icon"
                        variant="outline"
                        className="border border-border shadow-none"
                        aria-label={`Thao tác khác cho đơn ${order.code}`}
                    >
                        <Ellipsis className="size-5" aria-hidden="true" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                    align="end"
                    className="min-w-48 rounded-xl"
                    onCloseAutoFocus={event => {
                        if (openingDialog.current) event.preventDefault();
                        openingDialog.current = false;
                    }}
                >
                    {canPayFromMenu && <DropdownMenuItem className="min-h-11 rounded-lg" onSelect={() => selectAction("pay")}><CreditCard aria-hidden="true" />Xác nhận thanh toán</DropdownMenuItem>}
                    {canReport && <DropdownMenuItem variant="destructive" className="min-h-11 rounded-lg" onSelect={() => selectAction("fail")}><CircleAlert aria-hidden="true" />Báo giao thất bại</DropdownMenuItem>}
                    {(canPayFromMenu || canReport) && <DropdownMenuSeparator />}
                    <DropdownMenuItem className="min-h-11 rounded-lg" onSelect={() => selectAction("detail")}><ChevronRight aria-hidden="true" />Xem chi tiết</DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}

const actionText = {
    deliver: { title: "Xác nhận đã giao khách", submit: "Xác nhận đã giao", success: "Đã giao khách thành công" },
    pay: { title: "Xác nhận thanh toán", submit: "Xác nhận đã thanh toán", success: "Đã xác nhận thanh toán" },
    fail: { title: "Báo giao thất bại", submit: "Xác nhận giao thất bại", success: "Đã ghi nhận giao thất bại" },
    retry: { title: "Giao lại", submit: "Xác nhận giao lại", success: "Đơn đã sẵn sàng giao lại" },
};

function MyOrderAction({ active, shortages, teamId, returnFocus, refetchOrderList, onClose, onSuccess }: {
    active: OrderAction;
    shortages?: StockShortage[];
    teamId: string;
    returnFocus: ReturnType<typeof useWarehouseTrigger>["returnFocus"];
    refetchOrderList: () => Promise<unknown>;
    onClose: () => void;
    onSuccess: (title: string) => void;
}) {
    const { order, kind } = active;
    const [method, setMethod] = useState<"CASH" | "MANUAL_TRANSFER">("MANUAL_TRANSFER");
    const [reference, setReference] = useState("");
    const [note, setNote] = useState("");
    const [reason, setReason] = useState("");
    const [stale, setStale] = useState(false);
    const [editingPreference, setEditingPreference] = useState(false);
    const [preference, setPreference] = useState(order.paymentMethod);
    const writing = useRef(false);
    const deliveryConfirm = useRef<HTMLButtonElement>(null);
    const mutation = useWarehouseTeamAction();
    const paying = kind === "pay";
    const recordingBeforeHandover = kind === "deliver" && order.canRecordDeliveryBeforeHandover;
    const isUnpaid = order.paymentStatus === "PENDING";
    const transferPending = isUnpaid && (preference === "VIETQR" || preference === "MANUAL_TRANSFER");
    useEffect(() => {
        if (kind === "deliver" && preference === "CASH" && order.paymentMethod !== "CASH") deliveryConfirm.current?.focus();
    }, [kind, preference, order.paymentMethod]);

    if (kind === "detail") {
        return (
            <WarehouseDialog title={order.code} description={order.customerName} onClose={onClose} returnFocus={returnFocus}>
                <div className="grid min-w-0 grid-cols-2 gap-3 rounded-xl bg-muted/40 p-3">
                    <OrderFact label="Bàn giao hàng">
                        {isDeliveredAwaitingHandover(order)
                            ? <StatusBadge status="SUCCESS" label={pooledDeliveryLabel} />
                            : <OrderWarehouseBadge phase={order.phase} />}
                    </OrderFact>
                    <OrderFact label="Giao khách"><OrderDelivery order={order} shortages={shortages} /></OrderFact>
                    <OrderFact label="Phương thức thanh toán"><OrderPaymentMethodBadge method={order.paymentMethod} /></OrderFact>
                    <OrderFact label="Trạng thái thanh toán"><WarehousePayment order={{ ...order, paymentMethod: null }} /></OrderFact>
                </div>
                {!!shortages?.length && <StockShortages items={shortages} />}
                {shortages === undefined && deliveryStatusOf(order) === "WAITING_HANDOVER" && (
                    <p className="rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-950">
                        {order.canRecordDeliveryBeforeHandover
                            ? "Chưa có xác nhận bàn giao. Chỉ ghi nhận giao xong khi khách đã nhận đủ hàng."
                            : "Nhận đủ hàng từ trưởng nhóm trước khi giao cho khách."}
                    </p>
                )}
                <WarehouseItemList items={order.items} />
                {(order.batchId || !!order.deliveryAttempts) && <WarehouseDeliveryHistory orderId={order.id} teamId={teamId} />}
                {shouldShowCashReminder(order.paymentMethod, order.paymentStatus, order.phase) && <p className="rounded-2xl bg-amber-50 p-3 text-sm leading-6 text-amber-950">{CASH_ORDER_REMINDER}</p>}
                <OrderPaymentMethodControl code={order.code} method={order.paymentMethod} paymentStatus={order.paymentStatus} orderStatus={order.phase === "CANCELLED" ? "CANCELLED" : undefined} />
                <OrderPaymentQr code={order.code} method={order.paymentMethod} paymentStatus={order.paymentStatus} orderStatus={order.phase === "CANCELLED" ? "CANCELLED" : undefined} />
            </WarehouseDialog>
        );
    }

    const copy = actionText[kind];

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (writing.current || stale || editingPreference || (kind === "fail" && !reason.trim())) return;
        writing.current = true;
        const transactionId = reference.trim();
        try {
            if (paying) {
                await mutation.mutateAsync({
                    path: `/api/team/orders/${encodeURIComponent(order.code)}/confirm-payment`,
                    data: {
                        method,
                        ...(method === "MANUAL_TRANSFER" && transactionId ? { transactionId } : {}),
                        ...(note.trim() ? { note: note.trim() } : {}),
                    },
                });
            } else {
                const action = kind === "fail" ? "delivery-failed" : kind === "retry" ? "retry-delivery" : "delivered";
                const data = {
                    expectedDeliveryAttempts: order.deliveryAttempts ?? 0,
                    ...(kind === "fail" && { reason: reason.trim() }),
                    ...(recordingBeforeHandover && { allowUnrecordedHandover: true }),
                };
                await mutation.mutateAsync({ path: `orders/${encodeURIComponent(order.id)}/${action}`, teamId, data });
            }
            onSuccess(copy.success);
        } catch (error) {
            if (!paying && isAxiosError(error) && error.response?.status === 409) {
                setStale(true);
                await refetchOrderList();
            }
        } finally {
            writing.current = false;
        }
    }

    return (
        <WarehouseDialog
            confirmation
            title={copy.title}
            description={`${order.code} · ${order.customerName}`}
            onClose={onClose}
            returnFocus={returnFocus}
            busy={mutation.isPending || editingPreference}
        >
            <form onSubmit={submit} aria-busy={mutation.isPending} className="min-w-0 space-y-4">
                {paying ? (
                    <>
                        <div className="rounded-xl border border-border bg-muted/45 px-3 py-2.5 text-sm">
                            <p className="font-medium">{typeof order.amountVnd === "number" ? `Tổng đơn ${formatCurrency(order.amountVnd)}` : "Xác nhận đã nhận đủ tiền của đơn."}</p>
                            <p className="mt-1 text-muted-foreground">Xác nhận này được ghi vào doanh thu của đội.</p>
                        </div>
                        <label className="grid gap-1 text-sm font-medium">
                            Hình thức thanh toán
                            <select className={warehouseField} value={method} disabled={mutation.isPending} onChange={event => setMethod(event.target.value === "CASH" ? "CASH" : "MANUAL_TRANSFER")}>
                                <option value="MANUAL_TRANSFER">Chuyển khoản</option>
                                <option value="CASH">Tiền mặt</option>
                            </select>
                        </label>
                        {method === "CASH" && <p className="rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-950">{CASH_ORDER_REMINDER}</p>}
                        {method === "MANUAL_TRANSFER" && (
                            <label className="grid gap-1 text-sm font-medium">
                                Mã giao dịch (nếu có)
                                <input className={warehouseField} value={reference} disabled={mutation.isPending} maxLength={160} onChange={event => setReference(event.target.value)} />
                            </label>
                        )}
                        <label className="grid gap-1 text-sm font-medium">
                            Ghi chú (nếu có)
                            <textarea className={warehouseField} rows={2} value={note} disabled={mutation.isPending} maxLength={300} onChange={event => setNote(event.target.value)} />
                        </label>
                    </>
                ) : kind === "fail" ? (
                    <>
                        <p className="rounded-xl bg-muted/45 p-3 text-sm">Đơn sẽ hiển thị Giao thất bại và vẫn nằm trong Cần giao để bạn hẹn lại với khách.</p>
                        <label className="grid gap-1.5 text-sm font-medium">
                            Lý do giao thất bại
                            <textarea autoFocus className={warehouseField} rows={3} value={reason} maxLength={500} required disabled={mutation.isPending} onChange={event => setReason(event.target.value)} />
                        </label>
                    </>
                ) : kind === "retry" ? (
                    <p className="rounded-xl bg-muted/45 p-3 text-sm">Xác nhận bạn đã hẹn lại với khách. Đơn sẽ chuyển sang Sẵn sàng giao.</p>
                ) : (
                    <>
                        <p className="rounded-xl bg-muted/45 p-3 text-sm">
                            {isUnpaid ? "Đơn sẽ chuyển sang Đã giao khách · Chờ thanh toán." : "Xác nhận khách đã nhận đủ hàng của đơn này."}
                        </p>
                        <p className="text-sm text-muted-foreground">Hệ thống sẽ trừ các món của đơn khỏi hàng bạn đang giữ.</p>
                        {(!!shortages?.length || (recordingBeforeHandover && shortages === undefined)) && (
                            <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-950 dark:bg-amber-950/35 dark:text-amber-200">
                                {!!shortages?.length && <StockShortages items={shortages} />}
                                <p>Chỉ xác nhận khi khách đã nhận đủ hàng. Số dư có thể âm và sẽ hiện trong Hàng tôi đang giữ để trưởng nhóm đối soát.</p>
                            </div>
                        )}
                        {transferPending && (
                            <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-950">
                                <p>Đơn chuyển khoản đang chờ thanh toán. Kiểm tra giao dịch hoặc thu tiền khi khách nhận.</p>
                                <OrderPaymentMethodControl
                                    code={order.code}
                                    paymentStatus={order.paymentStatus}
                                    inlineReceipt
                                    onEditingChange={setEditingPreference}
                                    onUpdated={updated => { setPreference(updated); setEditingPreference(false); }}
                                />
                            </div>
                        )}
                    </>
                )}
                {mutation.isError && <p role="alert" className="text-sm text-destructive">{stale ? "Lần giao đã thay đổi. Đóng cửa sổ và kiểm tra lại đơn trước khi tiếp tục." : warehouseErrorMessage(mutation.error)}</p>}
                <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
                    <Button type="button" variant="ghost" className="min-h-11" disabled={mutation.isPending || editingPreference} onClick={onClose}>Quay lại</Button>
                    <Button ref={deliveryConfirm} type="submit" className="min-h-11" disabled={mutation.isPending || stale || editingPreference || (kind === "fail" && !reason.trim())}>
                        {mutation.isPending ? "Đang lưu…" : copy.submit}
                    </Button>
                </div>
            </form>
        </WarehouseDialog>
    );
}
