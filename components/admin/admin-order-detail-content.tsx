"use client";

import { campaignLabel } from "@/src/lib/campaign-brand";

import Link from "next/link";

import {
  CheckCircle2,
  ChevronDown,
  CircleDot,
  CircleX,
  Loader2,
  Mail,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  ShoppingBag,
  Truck,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { OrderItems } from "@/components/orders/order-items";
import { OrderPaymentQr } from "@/components/orders/order-payment-qr";
import { OrderPaymentMethodControl } from "@/components/orders/order-payment-method-control";
import { OrderPaymentMethodBadge } from "@/components/orders/cash-order-badge";
import { OrderWarehouseBadge } from "@/components/orders/order-delivery-badge";
import { WarehouseDeliveryHistory } from "@/components/orders/warehouse-delivery-history";
import { CASH_ORDER_REMINDER, getDeliveryAddress, getFulfillmentLabel, shouldShowCashReminder } from "@/src/lib/order-payment-copy";
import {
  getOrderCreatedAt,
  ORDER_STATUS_LABELS,
  type OrderAction,
} from "@/src/lib/utils/admin-ux";
import {
  canRunAdminOrderAction,
  formatCurrency,
  formatDateTime,
  getAdminOrderStatus,
  getAssigneeName,
  getItemTitle,
  getReferralCode,
  getTeamName,
  getTeamNote,
  isAdminOrderRoutedToWarehouse,
  type OrderListItem,
} from "./admin-order-display";

type Props = {
  order: OrderListItem | null;
  loading: boolean;
  error: boolean;
  errorMessage?: string;
  onRetry: () => void;
  onAction: (action: OrderAction) => void;
  busy: boolean;
  retryDisabled?: boolean;
  pendingAction?: OrderAction;
};
type OrderStatus = OrderListItem["order_status"];
type ProgressEvent = {
  status: ReturnType<typeof getAdminOrderStatus>["status"];
  label: string;
  timestamp?: string;
  current: boolean;
};

const FAILURE_REASONS: Record<string, string> = {
  UNREACHABLE: "Không liên hệ được khách",
  CUSTOMER_NO_SHOW: "Khách không có mặt",
  WRONG_LOCATION: "Sai địa chỉ giao hàng",
  OTHER: "Lý do khác",
};
const ACTIONS: { type: OrderAction; label: string }[] = [
  { type: "payment", label: "Xác nhận thanh toán" },
  { type: "start", label: "Bắt đầu giao" },
  { type: "complete", label: "Hoàn tất giao" },
  { type: "retry", label: "Giao lại" },
  { type: "fail", label: "Giao thất bại" },
  { type: "cancel", label: "Hủy đơn" },
  { type: "delete", label: "Xóa đơn" },
];

function recordedProgress(order: OrderListItem): ProgressEvent[] {
  const candidates: { status: OrderStatus; timestamp?: string }[] = [
    { status: "CREATED", timestamp: getOrderCreatedAt(order) },
    { status: "DELIVERY_FAILED", timestamp: order.delivery_failed_at },
    { status: "FULFILLED", timestamp: order.fulfilled_at },
    { status: "CANCELLED", timestamp: order.cancelled_at },
  ];
  const recorded = candidates
    .filter(
      (event): event is { status: OrderStatus; timestamp: string } =>
        typeof event.timestamp === "string" && !Number.isNaN(Date.parse(event.timestamp)),
    )
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  const display = getAdminOrderStatus(order);
  const progressLabel = order.deleted_at ? ORDER_STATUS_LABELS[order.order_status] : display.label;
  const recordedStatus = order.delivery_status === "FAILED" && !order.deleted_at
    ? "DELIVERY_FAILED"
    : order.delivery_status === "DELIVERED" && !order.deleted_at
      ? "FULFILLED"
      : display.status;
  const currentIndex = recorded.findIndex((event) => event.status === recordedStatus);
  const events: ProgressEvent[] = recorded.map((event, index) => ({
    ...event,
    label: index === currentIndex ? progressLabel : ORDER_STATUS_LABELS[event.status],
    current: index === currentIndex,
  }));
  if (currentIndex === -1) {
    const deliveredAt = display.status === "DELIVERED" ? order.shipment?.delivered_at : undefined;
    events.push({
      status: display.status,
      label: progressLabel,
      timestamp: deliveredAt && !Number.isNaN(Date.parse(deliveredAt)) ? deliveredAt : undefined,
      current: true,
    });
  }
  return events;
}

function Progress({ order }: { order: OrderListItem }) {
  const assignee = getAssigneeName(order);
  return (
    <section className="space-y-4 border-t border-border/70 pt-4">
      <h3 className="text-base font-semibold">Tiến trình đơn hàng</h3>
      <ol aria-label="Tiến trình đơn hàng" className="space-y-4">
        {recordedProgress(order).map((event, index, events) => {
          const failed = event.status === "DELIVERY_FAILED" || event.status === "FAILED";
          const cancelled = event.status === "CANCELLED";
          const Icon = failed || cancelled ? CircleX : event.current ? CircleDot : CheckCircle2;
          const tone = failed
            ? "text-rose-600"
            : cancelled
              ? "text-muted-foreground"
              : event.current && event.status !== "FULFILLED" && event.status !== "DELIVERED"
                ? "text-primary"
                : "text-emerald-600";
          return (
            <li
              key={event.status}
              aria-current={event.current ? "step" : undefined}
              className="relative flex gap-3"
            >
              {index < events.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute left-2.5 top-6 h-[calc(100%-0.25rem)] w-px bg-border"
                />
              )}
              <Icon
                aria-hidden="true"
                className={`relative mt-0.5 size-5 shrink-0 bg-card ${tone}`}
              />
              <div className="min-w-0 pb-1">
                <p
                  className={`text-sm ${event.current ? "font-semibold text-foreground" : "font-medium text-muted-foreground"}`}
                >
                  {event.label}
                </p>
                {event.timestamp ? (
                  <time
                    dateTime={event.timestamp}
                    className="mt-1 block text-xs text-muted-foreground"
                  >
                    {formatDateTime(event.timestamp)}
                  </time>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">Chưa có thời gian ghi nhận.</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <dl className="surface-inset grid grid-cols-2 gap-3 p-3 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Hình thức nhận hàng</dt>
          <dd className="mt-1 font-medium">{getFulfillmentLabel(order.fulfillment_type)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Số lần giao thất bại</dt>
          <dd className="mt-1 font-medium tabular-nums">{order.delivery_attempts}</dd>
        </div>
        {assignee && (
          <div className="col-span-2">
            <dt className="text-xs text-muted-foreground">{order.warehouse_phase === "AT_VOLUNTEER" ? "Người đang giữ hàng" : "Người phụ trách"}</dt>
            <dd className="mt-1 break-words font-medium">{assignee}</dd>
          </div>
        )}
        {order.delivery_failed_reason && (
          <div className="col-span-2">
            <dt className="text-xs text-muted-foreground">Lý do giao thất bại gần nhất</dt>
            <dd className="mt-1 break-words font-medium text-rose-700">
              {FAILURE_REASONS[order.delivery_failed_reason] ?? order.delivery_failed_reason}
            </dd>
          </div>
        )}
        {order.cancelled_reason && (
          <div className="col-span-2">
            <dt className="text-xs text-muted-foreground">Lý do hủy</dt>
            <dd className="mt-1 whitespace-pre-wrap break-words font-medium">
              {order.cancelled_reason}
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}

function Failure({
  message,
  onRetry,
  disabled,
}: {
  message?: string;
  onRetry: () => void;
  disabled: boolean;
}) {
  return (
    <div role="alert" className="space-y-3 rounded-2xl bg-red-50 p-4 text-sm text-red-800">
      <p className="font-semibold">Không thể tải chi tiết đơn hàng.</p>
      <p className="break-words">{message || "Vui lòng kiểm tra kết nối và thử lại."}</p>
      <Button variant="outline" disabled={disabled} onClick={onRetry}>
        <RefreshCw aria-hidden="true" />
        Thử lại
      </Button>
    </div>
  );
}

export function AdminOrderDetailContent({
  order,
  loading,
  error,
  errorMessage,
  onRetry,
  onAction,
  busy,
  retryDisabled = busy || loading,
  pendingAction,
}: Props) {
  if (!order) {
    if (loading)
      return (
        <p
          role="status"
          className="flex items-center justify-center gap-2 py-14 text-sm text-muted-foreground"
        >
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          Đang tải chi tiết đơn hàng...
        </p>
      );
    if (error) return <Failure message={errorMessage} onRetry={onRetry} disabled={retryDisabled} />;
    return (
      <div className="space-y-3 py-16 text-center text-muted-foreground">
        <ShoppingBag aria-hidden="true" className="mx-auto size-10 text-primary/70" />
        <p className="text-sm">Chọn một đơn hàng để xem chi tiết.</p>
      </div>
    );
  }
  const address = getDeliveryAddress(order.address);
  const teamName = getTeamName(order);
  const referral = getReferralCode(order);
  const note = getTeamNote(order);
  const seller = order.seller_name_snapshot;
  const sellerTeam = order.seller_team_name_snapshot;
  const showWarehouse = !order.deleted_at && (isAdminOrderRoutedToWarehouse(order) || order.legacy_completion_blocked);
  const payment = order.payments?.find((record) => record.status === "SUCCESS" && record.provider_payload?.source === "VOLUNTEER_CONFIRMATION");
  const actions = ACTIONS.filter(({ type }) => canRunAdminOrderAction(type, order));
  const actionsDisabled = busy || loading || error;

  return (
    <div className="min-w-0 space-y-4" aria-busy={busy || loading}>
      <p className="break-all text-2xl font-bold tracking-tight text-primary">{order.code}</p>
      {order.deleted_at && (
        <p className="break-words text-sm text-muted-foreground">
          Đã xóa lúc <time dateTime={order.deleted_at}>{formatDateTime(order.deleted_at)}</time>
        </p>
      )}
      {loading && (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          Đang tải chi tiết đơn hàng...
        </p>
      )}
      {error && <Failure message={errorMessage} onRetry={onRetry} disabled={retryDisabled} />}

      <section aria-label="Thanh toán và giao nhận" className="space-y-1 rounded-2xl bg-muted/45 p-3 sm:p-4">
        <dl className="grid grid-cols-2 gap-x-3 gap-y-4">
          <div className="min-w-0">
            <dt className="mb-1 text-xs text-muted-foreground">Phương thức thanh toán</dt>
            <dd><OrderPaymentMethodBadge method={order.payment_method} /></dd>
          </div>
          <div className="min-w-0">
            <dt className="mb-1 text-xs text-muted-foreground">Trạng thái thanh toán</dt>
            <dd><StatusBadge status={order.payment_status} kind="payment" /></dd>
          </div>
          <div className="min-w-0">
            <dt className="mb-1 text-xs text-muted-foreground">Bàn giao hàng</dt>
            <dd><OrderWarehouseBadge phase={order.warehouse_phase} /></dd>
          </div>
          <div className="min-w-0">
            <dt className="mb-1 text-xs text-muted-foreground">Giao khách</dt>
            <dd><StatusBadge {...getAdminOrderStatus(order)} /></dd>
          </div>
        </dl>
        {!order.deleted_at && (order.delivery_status === "WAITING_HANDOVER" || order.legacy_completion_blocked) && (
          <p className="pt-3 text-sm text-muted-foreground">
            Trưởng nhóm xác nhận bàn giao đủ hàng trong Kho đội {order.legacy_completion_blocked ? "trước khi hoàn tất giao." : "để TNV bắt đầu giao."}
          </p>
        )}
        {showWarehouse && (
          <Link href="/admin/warehouse" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline">
            <Package aria-hidden="true" className="size-4 shrink-0" /> Xem bàn giao trong kho
          </Link>
        )}
      </section>

      <section
        aria-label="Thông tin khách hàng"
        className="grid gap-3 border-t border-border/70 pt-4 sm:grid-cols-2"
      >
        <div className="flex items-start gap-3 sm:col-span-2">
          <UserRound aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
          <p className="min-w-0 break-words font-semibold">
            {order.full_name || "Chưa có tên khách hàng"}
          </p>
        </div>
        {order.phone && (
          <div className="flex items-center gap-3 rounded-2xl bg-muted/45 px-3 py-2">
            <Phone aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 break-all text-sm text-muted-foreground">
              {order.phone}
            </span>
            <Button asChild size="icon" variant="secondary">
              <a aria-label="Gọi khách hàng" href={`tel:${order.phone}`}>
                <Phone aria-hidden="true" />
              </a>
            </Button>
          </div>
        )}
        {address && (
          <div className="flex items-center gap-3 rounded-2xl bg-muted/45 px-3 py-2">
            <MapPin aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            <p className="min-w-0 flex-1 break-words text-sm leading-6">{address}</p>
            <Button asChild size="icon" variant="secondary">
              <a
                aria-label="Chỉ đường đến địa chỉ khách hàng"
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MapPin aria-hidden="true" />
              </a>
            </Button>
          </div>
        )}
      </section>

      <section aria-label="Sản phẩm trong đơn" className="space-y-4 border-t border-border/70 pt-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-semibold tracking-tight">Sản phẩm</h3>
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            {order.items.length} mặt hàng
          </span>
        </div>
        {order.items.length ? (
          <OrderItems items={order.items.map((item) => ({ ...item, title: getItemTitle(item) }))} compact />
        ) : (
          <p className="py-3 text-sm text-muted-foreground">Chưa có thông tin sản phẩm.</p>
        )}
        <dl className="rounded-2xl bg-secondary/70 p-4">
          <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-2">
            <dt className="text-sm font-medium text-secondary-foreground">Tổng thanh toán</dt>
            <dd className="ml-auto max-w-full break-words text-right text-2xl font-bold tracking-tight tabular-nums text-primary sm:text-3xl">
              {formatCurrency(order.grand_total_vnd)}
            </dd>
          </div>
        </dl>
        {!order.deleted_at && <OrderPaymentMethodControl code={order.code} method={order.payment_method} paymentStatus={order.payment_status} orderStatus={order.order_status} />}
        {!order.deleted_at && (
          <OrderPaymentQr
            code={order.code}
            method={order.payment_method}
            paymentStatus={order.payment_status}
            orderStatus={order.order_status}
          />
        )}
        {payment && (
          <div className="space-y-1 rounded-xl border border-border p-3 text-sm">
            <p className="font-semibold">TNV xác nhận thanh toán</p>
            {payment.provider_payload?.confirmed_by && <p className="break-words">{payment.provider_payload.confirmed_by}</p>}
            {payment.paid_at && <p className="text-muted-foreground">{formatDateTime(payment.paid_at)}</p>}
            {payment.transaction_id && <p className="break-all">Mã giao dịch {payment.transaction_id}</p>}
            {payment.provider_payload?.note && <p className="break-words text-muted-foreground">{payment.provider_payload.note}</p>}
          </div>
        )}
        {shouldShowCashReminder(order.payment_method, order.payment_status, order.order_status) && (
          <p className="rounded-2xl bg-amber-50 p-3 text-sm leading-6 text-amber-950">{CASH_ORDER_REMINDER}</p>
        )}
      </section>

      <Progress order={order} />
      {!order.deleted_at && order.warehouse_workflow_version === 2 && order.id && (
        <WarehouseDeliveryHistory orderId={order.id} admin />
      )}

      {(seller || sellerTeam || teamName || referral || note || order.email) && (
        <details className="group border-t border-border/70 pt-2">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl py-2 text-sm font-semibold text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            Thông tin bán hàng
            <ChevronDown
              aria-hidden="true"
              className="size-4 transition-transform group-open:rotate-180"
            />
          </summary>
          <dl className="surface-inset mt-2 grid gap-3 p-4 text-sm">
            {seller && (
              <div>
                <dt className="text-xs text-muted-foreground">Người bán</dt>
                <dd className="mt-1 break-words font-semibold">{seller}</dd>
              </div>
            )}
            {sellerTeam && (
              <div>
                <dt className="text-xs text-muted-foreground">Đội bán tại thời điểm đặt</dt>
                <dd className="mt-1 break-words font-medium">{campaignLabel(sellerTeam)}</dd>
              </div>
            )}
            {teamName && (
              <div>
                <dt className="text-xs text-muted-foreground">Đội phụ trách</dt>
                <dd className="mt-1 break-words font-medium">{teamName}</dd>
              </div>
            )}
            {referral && (
              <div>
                <dt className="text-xs text-muted-foreground">Mã giới thiệu</dt>
                <dd className="mt-1 break-all font-mono">{referral}</dd>
              </div>
            )}
            {note && (
              <div>
                <dt className="text-xs text-muted-foreground">Ghi chú</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words leading-6">{note}</dd>
              </div>
            )}
            {order.email && (
              <div>
                <dt className="text-xs text-muted-foreground">Email khách hàng</dt>
                <dd>
                  <a
                    href={`mailto:${order.email}`}
                    className="inline-flex min-h-11 min-w-0 items-center gap-2 break-all text-sm text-primary hover:underline"
                  >
                    <Mail aria-hidden="true" className="size-4 shrink-0" />
                    {order.email}
                  </a>
                </dd>
              </div>
            )}
          </dl>
        </details>
      )}

      <div className="space-y-3 border-t border-border/70 pt-4" aria-label="Thao tác đơn hàng">
        {actions.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
            {actions.map((action) => (
              <Button
                key={action.type}
                type="button"
                aria-label={action.label}
                variant={
                  action.type === "delete" || action.type === "cancel"
                    ? "ghost"
                    : action.type === "fail"
                      ? "secondary"
                      : "default"
                }
                className={`min-h-11 h-auto whitespace-normal py-3 ${action.type === "delete" || action.type === "cancel" ? "text-red-700 hover:bg-red-50 hover:text-red-800" : ""}`}
                disabled={actionsDisabled}
                onClick={() => onAction(action.type)}
              >
                {busy && pendingAction === action.type ? (
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                ) : action.type === "start" || action.type === "retry" ? (
                  <Truck aria-hidden="true" className="size-4" />
                ) : action.type === "complete" ? (
                  <CheckCircle2 aria-hidden="true" className="size-4" />
                ) : null}
                {busy && pendingAction === action.type ? "Đang xử lý..." : action.label}
              </Button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Không có thao tác cần xử lý.</p>
        )}
      </div>
    </div>
  );
}
