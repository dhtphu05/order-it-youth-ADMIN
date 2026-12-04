'use client';

import { PageHeader } from '@/components/ui/page-header';
import { ShipperOrdersList } from '@/components/shipper/shipper-orders-list';

export default function TeamDeliveriesPage() {
    return (
        <div className="min-w-0 space-y-6">
            <PageHeader area="Không gian đội" title="Đơn tôi phụ trách" />
            <ShipperOrdersList />
        </div>
    );
}
