import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mutateAsync, replace, loginState } = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  replace: vi.fn(),
  loginState: { isPending: false },
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));
vi.mock('@/src/lib/hooks/useAuth', () => ({
  useLogin: () => ({ mutateAsync, isPending: loginState.isPending }),
}));

import LoginPage from '@/app/(admin)/login/page';
import Providers from '@/app/providers';
import { toast } from '@/components/ui/use-toast';
import { getRedirectPathForRole } from '@/src/lib/auth-storage';

const TEST_PASSWORD = 'test-password';

function fillCredentials() {
  fireEvent.change(screen.getByLabelText('Tên đăng nhập hoặc email'), { target: { value: 'audit@example.invalid' } });
  fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: TEST_PASSWORD } });
}

function requestError(status?: number) {
  return Object.assign(new Error('Request failed'), {
    isAxiosError: true,
    ...(status ? { response: { status } } : {}),
  });
}

describe('authentication feedback', () => {
  beforeEach(() => {
    mutateAsync.mockReset();
    replace.mockReset();
    loginState.isPending = false;
  });


  it.each([
    [401, /email hoặc mật khẩu chưa đúng/i],
    [403, /email hoặc mật khẩu chưa đúng/i],
    [429, /chờ một lúc/i],
    [undefined, /kiểm tra kết nối mạng/i],
    [500, /thử lại sau/i],
  ])('keeps an actionable error and entered credentials after request status %s', async (status, message) => {
    mutateAsync.mockRejectedValueOnce(requestError(status));
    render(<LoginPage />);
    fillCredentials();
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(replace).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Tên đăng nhập hoặc email')).toHaveValue('audit@example.invalid');
    expect(screen.getByLabelText('Mật khẩu')).toHaveValue(TEST_PASSWORD);
  });

  it('shows a safe fallback error for unexpected failures', async () => {
    mutateAsync.mockRejectedValueOnce(new Error('internal implementation detail'));
    render(<LoginPage />);
    fillCredentials();
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/không thể đăng nhập/i);
    expect(alert).not.toHaveTextContent('internal implementation detail');
  });

  it.each([
    ['ADMIN', '/admin'],
    ['STAFF', '/team'],
  ])('redirects a successful %s sign-in to %s', async (role, route) => {
    mutateAsync.mockResolvedValueOnce({
      access_token: 'test-token',
      user: { id: 'user-1', full_name: 'Test User', email: 'audit@example.invalid', role },
    });
    const log = vi.spyOn(console, 'log');
    render(<LoginPage />);
    fillCredentials();
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith(route));
    expect(mutateAsync).toHaveBeenCalledOnce();
    expect(mutateAsync).toHaveBeenCalledWith({ email: 'audit@example.invalid', password: TEST_PASSWORD });
    expect(log).not.toHaveBeenCalled();
  });

  it('validates missing credentials beside their fields without contacting the server', async () => {
    render(<LoginPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(await screen.findByText('Nhập tên đăng nhập hoặc email hợp lệ.')).toBeVisible();
    expect(screen.getByText('Nhập mật khẩu để tiếp tục.')).toBeVisible();
    expect(screen.getByLabelText('Tên đăng nhập hoặc email')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Mật khẩu')).toHaveAttribute('aria-invalid', 'true');
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('allows users to reveal and hide their password without submitting the form', () => {
    render(<LoginPage />);
    fillCredentials();
    fireEvent.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }));
    expect(screen.getByLabelText('Mật khẩu')).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Ẩn mật khẩu' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Ẩn mật khẩu' }));
    expect(screen.getByLabelText('Mật khẩu')).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Mật khẩu')).toHaveValue('test-password');
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('clears the previous request error when credentials are corrected', async () => {
    mutateAsync.mockRejectedValueOnce(requestError(401));
    render(<LoginPage />);
    fillCredentials();
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    await screen.findByRole('alert');

    fireEvent.change(screen.getByLabelText('Tên đăng nhập hoặc email'), { target: { value: 'corrected@example.invalid' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('prevents submitting again while the current sign-in is pending', () => {
    loginState.isPending = true;
    render(<LoginPage />);
    const submit = screen.getByRole('button', { name: 'Đang đăng nhập…' });
    expect(submit).toBeDisabled();
    expect(submit.closest('form')).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(submit);
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('keeps unknown roles on the real login route', () => {
    expect(getRedirectPathForRole('UNKNOWN')).toBe('/login');
  });

  it('keeps the retired delivery role on its staff workspace compatibility route', () => {
    expect(getRedirectPathForRole('SHIPPER')).toBe('/team/deliveries');
  });

  it('keeps an emitted notification visible when page content changes', async () => {
    const page = render(
      <Providers><button onClick={() => toast({ title: 'Đã cập nhật đơn hàng' })}>Cập nhật</button></Providers>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cập nhật' }));
    await waitFor(() => expect(screen.getByText('Đã cập nhật đơn hàng')).toBeVisible());

    page.rerender(<Providers><p>Danh sách đơn hàng</p></Providers>);
    expect(screen.getByText('Đã cập nhật đơn hàng')).toBeVisible();
    expect(screen.getByText('Danh sách đơn hàng')).toBeVisible();
  });
});
