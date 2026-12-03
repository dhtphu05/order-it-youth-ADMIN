import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { startWorker } = vi.hoisted(() => ({ startWorker: vi.fn() }));
vi.mock('@/src/mocks/browser', () => ({ worker: { start: startWorker } }));

import Providers from '@/app/providers';
import { ToastAction } from '@/components/ui/toast';
import { toast } from '@/components/ui/use-toast';

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_API_MOCKING', 'disabled');
  startWorker.mockReset();
  startWorker.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('app notifications', () => {
  it.each([
    ['success', 'Đã lưu đơn hàng', 'Đơn hàng đã được cập nhật thành công.'],
    ['warning', 'Đơn hàng chưa được gán', 'Hãy chọn người giao hàng để tiếp tục.'],
    ['info', 'Danh sách đã cập nhật', 'Bạn đang xem dữ liệu mới nhất.'],
  ] as const)('shows an accessible %s notification with a clear message and dismissal', async (variant, title, description) => {
    render(<Providers><p>Nội dung</p></Providers>);
    act(() => { toast({ variant, title, description }); });
    expect(await screen.findByText(title)).toBeVisible();
    expect(screen.getByText(description)).toBeVisible();
    expect(screen.getByRole('region', { name: /Thông báo/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Đóng thông báo' }));
    await waitFor(() => expect(screen.queryByText(title)).not.toBeInTheDocument());
  });
  it('keeps an actionable error visible across page content changes', async () => {
    const retry = vi.fn();
    const page = render(<Providers><p>Danh sách đơn hàng</p></Providers>);
    act(() => {
      toast({
        title: 'Chưa tải được đơn hàng',
        description: 'Kiểm tra kết nối rồi thử lại.',
        variant: 'destructive',
        action: <ToastAction altText="Thử tải lại danh sách đơn hàng" onClick={retry}>Thử lại</ToastAction>,
      });
    });
    expect(await screen.findByText('Chưa tải được đơn hàng')).toBeVisible();
    expect(screen.getByText('Kiểm tra kết nối rồi thử lại.')).toBeVisible();

    page.rerender(<Providers><p>Chi tiết đơn hàng</p></Providers>);
    expect(screen.getByText('Chưa tải được đơn hàng')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('can show a description-only notification and dismiss it using its labeled control', async () => {
    render(<Providers><p>Nội dung</p></Providers>);
    act(() => { toast({ description: 'Đã sao chép mã đơn hàng' }); });
    expect(await screen.findByText('Đã sao chép mã đơn hàng')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Đóng thông báo' }));
    await waitFor(() => expect(screen.queryByText('Đã sao chép mã đơn hàng')).not.toBeInTheDocument());
  });

  it('starts the development mock worker only when explicitly enabled', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_MOCKING', 'enabled');
    render(<Providers><p>Ứng dụng sẵn sàng</p></Providers>);
    await waitFor(() => expect(startWorker).toHaveBeenCalledWith({ onUnhandledRequest: 'bypass' }));
    expect(screen.getByText('Ứng dụng sẵn sàng')).toBeVisible();
  });

  it('does not prevent rendering when the optional mock worker fails to start', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_MOCKING', 'enabled');
    const failure = new Error('Mock worker unavailable');
    startWorker.mockRejectedValueOnce(failure);
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<Providers><p>Ứng dụng vẫn hoạt động</p></Providers>);

    await waitFor(() => expect(errorLog).toHaveBeenCalledWith('Failed to start MSW', failure));
    expect(screen.getByText('Ứng dụng vẫn hoạt động')).toBeVisible();
  });
});
