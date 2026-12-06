'use client';

import { useEffect, useRef, useState } from 'react';
import { CreditCard, HandCoins, Loader2, PencilLine, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import { useOrderPaymentMethod, useSetOrderPaymentMethod, type OrderPaymentMethod } from '@/src/lib/hooks/useOrderPaymentMethod';

type Props = {
    code: string;
    method?: string | null;
    paymentStatus?: string | null;
    orderStatus?: string | null;
    className?: string;
    inlineReceipt?: boolean;
    onEditingChange?: (editing: boolean) => void;
    onUpdated?: (method: OrderPaymentMethod) => void;
};
const label = (method: string) => method === 'CASH' ? 'Thanh toán khi nhận hàng' : 'Chuyển khoản';
const choiceOf = (method: OrderPaymentMethod): 'CASH' | 'VIETQR' => method === 'CASH' ? 'CASH' : 'VIETQR';
function errorStatus(error: unknown) { return (error as { response?: { status?: number } } | undefined)?.response?.status; }

export function OrderPaymentMethodControl(props: Props) {
    return <PaymentMethodControl key={props.code} {...props} />;
}

function PaymentMethodControl({ code, paymentStatus, orderStatus, className, inlineReceipt = false, onEditingChange, onUpdated }: Props) {
    const blocked = orderStatus === 'CANCELLED' || paymentStatus === 'REFUNDED' || paymentStatus === 'FAILED';
    const query = useOrderPaymentMethod(code, !blocked);
    const mutation = useSetOrderPaymentMethod(code);
    const [open, setOpen] = useState(false);
    const [step, setStep] = useState<'choose' | 'confirm'>('choose');
    const [baseline, setBaseline] = useState<OrderPaymentMethod>('VIETQR');
    const [choice, setChoice] = useState<'CASH' | 'VIETQR'>('VIETQR');
    const [touched, setTouched] = useState(false);
    const [error, setError] = useState('');
    const [refreshing, setRefreshing] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    const inlineConfirm = useRef<HTMLButtonElement>(null);
    const restoreInlineFocus = useRef(false);
    const alive = useRef(true);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    const canShowEditor = Boolean(!blocked && !query.isError && query.data?.can_edit);
    useEffect(() => { onEditingChange?.(open && canShowEditor); }, [open, canShowEditor, onEditingChange]);
    useEffect(() => {
        if (!inlineReceipt) return;
        if (open) inlineConfirm.current?.focus();
        else if (restoreInlineFocus.current) {
            restoreInlineFocus.current = false;
            trigger.current?.focus();
        }
    }, [inlineReceipt, open]);

    if (!code || blocked || [401, 403, 404].includes(errorStatus(query.error) ?? 0)) return null;
    if (query.isPending) return <p role="status" className={cn('flex items-center gap-2 text-xs text-muted-foreground', className)}><Loader2 className="size-3.5 animate-spin" aria-hidden="true" />Đang kiểm tra quyền sửa…</p>;
    if (query.isError || !query.data) return <div className={cn('flex flex-wrap items-center gap-2 text-xs text-muted-foreground', className)}><span>Chưa kiểm tra được quyền sửa.</span><Button type="button" variant="ghost" size="sm" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw aria-hidden="true" className="size-3.5" />Thử lại quyền sửa</Button></div>;
    if (!query.data.can_edit) return null;
    const busy = mutation.isPending || refreshing;
    const changed = touched && choice !== baseline;

    function startEdit() {
        if (!query.data?.can_edit || query.isFetching || busy) return;
        setBaseline(query.data.payment_method);
        setChoice(inlineReceipt ? 'CASH' : choiceOf(query.data.payment_method));
        setTouched(inlineReceipt);
        setStep(inlineReceipt ? 'confirm' : 'choose');
        setError('');
        mutation.reset();
        setOpen(true);
    }

    async function save() {
        if (busy || !changed || step !== 'confirm') return;
        setError('');
        try {
            const updated = await mutation.update({ payment_method: choice, expected_payment_method: baseline });
            if (!alive.current) return;
            setOpen(false);
            onUpdated?.(updated.payment_method);
            toast({ variant: 'success', title: `Đã đổi sang ${label(updated.payment_method).toLocaleLowerCase('vi-VN')}`, description: `Đơn ${code}. Trạng thái thanh toán được giữ nguyên.` });
        } catch (cause) {
            if (!alive.current) return;
            const status = errorStatus(cause);
            if (status === 409 || [401, 403, 404].includes(status ?? 0)) {
                setTouched(false);
                setStep('choose');
                if (status !== 409 || inlineReceipt) setOpen(false);
                setRefreshing(true);
                const current = await query.refetch();
                if (!alive.current) return;
                if (current.isSuccess && current.data) {
                    setBaseline(current.data.payment_method);
                    setChoice(choiceOf(current.data.payment_method));
                }
                const canReview = current.isSuccess && current.data?.can_edit;
                if (!canReview) setOpen(false);
                setRefreshing(false);
                if (status === 409) setError('Đơn đã được cập nhật ở nơi khác. Kiểm tra phương thức mới và chọn lại trước khi xác nhận.');
                else if (canReview) toast({ variant: 'destructive', title: 'Chưa thể sửa phương thức', description: 'Quyền xử lý đơn vừa thay đổi. Hãy kiểm tra lại đơn trước khi sửa.' });
            } else {
                setError('Chưa lưu được phương thức. Kiểm tra kết nối và thử lại.');
            }
        }
    }

    if (inlineReceipt) {
        if (!open && query.data.payment_method === 'CASH') return null;
        return (
            <div className={cn('min-w-0 space-y-2', className)}>
                {open ? (
                    <div className="space-y-3 rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-950">
                        <p>Đổi phương thức của đơn thành <strong>Thanh toán khi nhận hàng</strong>. Trạng thái thanh toán giữ nguyên.</p>
                        <div className="flex flex-wrap gap-2">
                            <Button type="button" variant="outline" size="sm" className="min-h-11" disabled={busy} onClick={() => { restoreInlineFocus.current = true; setOpen(false); }}>Hủy đổi phương thức</Button>
                            <Button ref={inlineConfirm} type="button" size="sm" className="min-h-11" disabled={busy || !changed || query.isFetching} onClick={() => void save()}>
                                {busy ? 'Đang lưu…' : 'Xác nhận cập nhật'}
                            </Button>
                        </div>
                    </div>
                ) : (
                    <Button ref={trigger} type="button" variant="outline" size="sm" disabled={query.isFetching || busy} className="min-h-11 max-w-full whitespace-normal text-left" onClick={startEdit}>
                        Đổi sang thanh toán khi nhận hàng
                    </Button>
                )}
                {error && <p role="alert" className="text-sm leading-6 text-rose-800">{error}</p>}
            </div>
        );
    }

    return (
        <div className={cn('rounded-2xl bg-muted/45 p-3', className)} onClick={event => event.stopPropagation()}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0"><p className="text-xs text-muted-foreground">Phương thức trên đơn</p><p className="mt-1 flex items-center gap-1.5 text-sm font-semibold">{query.data.payment_method === 'CASH' ? <HandCoins className="size-4 shrink-0 text-primary" aria-hidden="true" /> : <CreditCard className="size-4 shrink-0 text-primary" aria-hidden="true" />}{label(query.data.payment_method)}</p></div>
                <Button ref={trigger} type="button" variant="outline" size="sm" className="min-h-11 gap-1.5 rounded-xl" disabled={query.isFetching || busy} onClick={startEdit}><PencilLine aria-hidden="true" className="size-3.5" />Sửa phương thức</Button>
            </div>
            <Dialog open={open} onOpenChange={next => { if (!busy) setOpen(next); }}>
                <DialogContent showCloseButton={!busy} onCloseAutoFocus={event => { event.preventDefault(); trigger.current?.focus(); }}>
                    <DialogHeader><DialogTitle>{step === 'choose' ? 'Sửa phương thức thanh toán' : 'Xác nhận đổi phương thức'}</DialogTitle><DialogDescription>Đơn {code} · Hiện đang ghi {label(baseline).toLocaleLowerCase('vi-VN')}</DialogDescription></DialogHeader>
                    <p className="rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-950">Thao tác này chỉ sửa nhãn phương thức thanh toán.</p>
                    {step === 'choose' ? <fieldset disabled={busy || query.isFetching} className="grid gap-2 sm:grid-cols-2"><legend className="sr-only">Phương thức mới</legend>{(['VIETQR', 'CASH'] as const).map(value => <label key={value} className={cn('flex min-h-20 cursor-pointer items-start gap-2.5 rounded-2xl p-3 text-sm font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-ring', choice === value ? 'bg-primary/10 text-primary' : 'bg-muted text-foreground')}><input type="radio" aria-label={label(value)} name={`payment-label-${code}`} value={value} checked={choice === value} onChange={() => { setChoice(value); setTouched(true); setError(''); }} onClick={() => { setChoice(value); setTouched(true); setError(''); }} className="mt-0.5 size-4 shrink-0 accent-primary" />{value === 'CASH' ? <HandCoins className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> : <CreditCard className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}<span className="min-w-0 leading-5">{label(value)}{value === 'VIETQR' && <small className="mt-1 block text-xs font-normal leading-5 text-muted-foreground">Thanh toán trước khi nhận hàng</small>}</span></label>)}</fieldset> : <p className="text-sm leading-6">Đơn sẽ được ghi nhận là <strong>{label(choice)}</strong>.</p>}
                    {choice === 'CASH' && <p className="text-sm leading-6 text-muted-foreground">Khách có thể thanh toán tiền mặt hoặc chuyển khoản khi nhận hàng.</p>}
                    {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm leading-6 text-rose-800">{error}</p>}
                    <DialogFooter>
                        <Button type="button" variant="secondary" disabled={busy} onClick={() => step === 'confirm' ? setStep('choose') : setOpen(false)}>{step === 'confirm' ? 'Quay lại' : 'Hủy'}</Button>
                        {step === 'choose' ? <Button type="button" disabled={!changed || busy || query.isFetching} onClick={() => setStep('confirm')}>Tiếp tục</Button> : <Button type="button" disabled={busy || !changed || query.isFetching} onClick={() => void save()}>{busy ? <><Loader2 className="size-4 animate-spin" aria-hidden="true" />Đang lưu…</> : 'Xác nhận cập nhật'}</Button>}
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
