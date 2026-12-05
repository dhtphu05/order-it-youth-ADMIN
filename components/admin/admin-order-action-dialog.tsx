"use client";

import { useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { OrderAction } from "@/src/lib/utils/admin-ux";
import { AdminFailFulfilmentDtoReasonCode } from "@/lib/api/generated/models/adminFailFulfilmentDtoReasonCode";
import { formatCurrency, type OrderListItem } from "./admin-order-display";

export const ORDER_ACTION_LABELS: Record<OrderAction, string> = {
  payment: "Xác nhận thanh toán",
  start: "Bắt đầu giao",
  fail: "Ghi nhận giao thất bại",
  retry: "Giao lại",
  complete: "Hoàn tất giao hàng",
  cancel: "Hủy đơn",
  delete: "Xóa đơn hàng",
};

type Props = {
  pendingAction: { type: OrderAction; order: OrderListItem } | null;
  actionBusy: boolean;
  actionNote: string;
  setActionNote: (value: string) => void;
  failureReason: AdminFailFulfilmentDtoReasonCode;
  setFailureReason: (value: AdminFailFulfilmentDtoReasonCode) => void;
  actionError: string;
  onClose: () => void;
  submitAction: () => void;
  restoreFocus: () => void;
};
export function AdminOrderActionDialog({
  pendingAction,
  actionBusy,
  actionNote,
  setActionNote,
  failureReason,
  setFailureReason,
  actionError,
  onClose,
  submitAction,
  restoreFocus,
}: Props) {
  const deleting = pendingAction?.type === "delete";
  const backButton = useRef<HTMLButtonElement>(null);
  let confirmLabel = pendingAction ? ORDER_ACTION_LABELS[pendingAction.type] : "Xác nhận";
  if (deleting) confirmLabel = actionBusy ? "Đang xóa…" : "Xác nhận xóa";
  else if (actionBusy) confirmLabel = "Đang cập nhật…";
  return (
    <Dialog
      open={Boolean(pendingAction)}
      onOpenChange={(open) => {
        if (!open && !actionBusy) onClose();
      }}
    >
      <DialogContent
        showCloseButton={!actionBusy}
        className="max-h-[90dvh] overflow-y-auto"
        onOpenAutoFocus={(event) => {
          if (deleting && backButton.current) {
            event.preventDefault();
            backButton.current.focus();
          }
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {pendingAction ? ORDER_ACTION_LABELS[pendingAction.type] : "Cập nhật đơn"}
          </DialogTitle>
          <DialogDescription>
            Đơn {pendingAction?.order.code} · {formatCurrency(pendingAction?.order.grand_total_vnd)}
          </DialogDescription>
        </DialogHeader>
        {pendingAction?.type === "payment" && (
          <p className="text-sm text-slate-600">
            Chỉ xác nhận khi đã nhận đủ tiền. Trạng thái thanh toán của đơn sẽ được cập nhật ngay.
          </p>
        )}
        {deleting && (
          <div className="space-y-2 text-sm">
            <p className="break-words font-medium">{pendingAction.order.full_name || "Khách vãng lai"}</p>
            <p className="rounded-xl border border-destructive/15 bg-destructive/5 p-3 text-foreground">
              Đơn sẽ chuyển vào <strong>Đã xóa</strong> và trang thanh toán sẽ ngừng hoạt động.
              Hàng được hoàn tồn nếu hệ thống xác minh được đơn đã giữ hàng tại kho.
            </p>
          </div>
        )}
        {pendingAction?.type === "cancel" && (
          <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-800">
            Hàng còn ở kho sẽ được hoàn tồn. Với hàng đã giao TNV, cập nhật tồn sau khi thu hồi.
          </p>
        )}
        {pendingAction?.type === "fail" && (
          <div className="space-y-2">
            <label htmlFor="order-failure-reason" className="text-sm font-medium">
              Lý do giao thất bại
            </label>
            <select
              id="order-failure-reason"
              value={failureReason}
              onChange={(event) =>
                setFailureReason(event.target.value as AdminFailFulfilmentDtoReasonCode)
              }
              className="min-h-11 w-full rounded-lg border px-3"
            >
              <option value="UNREACHABLE">Không liên hệ được khách</option>
              <option value="CUSTOMER_NO_SHOW">Khách không có mặt</option>
              <option value="WRONG_LOCATION">Sai địa chỉ giao hàng</option>
              <option value="OTHER">Lý do khác</option>
            </select>
          </div>
        )}
        {pendingAction && !["payment", "delete"].includes(pendingAction.type) && (
          <div className="space-y-2">
            <label htmlFor="order-action-note" className="text-sm font-medium">
              {pendingAction.type === "cancel" ? "Lý do hủy đơn" : "Ghi chú (không bắt buộc)"}
            </label>
            <textarea
              id="order-action-note"
              value={actionNote}
              onChange={(event) => setActionNote(event.target.value)}
              rows={3}
              required={pendingAction.type === "cancel"}
              aria-invalid={pendingAction.type === "cancel" && Boolean(actionError) && !actionNote.trim()}
              className="w-full rounded-lg border p-3 text-sm"
              placeholder={pendingAction.type === "cancel" ? "Nhập lý do hủy đơn" : "Thông tin cần lưu lại cho lần xử lý này"}
            />
          </div>
        )}
        {actionError && (
          <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">
            {actionError}
          </p>
        )}
        <DialogFooter>
          <Button ref={backButton} variant="outline" disabled={actionBusy} onClick={onClose}>
            {deleting ? "Quay lại" : "Hủy"}
          </Button>
          <Button
            variant={pendingAction?.type === "delete" || pendingAction?.type === "cancel" ? "destructive" : "default"}
            disabled={actionBusy}
            onClick={submitAction}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
