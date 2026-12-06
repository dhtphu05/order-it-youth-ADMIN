import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { OrderPaymentMethodBadge } from '@/components/orders/cash-order-badge';
import { getOrderWarehouseLabel, OrderDeliveryBadge } from '@/components/orders/order-delivery-badge';
import { OrderPaymentQr } from '@/components/orders/order-payment-qr';
import { StatusBadge } from '@/components/ui/status-badge';
import { cn } from '@/lib/utils';
import type { TeamOrder } from '@/src/lib/hooks/useTeamOrders';
import { getFulfillmentLabel } from '@/src/lib/order-payment-copy';
import { formatCurrency, formatDateTime, getOrderAssigneeName, statusLabel } from '@/src/lib/utils/team-operations';

const orderTime = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
});

const columns = [
    { label: 'Đơn hàng', width: '22%' },
    { label: 'Người phụ trách', width: '16%' },
    { label: 'Giao khách', width: '18%' },
    { label: 'Thanh toán', width: '16%' },
    { label: 'Tổng tiền', width: '11%', numeric: true },
    { label: 'Thao tác', width: '17%' },
];

function OrderIdentity({ order }: { order: TeamOrder }) {
    const name = order.full_name || 'Chưa có tên khách hàng';
    const created = order.created_at ? new Date(order.created_at) : null;
    const hasCreatedDate = created && Number.isFinite(created.getTime());

    return (
        <div className="min-w-0 space-y-1">
            <p className="line-clamp-2 font-semibold leading-5 text-foreground [overflow-wrap:anywhere]" title={name}>{name}</p>
            <p className="flex flex-wrap items-baseline gap-x-1.5 text-xs leading-5 text-muted-foreground tabular-nums">
                <span className="font-semibold text-primary [overflow-wrap:anywhere]">{order.code}</span>
                {hasCreatedDate && (
                    <>
                        <span aria-hidden="true">·</span>
                        <time dateTime={order.created_at} title={formatDateTime(order.created_at)}>
                            {orderTime.format(created).replace(',', '')}
                        </time>
                    </>
                )}
            </p>
        </div>
    );
}

function OrderProgress({ order }: { order: TeamOrder }) {
    const shipment = order.shipment?.status;
    const outcome = order.order_status === 'FULFILLED' ? 'DELIVERED' : order.order_status === 'CANCELLED' ? 'CANCELLED' : order.order_status === 'DELIVERY_FAILED' ? 'FAILED' : undefined;
    const status = order.delivery_status || outcome;
    const warehouse = getOrderWarehouseLabel(order.warehouse_phase ?? '');
    const showFulfillment = !warehouse || order.fulfillment_type === 'PICKUP_SCHOOL';
    const showFailure = order.delivery_attempts > 0 && order.delivery_failed_reason && (status === 'FAILED' || order.order_status === 'DELIVERY_FAILED');

    return (
        <div className="min-w-0 space-y-1">
            {status ? (
                <OrderDeliveryBadge
                    status={status}
                    fulfillmentType={order.fulfillment_type}
                    label={status === 'WAITING_HANDOVER' ? 'Chờ bàn giao' : undefined}
                />
            ) : (
                <StatusBadge status={shipment} label={shipment ? statusLabel(shipment, order.fulfillment_type) : 'Chưa phân công'} kind="shipment" />
            )}
            {warehouse && order.warehouse_phase !== 'CANCELLED' && <p className="text-xs leading-5 text-muted-foreground">{warehouse}</p>}
            {showFulfillment && <p className="text-xs leading-5 text-muted-foreground">{getFulfillmentLabel(order.fulfillment_type)}</p>}
            {showFailure && <p className="line-clamp-1 text-xs leading-5 text-rose-800 [overflow-wrap:anywhere]" title={order.delivery_failed_reason}>{order.delivery_attempts} lần thất bại · {order.delivery_failed_reason}</p>}
        </div>
    );
}

function OrderPayment({ order }: { order: TeamOrder }) {
    return (
        <div className="min-w-0 space-y-1">
            <StatusBadge status={order.payment_status} kind="payment" />
            {order.payment_method === 'CASH' ? (
                <div className="text-xs font-medium leading-5 text-primary">
                    <span aria-hidden="true">Khi nhận hàng</span>
                    <span className="sr-only">Thanh toán khi nhận hàng</span>
                </div>
            ) : (
                <p className="text-xs leading-5"><OrderPaymentMethodBadge method={order.payment_method} /></p>
            )}
        </div>
    );
}

