import { StatusBadge } from '@/components/ui/status-badge';

const deliveryLabels: Record<string, string> = {
    WAITING_HANDOVER: 'Chờ trưởng nhóm bàn giao',
    UNASSIGNED: 'Chưa phân công',
    READY: 'Sẵn sàng giao',
    IN_TRANSIT: 'Đang giao',
    FAILED: 'Giao thất bại',
    DELIVERED: 'Đã giao khách',
    CANCELLED: 'Đã hủy',
};

const warehouseLabels: Record<string, { label: string; tone: string }> = {
    NOT_BATCHED: { label: 'Chưa gom đợt', tone: 'PENDING' },
    AT_CENTRAL: { label: 'Chờ kho tổng giao', tone: 'PENDING' },
    NEEDS_STOCK: { label: 'Chờ bổ sung hàng', tone: 'PENDING' },
    AT_LEADER: { label: 'Trưởng nhóm đang giữ hàng', tone: 'ASSIGNED' },
    AT_VOLUNTEER: { label: 'TNV đang giữ hàng', tone: 'ASSIGNED' },
    DELIVERED: { label: 'Đã bàn giao cho TNV', tone: 'SUCCESS' },
    CANCELLED: { label: 'Đã hủy', tone: 'CANCELLED' },
};

export function getOrderDeliveryLabel(status?: string | null, fulfillmentType?: string) {
    if (fulfillmentType === 'PICKUP_SCHOOL') {
        if (status === 'IN_TRANSIT') return 'Đang chuẩn bị';
        if (status === 'DELIVERED') return 'Đã bàn giao';
        if (status === 'READY') return 'Sẵn sàng bàn giao';
        if (status === 'FAILED') return 'Bàn giao thất bại';
    }
    return (status && deliveryLabels[status]) || 'Chưa rõ tiến độ';
}

export function OrderDeliveryBadge({ status, className, fulfillmentType, label }: {
    status?: string | null;
    className?: string;
    fulfillmentType?: string;
    label?: string;
}) {
    const tone = status === 'WAITING_HANDOVER' ? 'PENDING' : status === 'READY' ? 'ASSIGNED' : status;
    return <StatusBadge kind="shipment" status={tone} label={label ?? getOrderDeliveryLabel(status, fulfillmentType)} className={className} />;
}

export function OrderWarehouseBadge({ phase }: { phase?: string | null }) {
    const warehouse = phase ? warehouseLabels[phase] : undefined;
    if (!warehouse) return <span className="text-xs text-muted-foreground">—</span>;
    return <StatusBadge status={warehouse.tone} label={warehouse.label} />;
}

export function getOrderWarehouseLabel(phase: string) {
    return warehouseLabels[phase]?.label;
}
