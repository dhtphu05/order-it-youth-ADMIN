"use client";

import { useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import {
  getAdminOrdersControllerGetQueryKey,
  getAdminOrdersControllerListQueryKey,
  useAdminOrdersControllerDelete,
  useAdminOrdersControllerCancel,
  useAdminOrdersControllerConfirmPayment,
} from "@/lib/api/generated/endpoints/orderITYouthAdminAPI";
import { customInstance } from "@/lib/api/custom-instance";
import type { WarehouseOrderPhase } from "@/src/lib/hooks/useWarehouseTeamFlow";
import type {
  AdminCancelOrderDto,
  AdminConfirmPaymentDto,
  AdminOrdersControllerListParams,
  OrderItemResponseDto,
  OrderResponseDto,
  PaymentRecordDto,
} from "@/lib/api/generated/models";

export type AdminOrderItem = OrderItemResponseDto & {
  title_snapshot?: string;
};

export type AdminOrder = Omit<OrderResponseDto, "items" | "team"> & {
  id?: string;
  items: AdminOrderItem[];
  team?: OrderResponseDto["team"] | null;
  created_at?: string;
  createdAt?: string;
  email?: string;
  address?: string;
  note?: string;
  referral_code?: string;
  warehouse_workflow_version?: number | null;
  warehouse_phase?: WarehouseOrderPhase | null;
  delivery_status?: "WAITING_HANDOVER" | "UNASSIGNED" | "READY" | "IN_TRANSIT" | "FAILED" | "DELIVERED" | "CANCELLED" | null;
  legacy_delivery_blocked?: boolean;
  legacy_completion_blocked?: boolean;
  deleted_at?: string | null;
  can_delete?: boolean;
  payments?: (PaymentRecordDto & {
    status?: string;
    paid_at?: string | null;
    transaction_id?: string | null;
    provider_payload?: { source?: string; confirmed_by?: string; note?: string | null } | null;
  })[];
  shipment?: {
    status?: string;
    assigned_name?: string | null;
    assigned_phone?: string;
    pickup_eta?: string;
    delivered_at?: string;
  } | null;
};

export type AdminOrdersListResponse = {
  data: AdminOrder[];
  total: number;
  totalAmountVnd?: number | null;
  page: number;
  limit: number;
};

export type AdminOrdersListParams = AdminOrdersControllerListParams & { visibility?: "active" | "deleted" };

export function useAdminOrdersList(params?: AdminOrdersListParams) {
  return useQuery({
    queryKey: getAdminOrdersControllerListQueryKey(params),
    queryFn: ({ signal }) =>
      customInstance<AdminOrdersListResponse>({
        url: "/api/admin/orders",
        method: "GET",
        params,
        signal,
      }),
    placeholderData: (previousData) => previousData,
  });
}

export function useAdminOrderDetail(code: string) {
  return useQuery({
    queryKey: getAdminOrdersControllerGetQueryKey(code),
    enabled: Boolean(code),
    queryFn: ({ signal }) =>
      customInstance<AdminOrder>({
        url: `/api/admin/orders/${encodeURIComponent(code)}`,
        method: "GET",
        signal,
      }),
  });
}

type ConfirmPaymentInput = {
  code: string;
  amountVnd: number;
  force?: boolean;
};

export function useAdminConfirmPayment() {
  const queryClient = useQueryClient();

  const mutation = useAdminOrdersControllerConfirmPayment({
    mutation: {
      onSuccess: async (_data, variables) => {
        const listKey = getAdminOrdersControllerListQueryKey();
        await queryClient.invalidateQueries({
          queryKey: listKey as unknown as QueryKey,
          exact: false,
        });

        if (variables?.code) {
          await queryClient.invalidateQueries({
            queryKey: getAdminOrdersControllerGetQueryKey(
              variables.code,
            ) as unknown as QueryKey,
          });
        }
      },
    },
  });

  const confirmPayment = ({ code, amountVnd, force }: ConfirmPaymentInput) => {
    const payload: AdminConfirmPaymentDto = {
      amountVnd,
      force,
    };

    return mutation.mutateAsync({ code, data: payload });
  };

  return {
    ...mutation,
    confirmPayment,
  };
}

type CancelOrderInput = {
  code: string;
  reason: string;
};

export function useAdminCancelOrder() {
  const queryClient = useQueryClient();

  const mutation = useAdminOrdersControllerCancel({
    mutation: {
      onSuccess: async (_data, variables) => {
        const listKey = getAdminOrdersControllerListQueryKey();
        await queryClient.invalidateQueries({
          queryKey: listKey as unknown as QueryKey,
          exact: false,
        });

        if (variables?.code) {
          await queryClient.invalidateQueries({
            queryKey: getAdminOrdersControllerGetQueryKey(
              variables.code,
            ) as unknown as QueryKey,
          });
        }
      },
    },
  });

  const cancelOrder = ({ code, reason }: CancelOrderInput) => {
    const payload: AdminCancelOrderDto = { reason };
    return mutation.mutateAsync({ code, data: payload });
  };

  return {
    ...mutation,
    cancelOrder,
  };
}

type DeleteOrderInput = {
  code: string;
  id: string;
};

export function useAdminDeleteOrder() {
  const queryClient = useQueryClient();
  const mutation = useAdminOrdersControllerDelete();

  const deleteOrder = async ({ code, id }: DeleteOrderInput) => {
    const result = await mutation.mutateAsync({ id });
    const keys = [getAdminOrdersControllerListQueryKey(), getAdminOrdersControllerGetQueryKey(code)];
    void Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    return result;
  };

  return { ...mutation, deleteOrder };
}
