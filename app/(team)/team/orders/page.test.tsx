import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeamOrder } from '@/src/lib/hooks/useTeamOrders';
import TeamOrdersPage from './page';

const { list, statistics, refetchStats } = vi.hoisted(() => ({ list: vi.fn(), statistics: vi.fn(), refetchStats: vi.fn() }));
vi.mock('@/src/lib/hooks/useTeamOrders', () => ({ useTeamOrdersList: list }));
vi.mock('@/src/lib/hooks/useTeamStats', () => ({ useTeamStats: statistics }));

function emptyStatistics() {
    return { overview: { totalOrders: 0, totalRevenue: 0, completedOrders: 0, pendingOrders: 0, successRate: 0, averageOrderValue: 0 }, dailyStats: [], statusBreakdown: [], isError: false, isLoading: false, isFetching: false, refetch: refetchStats };
}

beforeEach(() => {
    statistics.mockReset().mockReturnValue(emptyStatistics());
    refetchStats.mockReset().mockResolvedValue(undefined);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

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

describe('team order payment preference filter', () => {
    beforeEach(() => {
        list.mockReset().mockReturnValue({ data: { data: [], total: 45, limit: 20, page: 1 }, isFetching: false, isLoading: false, isError: false, dataUpdatedAt: 0 });
    });

    it.each(['CASH', 'TRANSFER'])('sends %s with existing filters and resets pagination', (method) => {
        render(<TeamOrdersPage />);
        fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm đơn hàng' }), { target: { value: 'KH-1' } });
        fireEvent.click(screen.getByRole('button', { name: 'Tìm đơn hàng' }));
        fireEvent.click(screen.getByRole('button', { name: 'Lọc đơn hàng' }));
        fireEvent.change(screen.getByLabelText('Thanh toán'), { target: { value: 'SUCCESS' } });
        fireEvent.change(screen.getByLabelText('Hình thức nhận'), { target: { value: 'DELIVERY' } });
        fireEvent.keyDown(screen.getByLabelText('Hình thức nhận'), { key: 'Escape' });
        fireEvent.click(screen.getByRole('button', { name: 'Sau' }));
        fireEvent.click(screen.getByRole('button', { name: 'Lọc đơn hàng' }));
        fireEvent.change(screen.getByLabelText('Phương thức thanh toán'), { target: { value: method } });
        expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, q: 'KH-1', paymentStatus: 'SUCCESS', fulfillmentType: 'DELIVERY', paymentMethod: method }));
    });

    it('shows an active preference for an empty result and clears it', () => {
        render(<TeamOrdersPage />);
        fireEvent.click(screen.getByRole('button', { name: 'Lọc đơn hàng' }));
        fireEvent.change(screen.getByLabelText('Phương thức thanh toán'), { target: { value: 'CASH' } });
        fireEvent.keyDown(screen.getByLabelText('Phương thức thanh toán'), { key: 'Escape' });
        expect(screen.getByText('Không có đơn phù hợp')).toBeVisible();
        expect(screen.getByText('Đang áp dụng bộ lọc')).toBeVisible();
        fireEvent.click(screen.getAllByRole('button', { name: 'Xóa bộ lọc' })[0]);
        expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, paymentMethod: undefined }));
    });
});

