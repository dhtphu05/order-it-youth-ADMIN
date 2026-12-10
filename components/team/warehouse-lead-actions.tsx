"use client";

import { ChevronDown } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { WarehouseOrder } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { useTeamWarehouseQuery, useWarehouseTeamAction } from "./warehouse-data";
import { WarehouseHandoverItems } from "./warehouse-handover-items";
import { WarehouseDialog, warehouseErrorMessage, warehouseField, WarehouseMessage, useWarehouseTrigger } from "./warehouse-shared";

export type LeadAction =
    | { kind: "handover"; batchId: string; batchName?: string; orders: WarehouseOrder[]; suggestedVolunteer?: string; lockRecipient?: boolean; reconcileDelivery?: boolean }
    | { kind: "cancel" | "recover" | "report"; order: WarehouseOrder };

export type WarehouseMember = { id: string; name: string };
const number = new Intl.NumberFormat("vi-VN");

function leaderHasFullHandover(order: WarehouseOrder) {
    return !order.volunteerId && !order.volunteerHandedOverAt &&
        order.items.length > 0 && order.items.every(item => item.quantity > 0 && item.leaderHeld === item.quantity);
}

export function canHandoverOrder(order: WarehouseOrder) {
    return order.phase === "AT_LEADER" && leaderHasFullHandover(order);
}

export function canReconcileHandoverOrder(order: WarehouseOrder) {
    return order.phase === "DELIVERED" && !!order.reconcileHandoverVolunteerId && leaderHasFullHandover(order);
}

function recoverable(item: WarehouseOrder["items"][number]) {
    return item.recoverableQty ?? item.volunteerHeld;
}

