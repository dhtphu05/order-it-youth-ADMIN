"use client";

import { isAxiosError } from "axios";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { OrderItems } from "@/components/orders/order-items";
import { CashOrderBadge } from "@/components/orders/cash-order-badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { WarehouseOrder, WarehouseTeamAccess } from "@/src/lib/hooks/useWarehouseTeamFlow";

export const warehousePanel = "min-w-0 rounded-2xl border border-border bg-card";
export const warehouseField = "min-h-11 min-w-0 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring";
export const warehouseTable = "w-full table-fixed border-collapse text-sm [&_td]:border-b [&_td]:border-r [&_td]:border-border [&_td]:px-3 [&_td]:py-3 [&_th]:border-b [&_th]:border-r [&_th]:border-border [&_th]:bg-muted/70 [&_th]:px-3 [&_th]:py-2 [&_th]:font-semibold [&_th]:text-muted-foreground [&_tr>*:last-child]:border-r-0 [&_tbody_tr:last-child_td]:border-b-0";

const phaseLabels: Record<WarehouseOrder["phase"], [string, string]> = {
    NOT_BATCHED: ["Chưa gom đợt", "bg-slate-100 text-slate-700"],
    AT_CENTRAL: ["Chờ kho tổng giao", "bg-slate-100 text-slate-700"],
    NEEDS_STOCK: ["Chờ bổ sung", "bg-amber-100 text-amber-900"],
    AT_LEADER: ["Trưởng nhóm đang giữ", "bg-primary/10 text-primary"],
    AT_VOLUNTEER: ["TNV đang giữ", "bg-sky-100 text-sky-900"],
    DELIVERED: ["Đã giao khách", "bg-emerald-100 text-emerald-900"],
    CANCELLED: ["Đã hủy", "bg-rose-100 text-rose-900"],
};

const paymentLabels: Record<string, [string, string]> = {
    SUCCESS: ["Đã thanh toán", "bg-emerald-100 text-emerald-900"],
    PENDING: ["Chờ thanh toán", "bg-amber-100 text-amber-900"],
    FAILED: ["Thanh toán lỗi", "bg-rose-100 text-rose-900"],
    REFUNDED: ["Đã hoàn tiền", "bg-slate-100 text-slate-700"],
};

function WarehouseBadge({ label }: { label: [string, string] }) {
    return <span className={cn("inline-flex max-w-full items-center rounded-md px-2 py-1 text-xs font-semibold leading-tight", label[1])}>{label[0]}</span>;
}

export function WarehousePhase({ phase }: { phase: WarehouseOrder["phase"] }) {
    return <WarehouseBadge label={phaseLabels[phase]} />;
}

export function WarehousePayment({ order }: { order: Pick<WarehouseOrder, "paymentStatus" | "paymentSource" | "paymentMethod"> }) {
    return (
        <div className="flex flex-wrap items-center gap-1.5">
            <WarehouseBadge label={paymentLabels[order.paymentStatus] ?? paymentLabels.PENDING} />
            <CashOrderBadge method={order.paymentMethod} />
            {order.paymentSource === "VOLUNTEER_CONFIRMATION" && <span className="text-xs text-muted-foreground">TNV xác nhận</span>}
        </div>
    );
}

export function WarehouseHeading({ title, description, icon, children }: {
    title: string;
    description: string;
    icon: ReactNode;
    children?: ReactNode;
}) {
    return (
        <header className="flex min-w-0 flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary [&_svg]:size-5" aria-hidden="true">{icon}</span>
                <div className="min-w-0">
                    <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{title}</h1>
                    <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
                </div>
            </div>
            {children}
        </header>
    );
}

export function WarehouseTeamPicker({ teams, value, onChange }: {
    teams: WarehouseTeamAccess[];
    value: string;
    onChange: (teamId: string) => void;
}) {
    if (teams.length === 1) {
        return <p className="min-w-0 break-words text-sm font-semibold text-muted-foreground">{teams[0].name}</p>;
    }

    return (
        <label className="grid min-w-0 gap-1 text-sm font-medium sm:max-w-56">
            Đội bán hàng
            <select className={warehouseField} value={value} onChange={event => onChange(event.target.value)}>
                {teams.map(team => <option value={team.id} key={team.id}>{team.name}</option>)}
            </select>
        </label>
    );
}

export function WarehouseSearch({ value, onChange, placeholder = "Tìm mã đơn hoặc tên khách" }: {
    value: string;
    onChange: (query: string) => void;
    placeholder?: string;
}) {
    return (
        <label className="relative block min-w-0">
            <span className="sr-only">Tìm mã đơn hoặc tên khách</span>
            <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground" aria-hidden="true" />
            <input
                type="search"
                className={cn(warehouseField, "pl-9")}
                placeholder={placeholder}
                value={value}
                maxLength={120}
                onChange={event => onChange(event.target.value)}
            />
        </label>
    );
}

