"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Check, ChevronDown, ClipboardList, Loader2, PackageCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  useUpdateWarehouseBatch, useWarehouseBatch, useWarehouseBatches,
  type WarehouseBatch, type WarehouseBatchOrder, type WarehouseHandoverStatus,
} from "@/src/lib/hooks/useAdminWarehouse";
import { getErrorMessage } from "./admin-order-display";
import { WarehouseOrderPicker, WarehousePagination } from "./admin-warehouse-picker";

const dateTime = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});

const stockStatusLabel: Record<WarehouseHandoverStatus, { label: string; style: string }> = {
  WAITING: { label: "Chờ giao TNV", style: "bg-muted text-muted-foreground" },
  NEEDS_STOCK: { label: "Chờ bổ sung", style: "bg-amber-100 text-amber-900" },
  HANDED_OVER: { label: "Đã giao TNV", style: "bg-emerald-100 text-emerald-800" },
};

type RecipientGroup = {
  recipientId: string | null;
  name: string | null;
  team: string | null;
  rows: WarehouseBatchOrder[];
};

function getRecipientGroups(orders: WarehouseBatchOrder[]) {
  const groups = new Map<string, RecipientGroup>();

  for (const order of orders) {
    const key = JSON.stringify([order.recipient_id, order.recipient_name, order.team_name]);
    const group = groups.get(key);
    if (group) group.rows.push(order);
    else groups.set(key, {
      recipientId: order.recipient_id,
      name: order.recipient_name,
      team: order.team_name,
      rows: [order],
    });
  }

  return groups;
}

