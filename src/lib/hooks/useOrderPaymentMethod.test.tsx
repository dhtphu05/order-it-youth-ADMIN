import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useOrderPaymentMethod, useSetOrderPaymentMethod } from './useOrderPaymentMethod';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/lib/api/custom-instance', () => ({ customInstance: request }));
const clients: QueryClient[] = [];
function setup() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    clients.push(client);
    return { client, wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> };
}
beforeEach(() => { request.mockReset(); });
afterEach(() => { clients.splice(0).forEach(client => client.clear()); });

describe('order payment method requests', () => {
    it('loads authoritative permission without writing and bounds the request', async () => {
        request.mockResolvedValue({ payment_method: 'MANUAL_TRANSFER', can_edit: true });
        const { result } = renderHook(() => useOrderPaymentMethod('A/B'), setup());
        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual({ payment_method: 'MANUAL_TRANSFER', can_edit: true });
        expect(request).toHaveBeenCalledOnce();
        expect(request).toHaveBeenCalledWith(expect.objectContaining({ url: '/api/orders/A%2FB/payment-method', method: 'GET', timeout: 15000, signal: expect.any(AbortSignal) }));
    });
    it('does not query an empty or disabled order', () => {
        renderHook(() => useOrderPaymentMethod(''), setup());
        renderHook(() => useOrderPaymentMethod('ORD', false), setup());
        expect(request).not.toHaveBeenCalled();
    });
    it('aborts old-order reads and never replaces the current order with a late response', async () => {
        let late!: (value: unknown) => void;
        request.mockImplementation(({ url }) => url.includes('/OLD/') ? new Promise(resolve => { late = resolve; }) : Promise.resolve({ payment_method: 'CASH', can_edit: false }));
        const { result, rerender } = renderHook(({ code }) => useOrderPaymentMethod(code), { ...setup(), initialProps: { code: 'OLD' } });
        const signal = request.mock.calls[0][0].signal;
        rerender({ code: 'NEW' });
        await waitFor(() => expect(result.current.data?.payment_method).toBe('CASH'));
        expect(signal.aborted).toBe(true);
        await act(async () => late({ payment_method: 'VIETQR', can_edit: true }));
        expect(result.current.data).toEqual({ payment_method: 'CASH', can_edit: false });
    });
    it('rejects malformed permission data rather than permitting edits', async () => {
        request.mockResolvedValue({ payment_method: 'UNSUPPORTED', can_edit: 'true' });
        const { result } = renderHook(() => useOrderPaymentMethod('ORD'), setup());
        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.data).toBeUndefined();
    });
    it('sends the expected method and invalidates all affected views without inventing payment changes', async () => {
        request.mockResolvedValue({ payment_method: 'CASH', can_edit: true });
        const { client, wrapper } = setup();
        const keys = [
            ['team-orders'], ['team-order', 'ORD'], ['team-shipments'], ['warehouse-team'], ['admin-warehouse'],
            ['admin-warehouse-team'], ['order-preparation'], ['/api/admin/orders'], ['/api/admin/orders/ORD'], ['/api/orders/ORD/payment-intent'],
        ];
        for (const key of [...keys, ['unrelated']]) client.setQueryData(key, { untouched: true });
        const { result } = renderHook(() => useSetOrderPaymentMethod('ORD'), { wrapper });
        await act(async () => { await result.current.update({ payment_method: 'CASH', expected_payment_method: 'MANUAL_TRANSFER' }); });
        expect(request).toHaveBeenCalledWith(expect.objectContaining({ url: '/api/orders/ORD/payment-method', method: 'PATCH', data: { payment_method: 'CASH', expected_payment_method: 'MANUAL_TRANSFER' }, timeout: 15000 }));
        for (const key of keys) expect(client.getQueryState(key)?.isInvalidated).toBe(true);
        expect(client.getQueryState(['unrelated'])?.isInvalidated).toBe(false);
    });
    it('keeps an in-flight write tied to its original order when the caller changes code', async () => {
        let resolve!: (value: unknown) => void;
        request.mockImplementation(() => new Promise(done => { resolve = done; }));
        const { client, wrapper } = setup();
        const { result, rerender } = renderHook(({ code }) => useSetOrderPaymentMethod(code), { wrapper, initialProps: { code: 'OLD' } });
        let pending!: Promise<unknown>;
        act(() => { pending = result.current.update({ payment_method: 'CASH', expected_payment_method: 'VIETQR' }); });
        await waitFor(() => expect(request).toHaveBeenCalledOnce());
        rerender({ code: 'NEW' });
        await act(async () => { resolve({ payment_method: 'CASH', can_edit: true }); await pending; });
        expect(request.mock.calls[0][0].url).toBe('/api/orders/OLD/payment-method');
        expect(client.getQueryData(['order-payment-method', 'NEW'])).toBeUndefined();
        expect(client.getQueryData(['order-payment-method', 'OLD'])).toEqual({ payment_method: 'CASH', can_edit: true });
    });
});
