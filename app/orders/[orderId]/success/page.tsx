"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { isAxiosError } from "axios";
import * as z from "zod";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  CreditCard,
  Home,
  PackageCheck,
  RefreshCw,
  ShoppingBag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrderItems } from "@/components/orders/order-items";
import { OrderPaymentQr } from "@/components/orders/order-payment-qr";
import { CashOrderBadge } from "@/components/orders/cash-order-badge";
import { PageState } from "@/components/ui/page-state";
import { PublicHeader } from "@/components/ui/public-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { useOrdersControllerGetPaymentIntent } from "@/lib/api/generated/endpoints/orderITYouthAdminAPI";
import {
  checkoutReceiptKey,
  formatVnd,
} from "@/src/lib/quick-order";
import {
  loadPublicSaleReceipt,
  type PublicSalePayment,
  type PublicSaleReceipt,
} from "@/src/lib/public-sales";
import { VolunteerSaleReceipt } from "@/components/volunteer-sales/volunteer-sale-receipt";
import { FUNDRAISER_NAME } from "@/src/lib/campaign-brand";
import { getFulfillmentLabel } from "@/src/lib/order-payment-copy";

const receiptSchema = z.object({
  order: z.object({
    code: z.string(),
    payment_method: z.enum(["CASH", "VIETQR", "MANUAL_TRANSFER"]),
    fulfillment_type: z.enum(["DELIVERY", "PICKUP_SCHOOL"]),
    grand_total_vnd: z.number(),
    items: z.array(
      z.object({
        title: z.string(),
        variant_id: z.string().nullable().optional(),
        combo_id: z.string().nullable().optional(),
        quantity: z.number(),
        unit_price_vnd: z.number(),
        line_total_vnd: z.number(),
      }),
    ),
  }),
  shipperAssignmentFailed: z.boolean(),
});
const methodLabels = {
  CASH: "Thanh toán khi nhận hàng",
  VIETQR: "Chuyển khoản VietQR",
  MANUAL_TRANSFER: "Chuyển khoản ngân hàng",
};

