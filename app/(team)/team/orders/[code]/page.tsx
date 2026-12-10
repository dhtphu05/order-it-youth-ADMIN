'use client';

import { campaignLabel } from "@/src/lib/campaign-brand";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Check, GitBranch, Loader2, MapPin, Package, Phone, RefreshCw, Truck, UserRound, Wallet } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { OrderItems } from '@/components/orders/order-items';
import { OrderPaymentQr } from '@/components/orders/order-payment-qr';
import { OrderPaymentMethodControl } from '@/components/orders/order-payment-method-control';
import { OrderPaymentMethodBadge } from '@/components/orders/cash-order-badge';
import { OrderDeliveryBadge, OrderWarehouseBadge } from '@/components/orders/order-delivery-badge';
import { CASH_ORDER_REMINDER, getDeliveryAddress, getFulfillmentLabel, shouldShowCashReminder } from '@/src/lib/order-payment-copy';
import { StatusBadge } from '@/components/ui/status-badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useTeamOrderDetail } from '@/src/lib/hooks/useTeamOrders';
import { useTeamMembers } from '@/src/lib/hooks/useTeamMembers';
import { useAssignShipmentToMember } from '@/src/lib/hooks/useTeamShipments';
import { useCurrentUser } from '@/src/lib/useCurrentUser';
import { canReassignOrder, formatCurrency, formatDateTime, getFulfillmentContext, isAssignableTeamMember, statusLabel } from '@/src/lib/utils/team-operations';

const sectionClass = 'surface p-5 sm:p-6';

