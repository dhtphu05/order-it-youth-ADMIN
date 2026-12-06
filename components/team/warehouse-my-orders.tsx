"use client";

import { ArrowRight, CircleCheck, CreditCard, ShoppingBag } from "lucide-react";
import { useDeferredValue, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { OrderPaymentQr } from "@/components/orders/order-payment-qr";
import { OrderPaymentMethodControl } from "@/components/orders/order-payment-method-control";
import { OrderListSummary } from "@/components/orders/order-list-summary";
import { CASH_ORDER_REMINDER, shouldShowCashReminder } from "@/src/lib/order-payment-copy";
import { cn } from "@/lib/utils";
import type { WarehouseOrder, WarehousePage } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { formatCurrency } from "@/src/lib/utils/team-operations";
import { useSelectedWarehouseTeam, useTeamWarehouseQuery, useWarehouseTeamAction } from "./warehouse-data";
import {
    useCheckWarehousePage, useWarehouseTrigger, WarehouseDialog, warehouseErrorMessage,
    warehouseField, WarehouseHeading, WarehouseItemList, WarehouseMessage, warehousePanel, WarehousePager,
    WarehousePayment, WarehousePhase, WarehouseSearch, WarehouseTeamPicker,
} from "./warehouse-shared";

type Focus = "DELIVERY" | "PAYMENT" | "ALL";
type OrderAction = { order: WarehouseOrder; kind: "detail" | "deliver" | "pay" };

const filters: { id: Focus; name: string }[] = [
    { id: "ALL", name: "Tất cả" },
    { id: "DELIVERY", name: "Cần giao" },
    { id: "PAYMENT", name: "Chờ thanh toán" },
];
const pageSize = 16;
const orderGrid = "md:grid md:grid-cols-[minmax(0,1fr)_minmax(8rem,.65fr)_minmax(8rem,.65fr)_minmax(9rem,max-content)] md:items-center md:gap-0";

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
                <div className="min-w-0 md:overflow-hidden md:rounded-2xl md:border md:border-border md:bg-card">
                    <div className={cn("hidden border-b border-border bg-muted/70 text-xs font-semibold text-muted-foreground md:[&>*]:p-3", orderGrid)} aria-hidden="true">
                        <span>Đơn hàng</span><span>Giao khách</span><span>Thanh toán</span><span>Thao tác</span>
                    </div>
                    <ul className="grid min-w-0 gap-2 md:gap-0 md:divide-y md:divide-border">
                        {orders.data.data.map(order => (
                            <li
                                key={order.id}
                            data-payment-method={order.paymentMethod}
                                className={cn(warehousePanel, "cash-order-row grid gap-3 p-3 md:gap-0 md:rounded-none md:border-0 md:p-0 md:[&>*]:h-full md:[&>*]:border-r md:[&>*]:border-border md:[&>*]:p-3 md:[&>*:last-child]:border-r-0", orderGrid)}
                            >
                                <div className="flex min-w-0 items-start justify-between gap-2 md:block">
                                    <div className="min-w-0">
                                        <button className="min-h-11 break-all text-left font-mono text-sm font-bold text-primary hover:underline" onClick={() => open(order, "detail")} aria-label={`Xem đơn ${order.code}`}>{order.code}</button>
                                        <p className="break-words text-sm font-medium">{order.customerName}</p>
                                    </div>
                                    {typeof order.amountVnd === "number" && <p className="pt-3 text-sm font-semibold tabular-nums md:pt-1">{formatCurrency(order.amountVnd)}</p>}
                                </div>
                                <div className="flex items-center"><WarehousePhase phase={order.phase} /></div>
                                <div className="flex items-center"><WarehousePayment order={order} /></div>
                                <div className="flex min-w-0 flex-wrap items-center justify-start gap-2 md:flex-col md:items-start">
                                    <OrderPaymentQr compact code={order.code} method={order.paymentMethod} paymentStatus={order.paymentStatus} orderStatus={order.phase === "CANCELLED" ? "CANCELLED" : undefined} />
                                    {order.canDeliver && <Button variant="outline" size="sm" aria-label={`Đã giao khách ${order.code}`} onClick={() => open(order, "deliver")}><CircleCheck aria-hidden="true" />Đã giao khách</Button>}
                                    {order.canConfirmPayment && <Button variant="secondary" size="sm" aria-label={`Đã thanh toán ${order.code}`} onClick={() => open(order, "pay")}><CreditCard aria-hidden="true" />Đã thanh toán</Button>}
                                    {!order.canDeliver && !order.canConfirmPayment && <Button variant="ghost" size="sm" onClick={() => open(order, "detail")}>Xem chi tiết<ArrowRight aria-hidden="true" /></Button>}
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {orders.data && <WarehousePager page={page} total={orders.data.total} limit={pageSize} onChange={setPage} />}
            {active && <MyOrderAction
                active={active}
                teamId={teamId}
                returnFocus={trigger.returnFocus}
                onClose={() => setActive(null)}
                onSuccess={result => { setActive(null); setMessage(result); }}
            />}
        </section>
    );
}

function MyOrderAction({ active, teamId, returnFocus, onClose, onSuccess }: {
    active: OrderAction;
    teamId: string;
    returnFocus: ReturnType<typeof useWarehouseTrigger>["returnFocus"];
    onClose: () => void;
    onSuccess: (message: string) => void;
}) {
    const { order, kind } = active;
    const [method, setMethod] = useState<"CASH" | "MANUAL_TRANSFER">("MANUAL_TRANSFER");
    const [reference, setReference] = useState("");
    const [note, setNote] = useState("");
    const mutation = useWarehouseTeamAction();
    const paying = kind === "pay";
    const isUnpaid = order.paymentStatus === "PENDING";

    if (kind === "detail") {
        return (
            <WarehouseDialog title={order.code} description={order.customerName} onClose={onClose} returnFocus={returnFocus}>
                <div className="flex flex-wrap gap-2"><WarehousePhase phase={order.phase} /><WarehousePayment order={order} /></div>
                <WarehouseItemList items={order.items} />
                {shouldShowCashReminder(order.paymentMethod, order.paymentStatus, order.phase) && <p className="rounded-2xl bg-amber-50 p-3 text-sm leading-6 text-amber-950">{CASH_ORDER_REMINDER}</p>}
                <OrderPaymentMethodControl code={order.code} method={order.paymentMethod} paymentStatus={order.paymentStatus} orderStatus={order.phase === "CANCELLED" ? "CANCELLED" : undefined} />
                <OrderPaymentQr code={order.code} method={order.paymentMethod} paymentStatus={order.paymentStatus} orderStatus={order.phase === "CANCELLED" ? "CANCELLED" : undefined} />
            </WarehouseDialog>
        );
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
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
            } else {
                await mutation.mutateAsync({ path: `orders/${encodeURIComponent(order.id)}/delivered`, teamId });
                onSuccess(`Đã ghi nhận giao khách cho đơn ${order.code}.`);
            }
        } catch {
            // The dialog stays open with the entered values so the user can retry.
        }
    }

    return (
        <WarehouseDialog
            title={paying ? "Xác nhận thanh toán" : "Xác nhận đã giao khách"}
            description={`${order.code} · ${order.customerName}`}
            onClose={onClose}
            returnFocus={returnFocus}
            busy={mutation.isPending}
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
                ) : (
                    <p className="rounded-xl border border-border bg-muted/45 p-3 text-sm">
                        {isUnpaid ? "Đơn sẽ chuyển sang Đã giao khách · Chờ thanh toán." : "Xác nhận khách đã nhận đủ hàng của đơn này."}
                    </p>
                )}
                {mutation.isError && <p role="alert" className="text-sm text-destructive">{warehouseErrorMessage(mutation.error)}</p>}
                <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
                    <Button type="button" variant="ghost" disabled={mutation.isPending} onClick={onClose}>Quay lại</Button>
                    <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Đang lưu…" : paying ? "Xác nhận đã thanh toán" : "Xác nhận đã giao"}</Button>
                </div>
            </form>
        </WarehouseDialog>
    );
}
