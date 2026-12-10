import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeamOrder } from '@/src/lib/hooks/useTeamOrders';
import type { TeamMember } from '@/src/lib/hooks/useTeamMembers';

vi.mock("@/components/orders/order-payment-method-control", () => ({
    OrderPaymentMethodControl: ({ code }: { code: string }) => <div role="group" aria-label={`Sửa phương thức ${code}`} />,
}));

vi.mock('@/src/lib/hooks/useStorefrontCatalog', () => ({
  useStorefrontCatalog: () => ({ products: [], combos: [], isLoading: false, isFetching: false, error: null }),
}));

const { orderHook, membersHook, currentUserHook, assign, refetchOrder, successToast } = vi.hoisted(() => ({
    orderHook: vi.fn(),
    membersHook: vi.fn(),
    currentUserHook: vi.fn(),
    assign: vi.fn(),
    refetchOrder: vi.fn(),
    successToast: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useParams: () => ({ code: 'OIY-001' }) }));
vi.mock('@/src/lib/hooks/useTeamOrders', () => ({ useTeamOrderDetail: orderHook }));
vi.mock('@/src/lib/hooks/useTeamMembers', () => ({ useTeamMembers: membersHook }));
vi.mock('@/src/lib/useCurrentUser', () => ({ useCurrentUser: currentUserHook }));
vi.mock('@/src/lib/hooks/useTeamShipments', () => ({
    useAssignShipmentToMember: () => ({ assign, isPending: false }),
}));
vi.mock('@/components/ui/use-toast', () => ({ toast: successToast }));

import TeamOrderDetailPage from './page';

const order: TeamOrder = {
    code: 'OIY-001',
    full_name: 'Khách hàng kiểm thử',
    phone: '0900000000',
    fulfillment_type: 'DELIVERY',
    payment_method: 'CASH',
    payment_status: 'PENDING',
    order_status: 'CREATED',
    delivery_attempts: 0,
    grand_total_vnd: 50000,
    created_at: '2026-12-03T02:00:00.000Z',
    address: 'Địa chỉ giao hàng kiểm thử',
    team: { id: 'team-1', code: 'IT-YOUTH', name: 'Đội IT Youth' },
    items: [{ title: 'Sản phẩm kiểm thử', quantity: 2, unit_price_vnd: 25000, line_total_vnd: 50000 }],
    shipment: { status: 'PENDING', assigned_user_id: null },
};

const receiver: TeamMember = {
    id: 'receiver-user',
    userId: 'receiver-user',
    fullName: 'Người giao kiểm thử',
    phone: '0911111111',
    role: 'STAFF',
    accountRole: 'STAFF',
};

function setMembershipRole(role: string) {
    membersHook.mockReturnValue({
        members: [
            { id: 'current-user', userId: 'current-user', fullName: 'Thành viên hiện tại', role, accountRole: 'STAFF' },
            receiver,
        ],
        isError: false,
        isLoading: false,
        refetch: vi.fn(),
    });
}

async function openAssignmentDialog() {
    const user = userEvent.setup();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Người phụ trách trong đội' }), receiver.id);
    await user.click(screen.getByRole('button', { name: 'Phân công người phụ trách' }));
    return { user, dialog: screen.getByRole('dialog', { name: 'Phân công đơn OIY-001?' }) };
}

