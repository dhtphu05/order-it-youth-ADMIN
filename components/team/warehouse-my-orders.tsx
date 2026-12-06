"use client";

import { ArrowRight, CircleAlert, CircleCheck, CreditCard, RotateCcw, ShoppingBag } from "lucide-react";
import { isAxiosError } from "axios";
import { useDeferredValue, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { OrderPaymentQr } from "@/components/orders/order-payment-qr";
import { OrderPaymentMethodControl } from "@/components/orders/order-payment-method-control";
import { OrderPaymentMethodBadge } from "@/components/orders/cash-order-badge";
import { OrderDeliveryBadge, OrderWarehouseBadge } from "@/components/orders/order-delivery-badge";
import { WarehouseDeliveryHistory } from "@/components/orders/warehouse-delivery-history";
import { OrderListSummary } from "@/components/orders/order-list-summary";
import { CASH_ORDER_REMINDER, shouldShowCashReminder } from "@/src/lib/order-payment-copy";
import { cn } from "@/lib/utils";
import type { WarehouseOrder, WarehousePage } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { formatCurrency } from "@/src/lib/utils/team-operations";
import { useSelectedWarehouseTeam, useTeamWarehouseQuery, useWarehouseTeamAction } from "./warehouse-data";
import {
    useCheckWarehousePage, useWarehouseTrigger, WarehouseDialog, warehouseErrorMessage,
    warehouseField, WarehouseHeading, WarehouseItemList, WarehouseMessage, warehousePanel, WarehousePager,
    WarehousePayment, WarehouseSearch, WarehouseTeamPicker,
} from "./warehouse-shared";

type Focus = "DELIVERY" | "PAYMENT" | "ALL";
type OrderAction = { order: WarehouseOrder; kind: "detail" | "deliver" | "pay" | "fail" | "retry" };

const filters: { id: Focus; name: string }[] = [
    { id: "ALL", name: "Tất cả" },
    { id: "DELIVERY", name: "Cần giao" },
    { id: "PAYMENT", name: "Chờ thanh toán" },
];
const pageSize = 16;
const orderGrid = "lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,.75fr)_minmax(0,.8fr)_minmax(0,1.15fr)_minmax(0,10rem)] lg:items-center lg:gap-0";

function deliveryStatusOf(order: WarehouseOrder) {
    if (order.deliveryStatus) return order.deliveryStatus;
    if (order.phase === "DELIVERED" || order.phase === "CANCELLED") return order.phase;
    return order.canDeliver ? "READY" : "WAITING_HANDOVER";
}

function OrderFact({ label, children, compact }: { label: string; children: ReactNode; compact?: boolean }) {
    return (
        <dl className="min-w-0 space-y-1.5">
            <dt className={cn("text-xs font-medium text-muted-foreground", compact && "lg:sr-only")}>{label}</dt>
            <dd className="min-w-0">{children}</dd>
        </dl>
    );
}

function OrderDelivery({ order }: { order: WarehouseOrder }) {
    const status = deliveryStatusOf(order);
    return (
        <div className="space-y-1.5">
            <OrderDeliveryBadge status={status} />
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
        <div className="min-w-0 space-y-5">
            <WarehouseHeading
                title="Đơn của tôi"
                description="Theo dõi các đơn bạn bán hoặc nhận giao. Cập nhật việc giao khách và thanh toán ngay trên từng đơn."
                icon={<ShoppingBag />}
            >
                {selected && <WarehouseTeamPicker teams={teams} value={selected.id} onChange={setTeamId} />}
            </WarehouseHeading>
            {access.isPending && <WarehouseMessage busy>Đang tải đội bán hàng…</WarehouseMessage>}
            {access.isError && <WarehouseMessage onRetry={() => void access.refetch()}>Chưa tải được quyền truy cập.</WarehouseMessage>}
            {access.isSuccess && !selected && <WarehouseMessage>Bạn chưa tham gia đội bán hàng nào.</WarehouseMessage>}
            {selected && <TeamMyOrderList key={`${selected.id}:${initialSearch}`} teamId={selected.id} initialSearch={initialSearch} />}
        </div>
    );
}

function TeamMyOrderList({ teamId, initialSearch }: { teamId: string; initialSearch: string }) {
    const [focus, setFocus] = useState<Focus>("ALL");
    const [page, setPage] = useState(1);
    const [query, setQuery] = useState(initialSearch);
    const [paymentMethod, setPaymentMethod] = useState("");
    const [active, setActive] = useState<OrderAction | null>(null);
    const [message, setMessage] = useState("");
    const q = useDeferredValue(query.trim());
    const trigger = useWarehouseTrigger();
    const orders = useTeamWarehouseQuery<WarehousePage<WarehouseOrder>>("mine", { teamId, page, limit: pageSize, focus, q: q || undefined, paymentMethod: paymentMethod || undefined }, true);
    useCheckWarehousePage(page, orders.data?.total, pageSize, setPage);

    const open = (order: WarehouseOrder, kind: OrderAction["kind"]) => {
        trigger.remember();
        setActive({ order, kind });
    };

    return (
        <section aria-label="Danh sách đơn của tôi" className="space-y-4">
            <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div role="group" aria-label="Lọc đơn của tôi" className="flex flex-wrap gap-1.5">
                    {filters.map(filter => (
                        <Button
                            key={filter.id}
                            type="button"
                            variant={focus === filter.id ? "secondary" : "ghost"}
                            aria-pressed={focus === filter.id}
                            size="sm"
                            onClick={() => { setFocus(filter.id); setPage(1); }}
                        >
                            {filter.name}
                        </Button>
                    ))}
                </div>
                <div className="grid min-w-0 gap-2 sm:grid-cols-2 lg:w-full lg:max-w-lg">
                    <label className="min-w-0">
                        <span className="sr-only">Phương thức thanh toán</span>
                        <select className={warehouseField} value={paymentMethod} onChange={event => { setPaymentMethod(event.target.value); setPage(1); }}>
                            <option value="">Tất cả phương thức</option>
                            <option value="CASH">Thanh toán khi nhận hàng</option>
                            <option value="TRANSFER">Chuyển khoản</option>
                        </select>
                    </label>
                    <WarehouseSearch value={query} onChange={value => { setQuery(value); setPage(1); }} />
                </div>
            </div>
            <OrderListSummary data={orders.data} loading={orders.isPending} refreshing={orders.isFetching} error={orders.isError} />
            <p role="status" aria-live="polite" className={cn("text-sm font-medium text-emerald-800", !message && "sr-only")}>{message}</p>
            {orders.isPending && <WarehouseMessage busy>Đang tải đơn hàng…</WarehouseMessage>}
            {orders.isError && <WarehouseMessage onRetry={() => void orders.refetch()}>Chưa tải được danh sách đơn.</WarehouseMessage>}
            {orders.isSuccess && !orders.data.data.length && <WarehouseMessage>Không có đơn phù hợp.</WarehouseMessage>}
            {!!orders.data?.data.length && (
                <div className="min-w-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-border lg:bg-card">
                    <div className={cn("hidden border-b border-border bg-muted/70 text-xs font-semibold text-muted-foreground lg:[&>*]:p-3", orderGrid)} aria-hidden="true">
                        <span>Đơn hàng</span><span>Bàn giao hàng</span><span>Giao khách</span><span>Thanh toán</span><span>Thao tác</span>
                    </div>
                    <ul className="grid min-w-0 gap-2 lg:gap-0 lg:divide-y lg:divide-border">
                        {orders.data.data.map(order => {
                            const deliveryStatus = deliveryStatusOf(order);
                            const canDeliver = Boolean(order.canDeliver && ["READY", "IN_TRANSIT"].includes(deliveryStatus));
                            const canReport = Boolean(order.canReportDeliveryFailure && canDeliver);
                            const canRetry = Boolean(order.canRetryDelivery && deliveryStatus === "FAILED");
                            return (
                                <li
                                    key={order.id}
                                    data-payment-method={order.paymentMethod}
                                    className={cn(warehousePanel, "cash-order-row grid grid-cols-2 gap-3 p-3 lg:rounded-none lg:border-0 lg:p-0 lg:[&>*]:h-full lg:[&>*]:p-3", orderGrid)}
                                >
                                    <div className="col-span-2 flex min-w-0 items-start justify-between gap-2 lg:col-span-1 lg:block">
                                        <div className="min-w-0">
                                            <button className="min-h-11 break-all text-left font-mono text-sm font-bold text-primary hover:underline" onClick={() => open(order, "detail")} aria-label={`Xem đơn ${order.code}`}>{order.code}</button>
                                            <p className="break-words text-sm font-medium">{order.customerName}</p>
                                        </div>
                                        {typeof order.amountVnd === "number" && <p className="pt-3 text-sm font-semibold tabular-nums lg:pt-1">{formatCurrency(order.amountVnd)}</p>}
                                    </div>
                                    <OrderFact label="Bàn giao hàng" compact><OrderWarehouseBadge phase={order.phase} /></OrderFact>
                                    <OrderFact label="Giao khách" compact><OrderDelivery order={order} /></OrderFact>
                                    <div className="col-span-2 grid min-w-0 grid-cols-2 gap-3 lg:col-span-1 lg:flex lg:flex-col lg:gap-2">
                                        <OrderFact label="Phương thức thanh toán"><OrderPaymentMethodBadge method={order.paymentMethod} /></OrderFact>
                                        <OrderFact label="Trạng thái thanh toán"><WarehousePayment order={{ ...order, paymentMethod: null }} /></OrderFact>
                                    </div>
                                    <div className="col-span-2 flex min-w-0 flex-wrap items-center gap-2 lg:col-span-1 lg:flex-col lg:items-start">
                                        <OrderPaymentQr compact code={order.code} method={order.paymentMethod} paymentStatus={order.paymentStatus} orderStatus={order.phase === "CANCELLED" ? "CANCELLED" : undefined} />
                                        {canDeliver && <Button variant="outline" size="sm" className="min-h-11" aria-label={`Đã giao khách ${order.code}`} onClick={() => open(order, "deliver")}><CircleCheck aria-hidden="true" />Đã giao khách</Button>}
                                        {canReport && <Button variant="outline" size="sm" className="min-h-11 max-w-full whitespace-normal text-left" aria-label={`Báo giao thất bại ${order.code}`} onClick={() => open(order, "fail")}><CircleAlert aria-hidden="true" />Báo giao thất bại</Button>}
                                        {canRetry && <Button variant="outline" size="sm" className="min-h-11" aria-label={`Giao lại ${order.code}`} onClick={() => open(order, "retry")}><RotateCcw aria-hidden="true" />Giao lại</Button>}
                                        {order.canConfirmPayment && <Button variant="secondary" size="sm" className="min-h-11 max-w-full whitespace-normal text-left" aria-label={`Xác nhận thanh toán ${order.code}`} onClick={() => open(order, "pay")}><CreditCard aria-hidden="true" />Xác nhận thanh toán</Button>}
                                        {!canDeliver && !canRetry && !order.canConfirmPayment && <Button variant="ghost" size="sm" className="min-h-11" onClick={() => open(order, "detail")}>Xem chi tiết<ArrowRight aria-hidden="true" /></Button>}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}
            {orders.data && <WarehousePager page={page} total={orders.data.total} limit={pageSize} onChange={setPage} />}
            {active && <MyOrderAction
                active={active}
                teamId={teamId}
                returnFocus={trigger.returnFocus}
                refetchOrderList={() => orders.refetch()}
                onClose={() => setActive(null)}
                onSuccess={result => { setActive(null); setMessage(result); }}
            />}
        </section>
    );
}

const actionText = {
    deliver: { title: "Xác nhận đã giao khách", submit: "Xác nhận đã giao" },
    pay: { title: "Xác nhận thanh toán", submit: "Xác nhận đã thanh toán" },
    fail: { title: "Báo giao thất bại", submit: "Xác nhận giao thất bại" },
    retry: { title: "Giao lại", submit: "Xác nhận giao lại" },
};

function MyOrderAction({ active, teamId, returnFocus, refetchOrderList, onClose, onSuccess }: {
    active: OrderAction;
    teamId: string;
    returnFocus: ReturnType<typeof useWarehouseTrigger>["returnFocus"];
    refetchOrderList: () => Promise<unknown>;
    onClose: () => void;
    onSuccess: (message: string) => void;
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
    const isUnpaid = order.paymentStatus === "PENDING";
    const transferPending = isUnpaid && (preference === "VIETQR" || preference === "MANUAL_TRANSFER");
    useEffect(() => {
        if (kind === "deliver" && preference === "CASH" && order.paymentMethod !== "CASH") deliveryConfirm.current?.focus();
    }, [kind, preference, order.paymentMethod]);

    if (kind === "detail") {
        return (
            <WarehouseDialog title={order.code} description={order.customerName} onClose={onClose} returnFocus={returnFocus}>
                <div className="grid min-w-0 grid-cols-2 gap-3 rounded-xl bg-muted/40 p-3">
                    <OrderFact label="Bàn giao hàng"><OrderWarehouseBadge phase={order.phase} /></OrderFact>
                    <OrderFact label="Giao khách"><OrderDelivery order={order} /></OrderFact>
                    <OrderFact label="Phương thức thanh toán"><OrderPaymentMethodBadge method={order.paymentMethod} /></OrderFact>
                    <OrderFact label="Trạng thái thanh toán"><WarehousePayment order={{ ...order, paymentMethod: null }} /></OrderFact>
                </div>
                {deliveryStatusOf(order) === "WAITING_HANDOVER" && (
                    <p className="rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-950">Nhận đủ hàng từ trưởng nhóm trước khi giao cho khách.</p>
                )}
                <WarehouseItemList items={order.items} />
                {order.batchId && <WarehouseDeliveryHistory orderId={order.id} teamId={teamId} />}
                {shouldShowCashReminder(order.paymentMethod, order.paymentStatus, order.phase) && <p className="rounded-2xl bg-amber-50 p-3 text-sm leading-6 text-amber-950">{CASH_ORDER_REMINDER}</p>}
                <OrderPaymentMethodControl code={order.code} method={order.paymentMethod} paymentStatus={order.paymentStatus} orderStatus={order.phase === "CANCELLED" ? "CANCELLED" : undefined} />
                <OrderPaymentQr code={order.code} method={order.paymentMethod} paymentStatus={order.paymentStatus} orderStatus={order.phase === "CANCELLED" ? "CANCELLED" : undefined} />
            </WarehouseDialog>
        );
    }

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
                onSuccess(`Đã xác nhận thanh toán cho đơn ${order.code}.`);
            } else if (kind !== "detail") {
                const action = kind === "fail" ? "delivery-failed" : kind === "retry" ? "retry-delivery" : "delivered";
                const data = { expectedDeliveryAttempts: order.deliveryAttempts ?? 0, ...(kind === "fail" && { reason: reason.trim() }) };
                await mutation.mutateAsync({ path: `orders/${encodeURIComponent(order.id)}/${action}`, teamId, data });
                const message = kind === "fail" ? "Đã báo giao thất bại cho đơn" : kind === "retry" ? "Đơn sẵn sàng giao lại" : "Đã ghi nhận giao khách cho đơn";
                onSuccess(`${message} ${order.code}.`);
            }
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
            title={actionText[kind].title}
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
                        <p className="rounded-xl bg-muted/45 p-3 text-sm">Đơn sẽ hiển thị Giao thất bại. Hàng vẫn do bạn giữ và trạng thái thanh toán giữ nguyên.</p>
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
                        {mutation.isPending ? "Đang lưu…" : actionText[kind].submit}
                    </Button>
                </div>
            </form>
        </WarehouseDialog>
    );
}
