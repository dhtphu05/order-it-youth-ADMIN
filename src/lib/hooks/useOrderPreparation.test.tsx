import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useOrderPreparationOrders, useOrderPreparationSummary } from './useOrderPreparation';
import type { PreparationSelection } from '../order-preparation';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/src/lib/hooks/useWarehouseTeamFlow', () => ({ warehouseRequest: request }));
const clients: QueryClient[] = [];
function wrapper() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    clients.push(client);
    return ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
beforeEach(() => { request.mockReset(); });
afterEach(() => clients.splice(0).forEach(client => client.clear()));

describe('preparation query boundaries', () => {
    it('loads only the chosen page with team and applied filters', async () => {
        request.mockResolvedValue({ data: [], total: 121, page: 2, limit: 15 });
        const filters = { q: 'Khách An', paymentStatus: 'PENDING' as const };
        const { result } = renderHook(() => useOrderPreparationOrders('team-a', filters, 2), { wrapper: wrapper() });
        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(request).toHaveBeenCalledWith(expect.objectContaining({ url: '/api/team/warehouse/preparation/orders', params: { teamId: 'team-a', page: 2, limit: 15, ...filters }, signal: expect.any(AbortSignal), timeout: 15000 }));
    });
    it('never requests a full summary for an empty explicit selection', async () => {
        const { result } = renderHook(() => useOrderPreparationSummary('team-a', {}, { mode: 'EXPLICIT', orderIds: [] }), { wrapper: wrapper() });
        expect(result.current.fetchStatus).toBe('idle');
        expect(request).not.toHaveBeenCalled();
    });
    it('sends ALL exclusions without pagination so more than 100 matching orders are counted', async () => {
        request.mockResolvedValue({ orderCount: 120, totalQuantity: 240, totalAmountVnd: 3600000, productCount: 1, unresolvedComboCount: 0, items: [] });
        const selection: PreparationSelection = { mode: 'ALL', excludedOrderIds: ['order-skip'] };
        const filters = { paymentMethod: 'CASH' as const };
        const { result } = renderHook(() => useOrderPreparationSummary('team-a', filters, selection), { wrapper: wrapper() });
        await waitFor(() => expect(result.current.data?.orderCount).toBe(120));
        expect(request).toHaveBeenCalledWith(expect.objectContaining({ url: '/api/team/warehouse/preparation/summary', method: 'POST', data: { teamId: 'team-a', filters, selection }, signal: expect.any(AbortSignal) }));
        expect(request.mock.calls[0][0].params).toBeUndefined();
    });
    it('aborts old-team requests and never displays another team response as current', async () => {
        let resolveOld!: (value: unknown) => void;
        request.mockImplementation(({ params }) => params.teamId === 'team-a' ? new Promise(resolve => { resolveOld = resolve; }) : Promise.resolve({ data: [{ id: 'new-team-order' }], total: 1, page: 1, limit: 15 }));
        const { result, rerender } = renderHook(({ teamId }) => useOrderPreparationOrders(teamId, {}, 1), { initialProps: { teamId: 'team-a' }, wrapper: wrapper() });
        const signal = request.mock.calls[0][0].signal as AbortSignal;
        rerender({ teamId: 'team-b' });
        await waitFor(() => expect(result.current.data?.data[0].id).toBe('new-team-order'));
        expect(signal.aborted).toBe(true);
        await act(async () => resolveOld({ data: [{ id: 'old-team-order' }], total: 1 }));
        expect(result.current.data?.data[0].id).toBe('new-team-order');
    });
    it('exposes an error and permits explicit retry without repeating a failing summary', async () => {
        request.mockRejectedValue(new Error('Unavailable'));
        const { result } = renderHook(() => useOrderPreparationSummary('team-a', {}, { mode: 'EXPLICIT', orderIds: ['one'] }), { wrapper: wrapper() });
        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(request).toHaveBeenCalledOnce();
        request.mockResolvedValue({ orderCount: 1, items: [] });
        await act(async () => { await result.current.refetch(); });
        await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
    it('does not load data while access is disabled or the team is missing', () => {
        renderHook(() => useOrderPreparationOrders('', {}, 1), { wrapper: wrapper() });
        renderHook(() => useOrderPreparationSummary('team-a', {}, { mode: 'ALL', excludedOrderIds: [] }, false), { wrapper: wrapper() });
        expect(request).not.toHaveBeenCalled();
    });
});
