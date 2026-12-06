"use client";

import { useRef, useState } from "react";
import { ChevronRight, History } from "lucide-react";
import { OrderItems } from "@/components/orders/order-items";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { useWarehouseBatch, useWarehouseBatches, type WarehouseHandoverStatus } from "@/src/lib/hooks/useAdminWarehouse";
import { WarehouseLoadError, warehousePeerDialog, warehouseQuantity } from "./admin-warehouse-detail";
import { OrderPaymentQr } from "@/components/orders/order-payment-qr";
import { OrderPaymentMethodControl } from "@/components/orders/order-payment-method-control";
import { CashOrderBadge } from "@/components/orders/cash-order-badge";
import { WarehousePagination } from "./admin-warehouse-picker";

const legacyStatus: Record<WarehouseHandoverStatus, string> = {
  WAITING: "Chờ giao TNV",
  NEEDS_STOCK: "Chờ bổ sung",
  HANDED_OVER: "Đã giao TNV",
};

export function AdminWarehouseLegacy() {
  const [page, setPage] = useState(1);
  const [id, setId] = useState<string | null>(null);
  const [methodCode, setMethodCode] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const batches = useWarehouseBatches(page);
  const detail = useWarehouseBatch(id);
  return (
    <section aria-labelledby="legacy-warehouse-title" className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground"><History aria-hidden="true" className="size-5" /></span>
        <div className="min-w-0">
          <h2 id="legacy-warehouse-title" className="font-bold">Lịch sử bàn giao cũ</h2>
          <p className="mt-1 text-sm text-muted-foreground">Đơn cũ còn chờ giao có thể được chọn khi chốt đợt mới cho trưởng nhóm.</p>
        </div>
      </div>
      {batches.isPending && <p role="status" className="text-sm text-muted-foreground">Đang tải lịch sử…</p>}
      {batches.isError && <WarehouseLoadError onRetry={() => void batches.refetch()}>Không tải được lịch sử kho.</WarehouseLoadError>}
      {batches.data?.data.length === 0 && <p className="text-sm text-muted-foreground">Chưa có đợt bàn giao cũ.</p>}
      {!!batches.data?.data.length && (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {batches.data.data.map((batch) => (
            <li key={batch.id}>
              <Button variant="ghost" className="flex h-auto min-h-11 w-full justify-between whitespace-normal px-3 py-2.5 text-left" onClick={(event) => { trigger.current = event.currentTarget; setId(batch.id); }}>
                <span className="min-w-0 break-words">{batch.name}</span>
                <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">{warehouseQuantity(batch.handed_over)}/{warehouseQuantity(batch.total_orders)} đã giao <ChevronRight aria-hidden="true" /></span>
              </Button>
            </li>
          ))}
        </ul>
      )}
      {batches.data && <WarehousePagination page={page} pages={Math.max(1, Math.ceil(batches.data.total / batches.data.limit))} onPage={setPage} />}
      <Dialog open={id !== null} onOpenChange={(open) => { if (!open) setId(null); }}>
        <DialogContent className={warehousePeerDialog} onCloseAutoFocus={(event) => {
          if (trigger.current?.isConnected) { event.preventDefault(); trigger.current.focus(); }
        }}>
          <DialogHeader>
            <DialogTitle className="break-words">{detail.data?.name ?? "Đợt bàn giao cũ"}</DialogTitle>
            <DialogDescription>Lịch sử bàn giao trực tiếp đến TNV</DialogDescription>
          </DialogHeader>
          {detail.isPending && <p role="status" className="text-sm text-muted-foreground">Đang tải chi tiết đợt cũ…</p>}
          {detail.isError && <WarehouseLoadError onRetry={() => void detail.refetch()}>Không tải được chi tiết đợt cũ.</WarehouseLoadError>}
          {detail.data && (
            <ul className="divide-y divide-border rounded-xl border border-border">
              {detail.data.orders.map((order) => (
                <li key={order.id} data-payment-method={order.paymentMethod} className="cash-order-card flex min-w-0 flex-wrap items-start justify-between gap-3 p-3">
                  <div className="min-w-0 space-y-1 break-words text-sm">
                    <p className="font-mono font-semibold text-primary">{order.code}</p>
                    <p>{order.customer_name}</p>
                    <p className="text-muted-foreground">{order.recipient_name ?? "Chưa xác định TNV"}{order.team_name && ` · ${order.team_name}`}</p>
                    {order.handed_over_by && <p className="text-xs text-muted-foreground">Người giao {order.handed_over_by}</p>}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <StatusBadge label={order.moved_to_batch_id ? "Đã chuyển đợt" : order.unavailable && order.status !== "HANDED_OVER" ? "Không còn xử lý" : legacyStatus[order.status]} status={order.status === "HANDED_OVER" ? "DELIVERED" : "PENDING"} />
                    <StatusBadge status={order.payment_status} kind="payment" />
                    <CashOrderBadge method={order.paymentMethod} />
                  </div>
                  <div className="w-full space-y-3">
                    <OrderPaymentQr compact code={order.code} method={order.paymentMethod} paymentStatus={order.payment_status} />
                    <Button type="button" variant="secondary" onClick={() => setMethodCode(current => current === order.code ? null : order.code)} aria-expanded={methodCode === order.code}>Phương thức</Button>
                  </div>
                  {!!order.items.length && (
                    <details className="w-full min-w-0 rounded-lg bg-muted/50 px-3">
                      <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">Món trong đơn</summary>
                      <OrderItems compact className="pb-2" items={order.items.map((item) => ({ title: item.name, sku: item.sku, quantity: item.quantity }))} />
                    </details>
                  )}
                  {methodCode === order.code && <div className="w-full"><OrderPaymentMethodControl code={order.code} method={order.paymentMethod} paymentStatus={order.payment_status} /></div>}
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
