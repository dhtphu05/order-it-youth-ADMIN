"use client";

import { useQuery } from "@tanstack/react-query";
import { customInstance } from "@/lib/api/custom-instance";
import { parseAdminStatistics } from "@/src/lib/utils/admin-ux";

export type AdminStatsParams = { from: string; to: string };
export { getStatsRangeDates as getRangeDates } from "@/src/lib/utils/stats-range";

export function useAdminStats(params: AdminStatsParams, enabled = true) {
  return useQuery({
    queryKey: ["admin-statistics", params],
    enabled,
    queryFn: async ({ signal }) => {
      const [overall, teams, daily] = await Promise.all([
        customInstance<unknown>({
          url: "/api/admin/statistics/overall",
          params,
          signal,
        }),
        customInstance<unknown>({
          url: "/api/admin/statistics/teams",
          params,
          signal,
        }),
        customInstance<unknown>({
          url: "/api/admin/statistics/daily",
          params,
          signal,
        }),
      ]);
      return parseAdminStatistics(overall, teams, daily);
    },
  });
}
