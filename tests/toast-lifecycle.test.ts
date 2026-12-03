import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reducer, toast, useToast } from '@/hooks/use-toast';

beforeEach(() => {
  vi.useFakeTimers();
  const reader = renderHook(useToast);
  act(() => {
    reader.result.current.dismiss();
    vi.runOnlyPendingTimers();
  });
  reader.unmount();
});

afterEach(() => {
  act(() => { vi.runOnlyPendingTimers(); });
  vi.useRealTimers();
});

describe('notification lifecycle', () => {
  it('updates an existing notification without replacing its identity', () => {
    const reader = renderHook(useToast);
    let notification!: ReturnType<typeof toast>;
    act(() => { notification = toast({ title: 'Đang lưu đơn hàng' }); });
    const previous = reader.result.current.toasts;

    act(() => notification.update({ id: notification.id, title: 'Đã lưu đơn hàng', description: 'Bạn có thể tiếp tục xử lý.' }));
    expect(reader.result.current.toasts).toHaveLength(1);
    expect(reader.result.current.toasts[0]).toMatchObject({ id: notification.id, title: 'Đã lưu đơn hàng', description: 'Bạn có thể tiếp tục xử lý.' });
    expect(previous[0].title).toBe('Đang lưu đơn hàng');
  });

  it('keeps the latest notification when several actions complete', () => {
    const reader = renderHook(useToast);
    act(() => { toast({ title: 'Đã lưu đơn hàng trước' }); });
    act(() => { toast({ title: 'Đã lưu đơn hàng mới' }); });
    expect(reader.result.current.toasts).toHaveLength(1);
    expect(reader.result.current.toasts[0].title).toBe('Đã lưu đơn hàng mới');
  });

  it('closes a dismissed notification and removes it after the exit transition', () => {
    const reader = renderHook(useToast);
    let notification!: ReturnType<typeof toast>;
    act(() => { notification = toast({ title: 'Đã cập nhật' }); });
    act(() => {
      notification.dismiss();
      notification.dismiss();
    });
    expect(reader.result.current.toasts[0].open).toBe(false);
    expect(vi.getTimerCount()).toBe(1);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(reader.result.current.toasts).toHaveLength(0);
  });

  it('handles closing a notification from its UI without closing it on an open event', () => {
    const reader = renderHook(useToast);
    act(() => { toast({ title: 'Đã cập nhật' }); });
    act(() => reader.result.current.toasts[0].onOpenChange?.(true));
    expect(reader.result.current.toasts[0].open).toBe(true);
    act(() => reader.result.current.toasts[0].onOpenChange?.(false));
    expect(reader.result.current.toasts[0].open).toBe(false);
  });

  it('allows dismissing the current notifications through the shared hook', () => {
    const reader = renderHook(useToast);
    act(() => { reader.result.current.toast({ title: 'Đã cập nhật' }); });
    act(() => reader.result.current.dismiss());
    expect(reader.result.current.toasts[0].open).toBe(false);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(reader.result.current.toasts).toEqual([]);
  });

  it('preserves an emitted notification for the next subscriber after a page unmounts', () => {
    const previous = renderHook(useToast);
    previous.unmount();
    act(() => { toast({ title: 'Thông báo sau chuyển trang' }); });
    const next = renderHook(useToast);
    expect(next.result.current.toasts[0].title).toBe('Thông báo sau chuyển trang');
  });
});

describe('notification reducer', () => {
  const first = { id: 'first', title: 'Đơn A đã lưu', open: true };
  const second = { id: 'second', title: 'Đơn B đã lưu', open: true };

  it('leaves unrelated notifications unchanged when updating a particular action', () => {
    const previous = { toasts: [first, second] };
    const next = reducer(previous, { type: 'UPDATE_TOAST', toast: { id: 'second', title: 'Đơn B đã giao' } });
    expect(next.toasts[0]).toEqual(first);
    expect(next.toasts[1].title).toBe('Đơn B đã giao');
    expect(previous.toasts[1].title).toBe('Đơn B đã lưu');
  });

  it('dismisses one notification without closing unrelated ones', () => {
    const next = reducer({ toasts: [first, second] }, { type: 'DISMISS_TOAST', toastId: 'first' });
    expect(next.toasts[0].open).toBe(false);
    expect(next.toasts[1].open).toBe(true);
  });

  it('removes a chosen notification while preserving the other action result', () => {
    const next = reducer({ toasts: [first, second] }, { type: 'REMOVE_TOAST', toastId: 'first' });
    expect(next.toasts).toEqual([second]);
  });

  it('clears all notifications when the remove action has no identifier', () => {
    expect(reducer({ toasts: [first, second] }, { type: 'REMOVE_TOAST' }).toasts).toEqual([]);
  });
});