export default function OrderSuccessPage() {
  const params = useParams<{ orderId: string }>();
  const code = params.orderId;
  const [receipt, setReceipt] = useState<z.infer<typeof receiptSchema> | null>(null);
  const [publicReceipt, setPublicReceipt] = useState<PublicSaleReceipt | null>(
    null,
  );
  const [receiptReady, setReceiptReady] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");
  const [copyError, setCopyError] = useState(false);
  const query = useOrdersControllerGetPaymentIntent(code, {
    query: {
      retry: (count, error) => {
        const response = isAxiosError(error) ? error.response : undefined;
        return count < 1 && response?.status !== 404 && response?.data?.error_code !== "ORDER_DELETED";
      },
    },
  });

  useEffect(() => {
    setReceipt(null);
    setPublicReceipt(loadPublicSaleReceipt(code));
    try {
      const raw = sessionStorage.getItem(checkoutReceiptKey(code));
      const parsed = raw ? receiptSchema.safeParse(JSON.parse(raw)) : null;
      if (parsed?.success && parsed.data.order.code === code)
        setReceipt(parsed.data);
    } catch {
      /* Order verification does not depend on browser storage. */
    }
    setReceiptReady(true);
  }, [code]);
  useEffect(() => {
    if (!copyMessage) return;
    const timeout = setTimeout(() => setCopyMessage(""), 3000);
    return () => clearTimeout(timeout);
  }, [copyMessage]);

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopyError(false);
      setCopyMessage(`Đã sao chép ${label}.`);
    } catch {
      setCopyError(true);
      setCopyMessage(
        "Không thể sao chép tự động. Bạn có thể chọn và sao chép nội dung trực tiếp.",
      );
    }
  };
  const errorResponse = isAxiosError(query.error) ? query.error.response : undefined;
  const notFound = errorResponse?.status === 404;
  const deleted = errorResponse?.data?.error_code === "ORDER_DELETED";
  const payment = query.data;
  const method = payment?.payment_method ?? receipt?.order.payment_method;
  const fulfillment = payment?.fulfillment_type ?? receipt?.order.fulfillment_type;
  const paid = !query.error && payment?.payment_status === "SUCCESS";

  if (!receiptReady || query.isLoading)
    return (
      <div className="min-h-dvh bg-background">
        <PublicHeader />
        <main className="flex min-h-[70dvh] items-center px-4 py-10">
          <PageState loading title="Đang kiểm tra thông tin đơn hàng…" description="Vui lòng chờ trong giây lát để cập nhật trạng thái từ hệ thống." />
        </main>
      </div>
    );

  if (deleted || notFound || (!payment && !receipt && !publicReceipt))
    return (
      <div className="min-h-dvh bg-background">
        <PublicHeader />
        <main className="flex min-h-[70dvh] items-center px-4 py-10">
          <PageState
            title={deleted ? "Đơn hàng đã xóa" : notFound ? "Không tìm thấy đơn hàng" : "Chưa tải được thông tin đơn hàng"}
            description={deleted
              ? `Trang thanh toán cho đơn ${code} đã ngừng hoạt động.`
              : notFound
                ? `Kiểm tra lại mã ${code} hoặc liên hệ đội phụ trách.`
                : "Kiểm tra kết nối và thử lại. Trang này chưa thể xác nhận trạng thái đơn hàng."}
            actions={<>
              {!deleted && !notFound && (
                <Button
                  className="min-h-11"
                  onClick={() => void query.refetch()}
                  disabled={query.isFetching}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Thử lại
                </Button>
              )}
              <Button asChild variant="outline" className="min-h-11">
                <Link href="/">Về trang đặt hàng</Link>
              </Button>
            </>}
          />
        </main>
      </div>
    );

  if (
    publicReceipt ||
    (payment as PublicSalePayment | undefined)?.is_public_sale
  )
    return (
      <VolunteerSaleReceipt
        code={code}
        receipt={publicReceipt}
        payment={payment as PublicSalePayment | undefined}
        error={query.error}
        isFetching={query.isFetching}
        onRefresh={() => query.refetch()}
      />
    );

  const cancelled =
    (!query.error && (payment as PublicSalePayment | undefined)?.order_status === "CANCELLED") ||
    (isAxiosError(query.error) && query.error.response?.data?.error_code === "ORDER_CANCELLED");
  const verifiedPaid = paid && !cancelled;
  const payable = !query.error && !cancelled && payment?.payment_status === "PENDING";
  const qrAvailable = payable || verifiedPaid;
  const amount = payment?.amount_vnd ?? receipt?.order.grand_total_vnd ?? 0;

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <PublicHeader />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-9">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-xl text-sm font-medium text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring">
          <ArrowLeft className="size-4" aria-hidden="true" />Quay lại đặt hàng
        </Link>
        <div className={`flex items-start gap-4 rounded-3xl p-5 sm:items-center sm:p-6 ${verifiedPaid ? "bg-emerald-50" : cancelled ? "bg-muted" : "bg-secondary/70"}`}>
          <span className={`flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white sm:size-14 ${verifiedPaid ? "text-emerald-700" : cancelled ? "text-slate-600" : "text-primary"}`}>
            {verifiedPaid ? <CheckCircle2 className="size-7" aria-hidden="true" /> : cancelled ? <AlertCircle className="size-7" aria-hidden="true" /> : <PackageCheck className="size-7" aria-hidden="true" />}
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
              {cancelled ? "Đơn hàng đã hủy" : receipt ? "Đơn hàng đã được tạo" : "Thông tin đơn hàng"}
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {cancelled ? "Đơn này đã ngừng xử lý. Bạn không cần thanh toán cho đơn đã hủy." : verifiedPaid ? "Hệ thống đã ghi nhận thanh toán của đơn hàng." : `Lưu mã đơn để đối chiếu với đội phụ trách. Cảm ơn bạn đã đồng hành cùng ${FUNDRAISER_NAME}.`}
            </p>
          </div>
        </div>
        {receipt?.shipperAssignmentFailed && (
          <div role="alert" className="flex items-start gap-3 rounded-2xl bg-amber-50 p-4 text-sm leading-6 text-amber-900">
            <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div><p className="font-semibold">Đơn {code} đã tạo thành công, chưa gán được người giao hàng.</p><p className="mt-1">Đội phụ trách cần phân công người giao hàng. Bạn không cần tạo lại đơn.</p></div>
          </div>
        )}
        {query.error && !cancelled && (
          <div role="alert" className="rounded-2xl bg-amber-50 p-5 text-sm leading-6 text-amber-900">
            <p>Đơn đã được ghi nhận khi tạo, nhưng chưa tải được trạng thái thanh toán hiện tại. Thông tin sản phẩm bên dưới là thông tin tại lúc tạo đơn.</p>
            <Button variant="outline" className="mt-3" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw className="size-4" aria-hidden="true" />Cập nhật trạng thái</Button>
          </div>
        )}
        <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,.95fr)_minmax(0,1.15fr)] lg:gap-6">
          <section aria-labelledby="receipt-payment-title" className="surface space-y-5 p-5 sm:p-7">
            <h2 id="receipt-payment-title" className="flex items-center gap-2.5 text-lg font-semibold"><CreditCard className="size-5 text-primary" aria-hidden="true" />Hướng dẫn thanh toán</h2>
            <dl>
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <dt className="text-muted-foreground">Trạng thái thanh toán hiện tại</dt>
                <dd className="flex flex-wrap items-center gap-2">{cancelled ? <span className="rounded-full bg-muted px-3 py-1 font-medium text-slate-600">Đơn đã hủy</span> : payment && !query.error ? <StatusBadge status={payment.payment_status} kind="payment" /> : "Chưa cập nhật được"}<CashOrderBadge method={method} /></dd>
              </div>
            </dl>
            <div className="rounded-2xl bg-linear-to-br from-secondary to-[#fffaf6] p-5 sm:p-6">
              <p className="text-sm text-slate-600">Tổng thanh toán{!payment ? " khi tạo đơn" : ""}</p>
              <p className="mt-3 break-words text-4xl font-semibold tracking-tight text-primary tabular-nums sm:text-5xl">{formatVnd(amount)}</p>
            </div>
            {payable && method === "CASH" && (
              <div className="space-y-2 text-sm leading-7">
                <h3 className="font-semibold text-foreground">Thanh toán khi nhận hàng</h3>
                <p className="text-muted-foreground">Khách thanh toán bằng tiền mặt hoặc chuyển khoản khi nhận hàng và cung cấp mã đơn cho {fulfillment === "DELIVERY" ? "người giao hàng" : "đội phụ trách"}. Khách có thể chuyển thẳng vào quỹ theo QR của đơn. Nếu TNV thu tiền mặt, vui lòng chuyển lại vào quỹ theo QR này.</p>
              </div>
            )}
            {payable && method && method !== "CASH" && payment && (
              <div>
                <h3 className="font-semibold">Thông tin chuyển khoản</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">Chuyển đúng số tiền và nội dung để đội phụ trách đối chiếu. Trạng thái sẽ được cập nhật khi hệ thống ghi nhận thanh toán.</p>
                <dl className="mt-5 space-y-4 text-sm">
                  <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">Ngân hàng</dt><dd className="break-words font-medium">{payment.bank.bank_code}</dd></div>
                  <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">Chủ tài khoản</dt><dd className="min-w-0 break-words font-medium">{payment.bank.account_name}</dd></div>
                  <div className="surface-inset p-4">
                    <dt className="text-muted-foreground">Số tài khoản</dt>
                    <dd className="mt-1 flex min-w-0 items-center justify-between gap-3"><span className="min-w-0 select-all break-all font-mono text-base font-semibold">{payment.bank.account_no}</span><Button variant="ghost" size="icon" aria-label="Sao chép số tài khoản" onClick={() => void copy(payment.bank.account_no, "số tài khoản")}>{copyMessage === "Đã sao chép số tài khoản." ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}</Button></dd>
                  </div>
                  <div className="rounded-2xl bg-secondary/70 p-4">
                    <dt className="text-primary">Nội dung chuyển khoản</dt>
                    <dd className="mt-1 flex min-w-0 items-center justify-between gap-3"><span className="min-w-0 select-all break-all font-mono text-base font-semibold text-primary">{payment.transfer_content}</span><Button variant="ghost" size="icon" aria-label="Sao chép nội dung chuyển khoản" onClick={() => void copy(payment.transfer_content, "nội dung chuyển khoản")}>{copyMessage === "Đã sao chép nội dung chuyển khoản." ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}</Button></dd>
                  </div>
                </dl>
              </div>
            )}
            {verifiedPaid && <p className="rounded-2xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">Đơn đã thanh toán. Nếu đã chuyển rồi, không chuyển thêm. Đội phụ trách sẽ tiếp tục xử lý đơn hàng.</p>}
            {qrAvailable && <OrderPaymentQr code={code} method={method} paymentStatus={payment?.payment_status} orderStatus={payment?.order_status} />}
            {cancelled && <p className="text-sm leading-6 text-muted-foreground">Vui lòng liên hệ đội phụ trách nếu cần kiểm tra thông tin hủy đơn.</p>}
            {!verifiedPaid && !cancelled && !(payable && method) && <p className="text-sm leading-6 text-muted-foreground">{query.error ? "Chưa xác minh được trạng thái hiện tại. Hãy cập nhật trạng thái trước khi thanh toán." : payment?.payment_status === "REFUNDED" ? "Hệ thống đã ghi nhận hoàn tiền cho đơn hàng." : payment?.payment_status === "FAILED" ? "Thanh toán chưa thành công. Liên hệ đội phụ trách để được hỗ trợ." : "Kiểm tra phương thức thanh toán của đơn với đội phụ trách trước khi thanh toán."}</p>}
          </section>
          <section aria-labelledby="receipt-summary-title" className="surface min-w-0 overflow-hidden">
            <div className="border-b border-border/60 bg-linear-to-br from-secondary/70 to-card px-5 py-5 sm:px-7"><h2 id="receipt-summary-title" className="flex items-center gap-2.5 text-lg font-semibold"><ClipboardList className="size-5 text-primary" aria-hidden="true" />Thông tin đơn hàng</h2></div>
            <div className="space-y-5 p-5 sm:p-7">
              <div className="flex min-w-0 items-center justify-between gap-3">
                <div className="min-w-0"><p className="text-xs text-muted-foreground">Mã đơn hàng</p><p className="mt-1 select-all break-all font-mono text-lg font-semibold text-primary">{payment?.order_code ?? code}</p></div>
                <Button variant="outline" size="icon" aria-label="Sao chép mã đơn hàng" onClick={() => void copy(code, "mã đơn hàng")}>{copyMessage === "Đã sao chép mã đơn hàng." ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}</Button>
              </div>
              <dl className="grid gap-4 rounded-2xl bg-muted/60 p-4 text-sm sm:grid-cols-2">
                {method && <div><dt className="text-xs text-muted-foreground">Phương thức thanh toán</dt><dd className="mt-1 font-medium">{methodLabels[method]}</dd></div>}
                {fulfillment && <div><dt className="text-xs text-muted-foreground">Cách nhận hàng</dt><dd className="mt-1 font-medium">{getFulfillmentLabel(fulfillment)}</dd></div>}
                {!receipt && (!method || !fulfillment) && <div className="sm:col-span-2"><dt className="font-medium">Thông tin tại lúc tạo đơn</dt><dd className="mt-2 leading-6 text-muted-foreground">Phiên này chưa có thông tin về phương thức thanh toán và cách nhận hàng. Mã đơn, số tiền và trạng thái thanh toán phía trên được tải từ hệ thống.</dd></div>}
              </dl>
              {receipt && receipt.order.items.length > 0 && (
                <div>
                  <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold"><ShoppingBag className="size-4 text-primary" aria-hidden="true" />Sản phẩm trong đơn</h3>
                  <OrderItems items={receipt.order.items} />
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-secondary/70 p-4"><p className="text-sm font-semibold">Tổng cộng</p><p className="text-xl font-semibold text-primary tabular-nums">{formatVnd(amount)}</p></div>
            </div>
          </section>
        </div>
        <p className={`min-h-5 text-sm ${copyError ? "text-red-700" : "text-primary"}`} role={copyError ? "alert" : "status"}>{copyMessage}</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Button variant="outline" className="h-12" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw className={`size-4 ${query.isFetching ? "animate-spin" : ""}`} aria-hidden="true" />{query.isFetching ? "Đang cập nhật…" : "Cập nhật trạng thái"}</Button>
          <Button asChild className="h-12"><Link href="/"><Home className="size-4" aria-hidden="true" />Về trang đặt hàng</Link></Button>
        </div>
      </main>
    </div>
  );
}