export function WarehouseMessage({ children, busy, onRetry }: { children: ReactNode; busy?: boolean; onRetry?: () => void }) {
    return (
        <div
            className={cn(warehousePanel, "space-y-2 border-dashed px-4 py-7 text-center text-sm text-muted-foreground")}
            role={onRetry ? "alert" : "status"}
            aria-busy={busy}
        >
            <p>{children}</p>
            {onRetry && <Button variant="outline" size="sm" className="min-h-11" onClick={onRetry}>Thử lại</Button>}
        </div>
    );
}

export function WarehousePager({ page, total, limit, onChange, numbered, busy }: {
    page: number;
    total: number;
    limit: number;
    onChange: (page: number) => void;
    numbered?: boolean;
    busy?: boolean;
}) {
    const pages = Math.max(1, Math.ceil(total / limit));
    if (pages === 1 && page === 1) return null;

    if (numbered) {
        const first = Math.max(1, Math.min(page - 1, pages - 3));
        const visiblePages = Array.from({ length: Math.min(4, pages) }, (_, index) => first + index);

        return (
            <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-center gap-1 sm:gap-2">
                <span className="sr-only" aria-live="polite">Trang {page}/{pages}</span>
                <Button type="button" variant="outline" size="icon" aria-label="Trang trước" disabled={busy || page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft aria-hidden="true" /></Button>
                {visiblePages.map(number => (
                    <Button
                        key={number}
                        type="button"
                        size="icon"
                        variant={page === number ? "secondary" : "outline"}
                        aria-label={`Trang ${number}`}
                        aria-current={page === number ? "page" : undefined}
                        disabled={busy}
                        onClick={() => onChange(number)}
                    >
                        {number}
                    </Button>
                ))}
                <Button type="button" variant="outline" size="icon" aria-label="Trang sau" disabled={busy || page >= pages} onClick={() => onChange(page + 1)}><ChevronRight aria-hidden="true" /></Button>
            </nav>
        );
    }

    return (
        <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <span className="text-sm text-muted-foreground">Trang {page}/{pages}</span>
            <div className="flex gap-2">
                <Button variant="outline" aria-label="Trang trước" className="size-11" disabled={busy || page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft aria-hidden="true" /></Button>
                <Button variant="outline" aria-label="Trang sau" className="size-11" disabled={busy || page >= pages} onClick={() => onChange(page + 1)}><ChevronRight aria-hidden="true" /></Button>
            </div>
        </nav>
    );
}

export function useWarehouseTrigger() {
    const returnFocus = useRef<HTMLElement | null>(null);
    const remember = () => {
        if (document.activeElement instanceof HTMLElement) returnFocus.current = document.activeElement;
    };
    return { returnFocus, remember };
}

export function WarehouseDialog({ title, description, onClose, busy, widescreen, confirmation, returnFocus, children }: {
    title: string;
    description: string;
    onClose: () => void;
    busy?: boolean;
    widescreen?: boolean;
    confirmation?: boolean;
    returnFocus?: RefObject<HTMLElement | null>;
    children: ReactNode;
}) {
    return (
        <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
            <DialogContent
                className={cn(
                    "left-0 top-0 flex h-dvh max-h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col rounded-none pt-7 sm:left-1/2 sm:top-1/2 sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100%-2rem)] sm:max-w-xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl",
                    widescreen && "sm:max-w-4xl",
                    confirmation && "max-sm:bottom-0 max-sm:top-auto max-sm:h-auto max-sm:max-h-[calc(100dvh-1rem)] max-sm:rounded-t-3xl max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))]",
                )}
                onCloseAutoFocus={event => {
                    if (!returnFocus?.current?.isConnected) return;
                    event.preventDefault();
                    returnFocus.current.focus();
                }}
                onEscapeKeyDown={event => { if (busy) event.preventDefault(); }}
                onInteractOutside={event => { if (busy) event.preventDefault(); }}
                showCloseButton={!busy}
            >
                <DialogHeader>
                    <DialogTitle className="break-words text-xl leading-tight">{title}</DialogTitle>
                    <DialogDescription className="break-words">{description}</DialogDescription>
                </DialogHeader>
                {children}
            </DialogContent>
        </Dialog>
    );
}

export function WarehouseItemList({ items }: { items: WarehouseOrder["items"] }) {
    if (!items.length) return <p className="text-sm text-muted-foreground">Đơn chưa có chi tiết món.</p>;

    return (
        <OrderItems compact items={items.map(item => ({
            title: item.name,
            variant_id: item.variantId,
            sku: item.sku,
            quantity: item.quantity,
        }))} />
    );
}

export function warehouseErrorMessage(error: unknown) {
    if (isAxiosError<{ message?: string | string[] }>(error)) {
        const message = error.response?.data?.message;
        if (typeof message === "string" && message) return message;
        if (Array.isArray(message) && message.length) return message.join(". ");
    }
    return "Chưa lưu được thay đổi. Vui lòng thử lại.";
}

export function useCheckWarehousePage(page: number, total: number | undefined, limit: number, setPage: (page: number) => void) {
    useEffect(() => {
        if (total === undefined) return;
        const last = Math.max(1, Math.ceil(total / limit));
        if (page > last) setPage(last);
    }, [page, total, limit, setPage]);
}
