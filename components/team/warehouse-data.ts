"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AxiosRequestConfig } from "axios";
import { useState } from "react";
import {
    warehouseRequest,
    type WarehouseTeamAccess,
} from "@/src/lib/hooks/useWarehouseTeamFlow";

const base = "/api/team/warehouse";
const queryRoot = ["warehouse-team", "team"] as const;

export function useTeamWarehouseAccess(enabled = true) {
    return useTeamWarehouseQuery<{ teams: WarehouseTeamAccess[] }>("access", {}, enabled);
}

export function useTeamWarehouseQuery<T>(path: string, params: AxiosRequestConfig["params"], enabled: boolean) {
    return useQuery({
        queryKey: [...queryRoot, path, params],
        queryFn: ({ signal }) => warehouseRequest<T>({ url: `${base}/${path}`, params, signal }),
        enabled,
    });
}

export function useSelectedWarehouseTeam(managersOnly: boolean, initialTeamId = "") {
    const access = useTeamWarehouseAccess();
    const [teamSelection, setTeamId] = useState(initialTeamId);
    const teams = access.data?.teams.filter(team => !managersOnly || team.canManage) ?? [];
    const selected = teams.find(team => team.id === teamSelection) ?? teams[0];
    return { access, teams, selected, setTeamId };
}

type Request = {
    path: string;
    teamId?: string;
    data?: object;
};

export function useWarehouseTeamAction() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ path, teamId, data }: Request) => warehouseRequest<{ ok: boolean }>({
            url: path.startsWith("/") ? path : `${base}/${path}`,
            method: "POST",
            params: teamId ? { teamId } : undefined,
            data,
        }),
        onSuccess: async () => {
            await Promise.all([
                client.invalidateQueries({ queryKey: ["warehouse-team"] }),
                client.invalidateQueries({ queryKey: ["team-orders"] }),
                client.invalidateQueries({ queryKey: ["team-order"] }),
                client.invalidateQueries({ queryKey: ["team-shipments"] }),
                client.invalidateQueries({ queryKey: ["admin-warehouse-team"] }),
                client.invalidateQueries({ queryKey: ["admin-warehouse"] }),
                client.invalidateQueries({ queryKey: ["order-preparation"] }),
                client.invalidateQueries({
                    predicate: ({ queryKey: [path] }) =>
                        typeof path === "string" &&
                        (path === "/api/admin/orders" ||
                            path.startsWith("/api/admin/orders/") ||
                            (path.startsWith("/api/orders/") && path.endsWith("/payment-intent"))),
                }),
            ]);
        },
    });
}