describe('filtered team order totals', () => {
    function totalsQuery(extra = {}) {
        return { data: { data: [responsibilityOrder(null)], total: 37, totalAmountVnd: 2450000, limit: 20, page: 1 }, isFetching: false, isLoading: false, isError: false, dataUpdatedAt: 0, ...extra };
    }

    it('uses totals of all server matches rather than the visible row and preserves them across pages', () => {
        list.mockReturnValue(totalsQuery());
        render(<TeamOrdersPage />);
        const summary = screen.getByRole('region', { name: 'Tổng quan danh sách đơn' });
        expect(summary).toHaveTextContent('Tổng số đơn');
        expect(summary).toHaveTextContent('37');
        expect(summary).toHaveTextContent(/2[.\s]450[.\s]000/);
        fireEvent.click(screen.getByRole('button', { name: 'Sau' }));
        expect(summary).toHaveTextContent(/2[.\s]450[.\s]000/);
        fireEvent.click(screen.getByRole('button', { name: 'Lọc đơn hàng' }));
        fireEvent.change(screen.getByLabelText('Phương thức thanh toán'), { target: { value: 'CASH' } });
        list.mockReturnValue(totalsQuery({ data: { data: [], total: 0, totalAmountVnd: 0, limit: 20, page: 1 } }));
        fireEvent.change(screen.getByLabelText('Phương thức thanh toán'), { target: { value: 'TRANSFER' } });
        expect(summary).toHaveTextContent(/0\s*[đ₫]/);
        expect(summary).not.toHaveTextContent(/2[.\s]450[.\s]000/);
    });

    it.each([{ isFetching: true }, { isLoading: true }, { isError: true }])('hides old aggregate values while unavailable: %j', (state) => {
        list.mockReturnValue(totalsQuery(state));
        render(<TeamOrdersPage />);
        const summary = screen.getByRole('region', { name: 'Tổng quan danh sách đơn' });
        expect(summary).not.toHaveTextContent(/2[.\s]450[.\s]000/);
        expect(summary).not.toHaveTextContent('37');
    });
});

function responsibilityOrder(shipment: TeamOrder['shipment']): TeamOrder {
    return {
        code: 'OIY-OWNER', full_name: 'Khách kiểm thử cột phụ trách', phone: '0901234567',
        fulfillment_type: 'PICKUP_SCHOOL', payment_method: 'CASH', payment_status: 'PENDING',
        order_status: 'CREATED', grand_total_vnd: 50000, delivery_attempts: 0, items: [],
        created_by_user_id: 'creator-1', shipment,
    };
}

function mockOrder(order: TeamOrder) {
    list.mockReturnValue({ data: { data: [order], total: 1, limit: 20, page: 1 }, isFetching: false, isLoading: false, isError: false, dataUpdatedAt: 0 });
}

describe('team list payment and delivery identity', () => {
    it('separates a completed delivery from the outstanding payment on both layouts', () => {
        const delivered = { ...responsibilityOrder({ status: 'DELIVERED' }), order_status: 'FULFILLED', fulfillment_type: 'DELIVERY', delivery_status: 'DELIVERED', warehouse_phase: 'DELIVERED' } as TeamOrder;
        mockOrder(delivered);
        render(<TeamOrdersPage />);
        for (const container of [screen.getByRole('table'), screen.getByRole('article')]) {
            const view = within(container);
            expect(view.getByText('Đã giao khách')).toBeVisible();
            expect(view.getByText('Chờ thanh toán')).toBeVisible();
            expect(view.getByText('Thanh toán khi nhận hàng')).toBeVisible();
            expect(view.queryByText('Hoàn tất')).not.toBeInTheDocument();
        }
    });

    it('shows where the goods are and a separate delivery outcome', () => {
        const failed = { ...responsibilityOrder({ status: 'FAILED' }), fulfillment_type: 'DELIVERY', order_status: 'DELIVERY_FAILED', delivery_status: 'FAILED', warehouse_phase: 'AT_VOLUNTEER', delivery_attempts: 2, delivery_failed_reason: 'Khách hẹn lại' } as TeamOrder;
        mockOrder(failed);
        render(<TeamOrdersPage />);
        for (const container of [screen.getByRole('table'), screen.getByRole('article')]) {
            expect(within(container).getByText('TNV đang giữ hàng')).toBeVisible();
            expect(within(container).getByText('Giao thất bại')).toBeVisible();
            expect(within(container).getByText('Khách hẹn lại', { exact: false })).toBeVisible();
        }
    });

    it('highlights cash rows and exposes an order-specific QR on desktop and mobile', () => {
        mockOrder(responsibilityOrder(null));
        render(<TeamOrdersPage />);
        const table = screen.getByRole('table');
        expect(within(table).getAllByRole('row')[1]).toHaveAttribute('data-payment-method', 'CASH');
        expect(screen.getByRole('article')).toHaveAttribute('data-payment-method', 'CASH');
        expect(within(table).getByRole('button', { name: 'QR của đơn OIY-OWNER' })).toBeEnabled();
        expect(within(screen.getByRole('article')).getByRole('button', { name: 'QR của đơn OIY-OWNER' })).toBeEnabled();
    });

    it('keeps the cash label on desktop and mobile after payment succeeds', () => {
        mockOrder({ ...responsibilityOrder(null), payment_status: 'SUCCESS', fulfillment_type: 'DELIVERY' });
        render(<TeamOrdersPage />);
        for (const container of [screen.getByRole('table'), screen.getByRole('article')]) {
            expect(within(container).getByText('Thanh toán khi nhận hàng')).toBeVisible();
            expect(within(container).getByText('Giao cho khách')).toBeVisible();
        }
    });

    it('does not invent pickup for a missing fulfillment value', () => {
        mockOrder({ ...responsibilityOrder(null), fulfillment_type: undefined } as unknown as TeamOrder);
        render(<TeamOrdersPage />);
        for (const container of [screen.getByRole('table'), screen.getByRole('article')]) {
            expect(within(container).getByText('Chưa rõ hình thức nhận')).toBeVisible();
            expect(within(container).queryByText('Nhận tại trường')).not.toBeInTheDocument();
        }
    });
});

