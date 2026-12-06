import { Banknote } from 'lucide-react';
import { cn } from '@/lib/utils';

export function CashOrderBadge({ method, className }: { method?: string | null; className?: string }) {
    if (method !== 'CASH') return null;
    return <span className={cn('inline-flex w-fit max-w-full items-center gap-1.5 whitespace-normal rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800', className)}><Banknote className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span className="min-w-0 break-words">Thanh toán khi nhận hàng</span></span>;
}

export function OrderPaymentMethodBadge({ method }: { method?: string | null }) {
    if (method === 'CASH') return <CashOrderBadge method={method} />;
    return <span className="text-xs font-medium text-muted-foreground">
        {method === 'VIETQR' || method === 'MANUAL_TRANSFER' ? 'Chuyển khoản' : 'Chưa rõ phương thức'}
    </span>;
}
