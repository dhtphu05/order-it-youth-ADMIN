import type { OrderResponseDto } from '@/lib/api/generated/models';

export interface ShipmentInfo {
    id?: string;
    status?: string;
    assigned_user_id?: string | null;
    assigned_name?: string | null;
    assigned_phone?: string | null;
    pickup_eta?: string | null;
    delivered_at?: string | null;
}

export type OperationalOrder = OrderResponseDto & {
    created_by_user_id?: string | null;
    created_at?: string;
    address?: string | null;
    note?: string | null;
    referral_code?: string | null;
    shipment?: ShipmentInfo | null;
    delivery_status?: string | null;
    warehouse_phase?: string | null;
    warehouse_workflow_version?: number;
    warehouse_batch_id?: string | null;
    legacy_delivery_blocked?: boolean;
    legacy_completion_blocked?: boolean;
};

export function getOrderAssigneeName(order: Pick<OperationalOrder, 'shipment'>) {
    const name = order.shipment?.assigned_name?.trim();
    return name || (order.shipment?.assigned_user_id ? 'Đã phân công' : 'Chưa phân công');
}

type ResponsibilityOrder = { order_status: string; created_by_user_id?: string | null; shipment?: ShipmentInfo | null };
type AssignmentMember = { id: string; userId?: string; role?: string };

export function isAssignableTeamMember(member: { role?: string; accountRole?: string }) {
    return member.accountRole === 'STAFF' && (member.role === 'STAFF' || member.role === 'MANAGER');
}

export function canReassignOrder(order: ResponsibilityOrder, actor: { id: string; role: string } | null | undefined, members: AssignmentMember[]) {
    if (!actor || ['FULFILLED', 'CANCELLED'].includes(order.order_status) || order.shipment?.status === 'DELIVERED') return false;
    if (actor.role === 'ADMIN') return true;
    const isManager = members.some((member) => (member.userId ?? member.id) === actor.id && member.role === 'MANAGER');
    if (isManager) return true;
    return actor.role === 'STAFF' && (order.created_by_user_id === actor.id || order.shipment?.assigned_user_id === actor.id);
}

export function getFulfillmentContext(fulfillmentType?: string) {
    const isPickup = fulfillmentType === 'PICKUP_SCHOOL';
    return {
        isPickup,
        startLabel: isPickup ? 'Bắt đầu chuẩn bị' : 'Bắt đầu giao hàng',
        completeLabel: isPickup ? 'Đã bàn giao' : 'Đã giao hàng',
        confirmationLabel: isPickup ? 'Xác nhận đã bàn giao' : 'Xác nhận đã giao',
        failureLabel: isPickup ? 'Bàn giao thất bại' : 'Giao hàng thất bại',
        failureReasonLabel: isPickup ? 'Lý do bàn giao thất bại' : 'Lý do giao thất bại',
        startNotice: isPickup ? 'Đã bắt đầu chuẩn bị' : 'Đã bắt đầu giao',
        completeNotice: isPickup ? 'Đã xác nhận bàn giao' : 'Đã xác nhận giao thành công',
        failureNotice: isPickup ? 'Đã ghi nhận bàn giao thất bại' : 'Đã ghi nhận giao thất bại',
        stages: ['PENDING', 'ASSIGNED', 'IN_TRANSIT', 'DELIVERED'].map((status) => ({ status, label: status === 'PENDING' ? 'Chờ nhận' : statusLabel(status, fulfillmentType) })),
    };
}

export interface ShipmentPage {
    data: OperationalOrder[];
    total: number;
    totalAmountVnd?: number | null;
    page: number;
    limit: number;
}

type RawShipmentOrder = Omit<Partial<OperationalOrder>, 'items'> & {
    items?: Array<Omit<OperationalOrder['items'][number], 'title'> & { title?: string; title_snapshot?: string }>;
};

