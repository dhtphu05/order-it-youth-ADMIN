"use client";

import { StatusBadge } from "@/components/ui/status-badge";
import { OrderPaymentMethodBadge } from "@/components/orders/cash-order-badge";
import { AdminOrderDeliveryStatus } from "./admin-order-delivery-status";
import { OrderWarehouseBadge } from "@/components/orders/order-delivery-badge";
import { OrderPaymentQr } from "@/components/orders/order-payment-qr";
import { getFulfillmentLabel } from "@/src/lib/order-payment-copy";
import { Button } from "@/components/ui/button";
import {
  formatCurrency,
  getAssigneeName,
  getTeamName,
  type OrderListItem,
} from "./admin-order-display";

type Props = {
  orders: OrderListItem[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onOpen: (order: OrderListItem) => void;
};
export function AdminOrderMobileList({ orders, loading, error, onRetry, onOpen }: Props) {
  return (
    <div className="xl:hidden">
      {loading ? (
        <p role="status" className="p-6 text-center text-sm text-slate-500">
          Đang tải đơn hàng…
        </p>
      ) : error ? (
        <div role="alert" className="space-y-3 p-6 text-center">
          <p className="text-sm text-red-700">Không thể tải đơn hàng.</p>
          <Button variant="outline" onClick={onRetry}>
            Thử lại
          </Button>
        </div>
      ) : orders.length === 0 ? (
        <p className="p-6 text-center text-sm text-slate-500">
          Chưa có đơn hàng phù hợp với bộ lọc.
        </p>
      ) : (
        <ul aria-label="Danh sách đơn hàng" className="divide-y divide-border">
          {orders.map((order) => (
            <li key={order.code} data-payment-method={order.payment_method} className="cash-order-card space-y-4 p-5 even:bg-muted/30">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-words text-xs font-medium text-slate-500">{order.code}</p>
                  <h3 className="mt-1 break-words font-semibold text-slate-900">
                    {order.full_name}
                  </h3>
                </div>
                <span className="shrink-0 text-xs text-slate-500">
                  {getFulfillmentLabel(order.fulfillment_type)}
                </span>
              </div>
              <a
                href={`tel:${order.phone}`}
                className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4"
              >
                {order.phone}
              </a>
              <dl className="grid grid-cols-2 gap-3 border-t border-border pt-3">
                <div>
                  <dt className="mb-1 text-xs text-slate-500">Đội</dt>
                  <dd className="break-words text-sm font-medium text-slate-700">
                    {getTeamName(order) ?? "Chưa có đội"}
                  </dd>
                </div>
                <div>
                  <dt className="mb-1 text-xs text-slate-500">Người phụ trách</dt>
                  <dd className="break-words text-sm font-medium text-slate-700">
                    {getAssigneeName(order) ?? "Chưa phân công"}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="mb-1 text-xs text-slate-500">Phương thức thanh toán</dt>
                  <dd><OrderPaymentMethodBadge method={order.payment_method} /></dd>
                </div>
                <div className="min-w-0">
                  <dt className="mb-1 text-xs text-slate-500">Trạng thái thanh toán</dt>
                  <dd><StatusBadge status={order.payment_status} kind="payment" /></dd>
                </div>
                <div className="min-w-0">
                  <dt className="mb-1 text-xs text-slate-500">Bàn giao hàng</dt>
                  <dd><OrderWarehouseBadge phase={order.warehouse_phase} /></dd>
                </div>
                <div className="min-w-0">
                  <dt className="mb-1 text-xs text-slate-500">Giao khách</dt>
                  <dd>
                    <AdminOrderDeliveryStatus order={order} />
                  </dd>
                </div>
              </dl>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                <div>
                  <p className="text-xs text-slate-500">Tổng tiền</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-primary">
                    {formatCurrency(order.grand_total_vnd)}
                  </p>
                </div>
                {!order.deleted_at && <OrderPaymentQr compact code={order.code} method={order.payment_method} paymentStatus={order.payment_status} orderStatus={order.order_status} />}
                <Button
                  variant="outline"
                  aria-label={`Xem chi tiết ${order.code}`}
                  onClick={() => onOpen(order)}
                >
                  Xem chi tiết
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
