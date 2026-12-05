"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { customInstance } from "@/lib/api/custom-instance";

export type WarehouseHandoverStatus = "WAITING" | "NEEDS_STOCK" | "HANDED_OVER";

type WarehouseOrderIdentity = {
  code: string;
  customer_name: string;
  team_name: string | null;
  recipient_id: string | null;
  recipient_name: string | null;
  payment_status: string;
};

type WarehouseCandidate = WarehouseOrderIdentity & {
  id: string;
  created_at: string;
};

export type WarehousePickItem = {
  key: string;
  name: string;
  sku?: string | null;
  quantity: number;
};

export type WarehouseBatchOrder = WarehouseOrderIdentity & {
  id: string;
  status: WarehouseHandoverStatus;
  handed_over_at: string | null;
  handed_over_by: string | null;
  items: WarehousePickItem[];
  unavailable: boolean;
};

type WarehouseBatchSummary = {
  id: string;
  name: string;
  created_at: string;
  total_orders: number;
  handed_over: number;
  needs_stock: number;
};

export type WarehouseBatch = WarehouseBatchSummary & {
  pick_list: WarehousePickItem[];
  orders: WarehouseBatchOrder[];
};

type WarehousePage<T> = {
  data: T[];
  total: number;
  page: number;
  limit: number;
};

type UpdateWarehouseBatchInput = {
  batchId: string;
  rowIds: string[];
  status: WarehouseHandoverStatus;
  recipientName?: string;
};

const endpoint = "/api/admin/warehouse";
const batchListKey = ["admin-warehouse", "batches"] as const;
const candidatesKey = ["admin-warehouse", "candidates"] as const;
const batchKey = (batchId: string | null) => ["admin-warehouse", "batch", batchId] as const;

export function useWarehouseBatches(page: number) {
  return useQuery({
    queryKey: [...batchListKey, page],
    queryFn: ({ signal }) =>
      customInstance<WarehousePage<WarehouseBatchSummary>>({
        url: `${endpoint}/batches`,
        method: "GET",
        params: { page, limit: 6 },
        signal,
      }),
  });
}

export function useWarehouseCandidates(page: number, q: string, enabled: boolean) {
  return useQuery({
    queryKey: [...candidatesKey, page, q],
    enabled,
    queryFn: ({ signal }) =>
      customInstance<WarehousePage<WarehouseCandidate>>({
        url: `${endpoint}/candidates`,
        method: "GET",
        params: { page, limit: 10, q: q || undefined },
        signal,
      }),
  });
}

export function useWarehouseBatch(batchId: string | null) {
  return useQuery({
    queryKey: batchKey(batchId),
    enabled: batchId !== null,
    queryFn: ({ signal }) =>
      customInstance<WarehouseBatch>({
        url: `${endpoint}/batches/${encodeURIComponent(batchId ?? "")}`,
        method: "GET",
        signal,
      }),
  });
}

export function useCreateWarehouseBatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string; orderIds: string[] }) =>
      customInstance<WarehouseBatch>({
        url: `${endpoint}/batches`,
        method: "POST",
        data,
      }),
    onSuccess: (batch) => {
      queryClient.setQueryData(batchKey(batch.id), batch);
      void queryClient.invalidateQueries({ queryKey: batchListKey });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: candidatesKey });
    },
  });
}

export function useUpdateWarehouseBatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ batchId, ...data }: UpdateWarehouseBatchInput) =>
      customInstance<WarehouseBatch>({
        url: `${endpoint}/batches/${encodeURIComponent(batchId)}/orders`,
        method: "PATCH",
        data,
      }),
    onSuccess: (batch) => {
      queryClient.setQueryData(batchKey(batch.id), batch);
      void queryClient.invalidateQueries({ queryKey: batchListKey });
    },
    onError: (_error, { batchId }) => {
      void queryClient.invalidateQueries({ queryKey: batchKey(batchId) });
    },
  });
}
