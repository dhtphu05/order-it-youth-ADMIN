'use client';

import { useMutation, useQuery, useQueryClient, type Query } from '@tanstack/react-query';
import { customInstance } from '@/lib/api/custom-instance';

export type OrderPaymentMethod = 'CASH' | 'VIETQR' | 'MANUAL_TRANSFER';
export type OrderPaymentMethodAccess = { payment_method: OrderPaymentMethod; can_edit: boolean };
export type SetOrderPaymentMethodInput = { payment_method: 'CASH' | 'VIETQR'; expected_payment_method: OrderPaymentMethod };
const methods: readonly string[] = ['CASH', 'VIETQR', 'MANUAL_TRANSFER'];
export const orderPaymentMethodKey = (code: string) => ['order-payment-method', code] as const;
const path = (code: string) => `/api/orders/${encodeURIComponent(code)}/payment-method`;

function readAccess(value: OrderPaymentMethodAccess): OrderPaymentMethodAccess {
    if (!value || !methods.includes(value.payment_method) || typeof value.can_edit !== 'boolean') throw new Error('Invalid payment method response');
    return value;
}

export function useOrderPaymentMethod(code: string, enabled = true) {
    return useQuery({
        queryKey: orderPaymentMethodKey(code),
        queryFn: async ({ signal }) => readAccess(await customInstance<OrderPaymentMethodAccess>({ url: path(code), method: 'GET', signal, timeout: 15_000 })),
        enabled: enabled && Boolean(code),
        retry: false,
        refetchOnWindowFocus: false,
    });
}

function affected(query: Query, code: string): boolean {
    const root = query.queryKey[0];
    if (typeof root !== 'string') return false;
    if (['team-orders', 'team-order', 'team-shipments', 'warehouse-team', 'admin-warehouse', 'admin-warehouse-team', 'order-preparation'].includes(root)) return true;
    return root === '/api/admin/orders' || root.startsWith('/api/admin/orders/') || root === `/api/orders/${encodeURIComponent(code)}/payment-intent` || (root === 'order-payment-method' && query.queryKey[1] === code);
}

export function useSetOrderPaymentMethod(code: string) {
    const client = useQueryClient();
    const mutation = useMutation({
        mutationFn: async ({ orderCode, input }: { orderCode: string; input: SetOrderPaymentMethodInput }) => readAccess(await customInstance<OrderPaymentMethodAccess>({ url: path(orderCode), method: 'PATCH', data: input, timeout: 15_000 })),
        retry: false,
        onSuccess: async (data, { orderCode }) => {
            client.setQueryData(orderPaymentMethodKey(orderCode), data);
            await client.invalidateQueries({ predicate: query => affected(query, orderCode) });
        },
    });
    return { ...mutation, update: (input: SetOrderPaymentMethodInput) => mutation.mutateAsync({ orderCode: code, input }) };
}
