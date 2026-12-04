import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AxiosRequestConfig } from 'axios';
import { useTeamStats } from './useTeamStats';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/lib/api/custom-instance', () => ({ customInstance: request }));

const week = { from: '2026-11-28T17:00:00.000Z', to: '2026-12-05T16:59:59.999Z' };
const month = { from: '2026-11-05T17:00:00.000Z', to: week.to };
const summary = { teams: [{ team: { id: 'team-1', code: 'IT', name: 'Đội IT' }, total_orders: 2, total_revenue_vnd: 50000, orders_by_status: { CREATED: 1, FULFILLED: 1 } }] };
const daily = [{ date: '2026-12-05', total_orders: 2, revenue: 50000 }];
const clients: QueryClient[] = [];
function wrapper() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: 3, retryDelay: 1, gcTime: 0 } } });
    clients.push(client);
    return function Provider({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    };
}

beforeEach(() => { request.mockReset(); });
afterEach(() => {
    clients.splice(0).forEach((client) => client.clear());
    vi.clearAllTimers();
    vi.useRealTimers();
});

describe('team statistics request lifecycle', () => {
    it('bounds a hung statistics request and exposes a retryable error instead of loading forever', async () => {
        vi.useFakeTimers();
        request.mockImplementation((config: AxiosRequestConfig) => config.url?.endsWith('/daily') ? Promise.resolve([]) : new Promise((_resolve, reject) => {
            if (config.timeout) setTimeout(() => reject(Object.assign(new Error('Statistics request timed out'), { code: 'ECONNABORTED' })), config.timeout);
        }));
        const { result } = renderHook(() => useTeamStats(week), { wrapper: wrapper() });
        expect(result.current.isLoading).toBe(true);
        await act(async () => { await vi.advanceTimersByTimeAsync(15_001); });
        expect(result.current.isLoading).toBe(false);
        expect(result.current.isError).toBe(true);
        expect(result.current.error).toMatchObject({ code: 'ECONNABORTED' });
        expect(request).toHaveBeenCalledTimes(2);
        for (const [config] of request.mock.calls) expect(config).toMatchObject({ timeout: 15_000, params: week, signal: expect.any(AbortSignal) });
    });

    it('does not silently repeat failed requests before allowing the user to retry', async () => {
        request.mockRejectedValue(new Error('Statistics unavailable'));
        const { result } = renderHook(() => useTeamStats(week), { wrapper: wrapper() });
        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(request).toHaveBeenCalledTimes(2);
    });

    it('recovers both statistics requests when the user retries', async () => {
        request.mockRejectedValue(new Error('Statistics unavailable'));
        const { result } = renderHook(() => useTeamStats(week), { wrapper: wrapper() });
        await waitFor(() => expect(result.current.isError).toBe(true));
        request.mockImplementation(async (config: AxiosRequestConfig) => config.url?.endsWith('/daily') ? daily : summary);
        await act(async () => { await result.current.refetch(); });
        await waitFor(() => expect(result.current.isError).toBe(false));
        expect(result.current.isLoading).toBe(false);
        expect(result.current.overview).toMatchObject({ totalOrders: 2, totalRevenue: 50000, completedOrders: 1, successRate: 50 });
        expect(result.current.dailyStats).toEqual(daily);
    });

    it('uses separate 7-day and 30-day queries and replaces the previous chart data', async () => {
        request.mockImplementation(async (config: AxiosRequestConfig) => config.url?.endsWith('/daily')
            ? [{ ...daily[0], revenue: config.params.from === month.from ? 100000 : 50000 }]
            : summary);
        const { result, rerender } = renderHook(({ params }) => useTeamStats(params), { initialProps: { params: week }, wrapper: wrapper() });
        await waitFor(() => expect(result.current.dailyStats[0]?.revenue).toBe(50000));
        rerender({ params: month });
        await waitFor(() => expect(result.current.dailyStats[0]?.revenue).toBe(100000));
        const monthlyRequests = request.mock.calls.map(([config]) => config as AxiosRequestConfig).filter((config) => config.params.from === month.from);
        expect(monthlyRequests).toHaveLength(2);
        expect(monthlyRequests.map((config) => config.url?.split('/api/')[1]).sort()).toEqual(['team/statistics', 'team/statistics/daily']);
    });

    it('keeps a valid empty period distinct from loading and failure', async () => {
        request.mockImplementation(async (config: AxiosRequestConfig) => config.url?.endsWith('/daily') ? [] : { teams: [] });
        const { result } = renderHook(() => useTeamStats(week), { wrapper: wrapper() });
        await waitFor(() => expect(result.current.isLoading).toBe(false));
        expect(result.current.isError).toBe(false);
        expect(result.current.overview.totalOrders).toBe(0);
        expect(result.current.dailyStats).toEqual([]);
        expect(result.current.statusBreakdown).toEqual([]);
    });
});