export function WarehouseLeadActions({ active, teamId, returnFocus, onClose, onSuccess }: {
    active: LeadAction;
    teamId: string;
    returnFocus: ReturnType<typeof useWarehouseTrigger>["returnFocus"];
    onClose: () => void;
    onSuccess: (message: string) => void;
}) {
    const handover = active.kind === "handover" ? active : null;
    const [memberId, setMemberId] = useState(handover?.suggestedVolunteer ?? "");
    const [reason, setReason] = useState("");
    const [amounts, setAmounts] = useState<Record<string, { good: string; damaged: string }>>({});
    const [attempt, setAttempt] = useState<{ key: string; id: string } | null>(null);
    const submitting = useRef(false);
    const mutation = useWarehouseTeamAction();
    const members = useTeamWarehouseQuery<{ data: WarehouseMember[] }>("members", { teamId }, !!handover);
    const reconciling = handover?.reconcileDelivery === true;
    const deliveredOrders = handover?.orders.filter(order => order.phase === "DELIVERED") ?? [];
    const lockedRecipient = reconciling || handover?.lockRecipient || deliveredOrders.length > 0;
    const recipientId = reconciling
        ? handover?.orders[0]?.reconcileHandoverVolunteerId
        : lockedRecipient ? handover?.suggestedVolunteer : memberId;
    const recipient = members.data?.data.find(member => member.id === recipientId);
    const fallbackRecipientName = deliveredOrders.find(order => order.reconcileHandoverVolunteerId === recipientId)?.reconcileHandoverVolunteerName
        ?? handover?.orders.find(order => order.suggestedVolunteerId === recipientId)?.suggestedVolunteerName;
    const eligibleItems = active.kind === "recover" ? active.order.items.filter(item => !!item.variantId && recoverable(item) > 0) : [];
    const recovery = eligibleItems.map(item => {
        const values = amounts[item.variantId] ?? { good: "", damaged: "" };
        const good = Number(values.good || 0);
        const damaged = Number(values.damaged || 0);
        return { variantId: item.variantId, good, damaged };
    });
    const invalidRecovery = recovery.some(({ good, damaged }, index) =>
        !Number.isInteger(good) || good < 0 || !Number.isInteger(damaged) || damaged < 0 || good + damaged > recoverable(eligibleItems[index]),
    );
    const filledRecovery = recovery.filter(item => Number.isFinite(item.good + item.damaged) && item.good + item.damaged > 0);
    const titles = { handover: reconciling ? "Bàn giao sau giao khách" : "Bàn giao cho TNV", cancel: "Hủy do khách bom", recover: "Kiểm đếm hàng thu hồi", report: "Báo admin khách từ chối nhận" };
    const labels = { handover: reconciling ? "Xác nhận bàn giao sau giao khách" : "Xác nhận bàn giao đủ hàng", cancel: "Xác nhận hủy", recover: "Xác nhận đã nhận", report: "Gửi báo cáo" };
    const description = active.kind === "handover"
        ? handoverDescription(active)
        : `${active.order.code} · ${active.order.customerName}`;
    const hasFullHandover = !!handover?.orders.length && handover.orders.every(order =>
        canReconcileHandoverOrder(order) || (!reconciling && canHandoverOrder(order)),
    );
    const wrongScope = handover?.orders.some(order =>
        (order.batchId && order.batchId !== handover.batchId) ||
        (order.teamId && order.teamId !== teamId) ||
        (lockedRecipient && (order.phase === "DELIVERED" ? order.reconcileHandoverVolunteerId : order.suggestedVolunteerId) !== recipientId),
    );
    const ready = active.kind === "handover"
        ? !!recipient && hasFullHandover && !wrongScope
        : (active.kind === "cancel" || active.kind === "report") ? !!reason.trim() : !invalidRecovery && !!filledRecovery.length;

    function updateQuantity(variantId: string, field: "good" | "damaged", value: string) {
        setAmounts(current => ({ ...current, [variantId]: { ...current[variantId] ?? { good: "", damaged: "" }, [field]: value } }));
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!ready || submitting.current || mutation.isPending) return;
        submitting.current = true;

        try {
            if (active.kind === "handover" && recipient) {
                const orderIds = active.orders.map(order => order.id);
                const reconcileDeliveredOrderIds = deliveredOrders.map(order => order.id);
                await mutation.mutateAsync({
                    path: `batches/${encodeURIComponent(active.batchId)}/handover`,
                    teamId,
                    data: {
                        orderIds,
                        volunteerId: recipient.id,
                        ...(reconcileDeliveredOrderIds.length ? { reconcileDeliveredOrderIds } : {}),
                    },
                });
                const remaining = orderIds.length - reconcileDeliveredOrderIds.length;
                const outcome = [
                    remaining ? `${number.format(remaining)} đơn cần giao` : "",
                    reconcileDeliveredOrderIds.length ? `${number.format(reconcileDeliveredOrderIds.length)} đơn đã giao khách` : "",
                ].filter(Boolean).join(" · ");
                onSuccess(reconciling
                    ? `Đã ghi nhận bàn giao sau giao khách cho ${recipient.name}.`
                    : `Đã bàn giao đủ hàng cho ${recipient.name} · ${outcome}.`);
            } else if (active.kind === "cancel" || active.kind === "report") {
                const cancelling = active.kind === "cancel";
                await mutation.mutateAsync({
                    path: `orders/${encodeURIComponent(active.order.id)}/${cancelling ? "bomb" : "report-refusal"}`,
                    teamId,
                    data: {
                        reason: reason.trim(),
                        ...(!cancelling && active.order.updatedAt && { expectedUpdatedAt: active.order.updatedAt }),
                    },
                });
                onSuccess(cancelling ? `Đã hủy đơn ${active.order.code} do khách bom.` : `Đã báo admin về đơn ${active.order.code}.`);
            } else if (active.kind === "recover") {
                const key = JSON.stringify(filledRecovery);
                const requestId = attempt?.key === key ? attempt.id : crypto.randomUUID();
                setAttempt({ key, id: requestId });
                await mutation.mutateAsync({
                    path: `orders/${encodeURIComponent(active.order.id)}/recover`,
                    teamId,
                    data: { requestId, items: filledRecovery },
                });
                onSuccess(`Đã ghi nhận hàng thu hồi của đơn ${active.order.code}.`);
            }
        } catch {
            // Keep the current input and reuse the request ID when retrying the same quantities.
        } finally {
            submitting.current = false;
        }
    }

    return (
        <WarehouseDialog title={titles[active.kind]} description={description} onClose={onClose} busy={mutation.isPending} returnFocus={returnFocus} confirmation={!!handover}>
            <form className="min-w-0 space-y-4" aria-busy={mutation.isPending} onSubmit={submit}>
                {handover && (
                    <>
                        {lockedRecipient ? (
                            <dl className="rounded-xl border border-border bg-muted/35 px-3 py-2.5">
                                <dt className="text-xs font-medium text-muted-foreground">TNV nhận hàng</dt>
                                <dd className="mt-0.5 text-sm font-semibold [overflow-wrap:anywhere]">
                                    {recipient?.name ?? fallbackRecipientName ?? "Chưa xác định"}
                                </dd>
                            </dl>
                        ) : (
                            <label className="grid gap-1 text-sm font-medium">
                                TNV nhận hàng
                                <select className={warehouseField} value={recipient?.id ?? ""} disabled={mutation.isPending || !members.data?.data.length} onChange={event => setMemberId(event.target.value)}>
                                    <option value="">Chọn TNV trong đội</option>
                                    {members.data?.data.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
                                </select>
                            </label>
                        )}
                        {members.isPending && <WarehouseMessage busy>Đang tải thành viên…</WarehouseMessage>}
                        {members.isError && <WarehouseMessage onRetry={() => void members.refetch()}>Chưa tải được thành viên.</WarehouseMessage>}
                        {members.isSuccess && (lockedRecipient ? !recipient : !members.data.data.length) && (
                            <WarehouseMessage>{lockedRecipient ? "TNV được chọn không còn trong danh sách nhận hàng của đội." : "Đội chưa có TNV nhận hàng."}</WarehouseMessage>
                        )}
                        <section className="space-y-3 border-t border-border pt-3" aria-label="Kiểm đếm trước khi bàn giao">
                            <WarehouseHandoverItems orders={handover.orders} confirmation />
                            {handover.orders.length > 1 && <HandoverOrderBreakdown orders={handover.orders} />}
                            <p className="text-sm leading-6 text-muted-foreground">
                                {reconciling
                                    ? "Xác nhận đúng số hàng đã trao cho TNV. Đơn vẫn ở trạng thái đã giao khách."
                                    : "Kiểm đủ từng món và trao hàng cho TNV trước khi xác nhận."}
                            </p>
                            {!reconciling && deliveredOrders.length > 0 && (
                                <p className="text-sm leading-6 text-muted-foreground">
                                    {number.format(deliveredOrders.length)} đơn đã giao khách. Xác nhận sẽ đối soát số món TNV đã dùng cho các đơn này.
                                </p>
                            )}
                            {wrongScope ? (
                                <p role="alert" className="text-sm text-destructive">Danh sách đơn không khớp với đợt hoặc TNV nhận hàng.</p>
                            ) : !hasFullHandover && <p role="alert" className="text-sm text-destructive">Chưa đủ hàng để bàn giao.</p>}
                        </section>
                    </>
                )}
                {(active.kind === "cancel" || active.kind === "report") && (
                    <>
                        <p className="rounded-xl border border-border bg-muted/45 p-3 text-sm">{active.kind === "cancel" ? "Đơn sẽ được lưu trong lịch sử. Hàng TNV đang giữ chuyển sang chờ thu hồi." : "Admin sẽ thấy báo cáo trong lịch sử giao hàng. Nếu khách hẹn lại, TNV đang giữ đủ hàng có thể chọn Giao lại."}</p>
                        <label className="grid gap-1 text-sm font-medium">
                            {active.kind === "cancel" ? "Lý do hủy đơn" : "Lý do khách từ chối"}
                            <textarea required rows={3} maxLength={300} className={warehouseField} value={reason} onChange={event => setReason(event.target.value)} disabled={mutation.isPending} />
                        </label>
                    </>
                )}
                {active.kind === "recover" && (
                    <>
                        <p className="text-sm text-muted-foreground">Chỉ nhập số hàng đã nhận. Hàng tốt được dùng cho đợt sau, hàng hư chờ kho admin xử lý.</p>
                        <ul className="space-y-2">
                            {eligibleItems.map(item => (
                                <li key={item.variantId} className="min-w-0 rounded-xl border border-border p-3">
                                    <p className="break-words text-sm font-semibold">{item.name}</p>
                                    <p className="break-all text-xs text-muted-foreground">{item.sku ? `${item.sku} · ` : ""}Còn ${recoverable(item)} món</p>
                                    <div className="mt-3 grid grid-cols-2 gap-2">
                                        {([{ id: "good", label: "Hàng tốt" }, { id: "damaged", label: "Hàng hư" }] as const).map(field => (
                                            <label key={field.id} className="grid min-w-0 gap-1 text-sm font-medium">
                                                {field.label}
                                                <input
                                                    aria-label={`${field.label} ${item.name}`}
                                                    className={warehouseField}
                                                    type="number"
                                                    inputMode="numeric"
                                                    min={0}
                                                    max={recoverable(item)}
                                                    step={1}
                                                    placeholder="0"
                                                    value={amounts[item.variantId]?.[field.id] ?? ""}
                                                    disabled={mutation.isPending}
                                                    onChange={event => updateQuantity(item.variantId, field.id, event.target.value)}
                                                />
                                            </label>
                                        ))}
                                    </div>
                                </li>
                            ))}
                        </ul>
                        {!eligibleItems.length && <WarehouseMessage>Đơn này không còn món nào chờ thu hồi.</WarehouseMessage>}
                        {invalidRecovery && <p role="alert" className="text-sm text-destructive">Nhập số nguyên từ 0. Tổng hàng tốt và hư không được vượt số TNV đang giữ.</p>}
                    </>
                )}
                {mutation.isError && <p role="alert" className="text-sm text-destructive">{warehouseErrorMessage(mutation.error)}</p>}
                <div className={cn("flex flex-wrap justify-end gap-2 border-t border-border pt-3",
                    handover && "max-sm:sticky max-sm:bottom-0 max-sm:grid max-sm:grid-cols-[auto_minmax(0,1fr)] max-sm:bg-card max-sm:pb-1",
                )}>
                    <Button type="button" variant={handover ? "outline" : "ghost"} disabled={mutation.isPending} onClick={onClose}>Quay lại</Button>
                    <Button type="submit" variant={active.kind === "cancel" ? "destructive" : "default"} className="h-auto min-h-11 min-w-0 max-w-full whitespace-normal" disabled={!ready || mutation.isPending}>
                        {mutation.isPending ? "Đang lưu…" : labels[active.kind]}
                    </Button>
                </div>
            </form>
        </WarehouseDialog>
    );
}

