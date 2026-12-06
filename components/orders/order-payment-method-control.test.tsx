import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OrderPaymentMethodControl } from './order-payment-method-control';

const io = vi.hoisted(() => ({ request: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/api/custom-instance', () => ({ customInstance: io.request }));
vi.mock('@/components/ui/use-toast', () => ({ toast: io.toast }));
const clients: QueryClient[] = [];
let method = 'VIETQR';
let editable = true;
const props = { code: 'OLD-001', method: 'VIETQR', paymentStatus: 'SUCCESS', orderStatus: 'FULFILLED' };
function setup(extra: Partial<typeof props> = {}) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    clients.push(client);
    const wrap = (next: Partial<typeof props>) => <QueryClientProvider client={client}><OrderPaymentMethodControl {...props} {...extra} {...next} /></QueryClientProvider>;
    const view = render(wrap({}));
    return { ...view, rerenderOrder: (next: Partial<typeof props>) => view.rerender(wrap(next)) };
}
const patches = () => io.request.mock.calls.filter(([config]) => config.method === 'PATCH');
const dialog = () => within(screen.getByRole('dialog'));
async function open() {
    fireEvent.click(await screen.findByRole('button', { name: 'Sửa phương thức' }));
    return dialog();
}
async function chooseCash() {
    const d = await open();
    fireEvent.click(d.getByRole('radio', { name: 'Thanh toán khi nhận hàng', exact: true }));
    fireEvent.click(d.getByRole('button', { name: 'Tiếp tục' }));
    return dialog();
}
beforeEach(() => {
    method = 'VIETQR'; editable = true;
    io.toast.mockReset(); io.request.mockReset();
    io.request.mockImplementation(async config => {
        if (config.method === 'PATCH') method = config.data.payment_method;
        return { payment_method: method, can_edit: editable };
    });
});
afterEach(() => { clients.splice(0).forEach(client => client.clear()); });

describe('order payment method control', () => {
    it('permits a paid fulfilled order to relabel only after explicit confirmation', async () => {
        setup();
        const d = await chooseCash();
        expect(d.getByText('Thao tác này chỉ sửa nhãn phương thức thanh toán.')).toBeVisible();
        expect(d.getByText('Khách có thể thanh toán tiền mặt hoặc chuyển khoản khi nhận hàng.')).toBeVisible();
        expect(d.queryByRole('radio', { name: 'Tiền mặt', exact: true })).not.toBeInTheDocument();
        expect(patches()).toHaveLength(0);
        fireEvent.click(d.getByRole('button', { name: 'Xác nhận cập nhật' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(patches()[0][0].data).toEqual({ payment_method: 'CASH', expected_payment_method: 'VIETQR' });
        expect(io.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'success' }));
    });
    it('can change a cash order back to transfer with its current expected value', async () => {
        method = 'CASH'; setup({ method: 'CASH', paymentStatus: 'PENDING', orderStatus: 'CREATED' });
        const d = await open();
        fireEvent.click(d.getByRole('radio', { name: 'Chuyển khoản', exact: true }));
        fireEvent.click(d.getByRole('button', { name: 'Tiếp tục' }));
        fireEvent.click(dialog().getByRole('button', { name: 'Xác nhận cập nhật' }));
        await waitFor(() => expect(patches()).toHaveLength(1));
        expect(patches()[0][0].data).toEqual({ payment_method: 'VIETQR', expected_payment_method: 'CASH' });
    });
    it('does not normalize a manual transfer merely by opening the editor', async () => {
        method = 'MANUAL_TRANSFER'; setup({ method: 'MANUAL_TRANSFER' });
        const d = await open();
        expect(d.getByRole('radio', { name: 'Chuyển khoản', exact: true })).toBeChecked();
        expect(d.getByText('Thanh toán trước khi nhận hàng')).toBeVisible();
        expect(d.getByRole('button', { name: 'Tiếp tục' })).toBeDisabled();
        fireEvent.click(d.getByRole('button', { name: 'Hủy' }));
        expect(patches()).toHaveLength(0);
    });
    it('allows explicitly reselecting transfer for a manual-transfer label', async () => {
        method = 'MANUAL_TRANSFER'; setup({ method: 'MANUAL_TRANSFER' });
        const d = await open();
        fireEvent.click(d.getByRole('radio', { name: 'Chuyển khoản', exact: true }));
        fireEvent.click(d.getByRole('button', { name: 'Tiếp tục' }));
        fireEvent.click(dialog().getByRole('button', { name: 'Xác nhận cập nhật' }));
        await waitFor(() => expect(patches()).toHaveLength(1));
        expect(patches()[0][0].data).toEqual({ payment_method: 'VIETQR', expected_payment_method: 'MANUAL_TRANSFER' });
    });
    it('shows no editor for a readable order without permission', async () => {
        editable = false; setup();
        await waitFor(() => expect(io.request).toHaveBeenCalledOnce());
        expect(screen.queryByRole('button', { name: 'Sửa phương thức' })).not.toBeInTheDocument();
        expect(patches()).toHaveLength(0);
    });
    it.each([401, 403, 404])('hides edits when the metadata endpoint returns %s', async status => {
        io.request.mockRejectedValue({ response: { status } }); setup();
        await waitFor(() => expect(io.request).toHaveBeenCalledOnce());
        expect(screen.queryByRole('button', { name: 'Sửa phương thức' })).not.toBeInTheDocument();
        expect(screen.queryByText(/Thử lại quyền sửa/)).not.toBeInTheDocument();
    });
    it('provides a compact retry for a permission lookup failure', async () => {
        io.request.mockRejectedValueOnce(new Error('Network')); setup();
        fireEvent.click(await screen.findByRole('button', { name: 'Thử lại quyền sửa' }));
        expect(await screen.findByRole('button', { name: 'Sửa phương thức' })).toBeEnabled();
        expect(patches()).toHaveLength(0);
    });
    it('keeps the desired method after a failed write and permits an explicit retry', async () => {
        let fail = true;
        io.request.mockImplementation(async config => {
            if (config.method === 'PATCH') { if (fail) { fail = false; throw new Error('Network'); } method = config.data.payment_method; }
            return { payment_method: method, can_edit: true };
        });
        setup(); const d = await chooseCash();
        fireEvent.click(d.getByRole('button', { name: 'Xác nhận cập nhật' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Chưa lưu được phương thức');
        expect(dialog().getByText(/Thanh toán khi nhận hàng/)).toBeVisible();
        fireEvent.click(dialog().getByRole('button', { name: 'Xác nhận cập nhật' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(patches()).toHaveLength(2);
    });
    it('locks choices, closing and duplicate submissions during a write', async () => {
        let finish!: (value: unknown) => void;
        io.request.mockImplementation(config => config.method === 'PATCH' ? new Promise(resolve => { finish = resolve; }) : Promise.resolve({ payment_method: method, can_edit: true }));
        setup(); const d = await chooseCash();
        fireEvent.click(d.getByRole('button', { name: 'Xác nhận cập nhật' }));
        expect(await d.findByRole('button', { name: 'Đang lưu…' })).toBeDisabled();
        expect(d.getByRole('button', { name: 'Quay lại' })).toBeDisabled();
        fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        await waitFor(() => expect(patches()).toHaveLength(1));
        await act(async () => { method = 'CASH'; finish({ payment_method: method, can_edit: true }); });
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });
    it('refreshes a conflicting method and requires another review before retrying', async () => {
        let conflict = true;
        io.request.mockImplementation(async config => {
            if (config.method === 'PATCH' && conflict) { conflict = false; method = 'MANUAL_TRANSFER'; throw { response: { status: 409 } }; }
            if (config.method === 'PATCH') method = config.data.payment_method;
            return { payment_method: method, can_edit: true };
        });
        setup(); const d = await chooseCash();
        fireEvent.click(d.getByRole('button', { name: 'Xác nhận cập nhật' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('được cập nhật ở nơi khác');
        expect(dialog().getByRole('button', { name: 'Tiếp tục' })).toBeDisabled();
        expect(patches()).toHaveLength(1);
        fireEvent.click(dialog().getByRole('radio', { name: 'Thanh toán khi nhận hàng', exact: true }));
        fireEvent.click(dialog().getByRole('button', { name: 'Tiếp tục' }));
        fireEvent.click(dialog().getByRole('button', { name: 'Xác nhận cập nhật' }));
        await waitFor(() => expect(patches()).toHaveLength(2));
        expect(patches()[1][0].data.expected_payment_method).toBe('MANUAL_TRANSFER');
    });
    it('does not restore an old confirmation when conflict refresh fails and permission lookup is retried', async () => {
        let reads = 0;
        let writes = 0;
        io.request.mockImplementation(async config => {
            if (config.method === 'PATCH') {
                writes += 1;
                if (writes === 1) { method = 'MANUAL_TRANSFER'; throw { response: { status: 409 } }; }
                method = config.data.payment_method;
            } else {
                reads += 1;
                if (reads === 2) throw new Error('Refresh failed');
            }
            return { payment_method: method, can_edit: true };
        });
        setup(); const d = await chooseCash();
        fireEvent.click(d.getByRole('button', { name: 'Xác nhận cập nhật' }));
        fireEvent.click(await screen.findByRole('button', { name: 'Thử lại quyền sửa' }));
        await waitFor(() => expect(reads).toBe(3));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(patches()).toHaveLength(1);
        const fresh = await open();
        expect(fresh.getByRole('button', { name: 'Tiếp tục' })).toBeDisabled();
        fireEvent.click(fresh.getByRole('radio', { name: 'Thanh toán khi nhận hàng', exact: true }));
        fireEvent.click(fresh.getByRole('button', { name: 'Tiếp tục' }));
        fireEvent.click(dialog().getByRole('button', { name: 'Xác nhận cập nhật' }));
        await waitFor(() => expect(patches()).toHaveLength(2));
        expect(patches()[1][0].data.expected_payment_method).toBe('MANUAL_TRANSFER');
    });
    it.each([401, 403, 404])('rechecks permissions and removes stale editing after PATCH returns %s', async status => {
        let denied = false;
        io.request.mockImplementation(async config => {
            if (config.method === 'PATCH') { denied = true; throw { response: { status } }; }
            if (denied && status !== 403) throw { response: { status } };
            return { payment_method: method, can_edit: !denied };
        });
        setup(); const d = await chooseCash();
        fireEvent.click(d.getByRole('button', { name: 'Xác nhận cập nhật' }));
        await waitFor(() => expect(io.request.mock.calls.filter(([config]) => config.method === 'GET')).toHaveLength(2));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(screen.queryByRole('button', { name: 'Sửa phương thức' })).not.toBeInTheDocument();
        expect(patches()).toHaveLength(1);
        expect(io.toast).not.toHaveBeenCalled();
    });
    it.each([['CANCELLED', 'PENDING'], ['FULFILLED', 'REFUNDED'], ['CREATED', 'FAILED']])('does not offer edits for %s/%s', async (orderStatus, paymentStatus) => {
        setup({ orderStatus, paymentStatus });
        expect(screen.queryByRole('button', { name: 'Sửa phương thức' })).not.toBeInTheDocument();
        expect(patches()).toHaveLength(0);
    });
});