function OrderActions({ order }: { order: TeamOrder }) {
    const pending = order.payment_status === 'PENDING' && order.order_status !== 'CANCELLED';

    return (
        <div className="grid grid-cols-2 items-center gap-2 lg:flex lg:gap-1.5 xl:gap-2">
            <OrderPaymentQr
                compact
                showLabel
                buttonVariant={pending ? 'secondary' : 'outline'}
                code={order.code}
                method={order.payment_method}
                paymentStatus={order.payment_status}
                orderStatus={order.order_status}
                className={cn('gap-1.5 rounded-lg border px-2.5 shadow-none lg:text-xs xl:text-sm', pending ? 'border-primary/20' : 'border-border')}
            />
            <Link
                href={`/team/orders/${encodeURIComponent(order.code)}`}
                aria-label={`Chi tiết đơn ${order.code}`}
                className="inline-flex min-h-11 items-center justify-center gap-1 rounded-lg px-1.5 text-sm font-semibold whitespace-nowrap text-primary hover:bg-primary/5 hover:underline focus-visible:outline-2 focus-visible:outline-ring lg:px-1 lg:text-xs xl:text-sm"
            >
                Chi tiết <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
            </Link>
        </div>
    );
}

function MobileOrder({ order }: { order: TeamOrder }) {
    const assignee = getOrderAssigneeName(order);

    return (
        <article data-payment-method={order.payment_method} className="cash-order-row min-w-0 space-y-3 rounded-2xl border border-border bg-card p-3 sm:p-4">
            <div className="flex items-start justify-between gap-2">
                <OrderIdentity order={order} />
                <p className="max-w-[44%] shrink-0 text-right font-bold text-foreground tabular-nums [overflow-wrap:anywhere]">
                    <span className="sr-only">Tổng tiền </span>{formatCurrency(order.grand_total_vnd)}
                </p>
            </div>
            <p className="text-xs leading-5 text-muted-foreground [overflow-wrap:anywhere]">
                Phụ trách <span aria-hidden="true">·</span> <span className="font-medium text-foreground">{assignee}</span>
            </p>
            <dl className="grid min-w-0 grid-cols-2 gap-3">
                <div className="min-w-0"><dt className="sr-only">Giao khách</dt><dd><OrderProgress order={order} /></dd></div>
                <div className="min-w-0"><dt className="sr-only">Thanh toán</dt><dd><OrderPayment order={order} /></dd></div>
            </dl>
            <div className="border-t border-border/70 pt-2.5"><OrderActions order={order} /></div>
        </article>
    );
}

export function TeamOrdersList({ orders }: { orders: TeamOrder[] }) {
    return (
        <>
            <div className="grid min-w-0 gap-3 lg:hidden">
                {orders.map(order => <MobileOrder key={order.code} order={order} />)}
            </div>
            <div className="hidden min-w-0 overflow-hidden rounded-2xl border border-border bg-card lg:block">
                <table className="w-full table-fixed border-collapse text-left text-sm [&_th]:px-3 [&_td]:px-3 [&_td]:py-3 [&_td]:align-middle xl:[&_th]:px-4 xl:[&_td]:px-4">
                    <caption className="sr-only">Đơn của đội, người phụ trách, tiến độ giao và thanh toán</caption>
                    <colgroup>
                        {columns.map(column => <col key={column.label} style={{ width: column.width }} />)}
                    </colgroup>
                    <thead className="border-b border-border bg-muted/55 text-xs text-muted-foreground">
                        <tr>
                            {columns.map(column => (
                                <th key={column.label} scope="col" className={cn('py-3 font-semibold', column.numeric && 'text-right')}>
                                    {column.label}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {orders.map(order => {
                            const assignee = getOrderAssigneeName(order);
                            return (
                                <tr key={order.code} data-payment-method={order.payment_method} className="cash-order-row border-b border-border/75 last:border-b-0 hover:bg-muted/25 focus-within:bg-muted/25">
                                    <td><OrderIdentity order={order} /></td>
                                    <td><p className="line-clamp-2 font-medium text-foreground [overflow-wrap:anywhere]" title={assignee}>{assignee}</p></td>
                                    <td><OrderProgress order={order} /></td>
                                    <td><OrderPayment order={order} /></td>
                                    <td className="text-right font-bold text-foreground tabular-nums [overflow-wrap:anywhere]">{formatCurrency(order.grand_total_vnd)}</td>
                                    <td><OrderActions order={order} /></td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </>
    );
}
