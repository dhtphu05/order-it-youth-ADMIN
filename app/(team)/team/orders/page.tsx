'use client';

import { useEffect, useMemo, useState } from 'react';
import { BarChart3, ChevronDown, ChevronRight, PackageSearch, RefreshCw, Search, SlidersHorizontal } from 'lucide-react';
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { OrderListSummary } from '@/components/orders/order-list-summary';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useTeamOrdersList } from '@/src/lib/hooks/useTeamOrders';
import { useTeamStats } from '@/src/lib/hooks/useTeamStats';
import { getStatsRangeDates, type StatsRange } from '@/src/lib/utils/stats-range';
import { formatCurrency, statusLabel } from '@/src/lib/utils/team-operations';
import { TeamOrdersList } from '@/components/team/team-orders-list';
import { WarehouseMessage, WarehousePager, warehouseField, warehousePanel } from '@/components/team/warehouse-shared';

const PAGE_SIZE = 20;
export default function TeamOrdersPage() {
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [q, setQ] = useState('');
    const [paymentStatus, setPaymentStatus] = useState('');
    const [paymentMethod, setPaymentMethod] = useState<'' | 'CASH' | 'TRANSFER'>('');
    const [completedOnly, setCompletedOnly] = useState(false);
    const [fulfillmentType, setFulfillmentType] = useState('');
    const [range, setRange] = useState<StatsRange>('7d');
    const listQuery = useTeamOrdersList({
        page,
        limit: PAGE_SIZE,
        q: q || undefined,
        paymentStatus: paymentStatus || undefined,
        paymentMethod: paymentMethod || undefined,
        deliveryStatus: completedOnly ? 'DELIVERED' : undefined,
        fulfillmentType: fulfillmentType || undefined,
    });
    const rangeWindow = useMemo(() => getStatsRangeDates(range), [range]);
    const stats = useTeamStats(rangeWindow);
    const orders = listQuery.data?.data ?? [];
    const total = listQuery.data?.total ?? 0;
    const limit = listQuery.data?.limit ?? PAGE_SIZE;
    const pages = Math.max(1, Math.ceil(total / limit));
    useEffect(() => {
        if (listQuery.data && !listQuery.isFetching && !listQuery.isError && page > pages) setPage(pages);
    }, [listQuery.data, listQuery.isFetching, listQuery.isError, page, pages]);
    const activeFilterCount = [paymentStatus, paymentMethod, completedOnly, fulfillmentType].filter(Boolean).length;
    const hasFilters = Boolean(q || activeFilterCount);
    const clearFilters = () => { setSearch(''); setQ(''); setPaymentStatus(''); setPaymentMethod(''); setCompletedOnly(false); setFulfillmentType(''); setPage(1); };
    const statsCards = [
        ['Tổng số đơn', stats.overview.totalOrders.toLocaleString('vi-VN')],
        ['Doanh thu đã thanh toán', formatCurrency(stats.overview.totalRevenue)],
        ['Đơn hoàn tất', stats.overview.completedOrders.toLocaleString('vi-VN')],
        ['Đơn đang xử lý', stats.overview.pendingOrders.toLocaleString('vi-VN')],
        ['Tỷ lệ hoàn tất', `${stats.overview.successRate.toFixed(1)}%`],
        ['Doanh thu / tổng số đơn', formatCurrency(Math.round(stats.overview.averageOrderValue))],
    ];

    return (
        <div className="min-w-0 space-y-4 sm:space-y-5">
            <div className="relative space-y-4">
                <h1 className="min-h-11 pe-14 text-2xl font-bold leading-11 tracking-tight text-foreground sm:min-h-0 sm:pe-0 sm:text-3xl sm:leading-tight">Đơn của đội</h1>

                <section aria-label="Tìm kiếm và lọc đơn hàng">
                    <form className="flex min-w-0 items-center gap-2 sm:gap-3" onSubmit={(event) => { event.preventDefault(); setQ(search.trim()); setPage(1); }}>
                        <div className="relative min-w-0 flex-1">
                            <label htmlFor="team-search" className="sr-only">Tìm đơn hàng</label>
                            <Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted-foreground" aria-hidden="true" />
                            <Input
                                id="team-search"
                                type="search"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Tìm mã đơn, tên, SĐT"
                                className="min-h-11 rounded-xl border-border bg-card ps-9 pe-11 shadow-none"
                            />
                            <Button type="submit" variant="ghost" size="icon" className="absolute end-0 top-0 text-muted-foreground" aria-label="Tìm đơn hàng">
                                <ChevronRight aria-hidden="true" />
                            </Button>
                        </div>

                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    type="button"
                                    variant={activeFilterCount ? 'secondary' : 'outline'}
                                    className="border border-border px-3 shadow-none"
                                    aria-label="Lọc đơn hàng"
                                    aria-description={activeFilterCount ? `${activeFilterCount} bộ lọc đang áp dụng` : undefined}
                                >
                                    <SlidersHorizontal aria-hidden="true" />
                                    <span className="sm:hidden">Lọc</span>
                                    <span className="hidden sm:inline">Bộ lọc</span>
                                    {activeFilterCount > 0 && <span className="rounded-full bg-card px-1.5 text-xs tabular-nums" aria-hidden="true">{activeFilterCount}</span>}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent align="end" className="max-h-[var(--radix-popover-content-available-height)] w-80 max-w-[calc(100vw-2rem)] space-y-3 overflow-y-auto rounded-2xl p-4">
                                <div>
                                    <label htmlFor="team-payment" className="mb-1 block text-sm font-medium">Thanh toán</label>
                                    <select id="team-payment" value={paymentStatus} onChange={(event) => { setPaymentStatus(event.target.value); setPage(1); }} className={warehouseField}>
                                        <option value="">Tất cả thanh toán</option>
                                        <option value="PENDING">Chờ thanh toán</option>
                                        <option value="SUCCESS">Đã thanh toán</option>
                                        <option value="FAILED">Thanh toán thất bại</option>
                                        <option value="REFUNDED">Đã hoàn tiền</option>
                                    </select>
                                </div>
                                <div>
                                    <label htmlFor="team-payment-method" className="mb-1 block text-sm font-medium">Phương thức thanh toán</label>
                                    <select id="team-payment-method" value={paymentMethod} onChange={(event) => { setPaymentMethod(event.target.value as typeof paymentMethod); setPage(1); }} className={warehouseField}>
                                        <option value="">Tất cả phương thức</option>
                                        <option value="CASH">Thanh toán khi nhận hàng</option>
                                        <option value="TRANSFER">Chuyển khoản</option>
                                    </select>
                                </div>
                                <div>
                                    <label htmlFor="team-delivery-status" className="mb-1 block text-sm font-medium">Tiến độ giao</label>
                                    <select id="team-delivery-status" value={completedOnly ? 'DELIVERED' : ''} onChange={(event) => { setCompletedOnly(event.target.value === 'DELIVERED'); setPage(1); }} className={warehouseField}>
                                        <option value="">Tất cả tiến độ giao</option>
                                        <option value="DELIVERED">Đã hoàn tất</option>
                                    </select>
                                </div>
                                <div>
                                    <label htmlFor="team-fulfillment" className="mb-1 block text-sm font-medium">Hình thức nhận</label>
                                    <select id="team-fulfillment" value={fulfillmentType} onChange={(event) => { setFulfillmentType(event.target.value); setPage(1); }} className={warehouseField}>
                                        <option value="">Tất cả hình thức</option>
                                        <option value="DELIVERY">Giao cho khách</option>
                                        <option value="PICKUP_SCHOOL">Nhận tại trường</option>
                                    </select>
                                </div>
                            </PopoverContent>
                        </Popover>

                        <Button
                            type="button"
                            variant="outline"
                            className="absolute end-0 top-0 min-w-11 border border-border px-2.5 shadow-none sm:static sm:px-3"
                            aria-label={listQuery.isFetching ? 'Đang cập nhật…' : 'Làm mới'}
                            onClick={() => void listQuery.refetch()}
                            disabled={listQuery.isFetching}
                        >
                            <RefreshCw className={listQuery.isFetching ? 'motion-safe:animate-spin' : undefined} aria-hidden="true" />
                            <span className="hidden sm:inline">Làm mới</span>
                        </Button>
                    </form>
                    {hasFilters && (
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground sm:text-sm">
                            <span className="min-w-0 break-words">{q ? `Kết quả cho “${q}”` : 'Đang áp dụng bộ lọc'}</span>
                            <Button variant="ghost" size="sm" className="text-primary" onClick={clearFilters}>Xóa bộ lọc</Button>
                        </div>
                    )}
                </section>
            </div>

            <OrderListSummary variant="compact" data={listQuery.data} loading={listQuery.isLoading} refreshing={listQuery.isFetching} error={listQuery.isError} />

            <section aria-labelledby="team-orders-heading" aria-busy={listQuery.isFetching} className="min-w-0 space-y-3">
                <h2 id="team-orders-heading" className="sr-only">Danh sách đơn hàng</h2>
                {listQuery.isError ? (
                    <WarehouseMessage onRetry={() => void listQuery.refetch()}>
                        Không thể tải danh sách đơn hàng. Kiểm tra kết nối và thử lại.
                    </WarehouseMessage>
                ) : listQuery.isLoading ? (
                    <WarehouseMessage busy>Đang tải đơn hàng…</WarehouseMessage>
                ) : orders.length === 0 ? (
                    <div className={`${warehousePanel} space-y-2 px-4 py-8 text-center`}>
                        <PackageSearch className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
                        <p className="font-medium text-foreground">{hasFilters ? 'Không có đơn phù hợp' : 'Chưa có đơn hàng'}</p>
                        {hasFilters && <Button variant="outline" onClick={clearFilters}>Xóa bộ lọc</Button>}
                    </div>
                ) : (
                    <TeamOrdersList orders={orders} />
                )}
                {!listQuery.isError && !listQuery.isLoading && total > 0 && (
                    <WarehousePager numbered page={page} total={total} limit={limit} busy={listQuery.isFetching} onChange={setPage} />
                )}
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