describe('team order assignment', () => {
    beforeEach(() => {
        assign.mockReset().mockResolvedValue({ ok: true });
        refetchOrder.mockReset().mockResolvedValue({ data: order });
        successToast.mockReset();
        orderHook.mockReturnValue({ data: order, isLoading: false, isError: false, isFetching: false, refetch: refetchOrder });
        currentUserHook.mockReturnValue({ user: { id: 'current-user', full_name: 'Thành viên hiện tại', email: 'staff@example.invalid', role: 'STAFF' } });
        setMembershipRole('MANAGER');
    });

    it('denies an unrelated staff member even when they belong to the team', () => {
        setMembershipRole('STAFF');
        render(<TeamOrderDetailPage />);
        expect(screen.getByText('Chỉ người tạo, người đang phụ trách, quản lý đội hoặc quản trị viên có thể chuyển phân công.')).toBeVisible();
        expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
        expect(assign).not.toHaveBeenCalled();
    });

    it('links an assigned volunteer to My Orders before the order joins a batch', () => {
        orderHook.mockReturnValue({ data: {
            ...order, warehouse_phase: 'NOT_BATCHED', legacy_delivery_blocked: true,
            shipment: { status: 'ASSIGNED', assigned_user_id: 'current-user' },
        } });
        render(<TeamOrderDetailPage />);
        expect(screen.getByText('Kho chưa ghi nhận bàn giao đơn này.')).toBeVisible();
        expect(screen.getByRole('link', { name: 'Mở trong Đơn của tôi' })).toHaveAttribute('href', '/team/my-orders?q=OIY-001&teamId=team-1');
    });

    it('keeps the cash label and QR access for a fulfilled paid team order', () => {
        orderHook.mockReturnValue({ data: { ...order, payment_status: 'SUCCESS', order_status: 'FULFILLED' }, refetch: refetchOrder });
        render(<TeamOrderDetailPage />);
        expect(screen.getByText('Thanh toán khi nhận hàng')).toBeVisible();
        expect(screen.getByRole('button', { name: 'QR của đơn' })).toBeEnabled();
        expect(screen.getByRole('group', { name: 'Sửa phương thức OIY-001' })).toBeInTheDocument();
        expect(assign).not.toHaveBeenCalled();
    });

    it('does not turn missing fulfillment data into pickup-at-school instructions', () => {
        orderHook.mockReturnValue({ data: { ...order, fulfillment_type: undefined }, refetch: refetchOrder });
        render(<TeamOrderDetailPage />);
        expect(screen.queryByText('Nhận trực tiếp tại trường')).not.toBeInTheDocument();
        expect(screen.getByText('Chưa rõ hình thức nhận')).toBeVisible();
    });

    it('keeps the cash label without asking a TNV to remit a refunded order', () => {
        orderHook.mockReturnValue({ data: { ...order, payment_status: 'REFUNDED' }, refetch: refetchOrder });
        render(<TeamOrderDetailPage />);
        expect(screen.getByText('Thanh toán khi nhận hàng')).toBeVisible();
        expect(screen.queryByText(/Nếu đã thu tiền mặt của khách/)).not.toBeInTheDocument();
    });

    it.each(['creator', 'assignee'])('lets a STAFF %s transfer an in-transit pickup to a current team member', async (source) => {
        setMembershipRole('STAFF');
        orderHook.mockReturnValue({ data: { ...order, fulfillment_type: 'PICKUP_SCHOOL', created_by_user_id: source === 'creator' ? 'current-user' : 'other-creator', shipment: { status: 'IN_TRANSIT', assigned_user_id: source === 'assignee' ? 'current-user' : 'other-assignee' } }, refetch: refetchOrder });
        render(<TeamOrderDetailPage />);
        expect(screen.getAllByText('Đang chuẩn bị').length).toBeGreaterThan(0);
        const user = userEvent.setup();
        await user.selectOptions(screen.getByRole('combobox', { name: 'Người phụ trách trong đội' }), receiver.id);
        await user.click(screen.getByRole('button', { name: 'Đổi người phụ trách' }));
        await user.click(screen.getByRole('button', { name: 'Xác nhận phân công' }));
        await waitFor(() => expect(assign).toHaveBeenCalledWith({ code: order.code, userId: receiver.userId }));
    });

    it('allows an administrator without a manager membership to assign the order', () => {
        setMembershipRole('STAFF');
        currentUserHook.mockReturnValue({ user: { id: 'current-user', full_name: 'Quản trị viên', role: 'ADMIN' } });
        render(<TeamOrderDetailPage />);
        expect(screen.getByRole('combobox')).toBeInTheDocument();
    });

    it('lets a manager select a team member and confirms before saving the assignment', async () => {
        render(<TeamOrderDetailPage />);
        expect(membersHook).toHaveBeenCalledWith('IT-YOUTH');
        expect(screen.getByRole('button', { name: 'Phân công người phụ trách' })).toBeDisabled();

        const { user, dialog } = await openAssignmentDialog();
        expect(within(dialog).getByText(/Người giao kiểm thử sẽ phụ trách đơn này/)).toBeVisible();
        expect(assign).not.toHaveBeenCalled();

        await user.click(within(dialog).getByRole('button', { name: 'Xác nhận phân công' }));
        await waitFor(() => expect(assign).toHaveBeenCalledWith({ code: 'OIY-001', userId: receiver.userId }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(successToast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã phân công người phụ trách', description: expect.stringContaining(receiver.fullName) }));
        expect(refetchOrder).toHaveBeenCalledOnce();
    });

    it('keeps the confirmation open with an actionable error when saving fails', async () => {
        assign.mockRejectedValueOnce(new Error('Network unavailable'));
        render(<TeamOrderDetailPage />);
        const { user, dialog } = await openAssignmentDialog();

        await user.click(within(dialog).getByRole('button', { name: 'Xác nhận phân công' }));

        expect(await within(dialog).findByRole('alert')).toHaveTextContent('Chưa thể lưu phân công. Làm mới đơn để kiểm tra kết quả và quyền xử lý trước khi thử lại.');
        expect(screen.getByRole('dialog')).toBeVisible();
        expect(within(dialog).getByRole('button', { name: 'Xác nhận phân công' })).toBeEnabled();
        expect(successToast).not.toHaveBeenCalled();
        expect(refetchOrder).not.toHaveBeenCalled();
    });

    it('announces loading before showing order actions', () => {
        orderHook.mockReturnValue({ data: undefined, isLoading: true });
        render(<TeamOrderDetailPage />);
        expect(screen.getByRole('status')).toHaveTextContent('Đang tải chi tiết đơn hàng');
        expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    });

    it.each([true, false])('keeps an unavailable order recoverable when isError=%s', (isError) => {
        orderHook.mockReturnValue({ data: undefined, isLoading: false, isError, refetch: refetchOrder });
        render(<TeamOrderDetailPage />);
        expect(screen.getByRole('alert')).toHaveTextContent('Không thể tải đơn hàng này');
        expect(screen.getByRole('link', { name: 'Danh sách đơn' })).toHaveAttribute('href', '/team/orders');
        screen.getByRole('button', { name: 'Thử lại' }).click();
        expect(refetchOrder).toHaveBeenCalledOnce();
    });

    it('allows refreshing the order and disables the control while fetching', async () => {
        const user = userEvent.setup();
        const view = render(<TeamOrderDetailPage />);
        await user.click(screen.getByRole('button', { name: 'Làm mới' }));
        expect(refetchOrder).toHaveBeenCalledOnce();
        orderHook.mockReturnValue({ data: order, isFetching: true });
        view.rerender(<TeamOrderDetailPage />);
        expect(screen.getByRole('button', { name: 'Đang cập nhật…' })).toBeDisabled();
    });

    it('shows a retry when members cannot be loaded without revealing assignment controls', async () => {
        const retry = vi.fn();
        membersHook.mockReturnValue({ members: [], isError: true, isLoading: false, refetch: retry });
        render(<TeamOrderDetailPage />);
        expect(screen.getByRole('alert')).toHaveTextContent('Không thể tải thành viên của đội');
        await userEvent.setup().click(screen.getByRole('button', { name: 'Thử lại' }));
        expect(retry).toHaveBeenCalledOnce();
        expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    });

    it('explains that members are still loading', () => {
        membersHook.mockReturnValue({ members: [], isError: false, isLoading: true });
        render(<TeamOrderDetailPage />);
        expect(screen.getByRole('status')).toHaveTextContent('Đang tải danh sách thành viên');
    });

    it('explains an empty team without mistaking it for a permission rejection', () => {
        membersHook.mockReturnValue({ members: [], isError: false, isLoading: false });
        render(<TeamOrderDetailPage />);
        expect(screen.getByText('Đội chưa có thành viên để phân công. Liên hệ quản trị viên để thêm thành viên.')).toBeInTheDocument();
        expect(screen.queryByText('Chỉ quản lý của đội có thể phân công người giao hàng.')).not.toBeInTheDocument();
    });

    it('explains missing team and shipment data without claiming an assignee is absent', () => {
        orderHook.mockReturnValue({ data: { ...order, team: undefined, shipment: undefined } });
        render(<TeamOrderDetailPage />);
        expect(membersHook).toHaveBeenCalledWith(undefined);
        expect(screen.getByText('Chưa có thông tin giao nhận')).toBeInTheDocument();
        expect(screen.getByText('Chưa xác định được đội phụ trách. Vui lòng liên hệ quản trị viên.')).toBeInTheDocument();
        expect(screen.queryByText('Chưa có người phụ trách.')).not.toBeInTheDocument();
    });

    it.each(['FULFILLED', 'CANCELLED'] as const)('does not offer reassignment for a terminal %s order', (orderStatus) => {
        orderHook.mockReturnValue({ data: { ...order, order_status: orderStatus } });
        render(<TeamOrderDetailPage />);
        expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Phân công người phụ trách' })).not.toBeInTheDocument();
    });

    it('allows school pickup assignment without showing a delivery map', () => {
        orderHook.mockReturnValue({ data: { ...order, fulfillment_type: 'PICKUP_SCHOOL', phone: '' } });
        render(<TeamOrderDetailPage />);
        expect(screen.getByText('Nhận trực tiếp tại trường')).toBeInTheDocument();
        expect(screen.getByRole('combobox')).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: /Mở bản đồ/ })).not.toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'Gọi' })).not.toBeInTheDocument();
    });

    it('explains automatic creator assignment only when both immutable creator and current assignee match', () => {
        orderHook.mockReturnValue({ data: { ...order, created_by_user_id: 'current-user', shipment: { status: 'ASSIGNED', assigned_user_id: 'current-user' } } });
        const view = render(<TeamOrderDetailPage />);
        expect(screen.getByText(/Tự gán người tạo/)).toBeInTheDocument();
        orderHook.mockReturnValue({ data: { ...order, shipment: { status: 'ASSIGNED', assigned_user_id: 'current-user' } } });
        view.rerender(<TeamOrderDetailPage />);
        expect(screen.queryByText(/Tự gán người tạo/)).not.toBeInTheDocument();
    });

    it('does not list SHIPPER or obsolete MEMBER membership as a transfer target', () => {
        membersHook.mockReturnValue({ members: [{ id: 'current-user', userId: 'current-user', fullName: 'Quản lý', role: 'MANAGER', accountRole: 'STAFF' }, { ...receiver, role: 'SHIPPER' }], isLoading: false, isError: false });
        render(<TeamOrderDetailPage />);
        expect(screen.queryByRole('option', { name: /Người giao kiểm thử/ })).not.toBeInTheDocument();
    });

    it('keeps a failed pickup attempt transferable to a new staff member', () => {
        orderHook.mockReturnValue({ data: { ...order, fulfillment_type: 'PICKUP_SCHOOL', order_status: 'DELIVERY_FAILED', shipment: { status: 'FAILED', assigned_user_id: receiver.userId } } });
        render(<TeamOrderDetailPage />);
        expect(screen.getByRole('combobox', { name: 'Người phụ trách trong đội' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Đổi người phụ trách' })).toBeDisabled();
    });

    it('blocks confirmation when a live update removes the actor responsibility', async () => {
        setMembershipRole('STAFF');
        orderHook.mockReturnValue({ data: { ...order, shipment: { status: 'ASSIGNED', assigned_user_id: 'current-user' } } });
        const view = render(<TeamOrderDetailPage />);
        const user = userEvent.setup();
        await user.selectOptions(screen.getByRole('combobox'), receiver.id);
        await user.click(screen.getByRole('button', { name: 'Đổi người phụ trách' }));
        orderHook.mockReturnValue({ data: { ...order, shipment: { status: 'ASSIGNED', assigned_user_id: 'someone-else' } } });
        view.rerender(<TeamOrderDetailPage />);
        expect(screen.getByRole('button', { name: 'Xác nhận phân công' })).toBeDisabled();
        await user.click(screen.getByRole('button', { name: 'Xác nhận phân công' }));
        expect(assign).not.toHaveBeenCalled();
    });

    it('uses the assigned user ID to show the current team member even when the name snapshot is missing', () => {
        orderHook.mockReturnValue({ data: { ...order, shipment: { status: 'ASSIGNED', assigned_user_id: receiver.userId, pickup_eta: '2026-12-03T04:00:00Z' } } });
        render(<TeamOrderDetailPage />);
        expect(screen.getByText(receiver.fullName)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: receiver.phone! })).toHaveAttribute('href', `tel:${receiver.phone}`);
        expect(screen.getByRole('option', { name: /Người giao kiểm thử/ })).toBeDisabled();
        expect(screen.getByText(/Dự kiến lấy hàng/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Đổi người phụ trách' })).toBeDisabled();
    });

    it('shows available notes, referral and delivery failure history', () => {
        orderHook.mockReturnValue({ data: { ...order, note: 'Giao sau giờ học', referral_code: 'BAN-IT', delivery_attempts: 2, delivery_failed_reason: 'Không gặp người nhận', payment_status: 'REFUNDED', fulfilled_at: '2026-12-03T05:00:00Z', shipment: { status: 'DELIVERED', delivered_at: '2026-12-03T05:00:00Z' } } });
        render(<TeamOrderDetailPage />);
        expect(screen.getByText('Giao sau giờ học')).toBeInTheDocument();
        expect(screen.getByText('BAN-IT')).toBeInTheDocument();
        expect(screen.getByText('Không gặp người nhận')).toBeInTheDocument();
        expect(screen.getByText('Số lần giao thất bại')).toBeInTheDocument();
        expect(screen.getByText('Đã giao khách lúc')).toBeInTheDocument();
        expect(screen.getAllByText('Đã hoàn tiền').length).toBeGreaterThan(0);
    });

    it('shows cancellation reason and safe fallbacks for missing customer/items/address', () => {
        orderHook.mockReturnValue({ data: { ...order, full_name: '', address: undefined, items: [], created_at: undefined, cancelled_at: '2026-12-03T05:00:00Z', cancelled_reason: 'Khách yêu cầu hủy', order_status: 'CANCELLED', payment_status: 'SUCCESS', shipment: { status: 'ASSIGNED', assigned_user_id: 'unknown-user' } } });
        render(<TeamOrderDetailPage />);
        expect(screen.getByText('Chưa có tên khách hàng')).toBeInTheDocument();
        expect(screen.getByText('Chưa có địa chỉ. Liên hệ khách hàng trước khi giao.')).toBeInTheDocument();
        expect(screen.getByText('Chưa có thông tin sản phẩm.')).toBeInTheDocument();
        expect(screen.getByText('Khách yêu cầu hủy')).toBeInTheDocument();
        expect(screen.getByText('Đã phân công người phụ trách')).toBeInTheDocument();
        expect(screen.getByText('Trạng thái thanh toán')).toBeInTheDocument();
        expect(screen.getAllByText('Đã thanh toán').length).toBeGreaterThan(0);
    });

    it('allows abandoning a reassignment before any write happens', async () => {
        orderHook.mockReturnValue({ data: { ...order, shipment: { status: 'ASSIGNED', assigned_user_id: 'old-user', assigned_name: 'Người giao cũ' } } });
        render(<TeamOrderDetailPage />);
        const user = userEvent.setup();
        await user.selectOptions(screen.getByRole('combobox'), receiver.id);
        await user.click(screen.getByRole('button', { name: 'Đổi người phụ trách' }));
        expect(screen.getByText(/Phân công hiện tại sẽ được thay thế/)).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Quay lại' }));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(assign).not.toHaveBeenCalled();
    });

    it('shows delivery progress from the current shipment state without inventing stage times', () => {
        orderHook.mockReturnValue({ data: { ...order, order_status: 'FULFILLING', shipment: { status: 'IN_TRANSIT' } } });
        render(<TeamOrderDetailPage />);
        const progress = screen.getByRole('list', { name: 'Tiến trình giao hàng' });
        expect(within(progress).getByText('Đang giao').closest('li')).toHaveAttribute('aria-current', 'step');
        expect(progress.querySelectorAll('time')).toHaveLength(0);
        expect(screen.getByRole('button', { name: 'Phân công người phụ trách' })).toBeDisabled();
    });

    it('shows the actual cash due only while payment is pending', () => {
        const view = render(<TeamOrderDetailPage />);
        expect(screen.getByText('Chờ thanh toán khi nhận hàng')).toBeInTheDocument();
        orderHook.mockReturnValue({ data: { ...order, payment_status: 'REFUNDED' } });
        view.rerender(<TeamOrderDetailPage />);
        expect(screen.queryByText('Chờ thanh toán khi nhận hàng')).not.toBeInTheDocument();
    });

    it('does not infer a delivered shipment from a fulfilled order when shipment data is missing', () => {
        orderHook.mockReturnValue({ data: { ...order, order_status: 'FULFILLED', shipment: undefined } });
        render(<TeamOrderDetailPage />);
        expect(screen.queryByRole('list', { name: 'Tiến trình giao hàng' })).not.toBeInTheDocument();
        expect(screen.getByText('Chưa có thông tin giao nhận')).toBeInTheDocument();
        expect(screen.getAllByText('Hoàn tất').length).toBeGreaterThan(0);
    });
});
