import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ShipperOrdersList } from './shipper-orders-list';
import type { OperationalOrder } from '@/src/lib/utils/team-operations';

vi.mock("@/components/orders/order-payment-method-control", () => ({
    OrderPaymentMethodControl: ({ code }: { code: string }) => <div role="group" aria-label={`Sửa phương thức ${code}`} />,
}));

vi.mock('@/src/lib/hooks/useStorefrontCatalog', () => ({
  useStorefrontCatalog: () => ({ products: [], combos: [], isLoading: false, isFetching: false, error: null }),
}));

const mocks = vi.hoisted(() => ({ my: vi.fn(), unassigned: vi.fn(), assign: vi.fn(), start: vi.fn(), complete: vi.fn(), fail: vi.fn(), toast: vi.fn(), pending: false }));
vi.mock('@/components/ui/use-toast', () => ({ toast: mocks.toast }));
vi.mock('@/src/lib/useCurrentUser', () => ({ useCurrentUser: () => ({ user: { id: 'shipper-1' } }) }));
vi.mock('@/src/lib/hooks/useTeamShipments', () => ({
    useMyShipments: mocks.my,
    useUnassignedShipments: mocks.unassigned,
    useAssignOrderToSelf: () => ({ mutateAsync: mocks.assign, isPending: mocks.pending }),
    useStartDelivery: () => ({ mutateAsync: mocks.start, isPending: mocks.pending }),
    useMarkDelivered: () => ({ mutateAsync: mocks.complete, isPending: mocks.pending }),
    useMarkFailed: () => ({ mutateAsync: mocks.fail, isPending: mocks.pending }),
}));

const order: OperationalOrder = {
    code: 'OIY-123', full_name: 'Nguyễn Văn A', phone: '0901234567',
    fulfillment_type: 'DELIVERY', payment_method: 'CASH', payment_status: 'PENDING',
    order_status: 'PAID', delivery_attempts: 0, grand_total_vnd: 100000,
    items: [{ title: 'Áo IT', quantity: 1, unit_price_vnd: 100000, line_total_vnd: 100000 }],
    shipment: { status: 'ASSIGNED', assigned_user_id: 'shipper-1' },
};
const query = (orders = [order]) => {
    const data = { data: orders, total: orders.length ? 25 : 0, page: 1, limit: 12 };
    return { data, isLoading: false, isFetching: false, isError: false, refetch: vi.fn().mockResolvedValue({ data, isError: false }) };
};

beforeEach(() => {
    vi.clearAllMocks();
    mocks.pending = false;
    mocks.my.mockReturnValue(query());
    mocks.unassigned.mockReturnValue(query([]));
    mocks.start.mockResolvedValue({ ok: true });
    mocks.assign.mockResolvedValue({ ok: true });
    mocks.complete.mockResolvedValue({ ok: true });
    mocks.fail.mockResolvedValue({ ok: true });
});

