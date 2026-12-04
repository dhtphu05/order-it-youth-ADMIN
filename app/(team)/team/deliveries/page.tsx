'use client';

import { PageHeader } from '@/components/ui/page-header';
import { ShipperOrdersList } from '@/components/shipper/shipper-orders-list';

export default function TeamDeliveriesPage() {
    return (
        <div className="min-w-0 space-y-6">
            <PageHeader title="Đơn tôi phụ trách" description="Chuẩn bị, giao hàng và bàn giao các đơn được phân công cho bạn." />
            <ShipperOrdersList />
        </div>
    );
}
