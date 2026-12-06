import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TeamHeader } from './TeamHeader';

const state = vi.hoisted(() => ({ isLead: false, pathname: '/team/deliveries', logout: vi.fn(), user: { id: 'staff', full_name: 'Thành viên kiểm thử', role: 'STAFF' } as { id: string; full_name: string; role: string } | null }));
vi.mock('next/navigation', () => ({ usePathname: () => state.pathname }));
vi.mock('./warehouse-data', () => ({ useTeamWarehouseAccess: () => ({ data: { teams: [{ canManage: state.isLead }] } }) }));
vi.mock('@/src/lib/useCurrentUser', () => ({ useCurrentUser: () => ({ user: state.user, logout: state.logout }) }));

describe('staff team navigation', () => {
    beforeEach(() => {
        state.pathname = '/team/deliveries';
        state.isLead = false;
        state.user = { id: 'staff', full_name: 'Thành viên kiểm thử', role: 'STAFF' };
        state.logout.mockClear();
    });

    it('links each workspace route with the responsible queue marked current', () => {
        render(<TeamHeader />);
        const nav = screen.getByRole('navigation', { name: 'Không gian đội' });
        expect(within(nav).getByRole('link', { name: 'Đơn của đội' })).toHaveAttribute('href', '/team/orders');
        expect(within(nav).getByRole('link', { name: 'Tôi phụ trách' })).toHaveAttribute('href', '/team/deliveries');
        expect(within(nav).getByRole('link', { name: 'Bảng vàng' })).toHaveAttribute('href', '/team/leaderboard');
        expect(within(nav).getByRole('link', { name: 'Tôi phụ trách' })).toHaveAttribute('aria-current', 'page');
        expect(within(nav).getByRole('link', { name: 'Đơn của tôi' })).toHaveAttribute('href', '/team/my-orders');
        expect(within(nav).queryByRole('link', { name: 'Kho đội' })).not.toBeInTheDocument();
        expect(screen.queryByText(/Shipper/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));
        expect(state.logout).toHaveBeenCalledOnce();
    });

    it('keeps the team-orders link active while reading an order detail', () => {
        state.pathname = '/team/orders/OIY-1';
        render(<TeamHeader />);
        expect(screen.getByRole('link', { name: 'Đơn của đội' })).toHaveAttribute('aria-current', 'page');
        expect(screen.getByRole('link', { name: 'Tôi phụ trách' })).not.toHaveAttribute('aria-current');
        expect(screen.queryByRole('button', { name: 'Mở điều hướng đội' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Đăng xuất' })).toBeVisible();
    });

    it('waits for an authenticated user before rendering workspace navigation', () => {
        state.user = null;
        render(<TeamHeader />);
        expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    });

    it('marks the campaign leaderboard as current without marking either order queue', () => {
        state.pathname = '/team/leaderboard';
        render(<TeamHeader />);
        expect(screen.getByRole('link', { name: 'Bảng vàng' })).toHaveAttribute('aria-current', 'page');
        expect(screen.getAllByRole('link', { current: 'page' })).toHaveLength(1);
    });

    it('shows the warehouse link for a team lead', () => {
        state.isLead = true;
        state.pathname = '/team/warehouse';
        render(<TeamHeader />);
        expect(screen.getByRole('link', { name: 'Kho đội', current: 'page' })).toHaveAttribute('href', '/team/warehouse');
    });

    it.each([
        { pathname: '/team/my-orders', label: 'Đơn của tôi' },
        { pathname: '/team/orders', label: 'Đơn của đội' },
        { pathname: '/team/warehouse', label: 'Kho đội' },
    ])('keeps the team lead destinations in the compact mobile navigation for $pathname', ({ pathname, label }) => {
        state.isLead = true;
        state.pathname = pathname;
        render(<TeamHeader />);
        const nav = screen.getByRole('navigation', { name: 'Không gian đội' });
        expect(within(nav).getByRole('link', { name: label, current: 'page' })).toHaveAttribute('href', pathname);

        fireEvent.keyDown(screen.getByRole('button', { name: 'Mở điều hướng đội' }), { key: 'ArrowDown' });
        const menu = screen.getByRole('menu');
        expect(within(menu).getByRole('menuitem', { name: 'Kho đội' })).toHaveAttribute('href', '/team/warehouse');
        expect(within(menu).getByRole('menuitem', { name: label, current: 'page' })).toBeInTheDocument();
    });

    it.each(['/team/my-orders', '/team/orders'])('offers account information and logout from the compact menu for %s', (pathname) => {
        state.pathname = pathname;
        render(<TeamHeader />);
        fireEvent.keyDown(screen.getByRole('button', { name: 'Tài khoản' }), { key: 'ArrowDown' });
        const menu = screen.getByRole('menu');
        expect(within(menu).getByText('Thành viên kiểm thử')).toBeVisible();
        expect(within(menu).getByText('Nhân viên đội')).toBeVisible();
        fireEvent.click(within(menu).getByRole('menuitem', { name: 'Đăng xuất' }));
        expect(state.logout).toHaveBeenCalledOnce();
    });

    it('opens the full campaign leaderboard in the admin workspace for ADMIN accounts', () => {
        state.user = { id: 'admin', full_name: 'Quản trị viên', role: 'ADMIN' };
        render(<TeamHeader />);
        expect(screen.getByRole('link', { name: 'Bảng vàng' })).toHaveAttribute('href', '/admin/leaderboard');
    });
});
