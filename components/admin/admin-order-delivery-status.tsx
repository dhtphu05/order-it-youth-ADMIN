import { StatusBadge } from "@/components/ui/status-badge";
import { getAdminOrderStatus, type OrderListItem } from "./admin-order-display";

export function AdminOrderDeliveryStatus({ order, className }: {
  order: OrderListItem;
  className?: string;
}) {
  const delivery = getAdminOrderStatus(order);
  const failed = delivery.status === "FAILED" || delivery.status === "DELIVERY_FAILED";

  return (
    <div className="min-w-0 space-y-1">
      <StatusBadge {...delivery} className={className} />
      {failed && order.delivery_failed_reason && (
        <p className="text-xs leading-5 text-slate-700 [overflow-wrap:anywhere]">{order.delivery_failed_reason}</p>
      )}
      {failed && order.delivery_attempts > 0 && (
        <p className="text-xs text-slate-500">{order.delivery_attempts} lần giao thất bại</p>
      )}
    </div>
  );
}
