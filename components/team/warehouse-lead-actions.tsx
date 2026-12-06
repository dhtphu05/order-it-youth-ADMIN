"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import type { WarehouseOrder } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { useTeamWarehouseQuery, useWarehouseTeamAction } from "./warehouse-data";
import { WarehouseHandoverItems } from "./warehouse-handover-items";
import { WarehouseDialog, warehouseErrorMessage, warehouseField, WarehouseMessage, useWarehouseTrigger } from "./warehouse-shared";

export type LeadAction =
    | { kind: "handover"; batchId: string; orders: WarehouseOrder[]; suggestedVolunteer?: string }
    | { kind: "cancel" | "recover" | "report"; order: WarehouseOrder };

export type WarehouseMember = { id: string; name: string };

export function canHandoverOrder(order: WarehouseOrder) {
    return order.phase === "AT_LEADER" && !order.volunteerId && !order.volunteerHandedOverAt &&
        order.items.length > 0 && order.items.every(item => item.quantity > 0 && item.leaderHeld === item.quantity);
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
    const [memberId, setMemberId] = useState(active.kind === "handover" ? active.suggestedVolunteer ?? "" : "");
    const [reason, setReason] = useState("");
    const [amounts, setAmounts] = useState<Record<string, { good: string; damaged: string }>>({});
    const [attempt, setAttempt] = useState<{ key: string; id: string } | null>(null);
    const mutation = useWarehouseTeamAction();
    const members = useTeamWarehouseQuery<{ data: WarehouseMember[] }>("members", { teamId }, active.kind === "handover");
    const recipient = members.data?.data.find(member => member.id === memberId);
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
    const titles = { handover: "Bàn giao cho TNV", cancel: "Hủy do khách bom", recover: "Kiểm đếm hàng thu hồi", report: "Báo admin khách từ chối nhận" };
    const labels = { handover: "Xác nhận bàn giao đủ hàng", cancel: "Xác nhận hủy", recover: "Xác nhận đã nhận", report: "Gửi báo cáo" };
    const description = active.kind === "handover"
        ? `${active.orders.length} đơn · ${active.orders.length === 1 ? active.orders[0].code : "Cùng một TNV nhận hàng"}`
        : `${active.order.code} · ${active.order.customerName}`;
    const hasFullHandover = active.kind === "handover" && active.orders.length > 0 && active.orders.every(canHandoverOrder);
    const ready = active.kind === "handover" ? !!recipient && hasFullHandover : (active.kind === "cancel" || active.kind === "report") ? !!reason.trim() : !invalidRecovery && !!filledRecovery.length;

    function updateQuantity(variantId: string, field: "good" | "damaged", value: string) {
        setAmounts(current => ({ ...current, [variantId]: { ...current[variantId] ?? { good: "", damaged: "" }, [field]: value } }));
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!ready || mutation.isPending) return;

        try {
            if (active.kind === "handover" && recipient) {
                await mutation.mutateAsync({
                    path: `batches/${encodeURIComponent(active.batchId)}/handover`,
                    teamId,
                    data: { orderIds: active.orders.map(order => order.id), volunteerId: recipient.id },
                });
                onSuccess(`Đã bàn giao đủ hàng cho ${recipient.name} · ${active.orders.length} đơn sẵn sàng giao.`);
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
        }
    }

    return (
        <WarehouseDialog title={titles[active.kind]} description={description} onClose={onClose} busy={mutation.isPending} returnFocus={returnFocus}>
            <form className="min-w-0 space-y-4" aria-busy={mutation.isPending} onSubmit={submit}>
                {active.kind === "handover" && (
                    <>
                        <label className="grid gap-1 text-sm font-medium">
                            TNV nhận hàng
                            <select className={warehouseField} value={recipient?.id ?? ""} disabled={mutation.isPending || !members.data?.data.length} onChange={event => setMemberId(event.target.value)}>
                                <option value="">Chọn TNV trong đội</option>
                                {members.data?.data.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
                            </select>
                        </label>
                        {members.isPending && <WarehouseMessage busy>Đang tải thành viên…</WarehouseMessage>}
                        {members.isError && <WarehouseMessage onRetry={() => void members.refetch()}>Chưa tải được thành viên.</WarehouseMessage>}
                        {members.isSuccess && !members.data.data.length && <WarehouseMessage>Đội chưa có TNV nhận hàng.</WarehouseMessage>}
                        <section className="space-y-2 rounded-xl border border-border bg-muted/30 p-3" aria-label="Kiểm đếm trước khi bàn giao">
                            <p className="text-sm leading-6">Kiểm đếm từng món và trao đủ hàng cho TNV đã chọn trước khi xác nhận.</p>
                            {active.orders.length > 1 && <WarehouseHandoverItems orders={active.orders} />}
                            <ul aria-label="Món cần kiểm đếm" className="max-h-56 space-y-3 overflow-y-auto text-sm">
                                {active.orders.map(order => (
                                    <li key={order.id}>
                                        <p className="break-all font-mono text-xs font-semibold text-muted-foreground">{order.code}</p>
                                        <ul className="mt-1 space-y-1">
                                            {order.items.map(item => (
                                                <li className="flex items-baseline justify-between gap-3" key={item.variantId}>
                                                    <span className="min-w-0 break-words">{item.name}</span>
                                                    <span className="shrink-0 font-medium tabular-nums" aria-label={`Trưởng nhóm giữ ${item.leaderHeld ?? 0} trên ${item.quantity}`}>{item.leaderHeld ?? 0}/{item.quantity}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </li>
                                ))}
                            </ul>
                            {!hasFullHandover && <p role="alert" className="text-sm text-destructive">Chưa đủ hàng để bàn giao.</p>}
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
                <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
                    <Button type="button" variant="ghost" disabled={mutation.isPending} onClick={onClose}>Quay lại</Button>
                    <Button type="submit" variant={active.kind === "cancel" ? "destructive" : "default"} className="min-w-0 max-w-full whitespace-normal" disabled={!ready || mutation.isPending}>
                        {mutation.isPending ? "Đang lưu…" : labels[active.kind]}
                    </Button>
                </div>
            </form>
        </WarehouseDialog>
    );
}
