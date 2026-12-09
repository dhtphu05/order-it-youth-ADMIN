"use client";

import { useRef, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { PackageCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { warehouseRequest } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { getErrorMessage } from "./admin-order-display";
import { warehouseQuantity } from "./admin-warehouse-detail";

export type SupplyPlan = {
  id: string;
  name: string;
  cutoff: string;
  closed: boolean;
  createdAt: string;
  lines: { variantId: string; name: string; sku: string; ordered: number; received: number; accepted: number }[];
};
type ReceiveInput = { items: { variantId: string; quantity: number }[]; close?: boolean };
type ReceiveAttempt = { signature: string; id: string };
const dateTime = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" });

function ReceiveSupplyDialog({ plan, path, attempt, onClose, onReceived, restoreFocus }: {
  plan: SupplyPlan;
  path: string;
  attempt: { current: ReceiveAttempt | undefined };
  onClose: () => void;
  onReceived: () => void;
  restoreFocus: () => void;
}) {
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [close, setClose] = useState(false);
  const lines = plan.lines.filter(line => line.ordered > line.received);
  const entries = lines.map(line => ({ variantId: line.variantId, quantity: Number(quantities[line.variantId] ?? ""), remaining: line.ordered - line.received }));
  const invalid = entries.some(item => !Number.isSafeInteger(item.quantity) || item.quantity < 0 || item.quantity > item.remaining);
  const items = entries.filter(item => item.quantity > 0).map(({ variantId, quantity }) => ({ variantId, quantity }));
  const mutation = useMutation({
    mutationFn: (input: ReceiveInput) => {
      const signature = JSON.stringify({ path, input });
      if (attempt.current?.signature !== signature) attempt.current = { signature, id: crypto.randomUUID() };
      return warehouseRequest<{ ok: true }>({ url: path, method: "POST", data: { ...input, requestId: attempt.current.id } });
    },
    onSuccess: (_, input) => {
      attempt.current = undefined;
      onClose();
      onReceived();
      toast.success(input.close && input.items.length ? "Đã ghi nhận hàng thực nhập và đóng phiếu."
        : input.close ? "Đã đóng phần còn thiếu của phiếu." : "Đã ghi nhận hàng thực nhập.");
    },
    onError: error => { if (isAxiosError(error) && error.response?.status === 409) onReceived(); },
  });
  const canReceive = !plan.closed && !invalid && (items.length > 0 || close) && !mutation.isPending;
  const confirmation = close && items.length ? "Xác nhận nhập và đóng phiếu"
    : close ? "Xác nhận đóng phiếu" : "Xác nhận nhập hàng";

  function confirm(event: FormEvent) {
    event.preventDefault();
    if (canReceive) mutation.mutate({ items, ...(close ? { close: true } : {}) });
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !mutation.isPending) onClose(); }}>
      <DialogContent showCloseButton={!mutation.isPending} onCloseAutoFocus={event => {
        event.preventDefault();
        restoreFocus();
      }}>
        <DialogHeader>
          <DialogTitle>Ghi nhận hàng thực nhập</DialogTitle>
          <DialogDescription>{plan.name} · Nhập số món thực nhận trong lần này.</DialogDescription>
        </DialogHeader>
        <form className="min-w-0 space-y-4" onSubmit={confirm}>
          <ul className="divide-y divide-border rounded-xl border border-border">
            {lines.map(({ variantId, name, sku, ordered, received }) => (
              <li key={variantId} className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-3 p-3">
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold">{name}</p>
                  <p className="break-words text-xs text-muted-foreground">{sku} · Chờ nhập {warehouseQuantity(ordered - received)}</p>
                </div>
                <Input type="number" inputMode="numeric" min={0} max={ordered - received} step={1}
                  aria-label={`Số thực nhập ${name}`} placeholder="0" className="min-h-11 text-right tabular-nums"
                  disabled={mutation.isPending} value={quantities[variantId] ?? ""}
                  onChange={event => setQuantities(previous => ({ ...previous, [variantId]: event.target.value }))} />
              </li>
            ))}
          </ul>
          {invalid && <p role="alert" className="text-sm text-destructive">Nhập số nguyên từ 0 đến số món còn chờ nhập.</p>}
          <label className="flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium">
            <input type="checkbox" className="size-4 accent-primary" checked={close} disabled={mutation.isPending} onChange={event => setClose(event.target.checked)} />
            Đóng phần còn thiếu
          </label>
          {close && <p className="text-sm text-muted-foreground">Số chưa nhận sẽ thôi tính vào hàng chờ về khi tính nhu cầu lần sau.</p>}
          {mutation.error && <p role="alert" className="text-sm text-destructive">{getErrorMessage(mutation.error)}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>Hủy</Button>
            <Button type="submit" disabled={!canReceive}>
              {mutation.isPending ? "Đang lưu…" : confirmation}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function SupplyPlanList({ plans, receivePath, onReceived }: {
  plans: SupplyPlan[];
  receivePath: (id: string) => string;
  onReceived: () => void;
}) {
  const [planId, setPlanId] = useState<string>();
  const receiptAttempt = useRef<ReceiveAttempt | undefined>(undefined);
  const receiptTrigger = useRef<HTMLButtonElement>(null);
  const plansHeading = useRef<HTMLHeadingElement>(null);
  const selected = plans.find(plan => plan.id === planId);
  return (
    <section aria-labelledby="supply-plan-list" className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <h2 id="supply-plan-list" ref={plansHeading} tabIndex={-1} className="text-base font-bold">Phiếu lấy hàng</h2>
      {plans.length === 0 ? <p className="text-sm text-muted-foreground">Đội này chưa có phiếu lấy hàng theo mốc giờ.</p> : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {plans.map(plan => {
            const ordered = plan.lines.reduce((sum, line) => sum + line.ordered, 0);
            const received = plan.lines.reduce((sum, line) => sum + line.received, 0);
            const accepted = plan.lines.reduce((sum, line) => sum + line.accepted, 0);
            const canReceive = !plan.closed && received < ordered;
            return (
              <li key={plan.id} className="min-w-0 p-3 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words font-semibold">{plan.name}</p>
                    <p className="text-xs text-muted-foreground">Mốc chốt {dateTime.format(new Date(plan.cutoff))}</p>
                  </div>
                  {canReceive && <Button type="button" variant="outline" className="min-h-11" aria-label={`Ghi nhận nhập ${plan.name}`} onClick={event => { receiptTrigger.current = event.currentTarget; setPlanId(plan.id); }}>
                    <PackageCheck aria-hidden="true" className="size-4" /> Ghi nhận nhập
                  </Button>}
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  Đã nhập <strong className="text-foreground">{warehouseQuantity(received)}/{warehouseQuantity(ordered)}</strong> · Đội đã nhận <strong className="text-foreground">{warehouseQuantity(accepted)}</strong>
                  {plan.closed && received < ordered && ` · Đóng thiếu ${warehouseQuantity(ordered - received)} món`}
                </p>
                <details className="mt-2 text-sm">
                  <summary className="min-h-11 cursor-pointer py-2.5 font-medium">Xem từng món trong phiếu</summary>
                  <ul className="divide-y divide-border border-t border-border">
                    {plan.lines.map(line => (
                      <li key={line.variantId} className="flex flex-wrap justify-between gap-2 py-2">
                        <span className="break-words font-medium">{line.name}</span>
                        <span className="text-xs text-muted-foreground">
                          Nhập {warehouseQuantity(line.received)}/{warehouseQuantity(line.ordered)} · Đội nhận {warehouseQuantity(line.accepted)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            );
          })}
        </ul>
      )}
      {selected && <ReceiveSupplyDialog key={selected.id} plan={selected} path={receivePath(selected.id)} attempt={receiptAttempt}
        onClose={() => setPlanId(undefined)} onReceived={onReceived}
        restoreFocus={() => (receiptTrigger.current?.isConnected ? receiptTrigger.current : plansHeading.current)?.focus()} />}
    </section>
  );
}
