'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BarChart3, ChevronDown, ChevronLeft, ChevronRight, Clock3, Loader2, PackageSearch, Phone, RefreshCw, Search, SlidersHorizontal, UserRound } from 'lucide-react';
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StatusBadge } from '@/components/ui/status-badge';
import { OrderPaymentMethodBadge } from '@/components/orders/cash-order-badge';
import { OrderDeliveryBadge, OrderWarehouseBadge } from '@/components/orders/order-delivery-badge';
import { OrderPaymentQr } from '@/components/orders/order-payment-qr';
import { OrderListSummary } from '@/components/orders/order-list-summary';
import { getFulfillmentLabel } from '@/src/lib/order-payment-copy';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useTeamOrdersList, type TeamOrder } from '@/src/lib/hooks/useTeamOrders';
import { useTeamStats } from '@/src/lib/hooks/useTeamStats';
import { getStatsRangeDates, type StatsRange } from '@/src/lib/utils/stats-range';
import { formatCurrency, formatDateTime, getOrderAssigneeName, statusLabel } from '@/src/lib/utils/team-operations';

const PAGE_SIZE = 20;
const controlClass = 'min-h-11 w-full rounded-2xl border-0 bg-background px-4 text-sm text-slate-900 shadow-none focus:outline-none focus:ring-2 focus:ring-ring';

function TeamDelivery({ order }: { order: TeamOrder }) {
    const shipment = order.shipment?.status;
    const outcome = order.order_status === 'FULFILLED' ? 'DELIVERED' : order.order_status === 'CANCELLED' ? 'CANCELLED' : order.order_status === 'DELIVERY_FAILED' ? 'FAILED' : undefined;
    return order.delivery_status || outcome
        ? <OrderDeliveryBadge status={order.delivery_status ?? outcome} fulfillmentType={order.fulfillment_type} />
        : <StatusBadge status={shipment} label={shipment ? statusLabel(shipment, order.fulfillment_type) : 'Chưa phân công'} kind="shipment" />;
}

function MobileOrder({ order }: { order: TeamOrder }) {
    return (
        <article data-payment-method={order.payment_method} className="surface order-card cash-order-card group space-y-2.5 p-4 transition-colors focus-within:bg-primary/8 sm:p-5">
            <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <Link href={`/team/orders/${encodeURIComponent(order.code)}`} className="inline-flex min-h-11 min-w-0 items-center break-all text-base font-bold tracking-tight text-slate-950 underline-offset-4 hover:text-primary hover:underline">{order.code}</Link>
                    <TeamDelivery order={order} />
                </div>
                <p className="shrink-0 text-base font-bold tracking-tight tabular-nums text-primary sm:text-lg">{formatCurrency(order.grand_total_vnd)}</p>
            </div>
            <p className="flex min-w-0 items-center gap-2.5 text-[15px] text-slate-800"><UserRound className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" /><span className="line-clamp-2 min-w-0 break-words" title={order.full_name}>{order.full_name || 'Chưa có tên khách hàng'}</span></p>
            <p className="flex min-w-0 items-start gap-2 text-sm text-slate-500"><span className="shrink-0">Người phụ trách:</span><span className="line-clamp-2 min-w-0 break-words font-medium text-slate-800" title={getOrderAssigneeName(order)}>{getOrderAssigneeName(order)}</span></p>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                <StatusBadge status={order.payment_status} kind="payment" />
                <OrderPaymentMethodBadge method={order.payment_method} />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                <span>{getFulfillmentLabel(order.fulfillment_type)}</span>
                {order.warehouse_phase && <OrderWarehouseBadge phase={order.warehouse_phase} />}
            </div>
            {order.delivery_attempts > 0 && order.delivery_failed_reason && (order.delivery_status === 'FAILED' || order.order_status === 'DELIVERY_FAILED') && <p className="break-words text-xs text-rose-800">{order.delivery_attempts} lần thất bại · {order.delivery_failed_reason}</p>}
            <a href={`tel:${order.phone}`} className="-my-1 inline-flex min-h-11 items-center gap-2.5 text-[15px] text-slate-800 underline-offset-4 hover:text-primary hover:underline"><Phone className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />{order.phone}</a>
            {order.note && <p className="line-clamp-1 text-xs text-slate-500">Ghi chú: {order.note}</p>}
            <div className="flex items-center justify-between gap-2 pt-1">
                {order.created_at && <p className="flex min-w-0 items-center gap-2 text-xs leading-5 text-slate-500"><Clock3 className="h-4 w-4 shrink-0" aria-hidden="true" /><span>Đặt lúc <time dateTime={order.created_at}>{formatDateTime(order.created_at)}</time></span></p>}
                <OrderPaymentQr compact code={order.code} method={order.payment_method} paymentStatus={order.payment_status} orderStatus={order.order_status} /><Link href={`/team/orders/${encodeURIComponent(order.code)}`} className="ml-auto inline-flex min-h-11 shrink-0 items-center justify-end gap-1 rounded-lg text-sm font-medium text-primary hover:underline">Xem chi tiết<ChevronRight className="h-4 w-4" aria-hidden="true" /></Link>
            </div>
        </article>
    );
}