describe('shipper workflow', () => {
    it('gives the next step and removes start for an already assigned order waiting for warehouse handover', () => {
        const waiting = { ...order, legacy_delivery_blocked: true, delivery_status: 'WAITING_HANDOVER', warehouse_phase: 'NOT_BATCHED' } as OperationalOrder;
        mocks.my.mockReturnValue(query([waiting]));
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        const dialog = within(screen.getByRole('dialog'));
        expect(dialog.getByText(/trưởng nhóm xác nhận bàn giao đủ hàng/i)).toBeVisible();
        expect(dialog.queryByRole('button', { name: 'Bắt đầu giao hàng' })).not.toBeInTheDocument();
        expect(dialog.getByRole('link', { name: 'Xem chi tiết đơn' })).toHaveAttribute('href', '/team/orders/OIY-123');
        expect(mocks.start).not.toHaveBeenCalled();
    });

    it('rejects a latest read that becomes warehouse managed before starting', async () => {
        const waiting = { ...order, legacy_delivery_blocked: true, delivery_status: 'WAITING_HANDOVER' } as OperationalOrder;
        const current = query();
        current.refetch.mockResolvedValue({ ...query([waiting]), isError: false });
        mocks.my.mockReturnValue(current);
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu giao hàng' }));
        expect(await screen.findByRole('alert')).toHaveTextContent(/Thông tin hoặc quyền xử lý đơn đã thay đổi/);
        expect(mocks.start).not.toHaveBeenCalled();
    });

    it('shows filtered full-result totals for assigned and unassigned lists, rather than page values', () => {
        mocks.my.mockReturnValue({ ...query(), data: { data: [order], total: 25, totalAmountVnd: 9750000, page: 1, limit: 12 } });
        mocks.unassigned.mockReturnValue({ ...query(), data: { data: [order], total: 4, totalAmountVnd: 890000, page: 1, limit: 12 } });
        render(<ShipperOrdersList />);
        const summary = screen.getByRole('region', { name: 'Tổng quan danh sách đơn' });
        expect(summary).toHaveTextContent('25');
        expect(summary).toHaveTextContent(/9[.\s]750[.\s]000/);
        fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
        expect(summary).toHaveTextContent(/9[.\s]750[.\s]000/);
        fireEvent.change(screen.getByLabelText('Phương thức thanh toán'), { target: { value: 'CASH' } });
        fireEvent.click(screen.getByRole('button', { name: 'Đơn chưa nhận' }));
        expect(summary).toHaveTextContent('4');
        expect(summary).toHaveTextContent(/890[.\s]000/);
        expect(summary).not.toHaveTextContent(/9[.\s]750[.\s]000/);
    });

    it('hides old shipment totals during refresh or an error', () => {
        const old = { ...query(), data: { data: [order], total: 25, totalAmountVnd: 9750000, page: 1, limit: 12 } };
        mocks.my.mockReturnValue({ ...old, isFetching: true });
        const view = render(<ShipperOrdersList />);
        const summary = screen.getByRole('region', { name: 'Tổng quan danh sách đơn' });
        expect(summary).not.toHaveTextContent(/9[.\s]750[.\s]000/);
        mocks.my.mockReturnValue({ ...old, isError: true });
        view.rerender(<ShipperOrdersList />);
        expect(summary).not.toHaveTextContent(/9[.\s]750[.\s]000/);
    });

    it('filters assigned orders by payment preference while keeping search and status', () => {
        render(<ShipperOrdersList />);
        fireEvent.change(screen.getByRole('textbox', { name: 'Tìm đơn hàng' }), { target: { value: 'OIY' } });
        fireEvent.click(screen.getByRole('button', { name: 'Tìm kiếm' }));
        fireEvent.change(screen.getByLabelText('Trạng thái xử lý'), { target: { value: 'DELIVERED' } });
        fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
        fireEvent.change(screen.getByLabelText('Phương thức thanh toán'), { target: { value: 'CASH' } });
        expect(mocks.my).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, q: 'OIY', status: 'DELIVERED', paymentMethod: 'CASH' }), true);
        fireEvent.change(screen.getByLabelText('Phương thức thanh toán'), { target: { value: 'TRANSFER' } });
        expect(mocks.my).toHaveBeenLastCalledWith(expect.objectContaining({ paymentMethod: 'TRANSFER' }), true);
        fireEvent.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }));
        expect(mocks.my).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, q: undefined, status: undefined, paymentMethod: undefined }), true);
    });

    it('keeps the method filter when switching to unassigned orders and can clear an empty result', () => {
        render(<ShipperOrdersList />);
        fireEvent.change(screen.getByLabelText('Phương thức thanh toán'), { target: { value: 'CASH' } });
        fireEvent.click(screen.getByRole('button', { name: 'Đơn chưa nhận' }));
        expect(mocks.unassigned).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, paymentMethod: 'CASH', status: undefined }), true);
        expect(screen.getByText('Không có đơn khớp bộ lọc')).toBeVisible();
        fireEvent.click(screen.getAllByRole('button', { name: 'Xóa bộ lọc' })[0]);
        expect(mocks.unassigned).toHaveBeenLastCalledWith(expect.objectContaining({ paymentMethod: undefined }), true);
    });

    it('keeps the cash label and QR in a delivered order without changing shipment state', () => {
        mocks.my.mockReturnValue(query([{ ...order, order_status: 'FULFILLED', payment_status: 'SUCCESS', shipment: { status: 'DELIVERED', assigned_user_id: 'shipper-1' } }]));
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        const dialog = within(screen.getByRole('dialog'));
        expect(dialog.getByText('Thanh toán khi nhận hàng')).toBeVisible();
        expect(dialog.getByRole('button', { name: 'QR của đơn' })).toBeEnabled();
        expect(mocks.complete).not.toHaveBeenCalled();
    });

    it('keeps the cash label without a remittance prompt for a cancelled delivery', () => {
        mocks.my.mockReturnValue(query([{ ...order, order_status: 'CANCELLED' }]));
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        const dialog = within(screen.getByRole('dialog'));
        expect(dialog.getByText('Thanh toán khi nhận hàng')).toBeVisible();
        expect(dialog.queryByText(/Nếu đã thu tiền mặt của khách/)).not.toBeInTheDocument();
    });

    it('shows the current responsible person after the customer on desktop and in the mobile card', () => {
        mocks.my.mockReturnValue(query([{ ...order, created_by_user_id: 'original-creator', shipment: { status: 'ASSIGNED', assigned_user_id: 'shipper-1', assigned_name: 'Nguyễn Minh Anh' } }]));
        const view = render(<ShipperOrdersList />);
        const table = screen.getByRole('table', { name: 'Đơn phụ trách và tiến trình xử lý' });
        expect(within(table).getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['Mã đơn', 'Khách hàng', 'Người phụ trách', 'Hình thức nhận', 'Tổng tiền', 'Trạng thái phụ trách', 'Chi tiết']);
        const row = within(table).getAllByRole('row')[1];
        expect(within(row).getAllByRole('cell')).toHaveLength(7);
        expect(within(row).getAllByRole('cell')[2]).toHaveTextContent('Nguyễn Minh Anh');
        expect(within(screen.getByRole('article')).getByText('Nguyễn Minh Anh')).toBeInTheDocument();

        mocks.my.mockReturnValue(query([{ ...order, created_by_user_id: 'original-creator', shipment: { status: 'ASSIGNED', assigned_user_id: 'next-staff', assigned_name: 'Trần Thảo Nguyên' } }]));
        view.rerender(<ShipperOrdersList />);
        expect(within(table).queryByText('Nguyễn Minh Anh')).not.toBeInTheDocument();
        expect(within(table).getByText('Trần Thảo Nguyên')).toBeInTheDocument();
        expect(within(screen.getByRole('article')).getByText('Trần Thảo Nguyên')).toBeInTheDocument();
    });

    it.each([
        [{ status: 'ASSIGNED', assigned_user_id: 'shipper-1' }, 'Đã phân công'],
        [{ status: 'ASSIGNED', assigned_user_id: 'shipper-1', assigned_name: '   ' }, 'Đã phân công'],
        [null, 'Chưa phân công'],
    ] as const)('uses an honest responsibility fallback for missing assignee details %#', (shipment, label) => {
        mocks.my.mockReturnValue(query([{ ...order, shipment }]));
        render(<ShipperOrdersList />);
        const table = within(screen.getByRole('table', { name: 'Đơn phụ trách và tiến trình xử lý' }));
        expect(within(table.getAllByRole('cell')[2]).getByText(label)).toBeInTheDocument();
        expect(within(screen.getByRole('article')).getByText('Người phụ trách:', { exact: false })).toHaveTextContent(label);
    });

    it('starts preparation for an assigned pickup without phone or map links', async () => {
        mocks.my.mockReturnValue(query([{ ...order, fulfillment_type: 'PICKUP_SCHOOL', phone: '', address: undefined, shipment: { status: 'ASSIGNED', assigned_user_id: 'shipper-1' } }]));
        render(<ShipperOrdersList />);
        expect(screen.queryByRole('link')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        const dialog = screen.getByRole('dialog');
        expect(within(dialog).getByText('Nhận tại trường')).toBeInTheDocument();
        expect(within(dialog).queryByRole('link', { name: /Gọi|bản đồ/ })).not.toBeInTheDocument();
        expect(within(dialog).getByRole('link', { name: 'Chuyển người phụ trách' })).toHaveAttribute('href', `/team/orders/${order.code}`);
        fireEvent.click(within(dialog).getByRole('button', { name: 'Bắt đầu chuẩn bị' }));
        await waitFor(() => expect(mocks.start).toHaveBeenCalledExactlyOnceWith({ code: order.code, data: {} }));
        expect(mocks.assign).not.toHaveBeenCalled();
        expect(screen.getByRole('status')).toHaveTextContent('Đã bắt đầu chuẩn bị');
    });

    it('completes pickup handover with explicit confirmation and pickup status labels', async () => {
        mocks.my.mockReturnValue(query([{ ...order, fulfillment_type: 'PICKUP_SCHOOL', shipment: { status: 'IN_TRANSIT', assigned_user_id: 'shipper-1' } }]));
        render(<ShipperOrdersList />);
        expect(within(screen.getByRole('article')).getByText('Đang chuẩn bị')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        fireEvent.click(screen.getByRole('button', { name: 'Đã bàn giao' }));
        expect(mocks.complete).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Xác nhận đã bàn giao' }));
        await waitFor(() => expect(mocks.complete).toHaveBeenCalledExactlyOnceWith(order.code));
        expect(screen.getByRole('status')).toHaveTextContent('Đã xác nhận bàn giao');
    });

    it('does not let the creator process a pickup after it was transferred to another assignee', () => {
        mocks.my.mockReturnValue(query([{ ...order, created_by_user_id: 'shipper-1', fulfillment_type: 'PICKUP_SCHOOL', shipment: { status: 'ASSIGNED', assigned_user_id: 'other-staff' } }]));
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        expect(screen.getByRole('button', { name: 'Bắt đầu chuẩn bị' })).toBeDisabled();
        expect(mocks.start).not.toHaveBeenCalled();
    });

    it('shows a retryable API error instead of claiming there are no orders', () => {
        mocks.my.mockReturnValue({ ...query([]), isError: true });
        render(<ShipperOrdersList />);
        expect(screen.getByRole('alert')).toHaveTextContent('Chưa tải được danh sách đơn phụ trách');
        expect(screen.queryByText('Bạn chưa có đơn phụ trách')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
    });

    it('sends pagination and submitted search to the server', () => {
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
        expect(mocks.my).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }), true);
        fireEvent.change(screen.getByLabelText('Tìm đơn hàng'), { target: { value: 'OIY-123' } });
        fireEvent.click(screen.getByRole('button', { name: 'Tìm kiếm' }));
        expect(mocks.my).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, q: 'OIY-123' }), true);
    });

    it('keeps the detail open with actionable feedback when starting delivery fails', async () => {
        mocks.start.mockRejectedValue(new Error('network failure'));
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        const dialog = screen.getByRole('dialog');
        expect(within(dialog).getByText('Áo IT')).toBeInTheDocument();
        fireEvent.click(within(dialog).getByRole('button', { name: 'Bắt đầu giao hàng' }));
        await waitFor(() => expect(within(dialog).getByRole('alert')).toHaveTextContent('Không thể cập nhật đơn hàng'));
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(mocks.start).toHaveBeenCalledWith({ code: 'OIY-123', data: {} });
    });

    it('does not offer delivery mutations for a fulfilled order', () => {
        mocks.my.mockReturnValue(query([{ ...order, order_status: 'FULFILLED', shipment: { status: 'DELIVERED' } }]));
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        const dialog = screen.getByRole('dialog');
        expect(within(dialog).queryByRole('button', { name: 'Bắt đầu giao hàng' })).not.toBeInTheDocument();
        expect(within(dialog).queryByRole('button', { name: 'Đã giao hàng' })).not.toBeInTheDocument();
    });

    it('requires a failure reason before sending the failed delivery request', async () => {
        mocks.my.mockReturnValue(query([{ ...order, shipment: { status: 'IN_TRANSIT', assigned_user_id: 'shipper-1' } }]));
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        fireEvent.click(screen.getByRole('button', { name: 'Giao hàng thất bại' }));
        fireEvent.click(screen.getByRole('button', { name: 'Xác nhận thất bại' }));
        expect(screen.getByRole('alert')).toHaveTextContent('Vui lòng nhập lý do');
        expect(mocks.fail).not.toHaveBeenCalled();
    });

    it('shows loading feedback while the list is unavailable and disables repeated refresh', () => {
        mocks.my.mockReturnValue({ ...query([]), isLoading: true, isFetching: true });
        render(<ShipperOrdersList />);
        expect(screen.getByRole('status')).toHaveTextContent('Đang tải đơn phụ trách');
        expect(screen.getByRole('button', { name: 'Làm mới danh sách đơn phụ trách' })).toBeDisabled();
        expect(screen.queryByText('Bạn chưa có đơn phụ trách')).not.toBeInTheDocument();
    });

    it('retries list errors and allows manual refresh', () => {
        const state = { ...query([]), isError: true };
        mocks.my.mockReturnValue(state);
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
        fireEvent.click(screen.getByRole('button', { name: 'Làm mới danh sách đơn phụ trách' }));
        expect(state.refetch).toHaveBeenCalledTimes(2);
    });

    it('applies status server-side and resets filters without keeping the old page', () => {
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
        fireEvent.click(screen.getByRole('button', { name: 'Trang trước' }));
        expect(mocks.my).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }), true);
        fireEvent.change(screen.getByLabelText('Trạng thái xử lý'), { target: { value: 'IN_TRANSIT' } });
        expect(mocks.my).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'IN_TRANSIT', page: 1 }), true);
        fireEvent.change(screen.getByLabelText('Tìm đơn hàng'), { target: { value: '  090123  ' } });
        fireEvent.click(screen.getByRole('button', { name: 'Tìm kiếm' }));
        expect(mocks.my).toHaveBeenLastCalledWith(expect.objectContaining({ q: '090123' }), true);
        fireEvent.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }));
        expect(screen.getByLabelText('Tìm đơn hàng')).toHaveValue('');
        expect(screen.getByLabelText('Trạng thái xử lý')).toHaveValue('');
        expect(mocks.my).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, q: undefined, status: undefined }), true);
    });

    it('offers the unassigned queue from the personal empty state and switches the active query', () => {
        mocks.my.mockReturnValue(query([]));
        render(<ShipperOrdersList />);
        expect(screen.getByText('Bạn chưa có đơn phụ trách')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Xem đơn chưa nhận' }));
        expect(screen.getByText('Chưa có đơn cần nhận')).toBeInTheDocument();
        expect(screen.queryByLabelText('Trạng thái xử lý')).not.toBeInTheDocument();
        expect(mocks.unassigned).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, status: undefined }), true);
        expect(mocks.my).toHaveBeenLastCalledWith(expect.anything(), false);
        fireEvent.click(screen.getByRole('button', { name: 'Đơn được phân công' }));
        expect(screen.getByText('Bạn chưa có đơn phụ trách')).toBeInTheDocument();
    });

    it('explains filtered empty results and can clear them from the empty state', () => {
        mocks.my.mockReturnValue(query([]));
        render(<ShipperOrdersList />);
        fireEvent.change(screen.getByLabelText('Tìm đơn hàng'), { target: { value: 'missing' } });
        fireEvent.click(screen.getByRole('button', { name: 'Tìm kiếm' }));
        expect(screen.getByText('Không có đơn khớp bộ lọc')).toBeInTheDocument();
        fireEvent.click(screen.getAllByRole('button', { name: 'Xóa bộ lọc' })[1]);
        expect(screen.getByText('Bạn chưa có đơn phụ trách')).toBeInTheDocument();
    });

    it('receives an unassigned order and shows success only after the API resolves', async () => {
        mocks.unassigned.mockReturnValue(query([{ ...order, shipment: { status: 'PENDING' } }]));
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Đơn chưa nhận' }));
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        fireEvent.click(screen.getByRole('button', { name: 'Nhận đơn hàng này' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(mocks.assign).toHaveBeenCalledWith(order.code);
        expect(screen.getByRole('status')).toHaveTextContent('Đã nhận đơn OIY-123');
        expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã nhận đơn hàng', description: order.code }));
    });

    it('starts an assigned delivery and keeps a visible success result after closing the detail', async () => {
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu giao hàng' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(screen.getByRole('status')).toHaveTextContent('Đã bắt đầu giao đơn OIY-123');
    });

    it('confirms delivery explicitly, lets the user go back, and sends completion once', async () => {
        mocks.my.mockReturnValue(query([{ ...order, shipment: { status: 'IN_TRANSIT', assigned_user_id: 'shipper-1' } }]));
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        fireEvent.click(screen.getByRole('button', { name: 'Đã giao hàng' }));
        expect(screen.getByText(/Đơn vẫn chờ thanh toán. Kiểm tra giao dịch hoặc thu tiền và xác nhận riêng/)).toBeInTheDocument();
        expect(mocks.complete).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Quay lại' }));
        expect(screen.getByRole('button', { name: 'Đã giao hàng' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Đã giao hàng' }));
        fireEvent.click(screen.getByRole('button', { name: 'Xác nhận đã giao' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(mocks.complete).toHaveBeenCalledExactlyOnceWith(order.code);
        expect(screen.getByRole('status')).toHaveTextContent('Đã xác nhận giao thành công');
    });

    it('keeps failure reporting available when an in-transit order still needs handover before completion', async () => {
        const waiting = { ...order, legacy_completion_blocked: true, shipment: { ...order.shipment, status: 'IN_TRANSIT' } };
        mocks.my.mockReturnValue(query([waiting]));
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        const dialog = within(screen.getByRole('dialog'));
        expect(dialog.getByText(/trưởng nhóm xác nhận bàn giao đủ hàng/i)).toBeVisible();
        expect(dialog.queryByRole('button', { name: 'Đã giao hàng' })).not.toBeInTheDocument();
        fireEvent.click(dialog.getByRole('button', { name: 'Giao hàng thất bại' }));
        fireEvent.change(dialog.getByLabelText(/Lý do giao thất bại/), { target: { value: 'Chưa nhận đủ hàng' } });
        fireEvent.click(dialog.getByRole('button', { name: 'Xác nhận thất bại' }));
        await waitFor(() => expect(mocks.fail).toHaveBeenCalledExactlyOnceWith({ code: order.code, data: { reason: 'Chưa nhận đủ hàng' } }));
        expect(mocks.complete).not.toHaveBeenCalled();
    });

    it('records a trimmed failure reason and shows the saved outcome', async () => {
        mocks.my.mockReturnValue(query([{ ...order, shipment: { status: 'IN_TRANSIT', assigned_user_id: 'shipper-1' } }]));
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        fireEvent.click(screen.getByRole('button', { name: 'Giao hàng thất bại' }));
        fireEvent.change(screen.getByLabelText(/Lý do giao thất bại/), { target: { value: '  Khách hẹn lại  ' } });
        fireEvent.click(screen.getByRole('button', { name: 'Xác nhận thất bại' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(mocks.fail).toHaveBeenCalledWith({ code: order.code, data: { reason: 'Khách hẹn lại' } });
        expect(screen.getByRole('status')).toHaveTextContent('Đã ghi nhận giao thất bại');
    });

    it('keeps the confirmation and reason when saving a delivery failure is rejected', async () => {
        mocks.fail.mockRejectedValueOnce(new Error('offline'));
        mocks.my.mockReturnValue(query([{ ...order, shipment: { status: 'IN_TRANSIT', assigned_user_id: 'shipper-1' } }]));
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        fireEvent.click(screen.getByRole('button', { name: 'Giao hàng thất bại' }));
        fireEvent.change(screen.getByLabelText(/Lý do giao thất bại/), { target: { value: 'Khách vắng' } });
        fireEvent.click(screen.getByRole('button', { name: 'Xác nhận thất bại' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Không thể cập nhật đơn hàng');
        expect(screen.getByLabelText(/Lý do giao thất bại/)).toHaveValue('Khách vắng');
        expect(screen.getByRole('button', { name: 'Xác nhận thất bại' })).toBeEnabled();
    });

    it('prevents closing or repeating actions while an update is pending', () => {
        const view = render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        mocks.pending = true;
        view.rerender(<ShipperOrdersList />);
        expect(screen.getByRole('status')).toHaveTextContent('Đang cập nhật đơn hàng');
        expect(screen.getByRole('button', { name: 'Bắt đầu giao hàng' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Đóng' })).toBeDisabled();
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(mocks.start).not.toHaveBeenCalled();
    });

    it.each(['SUCCESS', 'REFUNDED', 'FAILED'] as const)('does not request cash collection for a %s payment', (paymentStatus) => {
        mocks.my.mockReturnValue(query([{ ...order, payment_status: paymentStatus, shipment: { status: 'IN_TRANSIT', assigned_user_id: 'shipper-1' } }]));
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        expect(screen.queryByText(/Cần thu tiền mặt/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Đã giao hàng' }));
        expect(screen.queryByText(/và thu tiền theo đơn/)).not.toBeInTheDocument();
    });

    it('shows pickup details without inventing a shipment stage and handles absent items or address', () => {
        mocks.my.mockReturnValue(query([{ ...order, fulfillment_type: 'PICKUP_SCHOOL', items: [], shipment: null }]));
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        expect(within(screen.getByRole('dialog')).getByText('Nhận tại trường')).toBeInTheDocument();
        expect(screen.getByText('Chưa có thông tin sản phẩm.')).toBeInTheDocument();
        expect(screen.getByText('Không có thao tác xử lý ở trạng thái hiện tại.')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Bắt đầu giao hàng' })).not.toBeInTheDocument();
    });

    it('provides contact/map links, notes and completion time and can close the detail', async () => {
        mocks.my.mockReturnValue(query([{ ...order, note: 'Gọi trước khi giao', address: '1 Võ Văn Ngân', shipment: { status: 'DELIVERED', delivered_at: '2026-12-03T01:00:00Z' } }]));
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        const dialog = screen.getByRole('dialog');
        expect(within(dialog).getByRole('link', { name: order.phone })).toHaveAttribute('href', `tel:${order.phone}`);
        expect(within(dialog).getByRole('link', { name: 'Mở bản đồ' })).toHaveAttribute('href', expect.stringContaining('query=1%20V%C3%B5'));
        expect(within(dialog).getByText('Gọi trước khi giao')).toBeInTheDocument();
        expect(within(dialog).getByText('Đã giao lúc')).toBeInTheDocument();
        fireEvent.click(within(dialog).getAllByRole('button', { name: 'Đóng' })[0]);
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('returns to an existing page when a successful refresh shrinks the queue', () => {
        mocks.my.mockReturnValue({ ...query(), data: { data: [order], total: 13, page: 1, limit: 12 } });
        const view = render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
        expect(mocks.my).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }), true);
        mocks.my.mockReturnValue({ ...query([]), data: { data: [], total: 12, page: 2, limit: 12 }, isFetching: true });
        view.rerender(<ShipperOrdersList />);
        expect(mocks.my).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }), true);
        mocks.my.mockReturnValue({ ...query([]), data: { data: [], total: 12, page: 2, limit: 12 } });
        view.rerender(<ShipperOrdersList />);
        expect(mocks.my).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }), true);
        expect(screen.queryByText(/Trang 2\/1/)).not.toBeInTheDocument();
    });

    it('shows the real creation date on the compact order card', () => {
        const createdAt = '2026-12-03T02:14:00Z';
        mocks.my.mockReturnValue(query([{ ...order, created_at: createdAt }]));
        render(<ShipperOrdersList />);
        const card = screen.getByRole('article');
        expect(within(card).getByText(order.code)).toBeInTheDocument();
        expect(within(card).getByText('100.000 đ')).toBeInTheDocument();
        expect(card.querySelector('time')).toHaveAttribute('datetime', createdAt);
    });

    it('highlights only the actual delivery stage without inventing completion times', () => {
        mocks.my.mockReturnValue(query([{ ...order, shipment: { status: 'IN_TRANSIT', assigned_user_id: 'shipper-1' } }]));
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        const progress = screen.getByRole('list', { name: 'Tiến trình nhận hàng' });
        expect(progress.querySelectorAll('[aria-current="step"]')).toHaveLength(1);
        expect(progress.querySelector('[aria-current="step"]')).toHaveTextContent('Đang giao');
        expect(progress.querySelector('time')).not.toBeInTheDocument();
        expect(screen.queryByText('Đã giao lúc')).not.toBeInTheDocument();
    });

    it.each(['FAILED', 'CANCELLED'] as const)('does not imply active delivery progress for a %s shipment/order', (state) => {
        mocks.my.mockReturnValue(query([{ ...order, order_status: state === 'CANCELLED' ? 'CANCELLED' : 'DELIVERY_FAILED', shipment: { status: state === 'FAILED' ? 'FAILED' : 'ASSIGNED' } }]));
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        expect(screen.getByText('Đội phụ trách cần kiểm tra trước khi tiếp tục xử lý đơn.')).toBeInTheDocument();
        expect(screen.queryByRole('list', { name: 'Tiến trình nhận hàng' })).not.toBeInTheDocument();
    });

    it('explains an unavailable shipment state without inventing a progress stage', () => {
        mocks.my.mockReturnValue(query([{ ...order, shipment: null }]));
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        expect(screen.getByText('Chưa có thông tin tiến trình xử lý đơn.')).toBeInTheDocument();
        expect(screen.queryByRole('list', { name: 'Tiến trình nhận hàng' })).not.toBeInTheDocument();
    });

    it('returns from the delivery detail to the work queue without changing the order', async () => {
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        fireEvent.click(screen.getByRole('button', { name: 'Quay lại danh sách đơn phụ trách' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(screen.getByRole('article')).toBeInTheDocument();
        expect(mocks.start).not.toHaveBeenCalled();
    });

    it('updates an open detail and clears a failure draft when a refetch finds the order fulfilled', () => {
        const active = { ...order, shipment: { status: 'IN_TRANSIT', assigned_user_id: 'shipper-1' } };
        mocks.my.mockReturnValue(query([active]));
        const view = render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        fireEvent.click(screen.getByRole('button', { name: 'Giao hàng thất bại' }));
        fireEvent.change(screen.getByLabelText(/Lý do giao thất bại/), { target: { value: 'Draft reason' } });
        mocks.my.mockReturnValue(query([{ ...active, order_status: 'FULFILLED', shipment: { status: 'DELIVERED', assigned_user_id: 'shipper-1' } }]));
        view.rerender(<ShipperOrdersList />);
        const dialog = screen.getByRole('dialog');
        expect(within(dialog).queryByLabelText(/Lý do giao thất bại/)).not.toBeInTheDocument();
        expect(within(dialog).queryByRole('button', { name: 'Xác nhận thất bại' })).not.toBeInTheDocument();
        expect(within(dialog).getByText('Không có thao tác xử lý ở trạng thái hiện tại.')).toBeInTheDocument();
        expect(mocks.fail).not.toHaveBeenCalled();
    });

    it('clears completion confirmation when the order is assigned to another shipper', () => {
        const active = { ...order, shipment: { status: 'IN_TRANSIT', assigned_user_id: 'shipper-1' } };
        mocks.my.mockReturnValue(query([active]));
        const view = render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        fireEvent.click(screen.getByRole('button', { name: 'Đã giao hàng' }));
        mocks.my.mockReturnValue(query([{ ...active, shipment: { status: 'IN_TRANSIT', assigned_user_id: 'another-shipper' } }]));
        view.rerender(<ShipperOrdersList />);
        expect(screen.queryByRole('button', { name: 'Xác nhận đã giao' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Đã giao hàng' })).toBeDisabled();
        expect(mocks.complete).not.toHaveBeenCalled();
    });

    it('disables delivery mutations while the current queue is fetching or has an error', () => {
        const view = render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        mocks.my.mockReturnValue({ ...query(), isFetching: true });
        view.rerender(<ShipperOrdersList />);
        expect(screen.getByRole('button', { name: 'Bắt đầu giao hàng' })).toBeDisabled();
        mocks.my.mockReturnValue({ ...query(), isError: true });
        view.rerender(<ShipperOrdersList />);
        expect(screen.getByRole('button', { name: 'Bắt đầu giao hàng' })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu giao hàng' }));
        expect(mocks.start).not.toHaveBeenCalled();
    });

    it('refetches before completion and rejects a terminal order returned by that verification', async () => {
        const active = { ...order, shipment: { status: 'IN_TRANSIT', assigned_user_id: 'shipper-1' } };
        const initial = query([active]);
        const terminal = query([{ ...active, order_status: 'CANCELLED' }]);
        initial.refetch.mockImplementation(async () => { mocks.my.mockReturnValue(terminal); return { data: terminal.data, isError: false }; });
        mocks.my.mockReturnValue(initial);
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        fireEvent.click(screen.getByRole('button', { name: 'Đã giao hàng' }));
        fireEvent.click(screen.getByRole('button', { name: 'Xác nhận đã giao' }));
        await waitFor(() => expect(initial.refetch).toHaveBeenCalledOnce());
        expect(await screen.findByRole('alert')).toHaveTextContent('thay đổi');
        expect(mocks.complete).not.toHaveBeenCalled();
        expect(mocks.toast).not.toHaveBeenCalled();
    });

    it('rejects an open completion when verification finds missing handover', async () => {
        const active = { ...order, shipment: { ...order.shipment, status: 'IN_TRANSIT' } };
        const initial = query([active]);
        const waiting = query([{ ...active, legacy_completion_blocked: true }]);
        initial.refetch.mockImplementation(async () => {
            mocks.my.mockReturnValue(waiting);
            return { data: waiting.data, isError: false };
        });
        mocks.my.mockReturnValue(initial);
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        fireEvent.click(screen.getByRole('button', { name: 'Đã giao hàng' }));
        fireEvent.click(screen.getByRole('button', { name: 'Xác nhận đã giao' }));
        expect(await screen.findByRole('alert')).toHaveTextContent(/trưởng nhóm xác nhận bàn giao đủ hàng/i);
        expect(screen.queryByRole('button', { name: 'Xác nhận đã giao' })).not.toBeInTheDocument();
        expect(mocks.complete).not.toHaveBeenCalled();
        expect(mocks.toast).not.toHaveBeenCalled();
    });

    it('does not mutate an order missing from the verified queue', async () => {
        const initial = query();
        const missing = query([]);
        initial.refetch.mockImplementation(async () => { mocks.my.mockReturnValue(missing); return { data: missing.data, isError: false }; });
        mocks.my.mockReturnValue(initial);
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu giao hàng' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('không còn');
        expect(mocks.start).not.toHaveBeenCalled();
        expect(mocks.toast).not.toHaveBeenCalled();
    });

    it('does not mutate after verification finds a different assignee', async () => {
        const initial = query();
        const reassigned = query([{ ...order, shipment: { status: 'ASSIGNED', assigned_user_id: 'another-shipper' } }]);
        initial.refetch.mockImplementation(async () => { mocks.my.mockReturnValue(reassigned); return { data: reassigned.data, isError: false }; });
        mocks.my.mockReturnValue(initial);
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu giao hàng' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('thay đổi');
        expect(mocks.start).not.toHaveBeenCalled();
    });

    it('keeps the detail open and avoids all mutations when verification fails', async () => {
        const state = query();
        state.refetch.mockRejectedValueOnce(new Error('offline'));
        mocks.my.mockReturnValue(state);
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu giao hàng' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Không thể cập nhật');
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(mocks.start).not.toHaveBeenCalled();
    });

    it('allows only one verification and mutation while checking the latest order', async () => {
        const state = query();
        let resolveVerification!: (result: { data: typeof state.data; isError: boolean }) => void;
        state.refetch.mockImplementationOnce(() => new Promise((resolve) => { resolveVerification = resolve; }));
        mocks.my.mockReturnValue(state);
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu giao hàng' }));
        expect(screen.getByRole('button', { name: 'Bắt đầu giao hàng' })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu giao hàng' }));
        expect(state.refetch).toHaveBeenCalledOnce();
        expect(mocks.start).not.toHaveBeenCalled();
        await act(async () => { resolveVerification({ data: state.data, isError: false }); });
        expect(mocks.start).toHaveBeenCalledExactlyOnceWith({ code: order.code, data: {} });
    });

    it('rejects a refetch error result even when it contains cached order data', async () => {
        const state = query();
        state.refetch.mockResolvedValueOnce({ data: state.data, isError: true });
        mocks.my.mockReturnValue(state);
        render(<ShipperOrdersList />);
        fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
        fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu giao hàng' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Không thể cập nhật');
        expect(mocks.start).not.toHaveBeenCalled();
        expect(mocks.toast).not.toHaveBeenCalled();
    });
});
