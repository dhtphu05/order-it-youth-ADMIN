import { cn } from '@/lib/utils';

type StatusKind = 'order' | 'payment' | 'shipment' | 'stock';
type StatusTone = 'neutral' | 'success' | 'warning' | 'info' | 'danger';

const labels: Record<StatusKind, Record<string, string>> = {
  stock: {
    IN_STOCK: 'Còn hàng', OUT_OF_STOCK: 'Hết hàng', UNCONFIGURED: 'Chưa có biến thể',
  },
  order: {
    CREATED: 'Mới tạo', PAID: 'Đã thanh toán', FULFILLING: 'Đang xử lý',
    DELIVERY_FAILED: 'Giao thất bại', FULFILLED: 'Hoàn tất', CANCELLED: 'Đã hủy',
  },
  payment: {
    PENDING: 'Chờ thanh toán', SUCCESS: 'Đã thanh toán', CONFIRMED: 'Đã xác nhận',
    FAILED: 'Thanh toán thất bại', REFUNDED: 'Đã hoàn tiền',
  },
  shipment: {
    PENDING: 'Chờ nhận', ASSIGNED: 'Đã phân công', IN_TRANSIT: 'Đang giao',
    DELIVERED: 'Đã giao', FAILED: 'Giao thất bại', CANCELLED: 'Đã hủy',
  },
};

const tones: Record<string, StatusTone> = {
  CREATED: 'warning', PENDING: 'warning', PAID: 'success', SUCCESS: 'success',
  CONFIRMED: 'success', FULFILLED: 'success', DELIVERED: 'success',
  FULFILLING: 'info', ASSIGNED: 'info', IN_TRANSIT: 'info',
  DELIVERY_FAILED: 'danger', FAILED: 'danger', CANCELLED: 'neutral', REFUNDED: 'neutral',
  ACTIVE: 'success', REVOKED: 'danger', NOT_ISSUED: 'neutral',
  IN_STOCK: 'success', OUT_OF_STOCK: 'danger', UNCONFIGURED: 'neutral',
};

const toneClasses: Record<StatusTone, string> = {
  neutral: 'bg-stone-100 text-stone-700',
  success: 'bg-emerald-100 text-emerald-800',
  warning: 'bg-amber-100 text-amber-900',
  info: 'bg-blue-100 text-blue-800',
  danger: 'bg-rose-100 text-rose-800',
};

export function StatusBadge({ status, kind = 'order', label, className }: {
  status?: string | null;
  kind?: StatusKind;
  label?: string;
  className?: string;
}) {
  const value = status?.toUpperCase() ?? '';
  const tone = tones[value] ?? 'neutral';
  return (
    <span data-status={value} data-tone={tone} className={cn('inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-5', toneClasses[tone], className)}>
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      <span>{label ?? labels[kind][value] ?? (status || 'Chưa có thông tin')}</span>
    </span>
  );
}
