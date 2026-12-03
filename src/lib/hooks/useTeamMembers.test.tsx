import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useTeamMembers } from './useTeamMembers';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/lib/api/custom-instance', () => ({ customInstance: request }));

function wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;
}

describe('team member account and membership roles', () => {
    beforeEach(() => request.mockReset());

    it('keeps the account role distinct from the team membership role', async () => {
        request.mockResolvedValue([{ id: 'staff', full_name: 'Nhân viên', role: 'MANAGER', account_role: 'STAFF' }, { id: 'admin', full_name: 'Quản trị', role: 'STAFF', account_role: 'ADMIN' }]);
        const { result } = renderHook(() => useTeamMembers('ĐỘI/IT'), { wrapper });
        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(request).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ url: `/api/public/teams/${encodeURIComponent('ĐỘI/IT')}/members` }));
        expect(result.current.members).toEqual([
            expect.objectContaining({ userId: 'staff', role: 'MANAGER', accountRole: 'STAFF' }),
            expect.objectContaining({ userId: 'admin', role: 'STAFF', accountRole: 'ADMIN' }),
        ]);
    });

    it('does not request an unknown team', () => {
        const { result } = renderHook(() => useTeamMembers(undefined), { wrapper });
        expect(result.current.members).toEqual([]);
        expect(request).not.toHaveBeenCalled();
    });
});
