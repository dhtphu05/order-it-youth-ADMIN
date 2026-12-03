"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import customInstance from "@/lib/api/custom-instance";
import { ordersControllerCheckout } from "@/lib/api/generated/endpoints/orderITYouthAdminAPI";
import type { CheckoutOrderDto } from "@/lib/api/generated/models";
import { submitQuickOrder } from "@/src/lib/quick-order";

export interface PublicTeam {
  id: string;
  code: string;
  name: string;
}

export function useQuickOrderTeams() {
  const query = useQuery({
    queryKey: ["quick-order", "public-teams"],
    queryFn: ({ signal }) =>
      customInstance<PublicTeam[]>({
        url: "/public/teams",
        method: "GET",
        signal,
      }),
    staleTime: 60000,
  });
  return { ...query, teams: query.data ?? [] };
}

export function useQuickOrderCheckout() {
  const mutation = useMutation({
    mutationFn: ({ payload }: { payload: CheckoutOrderDto }) =>
      submitQuickOrder(payload, ordersControllerCheckout),
    retry: false,
  });
  return {
    checkout: mutation.mutateAsync,
    isPending: mutation.isPending,
    checkoutError: mutation.error,
  };
}
