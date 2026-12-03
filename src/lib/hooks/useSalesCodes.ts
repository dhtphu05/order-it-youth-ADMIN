"use client";

import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { customInstance } from "@/lib/api/custom-instance";

export interface SaleCredential {
  member_id: string;
  user_id: string;
  seller_name: string;
  team_id: string;
  team_name: string;
  team_active: boolean;
  status: "NOT_ISSUED" | "ACTIVE" | "REVOKED";
  updated_at: string | null;
}

interface IssuedSaleCode {
  member_id: string;
  code: string;
  status: "ACTIVE";
}

interface SaleCredentialsResponse {
  data: SaleCredential[];
  total: number;
}

const credentialsKey = ["admin-sale-credentials"];

function updateStatus(
  queryClient: QueryClient,
  memberId: string,
  status: SaleCredential["status"],
) {
  queryClient.setQueriesData<SaleCredentialsResponse>(
    { queryKey: credentialsKey },
    (current) =>
      current
        ? {
            ...current,
            data: current.data.map((member) =>
              member.member_id === memberId ? { ...member, status } : member,
            ),
          }
        : current,
  );
}

export function useAdminSaleCredentials(teamId: string, memberIds: string[]) {
  return useQuery({
    queryKey: [...credentialsKey, teamId, memberIds],
    queryFn: ({ signal }) =>
      customInstance<SaleCredentialsResponse>({
        url: "/api/admin/sale-credentials",
        method: "GET",
        signal,
      }),
  });
}

export function useRotateSaleCode(onIssued: (result: IssuedSaleCode) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (memberId: string) => {
      const result = await customInstance<IssuedSaleCode>({
        url: `/api/admin/sale-credentials/${encodeURIComponent(memberId)}/rotate`,
        method: "POST",
      });
      // Keep plaintext only in the open dialog, never in the mutation cache.
      onIssued(result);
    },
    onSuccess: (_, memberId) => {
      updateStatus(queryClient, memberId, "ACTIVE");
      void queryClient.invalidateQueries({ queryKey: credentialsKey });
    },
  });
}

export function useRevokeSaleCode() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (memberId: string) =>
      customInstance<{ member_id: string; status: "REVOKED" }>({
        url: `/api/admin/sale-credentials/${encodeURIComponent(memberId)}`,
        method: "DELETE",
      }),
    onSuccess: (_, memberId) => {
      updateStatus(queryClient, memberId, "REVOKED");
      void queryClient.invalidateQueries({ queryKey: credentialsKey });
    },
  });
}
