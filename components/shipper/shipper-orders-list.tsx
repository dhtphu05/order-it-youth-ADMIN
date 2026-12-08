'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Loader2, MapPin, Package, Phone, RefreshCw, Search, Truck, UserRound, Clock3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StatusBadge } from '@/components/ui/status-badge';
import { OrderItems } from '@/components/orders/order-items';
import { OrderPaymentQr } from '@/components/orders/order-payment-qr';
import { OrderListSummary } from '@/components/orders/order-list-summary';
import { OrderPaymentMethodControl } from '@/components/orders/order-payment-method-control';
import { OrderPaymentMethodBadge } from '@/components/orders/cash-order-badge';
import { OrderDeliveryBadge, OrderWarehouseBadge } from '@/components/orders/order-delivery-badge';
import { CASH_ORDER_REMINDER, getDeliveryAddress, shouldShowCashReminder } from '@/src/lib/order-payment-copy';
import { toast } from '@/components/ui/use-toast';
import { useCurrentUser } from '@/src/lib/useCurrentUser';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAssignOrderToSelf, useMarkDelivered, useMarkFailed, useMyShipments, useStartDelivery, useUnassignedShipments } from '@/src/lib/hooks/useTeamShipments';
import { formatCurrency, formatDateTime, getDeliveryActions, getFulfillmentContext, getOrderAssigneeName, statusLabel, type OperationalOrder } from '@/src/lib/utils/team-operations';

const PAGE_SIZE = 12;
const STATUS_OPTIONS = ['ASSIGNED', 'IN_TRANSIT', 'DELIVERED', 'FAILED'];

function ShipmentDeliveryBadge({ order }: { order: OperationalOrder }) {
    return order.delivery_status
        ? <OrderDeliveryBadge status={order.delivery_status} fulfillmentType={order.fulfillment_type} />
        : <StatusBadge status={order.shipment?.status} kind="shipment" label={statusLabel(order.shipment?.status, order.fulfillment_type)} />;
}

