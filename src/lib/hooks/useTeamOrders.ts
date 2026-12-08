'use client';

import { useQuery } from '@tanstack/react-query';
import { customInstance } from '@/lib/api/custom-instance';
import type { OperationalOrder } from '@/src/lib/utils/team-operations';

export type TeamOrder = OperationalOrder & { warehouse_workflow_version?: number };
export type TeamOrderItem = OperationalOrder['items'][number];

export interface TeamOrdersListParams {
    page?: number;
    limit?: number;
    q?: string;
    paymentStatus?: string;
    paymentMethod?: 'CASH' | 'TRANSFER';
    deliveryStatus?: 'DELIVERED';
    fulfillmentType?: string;
    from?: string;
    to?: string;
}

export interface TeamOrdersListResponse {
    data: TeamOrder[];
    total: number;
    totalAmountVnd?: number | null;
    page: number;
    limit: number;
}

export function useTeamOrdersList(params?: TeamOrdersListParams) {
    return useQuery({
        queryKey: ['team-orders', params],
        queryFn: ({ signal }) => customInstance<TeamOrdersListResponse>({ url: '/api/team/orders', params, signal }),
    });
}

export function useTeamOrderDetail(code: string) {
    return useQuery({
        queryKey: ['team-order', code],
        queryFn: ({ signal }) => customInstance<TeamOrder>({ url: `/api/team/orders/${encodeURIComponent(code)}`, signal }),
        enabled: Boolean(code),
    });
}