describe('team list current responsibility', () => {
    it('keeps the responsible person between customer and payment with matching table columns', () => {
        mockOrder(responsibilityOrder({ assigned_user_id: 'staff-2', assigned_name: 'Nguyễn Minh Anh' }));
        render(<TeamOrdersPage />);
        const table = screen.getByRole('table');
        expect(within(table).getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
            'Đơn hàng', 'Khách hàng', 'Người phụ trách', 'Thanh toán', 'Giao khách', 'Bàn giao hàng', 'Tổng tiền', 'Thao tác',
        ]);
        const cells = within(table).getAllByRole('row')[1].querySelectorAll('td');
        expect(cells).toHaveLength(8);
        expect(cells[2]).toHaveTextContent('Nguyễn Minh Anh');
        expect(table.querySelectorAll('col')).toHaveLength(8);
        expect(Array.from(table.querySelectorAll('col')).map((column) => column.style.width)).toEqual([
            '176px', '192px', '160px', '160px', '152px', '156px', '144px', '60px',
        ]);
    });

    it('updates desktop and mobile to the current assignee after a handover', () => {
        mockOrder(responsibilityOrder({ assigned_user_id: 'creator-1', assigned_name: 'Người tạo ban đầu' }));
        const view = render(<TeamOrdersPage />);
        expect(within(screen.getByRole('article')).getByText('Người tạo ban đầu')).toBeInTheDocument();
        mockOrder(responsibilityOrder({ assigned_user_id: 'staff-2', assigned_name: 'Người nhận bàn giao' }));
        view.rerender(<TeamOrdersPage />);
        expect(screen.queryByText('Người tạo ban đầu')).not.toBeInTheDocument();
        expect(within(screen.getByRole('article')).getByText('Người nhận bàn giao')).toBeInTheDocument();
        expect(within(screen.getByRole('table')).getByText('Người nhận bàn giao')).toBeInTheDocument();
    });

    it.each([
        [null, 'Chưa phân công'],
        [{ assigned_user_id: 'staff-2', assigned_name: '  ' }, 'Đã phân công'],
    ] as const)('shows an honest responsibility fallback for %j', (shipment, label) => {
        mockOrder(responsibilityOrder(shipment));
        render(<TeamOrdersPage />);
        expect(within(screen.getByRole('article')).getByText('Người phụ trách:', { exact: false }).parentElement).toHaveTextContent(label);
        expect(within(screen.getByRole('table')).getAllByRole('cell')[2]).toHaveTextContent(label);
        expect(screen.queryByText('creator-1')).not.toBeInTheDocument();
    });
});