function WarehousePickList({ batch }: { batch: WarehouseBatch }) {
  const remaining = new Map<string, number>();
  for (const order of batch.orders) {
    if (order.status === "HANDED_OVER" || order.unavailable) continue;
    for (const item of order.items) {
      remaining.set(item.key, (remaining.get(item.key) ?? 0) + item.quantity);
    }
  }

  return (
    <section aria-labelledby="warehouse-pick-list" className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <h3 id="warehouse-pick-list" className="mb-3 flex items-center gap-2 font-semibold">
        <ClipboardList aria-hidden="true" className="size-5 text-primary" />
        Số lượng cần soạn
      </h3>
      {batch.pick_list.length ? (
        <div className="overflow-x-auto">
          <table
            aria-labelledby="warehouse-pick-list"
            className="data-table table-fixed [&_td]:px-2.5 [&_td]:py-2.5 [&_th]:px-2 [&_th]:py-2.5 sm:[&_td]:px-4 sm:[&_th]:px-4"
          >
            <colgroup>
              <col />
              <col className="w-16 sm:w-24" />
              <col className="w-20 sm:w-28" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Món / SKU</th>
                <th scope="col">Tổng</th>
                <th scope="col">Còn soạn</th>
              </tr>
            </thead>
            <tbody>
              {batch.pick_list.map((item) => (
                <tr key={item.key}>
                  <td>
                    <p className="break-words font-medium">{item.name}</p>
                    {item.sku && <p className="break-all text-xs text-muted-foreground">{item.sku}</p>}
                  </td>
                  <td className="text-right tabular-nums text-muted-foreground">
                    {item.quantity.toLocaleString("vi-VN")}
                  </td>
                  <td className="text-right font-semibold tabular-nums">
                    {(remaining.get(item.key) ?? 0).toLocaleString("vi-VN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="text-sm text-muted-foreground">Đợt này chưa có dữ liệu món.</p>}
    </section>
  );
}

type PendingHandover = { rows: WarehouseBatchOrder[]; recipient: string | null };

export function AdminWarehouse() {
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [handover, setHandover] = useState<PendingHandover | null>(null);
  const [recipientName, setRecipientName] = useState("");
  const [actionError, setActionError] = useState("");
  const handoverTrigger = useRef<HTMLButtonElement | null>(null);
  const detailHeading = useRef<HTMLHeadingElement | null>(null);
  const batches = useWarehouseBatches(page);
  const batchQuery = useWarehouseBatch(selectedBatchId);
  const update = useUpdateWarehouseBatch();
  const batch = batchQuery.data;

  function selectBatch(id: string | null) {
    setActionError("");
    setSelectedBatchId(id);
  }

  function openHandover(rows: WarehouseBatchOrder[], recipient: string | null, trigger: HTMLButtonElement) {
    handoverTrigger.current = trigger;
    setActionError("");
    setRecipientName("");
    setHandover({ rows, recipient });
  }

  async function updateOrders(rowIds: string[], status: WarehouseHandoverStatus, typedName?: string) {
    if (!selectedBatchId || update.isPending) return;
    setActionError("");

    try {
      await update.mutateAsync({
        batchId: selectedBatchId, rowIds, status,
        ...(typedName ? { recipientName: typedName } : {}),
      });
      setHandover(null);
    } catch (cause) {
      setActionError(getErrorMessage(cause));
    }
  }

  function confirmHandover(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!handover || (!handover.recipient && !recipientName.trim())) return;
    void updateOrders(
      handover.rows.map((row) => row.id),
      "HANDED_OVER",
      handover.recipient ? undefined : recipientName.trim(),
    );
  }

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <PageHeader
        title="Gom đơn & bàn giao kho"
        description="Chốt đợt, soạn hàng theo món và cập nhật đơn đã giao cho TNV."
        actions={
          <WarehouseOrderPicker disabled={update.isPending} onCreated={(id) => {
            setPage(1);
            selectBatch(id);
          }} />
        }
      />

      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(14rem,19rem)_minmax(0,1fr)]">
        <section
          aria-labelledby="warehouse-batch-list"
          className={`min-w-0 space-y-3 rounded-2xl border border-border bg-card p-4 ${selectedBatchId ? "hidden lg:block" : ""}`}
        >
          <h2 id="warehouse-batch-list" className="font-semibold">Các đợt đã chốt</h2>
          {batches.isPending && <p role="status" className="text-sm text-muted-foreground">Đang tải các đợt…</p>}
          {batches.isError && (
            <div className="space-y-2">
              <p role="alert" className="text-sm text-destructive">Không tải được các đợt.</p>
              <Button size="sm" variant="outline" onClick={() => void batches.refetch()}>Thử lại</Button>
            </div>
          )}
          {batches.data?.data.length === 0 && <p className="py-3 text-sm text-muted-foreground">Chưa có đợt gom đơn.</p>}
          {!!batches.data?.data.length && (
            <ul className="space-y-2">
              {batches.data.data.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    disabled={update.isPending}
                    aria-pressed={selectedBatchId === item.id}
                    onClick={() => selectBatch(item.id)}
                    className="w-full min-w-0 rounded-xl border border-border p-3 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-primary aria-pressed:border-primary/30 aria-pressed:bg-secondary/70"
                  >
                    <p className="break-words text-sm font-semibold">{item.name}</p>
                    <p className="mt-1 break-words text-xs text-muted-foreground">
                      {dateTime.format(new Date(item.created_at))}
                    </p>
                    <p className="mt-1 text-xs font-medium tabular-nums text-muted-foreground">
                      Đã giao {item.handed_over}/{item.total_orders}
                      {item.needs_stock > 0 && ` · Chờ bổ sung ${item.needs_stock}`}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {batches.data && (
            <WarehousePagination
              page={page}
              pages={Math.max(1, Math.ceil(batches.data.total / batches.data.limit))}
              disabled={update.isPending}
              onPage={setPage}
            />
          )}
        </section>

        {!selectedBatchId && (
          <p className="hidden rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground lg:block">
            Chọn một đợt để xem danh sách soạn hàng.
          </p>
        )}
        {selectedBatchId && (
          <section aria-label="Chi tiết đợt" className="min-w-0 space-y-4">
            <Button variant="ghost" size="sm" className="-ml-2 lg:hidden" onClick={() => selectBatch(null)} disabled={update.isPending}>
              <ArrowLeft aria-hidden="true" />Danh sách đợt
            </Button>
            {batchQuery.isPending && <p role="status" className="text-sm text-muted-foreground">Đang tải chi tiết đợt…</p>}
            {batchQuery.isError && (
              <div className="rounded-2xl border border-border bg-card p-4">
                <p role="alert" className="mb-2 text-sm text-destructive">Không tải được chi tiết đợt.</p>
                <Button size="sm" variant="outline" onClick={() => void batchQuery.refetch()}>Thử lại</Button>
              </div>
            )}
            {batch && (
              <>
                <section className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                    <h2 ref={detailHeading} tabIndex={-1} className="min-w-0 break-words text-xl font-bold">{batch.name}</h2>
                    <time dateTime={batch.created_at} className="text-sm text-muted-foreground">{dateTime.format(new Date(batch.created_at))}</time>
                  </div>
                  <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium tabular-nums">
                    <span className="text-emerald-700">Đã giao TNV {batch.handed_over}/{batch.total_orders} đơn</span>
                    {batch.needs_stock > 0 && <span className="text-amber-800">Chờ bổ sung {batch.needs_stock}</span>}
                  </p>
                  <div
                    role="progressbar"
                    aria-label="Tiến độ bàn giao kho"
                    aria-valuetext={`Đã giao ${batch.handed_over} trên ${batch.total_orders} đơn`}
                    aria-valuemin={0}
                    aria-valuemax={batch.total_orders}
                    aria-valuenow={batch.handed_over}
                    className="h-1.5 overflow-hidden rounded-full bg-muted"
                  >
                    <div className="h-full rounded-full bg-emerald-600" style={{ width: `${100 * batch.handed_over / Math.max(1, batch.total_orders)}%` }} />
                  </div>
                </section>

                <WarehousePickList batch={batch} />

                {!handover && actionError && (
                  <p role="alert" className="break-words rounded-xl border border-destructive/30 bg-card px-4 py-3 text-sm text-destructive">
                    {actionError}
                  </p>
                )}
                <section aria-labelledby="warehouse-handover-list" className="min-w-0 space-y-3">
                  <h3 id="warehouse-handover-list" className="flex items-center gap-2 px-1 font-semibold">
                    <PackageCheck aria-hidden="true" className="size-5 text-primary" />
                    Bàn giao theo TNV
                  </h3>
                  {[...getRecipientGroups(batch.orders)].map(([key, group]) => {
                    const waiting = group.rows.filter((row) => row.status === "WAITING" && !row.unavailable);

                    return (
                      <section key={key} aria-label={group.name ?? "Chưa xác định TNV"} className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card">
                        <header className="flex min-w-0 flex-wrap items-center justify-between gap-3 bg-muted/40 p-4">
                          <div className="min-w-0">
                            <h4 className="break-words font-semibold">{group.name ?? "Chưa xác định TNV"}</h4>
                            <p className="mt-0.5 break-words text-sm text-muted-foreground">
                              {group.team && `${group.team} · `}{group.rows.length.toLocaleString("vi-VN")} đơn
                            </p>
                          </div>
                          {group.recipientId && group.name && waiting.length > 0 && (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={update.isPending}
                              onClick={(event) => openHandover(waiting, group.name, event.currentTarget)}
                            >
                              <Check aria-hidden="true" />Giao cả nhóm
                            </Button>
                          )}
                        </header>
                        <ul className="divide-y divide-border border-t border-border">
                          {group.rows.map((row) => (
                            <li key={row.id} className="flex min-w-0 flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                              <div className="min-w-0 space-y-2">
                                <div className="min-w-0">
                                  <p className="break-words text-sm font-semibold">{row.code} · {row.customer_name}</p>
                                  {row.handed_over_at && (
                                    <p className="mt-1 break-words text-xs text-muted-foreground">
                                      {dateTime.format(new Date(row.handed_over_at))}
                                      {row.handed_over_by && ` · Giao bởi ${row.handed_over_by}`}
                                    </p>
                                  )}
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${stockStatusLabel[row.status].style}`}>
                                    {stockStatusLabel[row.status].label}
                                  </span>
                                  <StatusBadge status={row.payment_status} kind="payment" />
                                  {row.unavailable && <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">Chỉ xem</span>}
                                </div>
                                {row.items.length > 0 && (
                                  <details className="group text-sm">
                                    <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-sm py-1 text-primary [&::-webkit-details-marker]:hidden">
                                      <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" />
                                      Xem món trong đơn
                                    </summary>
                                    <ul className="space-y-1 py-1 text-muted-foreground">
                                      {row.items.map((item) => (
                                        <li key={item.key} className="break-words">
                                          {item.quantity.toLocaleString("vi-VN")} × {item.name}{item.sku && ` · ${item.sku}`}
                                        </li>
                                      ))}
                                    </ul>
                                  </details>
                                )}
                              </div>
                              {!row.unavailable && row.status !== "HANDED_OVER" && (
                                <div className="flex shrink-0 flex-wrap gap-2">
                                  {row.status === "NEEDS_STOCK" ? (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      aria-label={`Đã bổ sung ${row.code}`}
                                      disabled={update.isPending}
                                      onClick={() => void updateOrders([row.id], "WAITING")}
                                    >
                                      Đã bổ sung
                                    </Button>
                                  ) : (
                                    <>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        aria-label={`Chờ bổ sung ${row.code}`}
                                        disabled={update.isPending}
                                        onClick={() => void updateOrders([row.id], "NEEDS_STOCK")}
                                      >
                                        Chờ bổ sung
                                      </Button>
                                      <Button
                                        size="sm"
                                        aria-label={`Xác nhận đã giao ${row.code}`}
                                        disabled={update.isPending}
                                        onClick={(event) => openHandover([row], row.recipient_name, event.currentTarget)}
                                      >
                                        <Check aria-hidden="true" />Đã giao
                                      </Button>
                                    </>
                                  )}
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>
                      </section>
                    );
                  })}
                </section>
              </>
            )}
          </section>
        )}
      </div>

      <Dialog open={handover !== null} onOpenChange={(open) => {
        if (!open && !update.isPending) {
          setHandover(null);
          setActionError("");
        }
      }}>
        <DialogContent showCloseButton={!update.isPending} onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (handoverTrigger.current?.isConnected) handoverTrigger.current.focus();
          else detailHeading.current?.focus();
        }}>
          <DialogHeader>
            <DialogTitle>Xác nhận bàn giao kho</DialogTitle>
            <DialogDescription className="break-words">
              {handover && (
                <>
                  Bàn giao đủ hàng của {handover.rows.length === 1 ? `đơn ${handover.rows[0].code}` : `${handover.rows.length} đơn`}
                  {handover.recipient && ` cho ${handover.recipient}`}.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={confirmHandover} className="min-w-0 space-y-4">
            {handover && !handover.recipient && (
              <label className="grid gap-1.5 text-sm font-medium">
                Tên TNV nhận hàng
                <Input
                  required
                  maxLength={120}
                  value={recipientName}
                  onChange={(event) => setRecipientName(event.target.value)}
                  disabled={update.isPending}
                />
              </label>
            )}
            {actionError && <p role="alert" className="break-words text-sm text-destructive">{actionError}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={update.isPending} onClick={() => {
                setHandover(null);
                setActionError("");
              }}>
                Hủy
              </Button>
              <Button type="submit" disabled={update.isPending || (!handover?.recipient && !recipientName.trim())}>
                {update.isPending && <Loader2 aria-hidden="true" className="animate-spin" />}
                Xác nhận đã giao
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
