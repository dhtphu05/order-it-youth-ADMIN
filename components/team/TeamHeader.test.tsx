import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TeamHeader } from './TeamHeader';

const state = vi.hoisted(() => ({ pathname: '/team/deliveries', logout: vi.fn(), user: { id: 'staff', full_name: 'Thành viên kiểm thử', role: 'STAFF' } as { id: string; full_name: string; role: string } | null }));
vi.mock('next/navigation', () => ({ usePathname: () => state.pathname }));
vi.mock('@/src/lib/useCurrentUser', () => ({ useCurrentUser: () => ({ user: state.user, logout: state.logout }) }));

describe('staff team navigation', () => {
    beforeEach(() => {
        state.pathname = '/team/deliveries';
        state.user = { id: 'staff', full_name: 'Thành viên kiểm thử', role: 'STAFF' };
        state.logout.mockClear();
    });

    it('uses two real workspace routes with the responsible queue marked current', () => {
        render(<TeamHeader />);
        const nav = screen.getByRole('navigation', { name: 'Không gian đội' });
        expect(within(nav).getByRole('link', { name: 'Đơn của đội' })).toHaveAttribute('href', '/team/orders');
        expect(within(nav).getByRole('link', { name: 'Tôi phụ trách' })).toHaveAttribute('href', '/team/deliveries');
        expect(within(nav).getByRole('link', { name: 'Tôi phụ trách' })).toHaveAttribute('aria-current', 'page');
        expect(screen.queryByText(/Shipper/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));
        expect(state.logout).toHaveBeenCalledOnce();
    });

    it('keeps the team-orders link active while reading an order detail', () => {
        state.pathname = '/team/orders/OIY-1';
        render(<TeamHeader />);
        expect(screen.getByRole('link', { name: 'Đơn của đội' })).toHaveAttribute('aria-current', 'page');
        expect(screen.getByRole('link', { name: 'Tôi phụ trách' })).not.toHaveAttribute('aria-current');
    });

    it('waits for an authenticated user before rendering workspace navigation', () => {
        state.user = null;
        render(<TeamHeader />);
        expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    });
});