function handoverDescription({ batchName, orders }: Extract<LeadAction, { kind: "handover" }>) {
    const quantity = orders.reduce((sum, order) => sum + order.items.reduce((count, item) => count + item.quantity, 0), 0);
    const code = orders.length === 1 ? orders[0].code : undefined;
    return [batchName, code, `${number.format(orders.length)} đơn`, `${number.format(quantity)} món`].filter(Boolean).join(" · ");
}

function HandoverOrderBreakdown({ orders }: { orders: WarehouseOrder[] }) {
    return (
        <details className="group rounded-xl border border-border">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-[inherit] px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                Xem món theo từng đơn
                <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" />
            </summary>
            <ul aria-label="Số lượng theo từng đơn" className="divide-y divide-border border-t border-border px-3 text-sm">
                {orders.map(order => (
                    <li key={order.id} className="space-y-1 py-2">
                        <p className="font-semibold text-primary [overflow-wrap:anywhere]">{order.code}</p>
                        <ul className="space-y-1">
                            {order.items.map(item => (
                                <li key={item.variantId} className="flex items-baseline justify-between gap-3">
                                    <span className="min-w-0 [overflow-wrap:anywhere]">{item.name}</span>
                                    <span className="shrink-0 font-medium tabular-nums" aria-label={`Trưởng nhóm giữ ${item.leaderHeld ?? 0} trên ${item.quantity}`}>
                                        {number.format(item.leaderHeld ?? 0)}/{number.format(item.quantity)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </li>
                ))}
            </ul>
        </details>
    );
}
