'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { customInstance } from '@/lib/api/custom-instance';
import { normalizeShipmentPage } from '@/src/lib/utils/team-operations';

export interface ShipmentListParams {
    page?: number;
    limit?: number;
    status?: string;
    paymentMethod?: 'CASH' | 'TRANSFER';
    q?: string;
}

function useShipmentList(path: string, params: ShipmentListParams, enabled: boolean) {
    return useQuery({
        queryKey: ['team-shipments', path, params],
        queryFn: async ({ signal }) => normalizeShipmentPage(await customInstance<Parameters<typeof normalizeShipmentPage>[0]>({ url: path, params, signal })),
        enabled,
    });
}

export function useUnassignedShipments(params: ShipmentListParams = {}, enabled = true) {
    return useShipmentList('/api/team/shipments/unassigned', params, enabled);
}

export function useMyShipments(params: ShipmentListParams = {}, enabled = true) {
    return useShipmentList('/api/team/my-shipments', params, enabled);
}

function useShipmentAction<T>(action: string, getInput: (value: T) => { code: string; data?: object }) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (value: T) => {
            const { code, data } = getInput(value);
            return customInstance<{ ok: boolean }>({ url: `/api/team/orders/${encodeURIComponent(code)}/${action}`, method: 'POST', data });
        },
        onSuccess: async () => {
            await Promise.all([
                client.invalidateQueries({ queryKey: ['team-shipments'] }),
                client.invalidateQueries({ queryKey: ['team-orders'] }),
                client.invalidateQueries({ queryKey: ['team-order'] }),
            ]);
        },
    });
}

export function useAssignOrderToSelf() {
    return useShipmentAction('assign-self', (code: string) => ({ code }));
}

export function useStartDelivery() {
    return useShipmentAction('start-delivery', (value: { code: string; data: { pickupEta?: string } }) => value);
}

export function useMarkDelivered() {
    return useShipmentAction('mark-delivered', (code: string) => ({ code }));
}

export function useMarkFailed() {
    return useShipmentAction('mark-failed', (value: { code: string; data: { reason: string } }) => value);
}

export function useAssignShipmentToMember() {
    const mutation = useShipmentAction('assign', ({ code, userId, memberId }: { code: string; userId?: string; memberId?: string }) => ({ code, data: { assigneeUserId: userId ?? memberId } }));
    return { ...mutation, assign: mutation.mutateAsync };
}
