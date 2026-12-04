import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mutateAsync, replace } = vi.hoisted(() => ({ mutateAsync: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));
vi.mock('@/src/lib/hooks/useAuth', () => ({ useLogin: () => ({ mutateAsync, isPending: false }) }));

import LoginPage from '@/app/(admin)/login/page';

const TEST_PASSWORD = 'test-password';

describe('public login layout', () => {
  beforeEach(() => { mutateAsync.mockReset(); replace.mockReset(); });

  it('pairs the campaign story with a clearly named internal sign-in form', () => {
    render(<LoginPage />);
    expect(screen.getByRole('region', { name: /Mỗi đơn hàng, một điều tử tế/ })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Chào mừng trở lại', level: 1 })).toBeVisible();
    expect(screen.getByRole('form', { name: 'Đăng nhập nội bộ' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Quay lại đặt hàng' })).toHaveAttribute('href', '/');
    expect(screen.queryByText(/người giao hàng|shipper/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Điều hướng quản trị' })).not.toBeInTheDocument();
  });

  it.each([
    ['staff@example.invalid', 'staff@example.invalid'],
    [' dhtphu ', 'dhtphu'],
  ])('submits %s through the labelled sign-in form', async (value, identifier) => {
    mutateAsync.mockResolvedValueOnce({ user: { role: 'STAFF' } });
    render(<LoginPage />);
    const login = screen.getByLabelText('Tên đăng nhập hoặc email');
    const password = screen.getByLabelText('Mật khẩu');
    expect(login).toHaveAttribute('autocomplete', 'username');
    expect(password).toHaveAttribute('autocomplete', 'current-password');
    fireEvent.change(login, { target: { value } });
    fireEvent.change(password, { target: { value: TEST_PASSWORD } });
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith({ email: identifier, password: TEST_PASSWORD }));
    expect(replace).toHaveBeenCalledWith('/team');
  });
});