describe('team performance disclosure', () => {
    function openPerformance() {
        const details = screen.getByText('Hiệu suất của đội').closest('details')!;
        fireEvent.click(details.querySelector('summary')!);
        return details;
    }

    beforeEach(() => mockOrder(responsibilityOrder(null)));

    it('replaces loading with the current summary and chart when requests succeed', () => {
        statistics.mockReturnValue({ ...emptyStatistics(), isLoading: true });
        const view = render(<TeamOrdersPage />);
        const details = openPerformance();
        expect(within(details).getByRole('status')).toHaveTextContent('Đang tải thống kê');
        vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, width: 600, height: 256, top: 0, left: 0, right: 600, bottom: 256, toJSON: () => ({}) });
        statistics.mockReturnValue({ ...emptyStatistics(), overview: { ...emptyStatistics().overview, totalOrders: 12, totalRevenue: 50000 }, dailyStats: [{ date: '2026-12-04', total_orders: 12, revenue: 50000 }] });
        view.rerender(<TeamOrdersPage />);
        expect(within(details).queryByText('Đang tải thống kê…')).not.toBeInTheDocument();
        expect(within(details).getByText('12')).toBeInTheDocument();
        expect(within(details).getByRole('img', { name: 'Biểu đồ số đơn hàng và doanh thu theo từng ngày' })).toBeInTheDocument();
    });

    it('shows a retryable error even if the other request is still pending, and locks an active retry', () => {
        statistics.mockReturnValue({ ...emptyStatistics(), isError: true, isLoading: true });
        const view = render(<TeamOrdersPage />);
        const details = openPerformance();
        expect(within(details).getByRole('alert')).toHaveTextContent('Không thể tải thống kê');
        expect(within(details).queryByRole('status')).not.toBeInTheDocument();
        fireEvent.click(within(details).getByRole('button', { name: 'Thử lại' }));
        expect(refetchStats).toHaveBeenCalledOnce();
        statistics.mockReturnValue({ ...emptyStatistics(), isError: true, isFetching: true });
        view.rerender(<TeamOrdersPage />);
        expect(within(details).getByRole('button', { name: 'Đang thử lại…' })).toBeDisabled();
    });

    it('renders an empty period as no data rather than an endless loader', () => {
        render(<TeamOrdersPage />);
        const details = openPerformance();
        expect(within(details).getByText('Chưa có dữ liệu trong khoảng thời gian này.')).toBeInTheDocument();
        expect(within(details).getByText('Chưa có dữ liệu trạng thái.')).toBeInTheDocument();
        expect(within(details).queryByRole('status')).not.toBeInTheDocument();
        expect(within(details).queryByRole('alert')).not.toBeInTheDocument();
    });

    it('requests complete 7-day and 30-day windows when the selected range changes', () => {
        render(<TeamOrdersPage />);
        const details = openPerformance();
        const periodDays = () => {
            const range = statistics.mock.calls.at(-1)![0];
            return (Date.parse(range.to) - Date.parse(range.from) + 1) / 86400000;
        };
        expect(periodDays()).toBe(7);
        fireEvent.click(within(details).getByRole('button', { name: '30 ngày gần đây' }));
        expect(periodDays()).toBe(30);
        expect(within(details).getByRole('button', { name: '30 ngày gần đây' })).toHaveAttribute('aria-pressed', 'true');
        fireEvent.click(within(details).getByRole('button', { name: '7 ngày gần đây' }));
        expect(periodDays()).toBe(7);
    });
});