function DeliveryProgress({ shipmentStatus, orderStatus, fulfillmentType }: { shipmentStatus?: string; orderStatus: string; fulfillmentType: string }) {
    if (['CANCELLED', 'DELIVERY_FAILED'].includes(orderStatus) || shipmentStatus === 'FAILED') return null;
    const context = getFulfillmentContext(fulfillmentType);
    const stages = context.stages;
    const current = stages.findIndex((stage) => stage.status === shipmentStatus);
    if (current < 0) return null;
    return (
        <section className="py-5" aria-labelledby="progress-heading">
            <h2 id="progress-heading" className="mb-5 flex items-center gap-2 text-base font-semibold text-slate-950"><GitBranch className="h-5 w-5 text-slate-600" aria-hidden="true" />Tiến trình đơn hàng</h2>
            <ol aria-label={context.isPickup ? "Tiến trình nhận hàng" : "Tiến trình giao hàng"} className="grid grid-cols-4 gap-1">
                {stages.map(({ label }, index) => (
                    <li key={label} aria-current={index === current ? 'step' : undefined} className="relative flex flex-col items-center gap-2 text-center">
                        {index < 3 && <span aria-hidden="true" className="absolute left-1/2 top-3.5 h-0.5 w-full bg-slate-200" />}
                        <span aria-hidden="true" className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full ${index === current ? 'border-[3px] border-primary bg-white ring-4 ring-primary/10' : 'border-2 border-slate-200 bg-white'}`}></span>
                        <span className={`text-[11px] leading-4 sm:text-xs ${index === current ? 'font-semibold text-primary' : 'text-slate-400'}`}>{label}</span>
                    </li>
                ))}
            </ol>
        </section>
    );
}

export default function TeamOrderDetailPage() {
    const params = useParams<{ code: string }>();
    const code = params.code;
    const orderQuery = useTeamOrderDetail(code);
    const order = orderQuery.data;
    const membersQuery = useTeamMembers(order?.team?.code);
    const { user } = useCurrentUser();
    const assignShipment = useAssignShipmentToMember();
    const [selectedMemberId, setSelectedMemberId] = useState('');
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [assignmentError, setAssignmentError] = useState('');

    useEffect(() => { setSelectedMemberId(''); setAssignmentError(''); setConfirmOpen(false); }, [code]);

    if (orderQuery.isLoading) {
        return <div role="status" className="flex items-center justify-center gap-2 py-24 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />Đang tải chi tiết đơn hàng…</div>;
    }
    if (orderQuery.isError || !order) {
        return <div className={`${sectionClass} space-y-4 text-center`}><p role="alert" className="font-medium text-rose-700">Không thể tải đơn hàng này</p><p className="text-sm text-slate-500">Kiểm tra mã đơn hoặc thử lại khi kết nối ổn định.</p><div className="flex flex-wrap justify-center gap-2"><Button variant="outline" className="min-h-11 rounded-2xl" asChild><Link href="/team/orders"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Danh sách đơn</Link></Button><Button className="min-h-11" onClick={() => void orderQuery.refetch()}>Thử lại</Button></div></div>;
    }

    const shipment = order.shipment;
    const isAssigned = Boolean(shipment?.assigned_user_id || shipment?.assigned_name || shipment?.assigned_phone);
    const currentMember = membersQuery.members.find((member) => member.userId === shipment?.assigned_user_id || member.id === shipment?.assigned_user_id);
    const assignableMembers = membersQuery.members.filter(isAssignableTeamMember);
    const selectedMember = assignableMembers.find((member) => member.id === selectedMemberId && (member.userId ?? member.id) !== shipment?.assigned_user_id);
    const canTransfer = canReassignOrder(order, user, membersQuery.members);
    const isDelivery = order.fulfillment_type === 'DELIVERY';
    const deliveryAddress = getDeliveryAddress(order.address);
    const teamWarehouse = order.warehouse_workflow_version === 2;
    const waitingForWarehouse = order.legacy_delivery_blocked && !teamWarehouse;
    const unbatchedVolunteerOrder = !order.warehouse_workflow_version && order.warehouse_phase === 'NOT_BATCHED';
    const canAssign = !teamWarehouse && !['FULFILLED', 'CANCELLED'].includes(order.order_status) && shipment?.status !== 'DELIVERED';
    const currentName = shipment?.assigned_name || currentMember?.fullName || 'Đã phân công người phụ trách';
    const currentPhone = shipment?.assigned_phone || currentMember?.phone;
    const canShowAssignment = Boolean(canAssign && order.team?.code && !membersQuery.isError && !membersQuery.isLoading && assignableMembers.length > 0 && canTransfer);

    const handleAssign = async () => {
        if (!selectedMember || !canTransfer || orderQuery.isFetching || membersQuery.isFetching || membersQuery.isError || assignShipment.isPending) return;
        setAssignmentError('');
        try {
            await assignShipment.assign({ code: order.code, userId: selectedMember.userId ?? selectedMember.id });
            setConfirmOpen(false);
            setSelectedMemberId('');
            toast({ variant: 'success', title: 'Đã phân công người phụ trách', description: `${selectedMember.fullName || 'Thành viên'} nhận đơn ${order.code}.` });
            await orderQuery.refetch();
        } catch {
            setAssignmentError('Chưa thể lưu phân công. Làm mới đơn để kiểm tra kết quả và quyền xử lý trước khi thử lại.');
        }
    };

    return (
        <div className={`space-y-4 sm:space-y-5 ${canShowAssignment ? 'pb-24 lg:pb-0' : ''}`}>
            <div className="flex items-center justify-between gap-3">
                <Link href="/team/orders" className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium text-slate-600 underline-offset-4 hover:text-primary hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Danh sách đơn hàng</Link>
                <Button variant="ghost" className="min-h-11 gap-2 px-2 text-slate-500" onClick={() => void orderQuery.refetch()} disabled={orderQuery.isFetching}><RefreshCw className={`h-4 w-4 ${orderQuery.isFetching ? 'animate-spin' : ''}`} aria-hidden="true" />{orderQuery.isFetching ? 'Đang cập nhật…' : 'Làm mới'}</Button>
            </div>
            <h1 className="text-[26px] font-bold tracking-tight text-slate-950 sm:text-3xl">Chi tiết đơn hàng</h1>

            {waitingForWarehouse && <p className="surface bg-amber-50 px-4 py-3 text-sm text-amber-950">Kho chưa ghi nhận bàn giao đơn này.</p>}
            {(teamWarehouse || unbatchedVolunteerOrder) && user && (order.created_by_user_id === user.id || shipment?.assigned_user_id === user.id) && (
                <Link href={`/team/my-orders?q=${encodeURIComponent(order.code)}${order.team?.id ? `&teamId=${encodeURIComponent(order.team.id)}` : ''}`} className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-primary hover:underline">
                    <Package aria-hidden="true" className="size-4" /> Mở trong Đơn của tôi
                </Link>
            )}
            <article className="surface px-4 pb-0 pt-4 sm:px-6 sm:pt-6 lg:p-7">
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted/60 px-3 py-3 sm:px-4">
                    <div className="flex min-w-0 items-center gap-2.5"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-primary"><Package className="h-5 w-5" aria-hidden="true" /></span><p className="min-w-0 break-all text-lg font-bold tracking-tight text-slate-950 sm:text-xl">{order.code}</p></div>
                    {order.delivery_status ? <OrderDeliveryBadge status={order.delivery_status} fulfillmentType={order.fulfillment_type} /> : <StatusBadge status={shipment?.status ?? order.order_status} label={statusLabel(shipment?.status ?? order.order_status, order.fulfillment_type)} kind={shipment?.status ? 'shipment' : 'order'} className="shrink-0" />}
                </div>
                {order.created_at && <p className="mt-2.5 text-xs text-slate-500">Tạo lúc <time dateTime={order.created_at}>{formatDateTime(order.created_at)}</time>{order.team?.name ? ` · ${campaignLabel(order.team.name)}` : ''}</p>}

                <div className="grid items-start gap-0 lg:grid-cols-[minmax(0,1fr)_310px] lg:gap-8">
                    <div className="min-w-0 divide-y divide-slate-100">
                        <section className="py-5" aria-labelledby="customer-heading">
                            <div className="flex items-start gap-2.5">
                                <UserRound className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
                                <div className="min-w-0 flex-1"><h2 id="customer-heading" className="text-xs text-slate-500">Người nhận</h2><p className="mt-0.5 break-words text-[15px] font-semibold text-slate-950 sm:text-base">{order.full_name || 'Chưa có tên khách hàng'}</p><p className="mt-1 text-sm text-slate-600">{order.phone}</p></div>
                                <div className="flex shrink-0 gap-1.5">{order.phone && <Button variant="secondary" className="min-h-11 min-w-11 gap-1.5 rounded-xl px-2.5" asChild><a href={`tel:${order.phone}`} aria-label={order.phone}><Phone className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Gọi</span></a></Button>}{isDelivery && deliveryAddress && <Button variant="secondary" className="min-h-11 min-w-11 gap-1.5 rounded-xl px-2.5" asChild><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(deliveryAddress!)}`} target="_blank" rel="noopener noreferrer" aria-label="Mở bản đồ (tab mới)"><MapPin className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Bản đồ</span></a></Button>}</div>
                            </div>
                        </section>

                        <section className="flex gap-2.5 py-5" aria-labelledby="address-heading"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" /><div className="min-w-0"><h2 id="address-heading" className="text-xs text-slate-500">{isDelivery ? 'Địa chỉ giao hàng' : 'Điểm nhận hàng'}</h2><p className="mt-1 break-words text-sm leading-6 text-slate-800">{isDelivery ? deliveryAddress || 'Chưa có địa chỉ. Liên hệ khách hàng trước khi giao.' : order.fulfillment_type === 'PICKUP_SCHOOL' ? 'Nhận trực tiếp tại trường' : getFulfillmentLabel(order.fulfillment_type)}</p></div></section>
                        {order.note && <section className="py-4"><div className="rounded-xl bg-amber-50 px-3 py-3"><p className="mb-1 text-xs font-medium text-amber-800">Ghi chú đơn hàng</p><p className="whitespace-pre-wrap break-words text-sm text-amber-900">{order.note}</p></div></section>}

                        <section className="py-5" aria-labelledby="items-heading">
                            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                                <h2 id="items-heading" className="text-base font-semibold text-slate-950">Sản phẩm trong đơn</h2>
                                <p className="text-xs text-slate-500">{order.items.length} mặt hàng</p>
                            </div>
                            {order.items.length === 0 ? <p className="py-4 text-sm text-slate-500">Chưa có thông tin sản phẩm.</p> : <OrderItems items={order.items} />}
                            <div className="mt-4 rounded-2xl bg-orange-50/80 p-4">
                                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                                    <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">{shouldShowCashReminder(order.payment_method, order.payment_status, order.order_status) && order.payment_status === 'PENDING' ? <><Wallet className="h-5 w-5 text-orange-800" aria-hidden="true" />Chờ thanh toán khi nhận hàng</> : 'Tổng thanh toán'}</p>
                                    <p className="text-2xl font-semibold tracking-tight tabular-nums text-primary">{formatCurrency(order.grand_total_vnd)}</p>
                                </div>
                                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                                    <div><dt className="text-xs text-muted-foreground">Phương thức thanh toán</dt><dd className="mt-1"><OrderPaymentMethodBadge method={order.payment_method} /></dd></div>
                                    <div><dt className="text-xs text-muted-foreground">Trạng thái thanh toán</dt><dd className="mt-1"><StatusBadge status={order.payment_status} kind="payment" /></dd></div>
                                </dl>
                                {shouldShowCashReminder(order.payment_method, order.payment_status, order.order_status) && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-950">{CASH_ORDER_REMINDER}</p>}
                                <OrderPaymentMethodControl code={order.code} method={order.payment_method} paymentStatus={order.payment_status} orderStatus={order.order_status} className="mt-3 w-full" />
                                <OrderPaymentQr code={order.code} method={order.payment_method} paymentStatus={order.payment_status} orderStatus={order.order_status} className="mt-3 w-full" />
                            </div>
                        </section>
                        {!order.legacy_delivery_blocked && !teamWarehouse && <DeliveryProgress shipmentStatus={shipment?.status} orderStatus={order.order_status} fulfillmentType={order.fulfillment_type} />}
                    </div>

                    <aside className="min-w-0 border-t border-slate-100 pb-5 lg:border-0 lg:pb-0">
                        <section className="py-5" aria-labelledby="delivery-heading">
                            <h2 id="delivery-heading" className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-950"><Truck className="h-5 w-5 text-slate-600" aria-hidden="true" />{isDelivery ? 'Điều phối giao hàng' : 'Thông tin nhận hàng'}</h2>
                            <>
                                {!shipment && <p className="text-sm text-slate-600">Chưa có thông tin giao nhận</p>}
                                {isAssigned ? <div className="rounded-xl bg-muted/60 px-3 py-3"><p className="text-xs text-slate-500">Người phụ trách hiện tại</p><p className="mt-1 break-words text-sm font-semibold text-slate-950">{currentName}</p>{currentPhone && <a href={`tel:${currentPhone}`} className="inline-flex min-h-11 items-center gap-2 text-sm text-primary hover:underline"><Phone className="h-4 w-4" aria-hidden="true" />{currentPhone}</a>}</div> : shipment && <p className="text-sm text-slate-600">Chưa có người phụ trách.</p>}
                                {order.created_by_user_id && order.created_by_user_id === shipment?.assigned_user_id && <p className="mt-3 text-xs leading-5 text-slate-500">Tự gán người tạo: người tạo đang phụ trách đơn này.</p>}
                                {shipment?.pickup_eta && <p className="mt-3 text-xs leading-5 text-slate-500">Dự kiến lấy hàng: {formatDateTime(shipment.pickup_eta)}</p>}
                                {shipment?.delivered_at && <p className="mt-3 text-xs leading-5 text-slate-500">{isDelivery ? 'Đã giao' : 'Đã bàn giao'}: {formatDateTime(shipment.delivered_at)}</p>}
                                {canAssign && <div className="mt-4">
                                    {!order.team?.code ? <p className="text-sm text-slate-500">Chưa xác định được đội phụ trách. Vui lòng liên hệ quản trị viên.</p> : membersQuery.isError ? <div role="alert"><p className="text-sm text-rose-700">Không thể tải thành viên của đội.</p><Button variant="outline" className="mt-2 min-h-11" onClick={() => void membersQuery.refetch()}>Thử lại</Button></div> : membersQuery.isLoading ? <p role="status" className="text-sm text-slate-500">Đang tải danh sách thành viên…</p> : assignableMembers.length === 0 ? <p className="text-sm text-slate-500">Đội chưa có thành viên để phân công. Liên hệ quản trị viên để thêm thành viên.</p> : !canTransfer ? <p className="text-sm text-slate-500">Chỉ người tạo, người đang phụ trách, quản lý đội hoặc quản trị viên có thể chuyển phân công.</p> : <form id="team-assignment-form" onSubmit={(event) => { event.preventDefault(); if (selectedMember && canTransfer && !orderQuery.isFetching && !membersQuery.isFetching) { setAssignmentError(''); setConfirmOpen(true); } }}>
                                        <label htmlFor="team-assignee" className="mb-2 block text-sm font-medium text-slate-700">Người phụ trách trong đội</label>
                                        <select id="team-assignee" required value={selectedMemberId} onChange={(event) => setSelectedMemberId(event.target.value)} disabled={assignShipment.isPending || orderQuery.isFetching || membersQuery.isFetching} className="min-h-11 w-full rounded-xl border-0 bg-muted/70 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"><option value="">Chọn thành viên…</option>{assignableMembers.map((member) => <option key={member.id} value={member.id} disabled={member.userId === shipment?.assigned_user_id || member.id === shipment?.assigned_user_id}>{member.fullName || 'Thành viên'}{member.phone ? ` · ${member.phone}` : ''}</option>)}</select>

                                    </form>}
                                </div>}
                            </>
                        </section>

            {canShowAssignment && <footer className="fixed inset-x-0 bottom-0 z-30 bg-white/95 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-4px_24px_rgb(15_23_42/0.04)] backdrop-blur-xl lg:static lg:ml-auto lg:max-w-[310px] lg:bg-transparent lg:p-0 lg:shadow-none">
                <Button form="team-assignment-form" type="submit" disabled={!selectedMember || assignShipment.isPending || orderQuery.isFetching || membersQuery.isFetching} className="min-h-12 w-full gap-2 bg-primary hover:bg-primary/90"><Check className="h-4 w-4" aria-hidden="true" />{isAssigned ? 'Đổi người phụ trách' : 'Phân công người phụ trách'}</Button>
            </footer>}

                        <section className="border-t border-slate-100 py-5" aria-labelledby="status-heading">
                            <h2 id="status-heading" className="mb-3 text-sm font-semibold text-slate-950">Thông tin đơn hàng</h2>
                            <dl className="space-y-3 text-sm"><div className="flex items-center justify-between gap-3"><dt className="text-slate-500">Giao khách</dt><dd>{order.delivery_status ? <OrderDeliveryBadge status={order.delivery_status} fulfillmentType={order.fulfillment_type} /> : <StatusBadge status={order.order_status} kind="order" />}</dd></div>{order.warehouse_phase && <div className="flex flex-wrap items-center justify-between gap-3"><dt className="text-slate-500">Bàn giao hàng</dt><dd><OrderWarehouseBadge phase={order.warehouse_phase} /></dd></div>}{order.referral_code && <div className="flex items-center justify-between gap-3"><dt className="text-slate-500">Mã giới thiệu</dt><dd className="break-all font-mono text-slate-900">{order.referral_code}</dd></div>}{order.delivery_attempts > 0 && <div className="flex items-center justify-between gap-3"><dt className="text-slate-500">Số lần giao thất bại</dt><dd className="font-medium text-slate-900">{order.delivery_attempts}</dd></div>}{order.delivery_failed_reason && <div className="rounded-xl bg-rose-50 px-3 py-3"><dt className="mb-1 font-medium text-rose-700">Lý do giao thất bại</dt><dd className="break-words text-rose-800">{order.delivery_failed_reason}</dd></div>}{order.fulfilled_at && <div><dt className="mb-1 text-slate-500">{isDelivery ? 'Đã giao khách lúc' : 'Đã bàn giao lúc'}</dt><dd className="text-slate-900">{formatDateTime(order.fulfilled_at)}</dd></div>}{order.cancelled_at && <div className="rounded-xl bg-rose-50 px-3 py-3"><dt className="mb-1 font-medium text-rose-700">Đã hủy lúc {formatDateTime(order.cancelled_at)}</dt>{order.cancelled_reason && <dd className="break-words text-rose-800">{order.cancelled_reason}</dd>}</div>}</dl>
                        </section>
                    </aside>
                </div>
            </article>



            <Dialog open={confirmOpen} onOpenChange={(open) => { if (!assignShipment.isPending) setConfirmOpen(open); }}>
                <DialogContent className="rounded-[24px] border-0" showCloseButton={!assignShipment.isPending}>
                    <DialogHeader><DialogTitle>Phân công đơn {order.code}?</DialogTitle><DialogDescription>{selectedMember?.fullName || 'Thành viên đã chọn'} sẽ phụ trách đơn này.{isAssigned ? ' Phân công hiện tại sẽ được thay thế.' : ''}</DialogDescription></DialogHeader>
                    {assignmentError && <p role="alert" className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-700">{assignmentError}</p>}
                    <DialogFooter><Button variant="outline" className="min-h-11" disabled={assignShipment.isPending} onClick={() => setConfirmOpen(false)}>Quay lại</Button><Button className="min-h-11 bg-primary hover:bg-primary/90" disabled={assignShipment.isPending || !selectedMember || !canTransfer || orderQuery.isFetching || membersQuery.isFetching || membersQuery.isError} onClick={() => void handleAssign()}>{assignShipment.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}{assignShipment.isPending ? 'Đang lưu…' : 'Xác nhận phân công'}</Button></DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
