"use client";

import { useState, type FormEvent } from "react";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader,
  DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { useCreateWarehouseBatch, useWarehouseCandidates } from "@/src/lib/hooks/useAdminWarehouse";
import { getErrorMessage } from "./admin-order-display";

const maxBatchOrders = 200;

export function WarehousePagination({
  page, pages, disabled, onPage,
}: {
  page: number;
  pages: number;
  disabled?: boolean;
  onPage: (page: number) => void;
}) {
  if (pages < 2 && page === 1) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
      <Button type="button" variant="outline" size="sm" disabled={disabled || page <= 1} onClick={() => onPage(page - 1)}>
        Trước
      </Button>
      <span className="text-sm tabular-nums text-muted-foreground">{page}/{pages}</span>
      <Button type="button" variant="outline" size="sm" disabled={disabled || page >= pages} onClick={() => onPage(page + 1)}>
        Sau
      </Button>
    </div>
  );
}

export function WarehouseOrderPicker({ onCreated, disabled }: {
  onCreated: (batchId: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const create = useCreateWarehouseBatch();
  const candidates = useWarehouseCandidates(page, search.trim(), open);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setName("");
      setSearch("");
      setPage(1);
      setSelected([]);
      setError("");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (create.isPending || !name.trim() || !selected.length) return;
    setError("");

    try {
      const batch = await create.mutateAsync({ name: name.trim(), orderIds: selected });
      handleOpenChange(false);
      onCreated(batch.id);
    } catch (cause) {
      setError(getErrorMessage(cause));
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (!create.isPending) handleOpenChange(next);
    }}>
      <DialogTrigger asChild>
        <Button disabled={disabled}><Plus aria-hidden="true" />Chốt đợt</Button>
      </DialogTrigger>
      <DialogContent showCloseButton={!create.isPending} className="flex flex-col gap-4 overflow-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Chốt đợt gom đơn</DialogTitle>
          <DialogDescription>Chọn những đơn cần soạn trong đợt này.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex min-h-0 min-w-0 flex-col gap-3">
          <label className="grid shrink-0 gap-1.5 text-sm font-medium">
            Tên đợt
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={create.isPending}
              placeholder="VD. Đợt sáng 05/12"
              required
              maxLength={120}
            />
          </label>
          <Input
            aria-label="Tìm đơn để gom"
            type="search"
            placeholder="Tìm mã đơn, tên khách, TNV"
            value={search}
            maxLength={120}
            disabled={create.isPending}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
          <div aria-label="Đơn có thể gom" className="min-h-0 overflow-y-auto overscroll-contain rounded-xl border border-border">
            {candidates.isPending && <p role="status" className="px-3 py-5 text-sm text-muted-foreground">Đang tải đơn…</p>}
            {candidates.isError && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-3">
                <p role="alert" className="text-sm text-destructive">Không tải được danh sách đơn.</p>
                <Button type="button" variant="outline" size="sm" onClick={() => void candidates.refetch()}>Thử lại</Button>
              </div>
            )}
            {candidates.data && (
              <>
                {candidates.data.data.length === 0 && (
                  <p className="px-3 py-5 text-sm text-muted-foreground">Không có đơn nào phù hợp.</p>
                )}
                <ul className="divide-y divide-border">
                  {candidates.data.data.map((order) => {
                    const checked = selected.includes(order.id);
                    return (
                      <li key={order.id}>
                        <label className="flex min-w-0 cursor-pointer items-start gap-3 px-3 py-3 hover:bg-muted/60">
                          <input
                            type="checkbox"
                            aria-label={`Chọn đơn ${order.code}`}
                            checked={checked}
                            disabled={create.isPending || (!checked && selected.length >= maxBatchOrders)}
                            onChange={() => setSelected((previous) =>
                              checked ? previous.filter((id) => id !== order.id) : [...previous, order.id],
                            )}
                            className="mt-0.5 size-5 shrink-0 accent-primary"
                          />
                          <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-3 gap-y-1">
                            <div className="min-w-0 space-y-0.5">
                              <p className="break-words text-sm font-semibold">{order.code} · {order.customer_name}</p>
                              <p className="break-words text-sm text-muted-foreground">
                                {order.recipient_name || "Chưa xác định TNV"}
                                {order.team_name && ` · ${order.team_name}`}
                              </p>
                            </div>
                            <StatusBadge status={order.payment_status} kind="payment" className="shrink-0" />
                          </div>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>
          {candidates.data && (
            <WarehousePagination
              page={page}
              pages={Math.max(1, Math.ceil(candidates.data.total / candidates.data.limit))}
              disabled={create.isPending}
              onPage={setPage}
            />
          )}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 text-sm text-muted-foreground">
            <span role="status">
              Đã chọn {selected.length.toLocaleString("vi-VN")} đơn
              {selected.length >= maxBatchOrders && " · Đã đạt giới hạn của đợt"}
            </span>
            {selected.length > 0 && (
              <Button type="button" variant="link" size="sm" className="px-0" disabled={create.isPending} onClick={() => setSelected([])}>
                Bỏ chọn tất cả
              </Button>
            )}
          </div>
          {error && <p role="alert" className="shrink-0 break-words text-sm text-destructive">{error}</p>}
          <DialogFooter className="shrink-0">
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={create.isPending}>Hủy</Button>
            <Button type="submit" disabled={create.isPending || !name.trim() || !selected.length}>
              {create.isPending && <Loader2 aria-hidden="true" className="animate-spin" />}
              Chốt đợt
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