interface ShipmentResponse {
    total: number;
    totalAmountVnd?: number | null;
    page: number;
    limit: number;
    data: Array<RawShipmentOrder & ShipmentInfo & { order?: RawShipmentOrder }>;
}

export function normalizeShipmentPage(response: ShipmentResponse): ShipmentPage {
    return {
        total: response.total,
        totalAmountVnd: response.totalAmountVnd,
        page: response.page,
        limit: response.limit,
        data: response.data.map((entry) => {
            const order = entry.order ?? entry;
            const shipment = entry.order ? {
                id: entry.id,
                status: entry.status,
                assigned_user_id: entry.assigned_user_id,
                assigned_name: entry.assigned_name,
                assigned_phone: entry.assigned_phone,
                pickup_eta: entry.pickup_eta,
                delivered_at: entry.delivered_at,
            } : entry.shipment ?? { status: 'PENDING' };
            const items = (order.items ?? []).map((item) => ({ ...item, title: item.title ?? item.title_snapshot ?? 'Sản phẩm' }));
            return { ...order, items, shipment } as OperationalOrder;
        }),
    };
}

export function getDeliveryActions(status?: string, orderStatus?: string) {
    const terminal = orderStatus === 'FULFILLED' || orderStatus === 'CANCELLED';
    return {
        canAssign: !terminal && status === 'PENDING',
        canStart: !terminal && status === 'ASSIGNED',
        canComplete: !terminal && status === 'IN_TRANSIT',
        canFail: !terminal && status === 'IN_TRANSIT',
    };
}

export function getTeamOverview(teams: Array<{ total_orders: number; total_revenue_vnd: number; orders_by_status: Record<string, number> }>) {
    const totalOrders = teams.reduce((sum, team) => sum + team.total_orders, 0);
    const totalRevenue = teams.reduce((sum, team) => sum + team.total_revenue_vnd, 0);
    const completedOrders = teams.reduce((sum, team) => sum + (team.orders_by_status.FULFILLED ?? 0), 0);
    const failedOrders = teams.reduce((sum, team) => sum + (team.orders_by_status.DELIVERY_FAILED ?? 0) + (team.orders_by_status.CANCELLED ?? 0), 0);
    return {
        totalOrders,
        totalRevenue,
        completedOrders,
        failedOrders,
        pendingOrders: Math.max(0, totalOrders - completedOrders - failedOrders),
        averageOrderValue: totalOrders ? totalRevenue / totalOrders : 0,
        successRate: totalOrders ? completedOrders / totalOrders * 100 : 0,
    };
}

export function statusLabel(status?: string, fulfillmentType?: string) {
    if (fulfillmentType === 'PICKUP_SCHOOL') {
        if (status === 'IN_TRANSIT') return 'Đang chuẩn bị';
        if (status === 'DELIVERED') return 'Đã bàn giao';
    }
    const labels: Record<string, string> = {
        CREATED: 'Mới tạo', PAID: 'Đã thanh toán', FULFILLING: 'Đang xử lý',
        DELIVERY_FAILED: 'Giao thất bại', FULFILLED: 'Hoàn tất', CANCELLED: 'Đã hủy',
        PENDING: 'Đang chờ', SUCCESS: 'Đã thanh toán', FAILED: 'Thất bại', REFUNDED: 'Đã hoàn tiền',
        ASSIGNED: 'Đã phân công', IN_TRANSIT: 'Đang giao', DELIVERED: 'Đã giao',
        DELIVERY: 'Giao cho khách', PICKUP_SCHOOL: 'Nhận tại trường',
        VIETQR: 'VietQR', CASH: 'Thanh toán khi nhận hàng', MANUAL_TRANSFER: 'Chuyển khoản',
    };
    return status ? labels[status] ?? status : 'Chưa có thông tin';
}

export function formatCurrency(value?: number) {
    return typeof value === 'number' ? `${value.toLocaleString('vi-VN')} đ` : '—';
}

export function formatDateTime(value?: string) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
}
