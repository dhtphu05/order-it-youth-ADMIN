import { Banknote, ClipboardList } from 'lucide-react';
import { formatCurrency } from '@/src/lib/utils/team-operations';

type Props = {
    data?: { total: number; totalAmountVnd?: number | null };
    loading?: boolean;
    refreshing?: boolean;
    error?: boolean;
};

export function OrderListSummary({ data, loading, refreshing, error }: Props) {
    const busy = Boolean(loading || refreshing);
    const ready = Boolean(data && !busy && !error);
    const amount = data?.totalAmountVnd;
    const amountText = !ready ? '—' : amount === null ? 'Chưa đủ dữ liệu' : amount === undefined ? 'Chưa có tổng tiền' : formatCurrency(amount);

    return (
        <section aria-label="Tổng quan danh sách đơn" aria-busy={busy} aria-live="polite" className="surface min-w-0 overflow-hidden">
            <dl className="grid min-w-0 grid-cols-1 min-[360px]:grid-cols-2">
                <div className="min-w-0 p-4 sm:px-6 sm:py-5">
                    <dt className="flex items-center gap-2.5 text-xs font-medium text-muted-foreground sm:text-sm"><span className="rounded-xl bg-muted/70 p-2"><ClipboardList className="size-4 text-muted-foreground" aria-hidden="true" /></span>Tổng số đơn</dt>
                    <dd className="mt-2 min-h-9 break-words text-2xl font-semibold tracking-tight text-foreground tabular-nums sm:text-[28px]">{ready && data ? data.total.toLocaleString('vi-VN') : '—'}</dd>
                </div>
                <div className="min-w-0 bg-primary/[0.035] p-4 sm:px-6 sm:py-5">
                    <dt className="flex items-center gap-2.5 text-xs font-medium text-muted-foreground sm:text-sm"><span className="rounded-xl bg-primary/8 p-2"><Banknote className="size-4 text-primary" aria-hidden="true" /></span>Tổng tiền</dt>
                    <dd className={`mt-2 min-h-9 break-words font-semibold tracking-tight tabular-nums ${ready && amount == null ? 'text-sm leading-9 text-muted-foreground' : 'text-[clamp(1.125rem,2.5vw,1.75rem)] text-primary'}`}>{amountText}</dd>
                </div>
            </dl>
            <p className="min-h-10 bg-muted/25 px-4 py-2.5 text-xs leading-5 text-muted-foreground sm:px-6">{error ? 'Chưa tải được thống kê.' : busy ? 'Đang cập nhật tổng…' : ready && amount === null ? 'Một số đơn chưa có giá trị tiền trong dữ liệu.' : 'Toàn bộ kết quả phù hợp với bộ lọc hiện tại.'}</p>
        </section>
    );
}
