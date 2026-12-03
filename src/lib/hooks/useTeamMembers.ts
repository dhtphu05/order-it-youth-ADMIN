'use client';

import { useQuery } from '@tanstack/react-query';
import { customInstance } from '@/lib/api/custom-instance';

export interface TeamMember {
    id: string;
    userId: string;
    fullName: string;
    phone?: string | null;
    email?: string | null;
    role?: string;
    accountRole?: string;
}

interface PublicTeamMember {
    id: string;
    full_name: string;
    phone?: string | null;
    role?: string;
    account_role?: string;
}

export function useTeamMembers(teamCode?: string) {
    const query = useQuery({
        queryKey: ['team-members', teamCode],
        queryFn: async ({ signal }) => {
            const members = await customInstance<PublicTeamMember[]>({
                url: `/api/public/teams/${encodeURIComponent(teamCode!)}/members`, signal,
            });
            return members.map((member): TeamMember => ({
                id: member.id, userId: member.id, fullName: member.full_name,
                phone: member.phone, role: member.role, accountRole: member.account_role,
            }));
        },
        enabled: Boolean(teamCode),
    });
    return { ...query, members: query.data ?? [] };
}
