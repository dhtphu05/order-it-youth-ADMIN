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
        for (const container of [screen.getByRole('article'), screen.getByRole('table')]) {
            expect(within(container).getByText(label)).toBeInTheDocument();
        }
    });
});

describe('team order payment preference filter', () => {
    beforeEach(() => {
        list.mockReset().mockReturnValue({ data: { data: [], total: 0, limit: 20, page: 1 }, isFetching: false, isLoading: false, isError: false, dataUpdatedAt: 0 });
    });

    it.each(['CASH', 'TRANSFER'])('sends %s with existing filters and resets pagination', (method) => {
        mockOrder(responsibilityOrder(null), 45);
        render(<TeamOrdersPage />);
        fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm đơn hàng' }), { target: { value: '0901234567' } });
        fireEvent.click(screen.getByRole('button', { name: 'Tìm đơn hàng' }));
        fireEvent.click(screen.getByRole('button', { name: 'Lọc đơn hàng' }));
        fireEvent.change(screen.getByLabelText('Thanh toán'), { target: { value: 'SUCCESS' } });
        fireEvent.change(screen.getByLabelText('Hình thức nhận'), { target: { value: 'DELIVERY' } });
        fireEvent.keyDown(screen.getByLabelText('Hình thức nhận'), { key: 'Escape' });
        fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
        expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));
        fireEvent.click(screen.getByRole('button', { name: 'Lọc đơn hàng' }));
        fireEvent.change(screen.getByLabelText('Phương thức thanh toán'), { target: { value: method } });
        expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, q: '0901234567', paymentStatus: 'SUCCESS', fulfillmentType: 'DELIVERY', paymentMethod: method }));
    });

    it('combines completed orders with existing team list filters and can clear them', () => {
        mockOrder(responsibilityOrder(null), 45);
        render(<TeamOrdersPage />);
        fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm đơn hàng' }), { target: { value: '0901234567' } });
        fireEvent.click(screen.getByRole('button', { name: 'Tìm đơn hàng' }));
        fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
        fireEvent.click(screen.getByRole('button', { name: 'Lọc đơn hàng' }));
        fireEvent.change(screen.getByLabelText('Thanh toán'), { target: { value: 'PENDING' } });
        const progress = screen.getByLabelText('Tiến độ giao');
        expect(within(progress).getByRole('option', { name: 'Đã hoàn tất' })).toHaveValue('DELIVERED');
        fireEvent.change(progress, { target: { value: 'DELIVERED' } });
        expect(list).toHaveBeenLastCalledWith(expect.objectContaining({
            page: 1, q: '0901234567', paymentStatus: 'PENDING', deliveryStatus: 'DELIVERED',
        }));
        fireEvent.keyDown(progress, { key: 'Escape' });
        fireEvent.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }));
        expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ deliveryStatus: undefined }));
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
        expect(within(summary).getByText('37 đơn')).toBeVisible();
        expect(summary).toHaveTextContent(/2[.\s]450[.\s]000/);
        expect(screen.getByRole('button', { name: 'Trang 1' })).toHaveAttribute('aria-current', 'page');
        expect(screen.getByRole('button', { name: 'Trang trước' })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Trang 2' }));
        expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));
        expect(screen.getByRole('button', { name: 'Trang 2' })).toHaveAttribute('aria-current', 'page');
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

function mockOrder(order: TeamOrder, total = 1) {
    list.mockReturnValue({ data: { data: [order], total, limit: 20, page: 1 }, isFetching: false, isLoading: false, isError: false, dataUpdatedAt: 0 });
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
            expect(view.getByText('Khi nhận hàng')).toBeVisible();
            expect(view.getByText('Thanh toán khi nhận hàng')).toBeInTheDocument();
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

    it('highlights cash rows and exposes separate QR and detail actions on desktop and mobile', () => {
        mockOrder(responsibilityOrder(null));
        render(<TeamOrdersPage />);
        const row = within(screen.getByRole('table')).getAllByRole('row')[1];
        for (const container of [row, screen.getByRole('article')]) {
            const view = within(container);
            expect(container).toHaveAttribute('data-payment-method', 'CASH');
            const qr = view.getByRole('button', { name: 'QR của đơn OIY-OWNER' });
            expect(qr).toBeEnabled();
            expect(qr).toHaveTextContent('QR');
            const detail = view.getByRole('link', { name: 'Chi tiết đơn OIY-OWNER' });
            expect(detail).toHaveAttribute('href', '/team/orders/OIY-OWNER');
            expect(detail).toHaveTextContent('Chi tiết');
            expect(detail).not.toContainElement(qr);
            expect(view.getAllByRole('link').filter(link => link.getAttribute('href') === '/team/orders/OIY-OWNER')).toEqual([detail]);
        }
    });

    it('keeps the cash label on desktop and mobile after payment succeeds', () => {
        mockOrder({ ...responsibilityOrder(null), payment_status: 'SUCCESS', fulfillment_type: 'DELIVERY' });
        render(<TeamOrdersPage />);
        for (const container of [screen.getByRole('table'), screen.getByRole('article')]) {
            expect(within(container).getByText('Khi nhận hàng')).toBeVisible();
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
    it('aligns six desktop columns with the customer under the order and the separate assignee', () => {
        mockOrder(responsibilityOrder({ assigned_user_id: 'staff-2', assigned_name: 'Nguyễn Minh Anh' }));
        render(<TeamOrdersPage />);
        const table = screen.getByRole('table');
        expect(within(table).getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
            'Đơn hàng', 'Người phụ trách', 'Giao khách', 'Thanh toán', 'Tổng tiền', 'Thao tác',
        ]);
        const cells = within(table).getAllByRole('row')[1].querySelectorAll('td');
        expect(cells).toHaveLength(6);
        expect(cells[0]).toHaveTextContent('Khách kiểm thử cột phụ trách');
        expect(cells[1]).toHaveTextContent('Nguyễn Minh Anh');
        expect(cells[2]).toHaveTextContent('Nhận tại trường');
        expect(cells[3]).toHaveTextContent('Chờ thanh toán');
        expect(table.querySelectorAll('col')).toHaveLength(6);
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
        const card = within(screen.getByRole('article'));
        const responsibility = card.getByText('Phụ trách');
        expect(within(responsibility).getByText(label)).toBeVisible();
        expect(within(screen.getByRole('table')).getAllByRole('cell')[1]).toHaveTextContent(label);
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