function DeliveryProgress({ order }: { order: OperationalOrder }) {
    const current = order.shipment?.status;
    if (order.order_status === 'CANCELLED' || current === 'FAILED') {
        return <div className="space-y-2"><StatusBadge status={order.order_status === 'CANCELLED' ? 'CANCELLED' : current} label={statusLabel(order.order_status === 'CANCELLED' ? 'CANCELLED' : current, order.fulfillment_type)} kind={order.order_status === 'CANCELLED' ? 'order' : 'shipment'} /><p className="text-sm text-slate-500">Đội phụ trách cần kiểm tra trước khi tiếp tục xử lý đơn.</p></div>;
    }
    const steps = getFulfillmentContext(order.fulfillment_type).stages;
    if (!steps.some((step) => step.status === current)) return <p className="text-sm text-slate-500">Chưa có thông tin tiến trình xử lý đơn.</p>;
    return (
        <div className="relative pt-1">
            <div className="absolute left-[12.5%] right-[12.5%] top-4 h-px bg-slate-200" aria-hidden="true" />
            <ol className="relative grid grid-cols-4" aria-label="Tiến trình nhận hàng">
                {steps.map((step) => <li key={step.status} aria-current={step.status === current ? 'step' : undefined} className="flex min-w-0 flex-col items-center gap-2 text-center"><span aria-hidden="true" className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${step.status === current ? current === 'DELIVERED' ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-primary bg-primary text-white' : 'border-slate-200 bg-white'}`}>{step.status === current && <span className="h-2 w-2 rounded-full bg-current" />}</span><span className={`text-[11px] leading-4 ${step.status === current ? 'font-semibold text-primary' : 'text-slate-500'}`}>{step.label}</span></li>)}
            </ol>
        </div>
    );
}

function sameActionState(previous: OperationalOrder, latest: OperationalOrder) {
    return previous.order_status === latest.order_status
        && previous.shipment?.status === latest.shipment?.status
        && previous.shipment?.assigned_user_id === latest.shipment?.assigned_user_id
        && previous.fulfillment_type === latest.fulfillment_type
        && previous.payment_status === latest.payment_status
        && previous.payment_method === latest.payment_method
        && previous.legacy_delivery_blocked === latest.legacy_delivery_blocked
        && Boolean(previous.legacy_completion_blocked) === Boolean(latest.legacy_completion_blocked)
        && previous.delivery_status === latest.delivery_status
        && previous.grand_total_vnd === latest.grand_total_vnd;
}

const changedOrderMessage = 'Thông tin hoặc quyền xử lý đơn đã thay đổi. Vui lòng kiểm tra lại trước khi thao tác.';
const missingOrderMessage = 'Đơn này không còn trong hàng đợi hiện tại. Vui lòng làm mới danh sách.';
const missingHandoverMessage = 'Chờ trưởng nhóm xác nhận bàn giao đủ hàng trước khi giao khách.';

export function ShipperOrdersList() {
    const { user } = useCurrentUser();
    const requestInFlight = useRef(false);
    const [verifying, setVerifying] = useState(false);
    const [tab, setTab] = useState<'my' | 'unassigned'>('my');
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [q, setQ] = useState('');
    const [status, setStatus] = useState('');
    const [paymentMethod, setPaymentMethod] = useState<'' | 'CASH' | 'TRANSFER'>('');
    const [selected, setSelected] = useState<OperationalOrder | null>(null);
    const [confirmation, setConfirmation] = useState<'complete' | 'fail' | null>(null);
    const [reason, setReason] = useState('');
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const params = { page, limit: PAGE_SIZE, q: q || undefined, status: tab === 'my' ? status || undefined : undefined, paymentMethod: paymentMethod || undefined };
    const myQuery = useMyShipments(params, tab === 'my');
    const unassignedQuery = useUnassignedShipments(params, tab === 'unassigned');
    const query = tab === 'my' ? myQuery : unassignedQuery;
    const assign = useAssignOrderToSelf();
    const start = useStartDelivery();
    const complete = useMarkDelivered();
    const fail = useMarkFailed();
    const pending = verifying || assign.isPending || start.isPending || complete.isPending || fail.isPending;
    const orders = query.data?.data ?? [];
    const total = query.data?.total ?? 0;
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    useEffect(() => {
        if (query.data && !query.isFetching && !query.isError && page > pages) setPage(pages);
    }, [query.data, query.isFetching, query.isError, page, pages]);
    const latestSelected = selected ? query.data?.data.find((order) => order.code === selected.code) : undefined;
    const selectionOwned = tab === 'unassigned' ? !latestSelected?.shipment?.assigned_user_id : Boolean(user?.id && latestSelected?.shipment?.assigned_user_id === user.id);
    const deliveryBlocked = selected?.legacy_delivery_blocked || latestSelected?.legacy_delivery_blocked;
    const completionBlocked = selected?.legacy_completion_blocked || latestSelected?.legacy_completion_blocked;
    const visibleConfirmation = completionBlocked && confirmation === 'complete' ? null : confirmation;
    const actions = getDeliveryActions(deliveryBlocked ? undefined : latestSelected?.shipment?.status, latestSelected?.order_status);
    const canHandleFulfillment = selected?.fulfillment_type === 'DELIVERY' || selected?.fulfillment_type === 'PICKUP_SCHOOL';
    const workflow = getFulfillmentContext(selected?.fulfillment_type);
    const actionDisabled = pending || query.isFetching || query.isError || !latestSelected || !selectionOwned;

    useEffect(() => {
        if (!selected || pending || query.isFetching || query.isError || !query.data) return;
        if (!latestSelected) {
            setConfirmation(null);
            setReason('');
            setError(missingOrderMessage);
            return;
        }
        if (!sameActionState(selected, latestSelected)) {
            setConfirmation(null);
            setReason('');
            setError(changedOrderMessage);
        }
        if (latestSelected !== selected) setSelected(latestSelected);
    }, [selected, latestSelected, pending, query.data, query.isFetching, query.isError]);

    const closeDetail = () => { setSelected(null); setConfirmation(null); setReason(''); setError(''); };
    const openDetail = (order: OperationalOrder) => { setSelected(order); setError(''); setConfirmation(null); setReason(''); };
    const switchTab = (value: typeof tab) => { setTab(value); setPage(1); setStatus(''); setNotice(''); };
    const resetFilters = () => { setSearch(''); setQ(''); setStatus(''); setPaymentMethod(''); setPage(1); };
    const hasFilters = Boolean(q || status || paymentMethod);

    const handleAction = async (action: 'assign' | 'start' | 'complete' | 'fail') => {
        if (!selected || pending || requestInFlight.current || actionDisabled) return;
        if (action === 'fail' && !reason.trim()) { setError(`Vui lòng nhập ${workflow.failureReasonLabel.toLowerCase()}.`); return; }
        setError('');
        requestInFlight.current = true;
        setVerifying(true);
        try {
            const verification = await query.refetch();
            if (verification.isError || !verification.data) throw new Error('Shipment verification failed');
            const latest = verification.data.data.find((order) => order.code === selected.code);
            if (!latest) {
                setConfirmation(null);
                setReason('');
                setError(missingOrderMessage);
                return;
            }
            const latestActions = getDeliveryActions(latest.shipment?.status, latest.order_status);
            const ownerMatches = tab === 'unassigned' ? !latest.shipment?.assigned_user_id : Boolean(user?.id && latest.shipment?.assigned_user_id === user.id);
            const allowed = { assign: latestActions.canAssign, start: latestActions.canStart, complete: latestActions.canComplete, fail: latestActions.canFail }[action];
            const awaitingHandover = action === 'complete' && latest.legacy_completion_blocked;
            setSelected(latest);
            if (awaitingHandover || latest.legacy_delivery_blocked || !sameActionState(selected, latest) || !ownerMatches || !['DELIVERY', 'PICKUP_SCHOOL'].includes(latest.fulfillment_type) || !allowed) {
                setConfirmation(null);
                setReason('');
                setError(awaitingHandover ? missingHandoverMessage : changedOrderMessage);
                return;
            }
            if (action === 'assign') await assign.mutateAsync(latest.code);
            else if (action === 'start') await start.mutateAsync({ code: latest.code, data: {} });
            else if (action === 'complete') await complete.mutateAsync(latest.code);
            else await fail.mutateAsync({ code: latest.code, data: { reason: reason.trim() } });
            toast({ variant: 'success', title: action === 'assign' ? 'Đã nhận đơn hàng' : action === 'start' ? `${workflow.startNotice}${workflow.isPickup ? '' : ' hàng'}` : action === 'complete' ? workflow.completeNotice : workflow.failureNotice, description: selected.code });
            setNotice(action === 'assign' ? `Đã nhận đơn ${selected.code}. Xem tại “Đơn được phân công”.` : `${action === 'start' ? workflow.startNotice : action === 'complete' ? workflow.completeNotice : workflow.failureNotice} đơn ${selected.code}.`);
            closeDetail();
        } catch {
            setError('Không thể cập nhật đơn hàng. Đơn có thể đã được người khác xử lý hoặc bạn không còn quyền thao tác. Hãy làm mới danh sách và thử lại.');
        } finally {
            requestInFlight.current = false;
            setVerifying(false);
        }
    };

    return (
        <section className="space-y-4" aria-label="Danh sách đơn phụ trách">
            <div className="flex items-center gap-3">
                <div className="surface-inset flex min-w-0 flex-1 gap-1 p-1" role="group" aria-label="Phạm vi đơn phụ trách">
                    {([{ value: 'my', label: 'Đơn được phân công' }, { value: 'unassigned', label: 'Đơn chưa nhận' }] as const).map((item) => <button key={item.value} id={`shipment-tab-${item.value}`} aria-pressed={tab === item.value} aria-controls="shipment-panel" onClick={() => switchTab(item.value)} className={`min-h-11 flex-1 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ring ${tab === item.value ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:bg-white/60'}`}>{item.label}</button>)}
                </div>
                <Button type="button" variant="outline" className="h-12 w-12 shrink-0 p-0" onClick={() => void query.refetch()} disabled={query.isFetching} aria-label="Làm mới danh sách đơn phụ trách"><RefreshCw className={`h-4 w-4 ${query.isFetching ? 'animate-spin' : ''}`} /></Button>
            </div>

            <form onSubmit={(event) => { event.preventDefault(); setQ(search.trim()); setPage(1); }} className={`grid min-w-0 gap-2 ${tab === 'my' ? 'sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_180px_240px]' : 'sm:grid-cols-[minmax(0,1fr)_240px]'}`}>
                <div className={`relative min-w-0 ${tab === 'my' ? 'sm:col-span-2 lg:col-span-1' : ''}`}><label htmlFor="shipment-search" className="sr-only">Tìm đơn hàng</label><Input id="shipment-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm mã đơn, tên, SĐT…" className="h-12 rounded-2xl bg-white pl-4 pr-12" /><Button type="submit" variant="ghost" className="absolute right-1 top-0.5 h-11 w-11 p-0 text-slate-500" aria-label="Tìm kiếm"><Search className="h-5 w-5" /></Button></div>
                {tab === 'my' && <div><label htmlFor="shipment-status" className="sr-only">Trạng thái xử lý</label><select id="shipment-status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="h-12 w-full rounded-2xl border border-border/60 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"><option value="">Tất cả trạng thái</option>{STATUS_OPTIONS.map((value) => <option key={value} value={value}>{value === 'IN_TRANSIT' ? 'Đang chuẩn bị / giao' : value === 'DELIVERED' ? 'Đã bàn giao / giao' : statusLabel(value)}</option>)}</select></div>}
                <div><label htmlFor="shipment-payment-method" className="sr-only">Phương thức thanh toán</label><select id="shipment-payment-method" value={paymentMethod} onChange={(event) => { setPaymentMethod(event.target.value as typeof paymentMethod); setPage(1); }} className="h-12 w-full min-w-0 rounded-2xl border border-border/60 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"><option value="">Tất cả phương thức</option><option value="CASH">Thanh toán khi nhận hàng</option><option value="TRANSFER">Chuyển khoản</option></select></div>
            </form>
            {hasFilters && <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500"><span>Đang lọc{q ? `: “${q}”` : ''}{status ? ` · ${statusLabel(status)}` : ''}{paymentMethod ? ` · ${paymentMethod === 'CASH' ? 'Thanh toán khi nhận hàng' : 'Chuyển khoản'}` : ''}</span><Button type="button" variant="ghost" className="min-h-11 text-primary" onClick={resetFilters}>Xóa bộ lọc</Button></div>}

            <OrderListSummary data={query.data} loading={query.isLoading} refreshing={query.isFetching} error={query.isError} />
            {notice && <div role="status" className="flex items-start gap-2 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />{notice}</div>}
            <div id="shipment-panel" aria-labelledby={`shipment-tab-${tab}`} aria-busy={query.isFetching}>
                {query.isError ? <div role="alert" className="surface p-8 text-center"><AlertCircle className="mx-auto mb-3 h-8 w-8 text-red-500" /><p className="font-medium text-slate-900">Chưa tải được danh sách đơn phụ trách</p><p className="mt-2 text-sm text-slate-600">Kiểm tra kết nối rồi thử lại. Dữ liệu chưa được cập nhật.</p><Button variant="outline" className="mt-4 min-h-11" onClick={() => void query.refetch()}>Thử lại</Button></div>
                    : query.isLoading ? <div role="status" className="surface flex items-center justify-center gap-2 py-16 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" />Đang tải đơn phụ trách...</div>
                    : orders.length === 0 ? <div className="surface px-5 py-12 text-center"><Package className="mx-auto mb-3 h-10 w-10 text-slate-300" /><h2 className="font-semibold text-slate-900">{hasFilters ? 'Không có đơn khớp bộ lọc' : tab === 'my' ? 'Bạn chưa có đơn phụ trách' : 'Chưa có đơn cần nhận'}</h2><p className="mx-auto mt-2 max-w-md text-sm text-slate-500">{hasFilters ? 'Thử tìm bằng từ khóa khác hoặc xóa bộ lọc.' : tab === 'my' ? 'Chuyển sang “Đơn chưa nhận” để xem các đơn mới của đội.' : 'Làm mới danh sách để kiểm tra các đơn mới.'}</p>{hasFilters ? <Button variant="outline" className="mt-4 min-h-11" onClick={resetFilters}>Xóa bộ lọc</Button> : tab === 'my' ? <Button variant="outline" className="mt-4 min-h-11" onClick={() => switchTab('unassigned')}>Xem đơn chưa nhận</Button> : null}</div>
                    : <>
                    <div className="surface hidden overflow-x-auto p-4 lg:block">
                        <table className="data-table order-table w-full min-w-[1152px] table-fixed text-left text-sm">
                            <caption className="sr-only">Đơn phụ trách và tiến trình xử lý</caption>
                            <colgroup>
                                <col style={{ width: 176 }} />
                                <col style={{ width: 224 }} />
                                <col style={{ width: 180 }} />
                                <col style={{ width: 184 }} />
                                <col style={{ width: 152 }} />
                                <col style={{ width: 176 }} />
                                <col style={{ width: 60 }} />
                            </colgroup>
                            <thead><tr>
                                <th scope="col" className="px-4 py-3 text-left align-middle">Mã đơn</th>
                                <th scope="col" className="px-4 py-3 text-left align-middle">Khách hàng</th>
                                <th scope="col" className="px-4 py-3 text-left align-middle">Người phụ trách</th>
                                <th scope="col" className="px-4 py-3 text-left align-middle">Hình thức nhận</th>
                                <th scope="col" className="table-money px-4 py-3 text-right align-middle">Tổng tiền</th>
                                <th scope="col" className="px-4 py-3 text-left align-middle">Trạng thái phụ trách</th>
                                <th scope="col" className="table-action px-2 py-3 text-center align-middle"><span className="sr-only">Chi tiết</span></th>
                            </tr></thead>
                            <tbody>{orders.map((order) => <tr key={order.code} data-payment-method={order.payment_method} data-state={selected?.code === order.code ? 'selected' : undefined} className="cash-order-row hover:bg-primary/5">
                                <td className="px-4 py-3 text-left align-middle"><button type="button" className="min-h-11 max-w-full break-all text-left font-mono font-semibold text-primary hover:underline" onClick={() => openDetail(order)}>{order.code}</button>{order.created_at && <p className="text-xs text-slate-500">{formatDateTime(order.created_at)}</p>}</td>
                                <td className="px-4 py-3 text-left align-middle"><p className="break-words font-medium">{order.full_name || 'Chưa có tên khách hàng'}</p>{order.phone && <a href={`tel:${order.phone}`} className="inline-flex min-h-11 text-slate-500 hover:text-primary">{order.phone}</a>}</td>
                                <td className="px-4 py-3 text-left align-middle"><p className="break-words text-slate-700">{getOrderAssigneeName(order)}</p></td>
                                <td className="px-4 py-3 text-left align-middle text-slate-600">{statusLabel(order.fulfillment_type)}<div className="mt-1.5 flex flex-wrap items-center gap-1.5"><StatusBadge status={order.payment_status} kind="payment" /><OrderPaymentMethodBadge method={order.payment_method} /></div></td>
                                <td className="table-money whitespace-nowrap px-4 py-3 text-right align-middle text-base font-bold tabular-nums text-primary">{formatCurrency(order.grand_total_vnd)}</td>
                                <td className="px-4 py-3 text-left align-middle"><ShipmentDeliveryBadge order={order} />{order.warehouse_phase && <div className="mt-1.5"><OrderWarehouseBadge phase={order.warehouse_phase} /></div>}</td>
                                <td className="table-action px-2 py-3 text-center align-middle"><div className="inline-flex flex-col gap-1"><OrderPaymentQr compact code={order.code} method={order.payment_method} paymentStatus={order.payment_status} orderStatus={order.order_status} /><Button variant="ghost" className="size-11 p-0 text-primary" aria-label={`Mở đơn ${order.code}`} onClick={() => openDetail(order)}><ArrowRight className="size-4" aria-hidden="true" /></Button></div></td>
                            </tr>)}</tbody>
                        </table>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2 lg:hidden">{orders.map((order) => (
                        <article key={order.code} data-payment-method={order.payment_method} data-selected={selected?.code === order.code} className={`surface order-card cash-order-card flex flex-col p-4 transition-colors focus-within:bg-orange-50/80 sm:p-5 ${selected?.code === order.code ? 'bg-orange-50/80' : 'hover:bg-orange-50/40'}`}>
                            <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3"><div className="flex min-w-0 flex-wrap items-center gap-2"><p className="truncate text-base font-bold tracking-tight text-slate-950" title={order.code}>{order.code}</p><ShipmentDeliveryBadge order={order} /></div><p className="whitespace-nowrap text-lg font-bold tracking-tight tabular-nums text-primary">{formatCurrency(order.grand_total_vnd)}</p></div>
                            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-slate-500"><span>{statusLabel(order.fulfillment_type)}</span><StatusBadge status={order.payment_status} kind="payment" /><OrderPaymentMethodBadge method={order.payment_method} />{order.warehouse_phase && <OrderWarehouseBadge phase={order.warehouse_phase} />}</div>
                            <div className="flex min-h-8 items-center gap-2.5 text-sm text-slate-800"><UserRound className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" /><h2 className="min-w-0 break-words font-medium">{order.full_name || 'Chưa có tên khách hàng'}</h2></div>
                            {order.phone && <a href={`tel:${order.phone}`} className="inline-flex min-h-11 w-fit items-center gap-2.5 text-sm text-slate-700 hover:text-primary hover:underline"><Phone className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />{order.phone}</a>}
                            <p className="mt-1 flex items-start gap-2.5 text-sm text-slate-600"><UserRound className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" /><span className="min-w-0 break-words">Người phụ trách: <span className="font-medium text-slate-900">{getOrderAssigneeName(order)}</span></span></p>
                            <div className="mt-1 flex items-center justify-between gap-2"><div className="flex min-w-0 items-center gap-2 text-[11px] text-slate-500">{order.created_at && <><Clock3 className="h-4 w-4 shrink-0" aria-hidden="true" /><time dateTime={order.created_at} title={formatDateTime(order.created_at)} className="truncate">{formatDateTime(order.created_at)}</time></>}</div><OrderPaymentQr compact code={order.code} method={order.payment_method} paymentStatus={order.payment_status} orderStatus={order.order_status} /><Button variant="ghost" className="min-h-11 shrink-0 gap-1 px-1.5 text-sm font-medium text-primary" onClick={() => openDetail(order)}>Xem chi tiết<ArrowRight className="h-4 w-4" /></Button></div>
                        </article>
                    ))}</div></>}
            </div>

            {!query.isError && !query.isLoading && <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-sm text-slate-500"><p>{total.toLocaleString('vi-VN')} đơn · Trang {page}/{pages}</p><div className="flex gap-2"><Button variant="outline" className="min-h-11" disabled={page <= 1 || query.isFetching} onClick={() => setPage((value) => value - 1)}>Trang trước</Button><Button variant="outline" className="min-h-11" disabled={page >= pages || query.isFetching} onClick={() => setPage((value) => value + 1)}>Trang sau</Button></div></div>}

            <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open && !pending) closeDetail(); }}>
                <DialogContent className="grid max-h-[92dvh] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-[24px] border-0 p-0 sm:max-w-xl sm:p-0" showCloseButton={false} onInteractOutside={(event) => { if (pending) event.preventDefault(); }} onEscapeKeyDown={(event) => { if (pending) event.preventDefault(); }}>
                    <DialogHeader className="flex-row items-center gap-2 px-4 pb-3 pt-4 sm:px-5"><Button type="button" variant="ghost" className="h-11 w-11 shrink-0 p-0 text-slate-700" aria-label="Quay lại danh sách đơn phụ trách" disabled={pending} onClick={closeDetail}><ArrowLeft className="h-5 w-5" /></Button><div><DialogTitle className="text-xl font-bold tracking-tight">Chi tiết đơn phụ trách</DialogTitle><DialogDescription className="sr-only">Thông tin người nhận và tiến trình xử lý đơn.</DialogDescription></div></DialogHeader>
                    {selected && <>
                        <div className="min-h-0 space-y-5 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6">
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3 py-3"><p className="flex min-w-0 items-center gap-2 text-xl font-bold tracking-tight text-slate-950"><Package className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" /><span className="break-all">{selected.code}</span></p><ShipmentDeliveryBadge order={selected} /></div>
                            {selected.shipment?.assigned_name && <p className="text-sm text-slate-600">Người phụ trách: <span className="font-semibold text-slate-900">{selected.shipment.assigned_name}</span></p>}
                            {selected.created_by_user_id && selected.created_by_user_id === selected.shipment?.assigned_user_id && <p className="text-xs text-slate-500">Tự gán người tạo: người tạo đang phụ trách đơn này.</p>}
                            <section aria-label="Thông tin người nhận" className="flex flex-wrap items-center justify-between gap-3"><div className="flex min-w-0 flex-1 items-start gap-2.5"><UserRound className="mt-1 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" /><div className="min-w-0"><p className="text-xs text-slate-500">Người nhận</p><p className="break-words text-sm font-semibold text-slate-950">{selected.full_name}</p><p className="mt-0.5 text-xs text-slate-500">{selected.phone}</p></div></div><div className="flex gap-2">{selected.phone && <Button variant="secondary" className="min-h-11 min-w-11 px-3" asChild><a href={`tel:${selected.phone}`} aria-label={selected.phone} title={`Gọi ${selected.phone}`}><Phone className="h-4 w-4" /><span className="hidden min-[400px]:inline">Gọi</span></a></Button>}{!workflow.isPickup && getDeliveryAddress(selected.address) && <Button variant="secondary" className="min-h-11 min-w-11 px-3" asChild><a target="_blank" rel="noopener noreferrer" aria-label="Mở bản đồ" title="Mở bản đồ" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(getDeliveryAddress(selected.address)!)}`}><MapPin className="h-4 w-4" /><span className="hidden min-[400px]:inline">Bản đồ</span></a></Button>}</div></section>
                            <section aria-label={workflow.isPickup ? "Điểm nhận hàng" : "Địa chỉ giao hàng"} className="flex items-start gap-2.5"><MapPin className="mt-1 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" /><div><p className="text-xs text-slate-500">{workflow.isPickup ? "Điểm nhận hàng" : "Địa chỉ giao hàng"}</p><p className="mt-1 break-words text-sm leading-6 text-slate-800">{workflow.isPickup ? 'Nhận tại trường' : getDeliveryAddress(selected.address) || 'Chưa có địa chỉ giao hàng'}</p></div></section>
                            {selected.note && <div className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900"><p className="font-medium">Ghi chú của khách</p><p className="mt-1 whitespace-pre-wrap break-words">{selected.note}</p></div>}
                            <section aria-label="Sản phẩm trong đơn" className="space-y-3 border-y border-border/60 py-5">
                                <div className="flex items-center justify-between gap-3"><h3 className="text-base font-semibold tracking-tight text-slate-950">Sản phẩm</h3><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{selected.items.length} mặt hàng</span></div>
                                {selected.items.length ? <OrderItems items={selected.items} compact /> : <p className="py-3 text-sm text-slate-500">Chưa có thông tin sản phẩm.</p>}
                            </section>
                            <div className="space-y-3">
                                <dl className="rounded-2xl bg-secondary/70 p-4"><div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-2"><dt className="text-sm font-medium text-secondary-foreground">Tổng đơn hàng</dt><dd className="ml-auto max-w-full break-words text-right text-2xl font-bold tracking-tight tabular-nums text-primary sm:text-3xl">{formatCurrency(selected.grand_total_vnd)}</dd></div></dl>
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500"><OrderPaymentMethodBadge method={selected.payment_method} /><StatusBadge status={selected.payment_status} kind="payment" /></div>
                                {shouldShowCashReminder(selected.payment_method, selected.payment_status, selected.order_status) && <p className="rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-950">{CASH_ORDER_REMINDER}</p>}
                                <OrderPaymentMethodControl code={selected.code} method={selected.payment_method} paymentStatus={selected.payment_status} orderStatus={selected.order_status} />
                                <OrderPaymentQr code={selected.code} method={selected.payment_method} paymentStatus={selected.payment_status} orderStatus={selected.order_status} />
                            </div>
                            {selected.warehouse_phase && <OrderWarehouseBadge phase={selected.warehouse_phase} />}{canHandleFulfillment && !deliveryBlocked && <section><h3 className="mb-3 text-sm font-semibold text-slate-900">Tiến trình nhận hàng</h3><DeliveryProgress order={selected} />{selected.shipment?.delivered_at && <p className="mt-3 text-xs text-slate-500"><span>{workflow.isPickup ? 'Đã bàn giao lúc' : 'Đã giao lúc'}</span> {formatDateTime(selected.shipment.delivered_at)}</p>}</section>}

                        </div>
                        <div className="space-y-2 bg-white px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_rgba(15,23,42,0.04)] sm:px-6">
                            {confirmation === 'fail' && <div className="space-y-2"><label htmlFor="delivery-failure-reason" className="text-sm font-medium">{workflow.failureReasonLabel} <span className="text-red-600">*</span></label><Textarea id="delivery-failure-reason" autoFocus value={reason} onChange={(event) => { setReason(event.target.value); setError(''); }} placeholder="Ví dụ: không liên hệ được người nhận" disabled={pending} aria-invalid={Boolean(error && !reason.trim())} /><p className="text-xs text-slate-500">Lý do này giúp đội tiếp tục xử lý đơn hàng.</p></div>}
                            {(error || query.isError) && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error || 'Chưa xác minh được trạng thái đơn hàng. Vui lòng làm mới danh sách trước khi thao tác.'}</p>}{query.isFetching && !pending && <p role="status" className="text-center text-sm text-slate-500">Đang kiểm tra trạng thái mới nhất…</p>}
                            {visibleConfirmation === 'complete' && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Xác nhận khách đã nhận đủ hàng.{selected.payment_status === 'PENDING' && ' Đơn vẫn chờ thanh toán. Kiểm tra giao dịch hoặc thu tiền và xác nhận riêng.'}</p>}
                            {pending && <p role="status" className="flex items-center justify-center gap-2 py-2 text-sm text-primary"><Loader2 className="h-4 w-4 animate-spin" />Đang cập nhật đơn hàng...</p>}
                            {canHandleFulfillment && tab === 'unassigned' && actions.canAssign && <Button className="h-12 w-full" disabled={actionDisabled} onClick={() => void handleAction('assign')}>Nhận đơn hàng này</Button>}
                            {canHandleFulfillment && tab === 'my' && actions.canStart && <Button className="h-12 w-full" disabled={actionDisabled} onClick={() => void handleAction('start')}><Truck className="h-4 w-4" />{workflow.startLabel}</Button>}
                            {canHandleFulfillment && tab === 'my' && actions.canComplete && !completionBlocked && visibleConfirmation === null && <Button className="h-12 w-full" disabled={actionDisabled} onClick={() => setConfirmation('complete')}><CheckCircle2 className="h-4 w-4" />{workflow.completeLabel}</Button>}
                            {visibleConfirmation && <div className="flex gap-2"><Button variant="outline" className="min-h-11 flex-1" disabled={pending} onClick={() => { setConfirmation(null); setError(''); }}>Quay lại</Button><Button className={`min-h-11 flex-1 ${visibleConfirmation === 'fail' ? 'bg-red-600 hover:bg-red-700' : ''}`} disabled={actionDisabled} onClick={() => void handleAction(visibleConfirmation)}>{visibleConfirmation === 'fail' ? 'Xác nhận thất bại' : workflow.confirmationLabel}</Button></div>}
                            {(deliveryBlocked || completionBlocked) && <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-950"><p>{missingHandoverMessage}</p><Link className="inline-flex min-h-11 items-center font-semibold underline" href={`/team/orders/${encodeURIComponent(selected.code)}`}>Xem chi tiết đơn</Link></div>}
                            {!deliveryBlocked && (!canHandleFulfillment || !Object.values(actions).some(Boolean)) && <p className="py-2 text-center text-sm text-slate-500">{!canHandleFulfillment ? 'Chưa xác định được hình thức nhận hàng.' : 'Không có thao tác xử lý ở trạng thái hiện tại.'}</p>}
                            {tab === 'my' && !pending && !['FULFILLED', 'CANCELLED'].includes(selected.order_status) && selected.shipment?.status !== 'DELIVERED' && <Button variant="outline" className="min-h-11 w-full" asChild><Link href={`/team/orders/${encodeURIComponent(selected.code)}`}>Chuyển người phụ trách</Link></Button>}
                            {visibleConfirmation === null && <div className="flex gap-2">{canHandleFulfillment && tab === 'my' && actions.canFail && <Button variant="ghost" className="min-h-11 flex-1 text-red-700 hover:bg-red-50 hover:text-red-800" disabled={actionDisabled} onClick={() => setConfirmation('fail')}>{workflow.failureLabel}</Button>}<Button variant="ghost" className="min-h-11 flex-1 text-slate-500" disabled={pending} onClick={closeDetail}>Đóng</Button></div>}
                        </div>
                    </>}
                </DialogContent>
            </Dialog>
        </section>
    );
}
