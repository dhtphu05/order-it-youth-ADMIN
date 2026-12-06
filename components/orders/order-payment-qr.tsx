"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { Download, Loader2, QrCode, RefreshCw } from "lucide-react";
import { customInstance } from "@/lib/api/custom-instance";
import { cn } from "@/lib/utils";
import { fetchPublicSaleQr, type PublicSalePayment } from "@/src/lib/public-sales";
import { CASH_ORDER_REMINDER } from "@/src/lib/order-payment-copy";
import { CashOrderBadge } from "@/components/orders/cash-order-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type Props = {
  code: string;
  method?: string | null;
  paymentStatus?: string | null;
  orderStatus?: string | null;
  className?: string;
  compact?: boolean;
  showLabel?: boolean;
  buttonVariant?: ComponentProps<typeof Button>["variant"];
};

type QrState =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "blocked" }
  | { kind: "ready"; payment: PublicSalePayment; url: string };

function PaymentQrContent({ code, method, paymentStatus, orderStatus }: Props) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<QrState>({ kind: "loading" });

  useEffect(() => {
    let active = true;
    let objectUrl: string | undefined;
    const controller = new AbortController();
    setState({ kind: "loading" });

    async function load() {
      try {
        const payment = await customInstance<PublicSalePayment>({
          url: `/api/orders/${encodeURIComponent(code)}/payment-intent`,
          method: "GET",
          signal: controller.signal,
        });
        if (!active) return;
        if (payment.order_status === "CANCELLED" || (!payment.order_status && orderStatus === "CANCELLED") || ["REFUNDED", "FAILED"].includes(payment.payment_status)) {
          setState({ kind: "blocked" });
          return;
        }
        if (payment.order_code !== code || !["PENDING", "SUCCESS"].includes(payment.payment_status) || !Number.isFinite(payment.amount_vnd) || payment.amount_vnd <= 0 || !payment.transfer_content?.trim() || !payment.bank?.account_no?.trim() || !payment.bank.account_name?.trim() || !payment.bank.bank_code?.trim()) {
          throw new Error("Invalid payment intent");
        }
        const png = await fetchPublicSaleQr(code);
        if (!active) return;
        objectUrl = URL.createObjectURL(png);
        setState({ kind: "ready", payment, url: objectUrl });
      } catch {
        if (active) setState({ kind: "error" });
      }
    }
    void load();
    return () => {
      active = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [code, attempt, orderStatus, paymentStatus, method]);

  function download() {
    if (state.kind !== "ready") return;
    const link = document.createElement("a");
    link.href = state.url;
    link.download = `QR-${code.replace(/[^a-zA-Z0-9_-]/g, "-")}.png`;
    document.body.append(link);
    link.click();
    link.remove();
  }

  if (state.kind === "loading") return <p role="status" className="flex min-h-60 items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 aria-hidden="true" className="size-5 animate-spin" />Đang tải mã QR…</p>;
  if (state.kind === "blocked") return <p role="alert" className="rounded-2xl bg-muted p-4 text-sm leading-6 text-muted-foreground">Đơn này không còn hỗ trợ QR thanh toán do đã hủy, hoàn tiền hoặc thanh toán lỗi.</p>;
  if (state.kind === "error") return <div className="space-y-3 rounded-2xl bg-muted/60 p-4"><p role="alert" className="text-sm leading-6">Chưa tải được mã QR. Vui lòng thử lại.</p><Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}><RefreshCw aria-hidden="true" className="size-4" />Thử lại</Button></div>;

  const { payment, url } = state;
  const isCash = (payment.payment_method ?? method) === "CASH";
  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-primary/5 p-4">
        <div><p className="text-xs text-muted-foreground">Số tiền của đơn</p><p className="mt-1 text-2xl font-bold tabular-nums text-primary">{new Intl.NumberFormat("vi-VN").format(payment.amount_vnd)} ₫</p></div>
        <CashOrderBadge method={isCash ? "CASH" : payment.payment_method} />
      </div>
      {isCash ? <p className="rounded-2xl bg-amber-50 p-3 text-sm leading-6 text-amber-950">{CASH_ORDER_REMINDER}</p> : payment.payment_status === "SUCCESS" ? <p role="note" className="rounded-2xl bg-emerald-50 p-3 text-sm leading-6 text-emerald-900">Đơn đã thanh toán. Vui lòng không chuyển thêm.</p> : null}
      {/* The blob comes from the authenticated QR endpoint, not a client-generated payment URL. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={`Mã QR đơn ${code}`} className="mx-auto aspect-square w-full max-w-64 rounded-2xl bg-white object-contain" />
      <dl className="space-y-3 rounded-2xl bg-muted/50 p-4 text-sm">
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1"><dt className="text-muted-foreground">Ngân hàng</dt><dd className="font-medium">{payment.bank.bank_code}</dd></div>
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1"><dt className="text-muted-foreground">Số tài khoản</dt><dd className="break-all font-semibold tabular-nums">{payment.bank.account_no}</dd></div>
        <div><dt className="text-muted-foreground">Chủ tài khoản</dt><dd className="mt-1 break-words font-medium">{payment.bank.account_name}</dd></div>
        <div><dt className="text-muted-foreground">Nội dung chuyển khoản</dt><dd className="mt-1 break-all font-semibold text-primary">{payment.transfer_content}</dd></div>
      </dl>
      <Button className="min-h-11 w-full" onClick={download}><Download aria-hidden="true" className="size-4" />Tải QR</Button>
    </div>
  );
}

export function OrderPaymentQr(props: Props) {
  const [open, setOpen] = useState(false);
  const blocked = props.orderStatus === "CANCELLED" || ["REFUNDED", "FAILED"].includes(props.paymentStatus ?? "");
  const iconOnly = props.compact && !props.showLabel;
  const label = props.compact ? "QR" : "QR của đơn";
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant={props.buttonVariant}
          size={iconOnly ? "icon" : "default"}
          aria-label={props.compact ? `QR của đơn ${props.code}` : undefined}
          title={`QR của đơn ${props.code}`}
          onClick={event => event.stopPropagation()}
          className={cn("min-h-11 gap-2 rounded-xl font-semibold", props.compact ? "min-w-11 shrink-0" : "w-full", iconOnly && "p-0", props.className)}
        >
          <QrCode aria-hidden="true" className={props.showLabel && props.compact ? "size-4" : "size-5"} />
          {!iconOnly && label}
        </Button>
      </DialogTrigger>
      {open && <DialogContent onClick={event => event.stopPropagation()}><DialogHeader><DialogTitle>Mã QR đơn {props.code}</DialogTitle><DialogDescription>Kiểm tra số tiền và nội dung của đơn trước khi chuyển khoản.</DialogDescription></DialogHeader>{blocked ? <p role="alert" className="rounded-2xl bg-muted p-4 text-sm leading-6 text-muted-foreground">Đơn này không còn hỗ trợ QR thanh toán do đã hủy, hoàn tiền hoặc thanh toán lỗi.</p> : <PaymentQrContent key={props.code} {...props} />}</DialogContent>}
    </Dialog>
  );
}
