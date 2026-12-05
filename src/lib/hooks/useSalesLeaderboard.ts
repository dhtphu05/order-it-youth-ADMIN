"use client";

import { useQuery } from "@tanstack/react-query";
import { customInstance } from "@/lib/api/custom-instance";

export type SalesLeaderboardView = "campaign" | "team";
export type SalesLeaderboardParams = {
  view?: SalesLeaderboardView;
  from?: string;
  to?: string;
  teamId?: string;
  includeDemo?: boolean;
};
export type VolunteerTeam = {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  isCurrentMember: boolean;
  revenueVnd: number;
  paidOrders: number;
};
export type SalesVolunteer = {
  userId: string;
  name: string;
  rank: number | null;
  revenueVnd: number;
  paidOrders: number;
  demoPaidOrders: number;
  teams: VolunteerTeam[];
};
export type SalesTeam = {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  rank: number | null;
  revenueVnd: number;
  paidOrders: number;
  demoPaidOrders: number;
  volunteerCount: number;
};
export type SalesLeaderboardResponse = {
  scope: { kind: SalesLeaderboardView; teamId: string | null };
  availableTeams: SalesLeaderboardTeamOption[];
  period: { from: string | null; to: string | null; dateBasis: "created_at" };
  filters: { teamId: string | null; includeDemo: boolean };
  summary: {
    revenueVnd: number;
    paidOrders: number;
    demoPaidOrders: number;
    volunteerCount: number;
    teamCount: number;
    unattributedPaidOrders: number;
    unattributedRevenueVnd: number;
    unassignedTeamPaidOrders: number;
    unassignedTeamRevenueVnd: number;
  };
  volunteers: SalesVolunteer[];
  teams: SalesTeam[];
};
export type SalesLeaderboardTeamOption = Pick<
  SalesTeam,
  "id" | "code" | "name" | "isActive"
>;

export function useSalesLeaderboard(params: SalesLeaderboardParams = {}) {
  const { view = "campaign", ...requestParams } = params;
  const filters = { ...requestParams, includeDemo: params.includeDemo ?? true };
  return useQuery({
    queryKey: ["sales-leaderboard", view, filters],
    queryFn: ({ signal }) =>
      customInstance<SalesLeaderboardResponse>({
        url: "/api/leaderboard/sales",
        method: "GET",
        params: filters,
        signal,
        timeout: 15_000,
      }),
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: true,
  });
}
