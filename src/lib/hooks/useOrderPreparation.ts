'use client';

import { useQuery } from '@tanstack/react-query';
import { warehouseRequest } from './useWarehouseTeamFlow';
import type { PreparationFilters, PreparationOrdersPage, PreparationSelection, PreparationSummary } from '../order-preparation';

const base = '/api/team/warehouse/preparation';
export const preparationQueryKey = ['order-preparation'] as const;

export function useOrderPreparationOrders(teamId: string, filters: PreparationFilters, page: number, enabled = true) {
    return useQuery({
        queryKey: [...preparationQueryKey, teamId, 'orders', filters, page],
        queryFn: ({ signal }) => warehouseRequest<PreparationOrdersPage>({
            url: `${base}/orders`, params: { teamId, page, limit: 15, ...filters }, signal, timeout: 15_000,
        }),
        enabled: enabled && Boolean(teamId),
        retry: false,
    });
}

export function useOrderPreparationSummary(teamId: string, filters: PreparationFilters, selection: PreparationSelection, enabled = true) {
    return useQuery({
        queryKey: [...preparationQueryKey, teamId, 'summary', filters, selection],
        queryFn: ({ signal }) => warehouseRequest<PreparationSummary>({
            url: `${base}/summary`, method: 'POST', data: { teamId, filters, selection }, signal, timeout: 15_000,
        }),
        enabled: enabled && Boolean(teamId) && (selection.mode === 'ALL' || selection.orderIds.length > 0),
        retry: false,
    });
}
