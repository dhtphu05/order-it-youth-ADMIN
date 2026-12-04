'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { customInstance } from '@/lib/api/custom-instance';
import { getTeamOverview } from '@/src/lib/utils/team-operations';
import {
    getTeamStatisticsControllerGetMyTeamStatsQueryKey,
    getTeamStatisticsControllerGetTeamDailyStatsQueryKey,
} from '@/lib/api/generated/endpoints/orderITYouthAdminAPI';

export type TeamStatsParams = {
    from: string;
    to: string;
};

export interface TeamStatsResponse {
    period?: {
        from?: string;
        to?: string;
    };
    teams: TeamStatItem[];
}

export interface TeamStatItem {
    team: {
        id: string;
        code: string;
        name: string;
    };
    total_revenue_vnd: number;
    total_orders: number;
    orders_by_status: Record<string, number>;
}

type StatusEntry = {
    status: string;
    count: number;
};

export interface TeamDailyStatItem {
    date: string;
    total_orders: number;
    revenue: number;
}

export function useTeamStats(params: TeamStatsParams) {
    const statsQuery = useQuery({
        queryKey: getTeamStatisticsControllerGetMyTeamStatsQueryKey(params),
        queryFn: ({ signal }) => customInstance<TeamStatsResponse>({ url: '/api/team/statistics', params, signal, timeout: 15_000 }),
        retry: false,
    });
    const dailyQuery = useQuery({
        queryKey: getTeamStatisticsControllerGetTeamDailyStatsQueryKey(params),
        queryFn: ({ signal }) => customInstance<TeamDailyStatItem[]>({ url: '/api/team/statistics/daily', params, signal, timeout: 15_000 }),
        retry: false,
    });

    const teams = Array.isArray(statsQuery.data?.teams) ? statsQuery.data?.teams ?? [] : [];

    const statusTotals = useMemo(() => {
        const totals: Record<string, number> = {};
        for (const team of teams) {
            Object.entries(team.orders_by_status ?? {}).forEach(([status, count]) => {
                const key = status?.toUpperCase?.() ?? 'UNKNOWN';
                totals[key] = (totals[key] ?? 0) + (typeof count === 'number' ? count : 0);
            });
        }
        return totals;
    }, [teams]);

    const overview = getTeamOverview(teams);

    const teamBreakdown = teams.map((team) => ({
        id: team.team?.id ?? team.team?.code ?? team.team?.name ?? 'unknown-team',
        code: team.team?.code ?? 'N/A',
        name: team.team?.name ?? 'Không rõ',
        totalRevenue: team.total_revenue_vnd ?? 0,
        totalOrders: team.total_orders ?? 0,
        ordersByStatus: Object.fromEntries(
            Object.entries(team.orders_by_status ?? {}).map(([status, count]) => [
                status?.toUpperCase?.() ?? status,
                count,
            ]),
        ),
    }));

    const statusBreakdown: StatusEntry[] = Object.entries(statusTotals)
        .map(([status, count]) => ({ status, count }))
        .sort((a, b) => b.count - a.count);

    const dailyStats = (dailyQuery.data ?? [])
            .map((item: TeamDailyStatItem) => ({
                date: item.date ?? new Date().toISOString(),
                total_orders: typeof item.total_orders === 'number' ? item.total_orders : 0,
                revenue: typeof item.revenue === 'number' ? item.revenue : 0,
            }))
            .sort((a, b) => a.date.localeCompare(b.date));

    return {
        overview,
        teamBreakdown,
        statusBreakdown,
        dailyStats,
        period: statsQuery.data?.period,
        isLoading: statsQuery.isLoading || dailyQuery.isLoading,
        isFetching: statsQuery.isFetching || dailyQuery.isFetching,
        isError: statsQuery.isError || dailyQuery.isError,
        error: statsQuery.error ?? dailyQuery.error,
        refetch: async () => {
            await Promise.all([statsQuery.refetch(), dailyQuery.refetch()]);
        },
    };
}
