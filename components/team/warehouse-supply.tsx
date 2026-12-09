"use client";

import { ClipboardCheck, PackageCheck, PackagePlus } from "lucide-react";
import { useRef, useState, type FormEvent, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";
import { useTeamWarehouseQuery, useWarehouseTeamAction } from "./warehouse-data";
import type { WarehouseMember } from "./warehouse-lead-actions";
import {
    WarehouseDialog, WarehouseMessage, useWarehouseTrigger, warehouseErrorMessage, warehouseField, warehousePanel,
} from "./warehouse-shared";

type SupplyItem = { variantId: string; name: string; sku: string | null };
type PlanLine = SupplyItem & { ordered: number; received: number; accepted: number };
type SupplyPlan = { id: string; name: string; cutoff: string; closed: boolean; lines: PlanLine[] };
type SupplyStockLine = SupplyItem & { available: number };
type QuantityLine = SupplyItem & { limit: number };
type SupplyAction =
    | { kind: "accept"; plan: SupplyPlan; lines: QuantityLine[] }
    | { kind: "handover"; lines: QuantityLine[] }
    | { kind: "return" };

const number = new Intl.NumberFormat("vi-VN");
const date = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" });

export function WarehouseSupply({ teamId }: { teamId: string }) {
    const [active, setActive] = useState<SupplyAction | null>(null);
    const trigger = useWarehouseTrigger();
    const attempts = useRef(new Map<string, string>());
    const plans = useTeamWarehouseQuery<{ data: SupplyPlan[] }>("supply/plans", { teamId }, true);
    const stock = useTeamWarehouseQuery<{ data: SupplyStockLine[] }>("supply/stock", { teamId }, true);
    const available = stock.data?.data.filter(item => item.available > 0) ?? [];

    function open(action: SupplyAction, button: HTMLButtonElement) {
        trigger.returnFocus.current = button;
        setActive(action);
    }

    return (
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
            <section aria-labelledby="warehouse-supply-plans" className={warehousePanel}>
                <div className="flex items-center gap-2 border-b border-border px-4 py-3 sm:px-5">
                    <PackagePlus className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <h2 id="warehouse-supply-plans" className="font-semibold">Nhận hàng từ admin</h2>
                </div>
                <div className="p-4 sm:px-5">
                    {plans.isPending && <WarehouseMessage busy>Đang tải phiếu lấy hàng…</WarehouseMessage>}
                    {plans.isError && <WarehouseMessage onRetry={() => void plans.refetch()}>Chưa tải được phiếu lấy hàng.</WarehouseMessage>}
                    {plans.isSuccess && !plans.data.data.length && <p className="text-sm text-muted-foreground">Chưa có phiếu lấy hàng.</p>}
                    {plans.data && (
                        <ul className="divide-y divide-border/75">
                            {plans.data.data.map(plan => {
                                const lines = plan.lines
                                    .filter(line => line.received > line.accepted)
                                    .map(line => ({ ...line, limit: line.received - line.accepted }));
                                const pending = lines.reduce((total, line) => total + line.limit, 0);
                                const waiting = plan.lines.some(line => line.ordered > line.received);
                                return (
                                    <li key={plan.id} className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                                        <div className="min-w-0 flex-1 basis-44">
                                            <p className="break-words text-sm font-semibold">{plan.name}</p>
                                            <p className="mt-0.5 text-xs text-muted-foreground">Mốc {date.format(new Date(plan.cutoff))}</p>
                                            <p className="mt-1 text-xs font-medium text-muted-foreground">
                                                {pending > 0 ? `${number.format(pending)} món chờ nhận` : plan.closed ? "Đã đóng phiếu" : waiting ? "Chờ admin nhập thêm" : "Đã kiểm nhận"}
                                            </p>
                                        </div>
                                        {pending > 0 && (
                                            <Button type="button" variant="outline" size="sm" className="min-h-11" aria-label={`Kiểm nhận ${plan.name}`} onClick={event => open({ kind: "accept", plan, lines }, event.currentTarget)}>
                                                Kiểm nhận
                                            </Button>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            </section>
            <section aria-labelledby="warehouse-supply-stock" className={warehousePanel}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
                    <div className="flex items-center gap-2">
                        <PackageCheck className="size-4 shrink-0 text-primary" aria-hidden="true" />
                        <h2 id="warehouse-supply-stock" className="font-semibold">Hàng có thể chia</h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={event => open({ kind: "return" }, event.currentTarget)}>Thu hồi hàng</Button>
                        {!!available.length && (
                            <Button type="button" size="sm" className="min-h-11" onClick={event => open({
                                kind: "handover",
                                lines: available.map(item => ({ ...item, limit: item.available })),
                            }, event.currentTarget)}>Chia hàng cho TNV</Button>
                        )}
                    </div>
                </div>
                <div className="p-4 sm:px-5">
                    {stock.isPending && <WarehouseMessage busy>Đang tải hàng trong kho đội…</WarehouseMessage>}
                    {stock.isError && <WarehouseMessage onRetry={() => void stock.refetch()}>Chưa tải được hàng trong kho đội.</WarehouseMessage>}
                    {stock.isSuccess && !available.length && <p className="text-sm text-muted-foreground">Chưa có hàng có thể chia. Số thực nhận sẽ hiện ở đây sau khi kiểm nhận.</p>}
                    <ul className="divide-y divide-border/75" aria-label="Số hàng có thể chia theo món">
                        {available.map(item => (
                            <li key={item.variantId} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-2 py-2.5 first:pt-0 last:pb-0">
                                <span className="break-words text-sm font-medium">{item.name}</span>
                                <strong className="text-right text-sm tabular-nums">{number.format(item.available)} món</strong>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>
            {active && <SupplyCountDialog action={active} teamId={teamId} attempts={attempts} returnFocus={trigger.returnFocus} onClose={() => setActive(null)} />}
        </div>
    );
}

const actionCopy = {
    accept: { title: "Kiểm nhận hàng", quantity: "Số thực nhận", available: "Chờ nhận", confirm: "Xác nhận đã nhận", success: "Đã ghi nhận hàng thực nhận" },
    handover: { title: "Chia hàng cho TNV", quantity: "Số thực giao", available: "Có thể chia", confirm: "Xác nhận bàn giao", success: "Đã ghi nhận bàn giao" },
    return: { title: "Thu hồi hàng dùng được", quantity: "Số thực thu hồi", available: "Có thể thu hồi", confirm: "Xác nhận thu hồi", success: "Đã ghi nhận hàng thu hồi" },
} as const;

function SupplyCountDialog({ action, teamId, attempts, returnFocus, onClose }: {
    action: SupplyAction;
    teamId: string;
    attempts: RefObject<Map<string, string>>;
    returnFocus: ReturnType<typeof useWarehouseTrigger>["returnFocus"];
    onClose: () => void;
}) {
    const chooseVolunteer = action.kind !== "accept";
    const returning = action.kind === "return";
    const copy = actionCopy[action.kind];
    const [amounts, setAmounts] = useState<Record<string, string>>({});
    const [volunteerId, setVolunteerId] = useState("");
    const submitting = useRef(false);
    const mutation = useWarehouseTeamAction();
    const members = useTeamWarehouseQuery<{ data: WarehouseMember[] }>("members", { teamId }, chooseVolunteer);
    const volunteer = members.data?.data.find(member => member.id === volunteerId);
    const returnableStock = useTeamWarehouseQuery<{ data: SupplyStockLine[] }>(
        "supply/volunteer-stock", { teamId, volunteerId: volunteer?.id }, returning && Boolean(volunteer),
    );
    const lines = action.kind === "return"
        ? (returnableStock.data?.data ?? []).filter(item => item.available > 0).map(item => ({ ...item, limit: item.available }))
        : action.lines;
    const counts = lines.map(item => ({ variantId: item.variantId, quantity: Number(amounts[item.variantId] || 0), limit: item.limit }));
    const invalid = counts.some(item => !Number.isSafeInteger(item.quantity) || item.quantity < 0 || item.quantity > item.limit);
    const items = counts.filter(item => item.quantity > 0).map(({ variantId, quantity }) => ({ variantId, quantity }));
    const total = items.reduce((sum, item) => sum + item.quantity, 0);
    const ready = !invalid && items.length > 0 && (!chooseVolunteer || Boolean(volunteer));

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (submitting.current || !ready) return;
        submitting.current = true;
        const path = action.kind === "accept" ? `supply/plans/${encodeURIComponent(action.plan.id)}/accept` : `supply/${action.kind}`;
        const data = {
            items: [...items].sort((left, right) => left.variantId.localeCompare(right.variantId)),
            ...(chooseVolunteer && volunteer && { volunteerId: volunteer.id }),
        };
        const fingerprint = JSON.stringify({ path, data });
        const requestId = attempts.current.get(fingerprint) ?? crypto.randomUUID();
        attempts.current.set(fingerprint, requestId);
        try {
            await mutation.mutateAsync({
                path, teamId, data: { ...data, requestId },
            });
            attempts.current.delete(fingerprint);
            toast({
                variant: "success",
                title: action.kind === "handover" && volunteer ? `Đã bàn giao cho ${volunteer.name}` : copy.success,
                description: `${number.format(total)} món`,
            });
            onClose();
        } catch {
            // Keep the quantities and reuse the request ID if the same transfer is retried.
        } finally {
            submitting.current = false;
        }
    }

    return (
        <WarehouseDialog
            title={copy.title}
            description={action.kind === "accept" ? action.plan.name : returning
                ? "Chỉ ghi nhận hàng còn dùng được đã nhận lại từ TNV."
                : "Kiểm đếm số món đã trao cho tình nguyện viên."}
            onClose={onClose} busy={mutation.isPending} returnFocus={returnFocus} confirmation
        >
            <form onSubmit={submit} aria-busy={mutation.isPending} className="min-w-0 space-y-4">
                {chooseVolunteer && (
                    <div className="space-y-2">
                        <label className="grid gap-1 text-sm font-medium">
                            {returning ? "TNV trả hàng" : "TNV nhận hàng"}
                            <select className={warehouseField} value={volunteerId} onChange={event => {
                                if (volunteerId || returning) setAmounts({});
                                setVolunteerId(event.target.value);
                                mutation.reset();
                            }} disabled={mutation.isPending || !members.data?.data.length}>
                                <option value="">Chọn TNV trong đội</option>
                                {members.data?.data.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
                            </select>
                        </label>
                        {members.isPending && <p role="status" className="text-xs text-muted-foreground">Đang tải danh sách TNV…</p>}
                        {members.isError && <WarehouseMessage onRetry={() => void members.refetch()}>Chưa tải được danh sách TNV.</WarehouseMessage>}
                    </div>
                )}
                {returning && volunteer && returnableStock.isPending && <WarehouseMessage busy>Đang tải số hàng có thể thu hồi…</WarehouseMessage>}
                {returning && volunteer && returnableStock.isError && <WarehouseMessage onRetry={() => void returnableStock.refetch()}>Chưa tải được số hàng có thể thu hồi.</WarehouseMessage>}
                {returning && returnableStock.isSuccess && lines.length === 0 && <p className="text-sm text-muted-foreground">TNV này chưa có món nào có thể thu hồi.</p>}
                {!!lines.length && <ul className="divide-y divide-border/75 border-y border-border">
                    {lines.map(item => (
                        <li key={item.variantId} className="grid min-w-0 grid-cols-[minmax(0,1fr)_7.25rem] items-center gap-2 py-2.5 sm:grid-cols-[minmax(0,1fr)_8.5rem]">
                            <div className="min-w-0 space-y-0.5">
                                <p className="break-words text-sm font-semibold">{item.name}</p>
                                <p className="text-xs text-muted-foreground">{copy.available} {number.format(item.limit)} món</p>
                            </div>
                            <label className="space-y-0.5 text-xs font-medium">
                                <span>{copy.quantity}<span className="sr-only"> {item.name}</span></span>
                                <input type="number" inputMode="numeric" min={0} max={item.limit} step={1} value={amounts[item.variantId] ?? ""}
                                    placeholder="0" disabled={mutation.isPending} className={warehouseField}
                                    onChange={event => setAmounts(current => ({ ...current, [item.variantId]: event.target.value }))} />
                            </label>
                        </li>
                    ))}
                </ul>}
                {invalid && <p role="alert" className="text-sm text-destructive">Nhập số nguyên từ 0 đến giới hạn của từng món.</p>}
                {mutation.error && <p role="alert" className="text-sm text-destructive">{warehouseErrorMessage(mutation.error)}</p>}
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <span aria-live="polite" className="text-sm font-semibold tabular-nums">Tổng {number.format(total)} món</span>
                    <Button type="submit" className="min-h-11" disabled={!ready || mutation.isPending}>
                        <ClipboardCheck aria-hidden="true" />
                        {mutation.isPending ? "Đang lưu…" : copy.confirm}
                    </Button>
                </div>
            </form>
        </WarehouseDialog>
    );
}