export default function TeamOrdersPage() {
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [q, setQ] = useState('');
    const [paymentStatus, setPaymentStatus] = useState('');
    const [paymentMethod, setPaymentMethod] = useState<'' | 'CASH' | 'TRANSFER'>('');
    const [fulfillmentType, setFulfillmentType] = useState('');
    const [range, setRange] = useState<StatsRange>('7d');
    const listQuery = useTeamOrdersList({ page, limit: PAGE_SIZE, q: q || undefined, paymentStatus: paymentStatus || undefined, paymentMethod: paymentMethod || undefined, fulfillmentType: fulfillmentType || undefined });
    const rangeWindow = useMemo(() => getStatsRangeDates(range), [range]);
    const stats = useTeamStats(rangeWindow);
    const orders = listQuery.data?.data ?? [];
    const total = listQuery.data?.total ?? 0;
    const limit = listQuery.data?.limit ?? PAGE_SIZE;
    const pages = Math.max(1, Math.ceil(total / limit));
    useEffect(() => {
        if (listQuery.data && !listQuery.isFetching && !listQuery.isError && page > pages) setPage(pages);
    }, [listQuery.data, listQuery.isFetching, listQuery.isError, page, pages]);
    const hasFilters = Boolean(q || paymentStatus || paymentMethod || fulfillmentType);
    const clearFilters = () => { setSearch(''); setQ(''); setPaymentStatus(''); setPaymentMethod(''); setFulfillmentType(''); setPage(1); };
    const statsCards = [
        ['Tổng số đơn', stats.overview.totalOrders.toLocaleString('vi-VN')],
        ['Doanh thu đã thanh toán', formatCurrency(stats.overview.totalRevenue)],
        ['Đơn hoàn tất', stats.overview.completedOrders.toLocaleString('vi-VN')],
        ['Đơn đang xử lý', stats.overview.pendingOrders.toLocaleString('vi-VN')],
        ['Tỷ lệ hoàn tất', `${stats.overview.successRate.toFixed(1)}%`],
        ['Doanh thu / tổng số đơn', formatCurrency(Math.round(stats.overview.averageOrderValue))],
    ];

    return (
        <div className="space-y-5 sm:space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-[26px] font-bold tracking-tight text-slate-950 sm:text-3xl">Đơn hàng của đội</h1>
                    <p className="mt-2 text-sm text-slate-600">Các đơn hàng được phân công cho đội bạn.</p>
                </div>
                <Button variant="outline" className="min-h-11 min-w-11 rounded-2xl px-3" aria-label={listQuery.isFetching ? 'Đang cập nhật…' : 'Làm mới'} onClick={() => void listQuery.refetch()} disabled={listQuery.isFetching}>
                    <RefreshCw className={`h-4 w-4 ${listQuery.isFetching ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span className="hidden sm:inline">{listQuery.isFetching ? 'Đang cập nhật…' : 'Làm mới'}</span>
                </Button>
            </div>

            <section aria-label="Tìm kiếm và lọc đơn hàng">
                <form className="flex items-start gap-2 sm:gap-3" onSubmit={(event) => { event.preventDefault(); setQ(search.trim()); setPage(1); }}>
                    <div className="relative min-w-0 flex-1">
                        <label htmlFor="team-search" className="sr-only">Tìm đơn hàng</label>
                        <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-500" aria-hidden="true" />
                        <Input id="team-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm đơn hàng…" className="min-h-11 rounded-2xl border-0 bg-white pl-10 pr-11 shadow-sm" />
                        <Button type="submit" variant="ghost" className="absolute right-0 top-0 min-h-11 min-w-11 rounded-2xl px-2 text-slate-500" aria-label="Tìm đơn hàng"><ChevronRight className="h-4 w-4" aria-hidden="true" /></Button>
                    </div>
                    <Popover>
                        <PopoverTrigger asChild><Button type="button" variant="outline" className={`min-h-11 gap-2 rounded-2xl bg-white px-3 shadow-sm sm:px-4 ${paymentStatus || paymentMethod || fulfillmentType ? 'text-primary' : 'text-slate-700'}`} aria-label="Lọc đơn hàng"><SlidersHorizontal className="h-4 w-4" aria-hidden="true" /><span>Bộ lọc</span><ChevronDown className="h-3.5 w-3.5" aria-hidden="true" /></Button></PopoverTrigger>
                        <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)] space-y-4 rounded-2xl border-0 p-5 shadow-xl">
                            <div><label htmlFor="team-payment" className="mb-2 block text-sm font-medium text-slate-700">Thanh toán</label><select id="team-payment" value={paymentStatus} onChange={(event) => { setPaymentStatus(event.target.value); setPage(1); }} className={controlClass}><option value="">Tất cả thanh toán</option><option value="PENDING">Chờ thanh toán</option><option value="SUCCESS">Đã thanh toán</option><option value="FAILED">Thanh toán thất bại</option><option value="REFUNDED">Đã hoàn tiền</option></select></div>
                            <div><label htmlFor="team-payment-method" className="mb-2 block text-sm font-medium text-slate-700">Phương thức thanh toán</label><select id="team-payment-method" value={paymentMethod} onChange={(event) => { setPaymentMethod(event.target.value as typeof paymentMethod); setPage(1); }} className={controlClass}><option value="">Tất cả phương thức</option><option value="CASH">Thanh toán khi nhận hàng</option><option value="TRANSFER">Chuyển khoản</option></select></div>
                            <div><label htmlFor="team-fulfillment" className="mb-2 block text-sm font-medium text-slate-700">Hình thức nhận</label><select id="team-fulfillment" value={fulfillmentType} onChange={(event) => { setFulfillmentType(event.target.value); setPage(1); }} className={controlClass}><option value="">Tất cả hình thức</option><option value="DELIVERY">Giao tận nơi</option><option value="PICKUP_SCHOOL">Nhận tại trường</option></select></div>
                        </PopoverContent>
                    </Popover>
                </form>
                {hasFilters && <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600"><span>{q ? `Kết quả cho “${q}”` : 'Đang áp dụng bộ lọc'}</span><Button variant="ghost" className="min-h-11 text-primary" onClick={clearFilters}>Xóa bộ lọc</Button></div>}
            </section>

            <OrderListSummary data={listQuery.data} loading={listQuery.isLoading} refreshing={listQuery.isFetching} error={listQuery.isError} />

            <section aria-labelledby="team-orders-heading" aria-busy={listQuery.isFetching} className="min-w-0 lg:overflow-hidden lg:rounded-[24px] lg:bg-white lg:shadow-[var(--shadow-surface)]">
                <div className="hidden flex-wrap items-center justify-between gap-2 px-6 py-5 lg:flex">
                    <h2 id="team-orders-heading" className="font-semibold text-slate-900">Danh sách đơn hàng {!listQuery.isError && !listQuery.isLoading && <span className="ml-2 rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">{total.toLocaleString('vi-VN')}</span>}</h2>
                    {listQuery.dataUpdatedAt > 0 && <p className="text-xs text-slate-500">Cập nhật {new Date(listQuery.dataUpdatedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</p>}
                </div>
                {listQuery.isError ? (
                    <div role="alert" className="surface space-y-3 px-5 py-10 text-center"><p className="font-medium text-rose-700">Không thể tải danh sách đơn hàng</p><p className="text-sm text-slate-600">Kiểm tra kết nối và thử lại để xem dữ liệu mới nhất.</p><Button variant="outline" onClick={() => void listQuery.refetch()} className="min-h-11">Thử lại</Button></div>
                ) : listQuery.isLoading ? (
                    <div role="status" className="surface flex items-center justify-center gap-2 py-16 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />Đang tải đơn hàng…</div>
                ) : orders.length === 0 ? (
                    <div className="surface space-y-3 px-5 py-12 text-center"><PackageSearch className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" /><p className="font-medium text-slate-800">{hasFilters ? 'Không có đơn phù hợp' : 'Chưa có đơn hàng'}</p><p className="text-sm text-slate-500">{hasFilters ? 'Thử tìm theo mã đơn khác hoặc xóa bộ lọc.' : 'Đơn hàng mới của đội sẽ xuất hiện tại đây.'}</p>{hasFilters && <Button variant="outline" onClick={clearFilters} className="min-h-11">Xóa bộ lọc</Button>}</div>
                ) : (
                    <>
                        <div className="grid gap-3.5 lg:hidden">{orders.map((order) => <MobileOrder key={order.code} order={order} />)}</div>
                        <div className="hidden overflow-x-auto lg:block">
                            <table className="data-table order-table w-full min-w-[1200px] table-fixed text-left text-sm">
                                <caption className="sr-only">Đơn hàng của đội, trạng thái thanh toán và thông tin nhận hàng</caption>
                                <colgroup><col style={{ width: 176 }} /><col style={{ width: 192 }} /><col style={{ width: 160 }} /><col style={{ width: 160 }} /><col style={{ width: 152 }} /><col style={{ width: 156 }} /><col style={{ width: 144 }} /><col style={{ width: 60 }} /></colgroup>
                                <thead className="text-xs text-slate-600"><tr><th scope="col" className="whitespace-nowrap px-4 py-3 text-left align-middle">Đơn hàng</th><th scope="col" className="whitespace-nowrap px-4 py-3 text-left align-middle">Khách hàng</th><th scope="col" className="whitespace-nowrap px-4 py-3 text-left align-middle">Người phụ trách</th><th scope="col" className="whitespace-nowrap px-4 py-3 text-left align-middle">Thanh toán</th><th scope="col" className="whitespace-nowrap px-4 py-3 text-left align-middle">Giao khách</th><th scope="col" className="whitespace-nowrap px-4 py-3 text-left align-middle">Bàn giao hàng</th><th scope="col" className="table-money whitespace-nowrap px-4 py-3 text-right align-middle">Tổng tiền</th><th scope="col" className="table-action whitespace-nowrap px-2 py-3 text-center align-middle"><span className="sr-only">Thao tác</span></th></tr></thead>
                                <tbody>{orders.map((order) => (
                                    <tr key={order.code} data-payment-method={order.payment_method} className="cash-order-row transition-colors hover:bg-primary/5 focus-within:bg-primary/5">
                                        <td className="px-4 py-3 text-left align-middle"><Link href={`/team/orders/${encodeURIComponent(order.code)}`} className="inline-flex min-h-11 items-center break-all font-mono font-semibold text-primary hover:underline">{order.code}</Link><p className="text-xs text-slate-500">{formatDateTime(order.created_at)}</p></td>
                                        <td className="px-4 py-3 text-left align-middle"><p className="line-clamp-2 break-words font-medium text-slate-900" title={order.full_name}>{order.full_name}</p><a href={`tel:${order.phone}`} className="inline-flex min-h-11 items-center text-slate-500 hover:text-primary">{order.phone}</a>{order.note && <p className="line-clamp-1 text-xs text-slate-500" title={order.note}>{order.note}</p>}</td>
                                        <td className="px-4 py-3 text-left align-middle"><p className="line-clamp-2 break-words font-medium text-slate-800" title={getOrderAssigneeName(order)}>{getOrderAssigneeName(order)}</p></td>
                                        <td className="px-4 py-3 text-left align-middle"><div className="flex flex-wrap items-center gap-2"><StatusBadge status={order.payment_status} kind="payment" /><OrderPaymentMethodBadge method={order.payment_method} /></div></td>
                                        <td className="px-4 py-3 text-left align-middle">
                                            <TeamDelivery order={order} />
                                            {order.delivery_attempts > 0 && order.delivery_failed_reason && (order.delivery_status === 'FAILED' || order.order_status === 'DELIVERY_FAILED') && <p className="mt-2 line-clamp-2 break-words text-xs text-rose-800" title={order.delivery_failed_reason}>{order.delivery_attempts} lần thất bại · {order.delivery_failed_reason}</p>}
                                        </td>
                                        <td className="px-4 py-3 text-left align-middle text-slate-600">{getFulfillmentLabel(order.fulfillment_type)}{order.warehouse_phase && <div className="mt-2"><OrderWarehouseBadge phase={order.warehouse_phase} /></div>}</td>
                                        <td className="table-money whitespace-nowrap px-4 py-3 text-right align-middle font-bold tabular-nums text-primary">{formatCurrency(order.grand_total_vnd)}</td>
                                        <td className="table-action px-2 py-3 text-center align-middle"><div className="inline-flex flex-col gap-1"><OrderPaymentQr compact code={order.code} method={order.payment_method} paymentStatus={order.payment_status} orderStatus={order.order_status} /><Link href={`/team/orders/${encodeURIComponent(order.code)}`} aria-label={`Xem đơn ${order.code}`} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-primary/8 hover:text-primary"><ChevronRight className="h-5 w-5" aria-hidden="true" /></Link></div></td>
                                    </tr>
                                ))}</tbody>
                            </table>
                        </div>
                    </>
                )}
                {!listQuery.isError && !listQuery.isLoading && total > 0 && <nav aria-label="Phân trang đơn hàng" className="flex flex-wrap items-center justify-between gap-3 py-3 lg:border-t lg:border-slate-100 lg:px-5"><p className="text-sm text-slate-500" aria-live="polite">{Math.min((page - 1) * limit + 1, total)}–{Math.min(page * limit, total)} / {total.toLocaleString('vi-VN')} đơn · Trang {page}</p><div className="flex gap-2"><Button variant="outline" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1 || listQuery.isFetching} className="min-h-11"><ChevronLeft className="h-4 w-4" aria-hidden="true" />Trước</Button><Button variant="outline" onClick={() => setPage((value) => value + 1)} disabled={page * limit >= total || listQuery.isFetching} className="min-h-11">Sau<ChevronRight className="h-4 w-4" aria-hidden="true" /></Button></div></nav>}
            </section>

            <details className="surface group">
                <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-[24px] px-4 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-5"><span className="rounded-2xl bg-primary/8 p-2.5 text-primary"><BarChart3 className="h-5 w-5" aria-hidden="true" /></span><span className="flex-1"><span className="block font-semibold text-slate-900">Hiệu suất của đội</span><span className="text-sm text-slate-500">Mở để xem thống kê theo thời gian</span></span><ChevronDown className="h-5 w-5 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
                <div className="space-y-5 border-t border-slate-100 p-4 sm:p-5">
                    <div className="flex flex-wrap items-center gap-2"><span className="mr-2 text-sm font-medium text-slate-600">Khoảng thống kê</span>{(['7d', '30d'] as const).map((value) => <Button key={value} variant={range === value ? 'default' : 'outline'} aria-pressed={range === value} className={`min-h-11 ${range === value ? 'bg-primary hover:bg-primary/90' : ''}`} onClick={() => setRange(value)}>{value === '7d' ? '7 ngày gần đây' : '30 ngày gần đây'}</Button>)}</div>
                    {stats.isError ? <div role="alert" className="rounded-lg bg-rose-50 p-4 text-sm text-rose-700">Không thể tải thống kê. <Button variant="ghost" className="min-h-11 text-rose-700" onClick={() => void stats.refetch()} disabled={stats.isFetching}>{stats.isFetching ? 'Đang thử lại…' : 'Thử lại'}</Button></div> : stats.isLoading ? <p role="status" className="py-8 text-center text-sm text-slate-500">Đang tải thống kê…</p> : <>
                        <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">{statsCards.map(([label, value]) => <div key={label} className="surface-inset p-4"><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-2 break-words text-xl font-semibold tabular-nums text-primary">{value}</p></div>)}</div>
                        <p className="text-xs text-slate-500">Tỷ lệ hoàn tất = đơn hoàn tất / tổng số đơn trong kỳ. Doanh thu chỉ tính đơn đã thanh toán. Bộ lọc danh sách không áp dụng cho thống kê này.</p>
                        <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_1fr]">
                            <div className="min-w-0"><h3 className="mb-4 text-sm font-semibold text-slate-800">Đơn hàng và doanh thu theo ngày</h3>{stats.dailyStats.length === 0 ? <p className="py-10 text-center text-sm text-slate-500">Chưa có dữ liệu trong khoảng thời gian này.</p> : <div className="h-64" role="img" aria-label="Biểu đồ số đơn hàng và doanh thu theo từng ngày"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={stats.dailyStats} accessibilityLayer><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" /><XAxis dataKey="date" tickFormatter={(value: string) => new Date(value).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })} fontSize={11} /><YAxis yAxisId="orders" allowDecimals={false} width={30} fontSize={11} /><YAxis yAxisId="revenue" orientation="right" width={48} fontSize={11} tickFormatter={(value: number) => `${Math.round(value / 1000)}k`} /><Tooltip formatter={(value, name) => name === 'Doanh thu' ? formatCurrency(Number(value)) : `${Number(value)} đơn`} /><Legend /><Bar yAxisId="orders" dataKey="total_orders" name="Số đơn" fill="var(--primary)" radius={[3, 3, 0, 0]} /><Line yAxisId="revenue" dataKey="revenue" name="Doanh thu" stroke="#0284c7" strokeWidth={2} dot={false} /></ComposedChart></ResponsiveContainer></div>}</div>
                            <div><h3 className="mb-4 text-sm font-semibold text-slate-800">Phân bổ trạng thái</h3>{stats.statusBreakdown.length === 0 ? <p className="text-sm text-slate-500">Chưa có dữ liệu trạng thái.</p> : <dl className="divide-y divide-slate-100">{stats.statusBreakdown.map((entry) => <div key={entry.status} className="flex items-center justify-between gap-3 py-3 text-sm"><dt className="text-slate-600">{statusLabel(entry.status)}</dt><dd className="font-semibold tabular-nums text-slate-900">{entry.count.toLocaleString('vi-VN')}</dd></div>)}</dl>}</div>
                        </div>
                    </>}
                </div>
            </details>
        </div>
    );
}
