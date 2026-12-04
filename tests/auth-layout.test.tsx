import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mutateAsync, replace } = vi.hoisted(() => ({ mutateAsync: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));
vi.mock('@/src/lib/hooks/useAuth', () => ({ useLogin: () => ({ mutateAsync, isPending: false }) }));

import LoginPage from '@/app/(admin)/login/page';

const TEST_PASSWORD = 'test-password';

describe('public login layout', () => {
  beforeEach(() => { mutateAsync.mockReset(); replace.mockReset(); });

  it('pairs the campaign poster with a clearly named internal sign-in form', () => {
    render(<LoginPage />);
    expect(screen.getByRole('img', { name: /Dệt Nắng Miền Quê/ })).toHaveAttribute('src', '/WebElement/BF.png');
    expect(screen.getByRole('heading', { name: 'Đăng nhập', level: 1 })).toBeVisible();
    expect(screen.getByRole('form', { name: 'Đăng nhập nội bộ' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Quay lại đặt hàng' })).toHaveAttribute('href', '/');
    expect(screen.queryByText(/người giao hàng|shipper/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Điều hướng quản trị' })).not.toBeInTheDocument();
  });

  it('retains labelled password-manager fields and the normal sign-in submission', async () => {
    mutateAsync.mockResolvedValueOnce({ user: { role: 'STAFF' } });
    render(<LoginPage />);
    const email = screen.getByLabelText('Email');
    const password = screen.getByLabelText('Mật khẩu');
    expect(email).toHaveAttribute('autocomplete', 'username');
    expect(password).toHaveAttribute('autocomplete', 'current-password');
    fireEvent.change(email, { target: { value: 'staff@example.invalid' } });
    fireEvent.change(password, { target: { value: TEST_PASSWORD } });
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith({ email: 'staff@example.invalid', password: TEST_PASSWORD }));
    expect(replace).toHaveBeenCalledWith('/team');
  });
});
