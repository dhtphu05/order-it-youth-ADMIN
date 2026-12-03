import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TeamOrder } from '@/src/lib/hooks/useTeamOrders';
import TeamOrdersPage from './page';

const { list } = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('@/src/lib/hooks/useTeamOrders', () => ({ useTeamOrdersList: list }));
vi.mock('@/src/lib/hooks/useTeamStats', () => ({ useTeamStats: () => ({ overview: { totalOrders: 0, totalRevenue: 0, completedOrders: 0, pendingOrders: 0, successRate: 0, averageOrderValue: 0 }, dailyStats: [], statusBreakdown: [], isError: false, isLoading: false }) }));

describe('team list fulfillment status', () => {
    it.each([
        ['PICKUP_SCHOOL', 'IN_TRANSIT', 'Đang chuẩn bị'],
        ['PICKUP_SCHOOL', 'DELIVERED', 'Đã bàn giao'],
        ['DELIVERY', 'IN_TRANSIT', 'Đang giao'],
        ['DELIVERY', 'DELIVERED', 'Đã giao'],
    ] as const)('describes %s %s accurately on desktop and mobile', (fulfillmentType, shipmentStatus, label) => {
        const order: TeamOrder = { code: 'OIY-1', full_name: 'Khách kiểm thử', phone: '0901234567', fulfillment_type: fulfillmentType, payment_method: 'VIETQR', payment_status: 'SUCCESS', order_status: 'FULFILLING', grand_total_vnd: 50000, delivery_attempts: 0, items: [], shipment: { status: shipmentStatus } };
        list.mockReturnValue({ data: { data: [order], total: 1, limit: 20, page: 1 }, isFetching: false, isLoading: false, isError: false, dataUpdatedAt: 0 });
        render(<TeamOrdersPage />);
        expect(within(screen.getByRole('article')).getByText(label)).toBeInTheDocument();
        expect(within(screen.getByRole('table')).getByText(label)).toBeInTheDocument();
        expect(within(screen.getByRole('article')).getByRole('link', { name: 'Xem chi tiết' })).toHaveAttribute('href', '/team/orders/OIY-1');
    });
});
