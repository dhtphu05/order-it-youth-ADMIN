"use client";

import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CheckCircle2, Loader2 } from "lucide-react";
import type { Campaign2027Donation } from "@/src/lib/hooks/useAdminCampaign2027Donations";

export const donationCurrency = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
});

type DonationDialogProps = {
  donation: Campaign2027Donation;
  pending: boolean;
  error: string;
  onClose: () => void;
  onSubmit: () => void;
  onRestoreFocus: () => void;
};

export function Campaign2027ReconciliationDialog({
  donation,
  pending,
  error,
  onClose,
  onSubmit,
  onRestoreFocus,
}: DonationDialogProps) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="max-w-xl"
        showCloseButton={false}
        onInteractOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Xác nhận khoản ủng hộ</DialogTitle>
          <DialogDescription>
            Xác nhận sau khi kiểm tra đã nhận đủ tiền cho khoản ủng hộ này.
          </DialogDescription>
        </DialogHeader>
        <dl className="grid min-w-0 gap-4 rounded-2xl bg-primary/5 p-4 sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">Người ủng hộ</dt>
            <dd className="mt-1 break-words font-semibold">
              {donation.fullName || "Khách ẩn danh"}
            </dd>
            {donation.studentId && (
              <dd className="mt-1 text-sm text-muted-foreground">
                {[donation.studentId, donation.studentClass].filter(Boolean).join(" · ")}
              </dd>
            )}
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">Số tiền ủng hộ</dt>
            <dd className="mt-1 break-words text-2xl font-bold text-primary tabular-nums">
              {donationCurrency.format(donation.amount)}
            </dd>
          </div>
          {donation.donorType === "student" && donation.studentEmail && (
            <div className="min-w-0 sm:col-span-2">
              <dt className="text-xs text-muted-foreground">Email sinh viên</dt>
              <dd className="mt-1 select-all break-all text-sm font-semibold">
                {donation.studentEmail}
              </dd>
            </div>
          )}
          <div className="min-w-0 sm:col-span-2">
            <dt className="text-xs text-muted-foreground">Mã ủng hộ</dt>
            <dd className="mt-1 select-all break-all font-mono text-sm font-semibold">
              {donation.transferCode}
            </dd>
          </div>
          {donation.transferContent && (
            <div className="min-w-0 sm:col-span-2">
              <dt className="text-xs text-muted-foreground">Nội dung chuyển khoản</dt>
              <dd className="mt-1 select-all break-all font-mono text-sm">
                {donation.transferContent}
              </dd>
            </div>
          )}
        </dl>
        {error && <DonationActionError message={error} />}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            Hủy
          </Button>
          <Button type="button" onClick={onSubmit} disabled={pending}>
            {pending ? (
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-4" aria-hidden="true" />
            )}
            {pending ? "Đang xác nhận…" : "Xác nhận đã nhận"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function Campaign2027DeleteDialog({
  donation,
  pending,
  error,
  onClose,
  onSubmit,
  onRestoreFocus,
}: DonationDialogProps) {
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Xóa khoản ủng hộ</AlertDialogTitle>
          <AlertDialogDescription>
            Xóa khoản <span className="font-semibold">{donation.transferCode}</span>{" "}
            ({donationCurrency.format(donation.amount)}) khỏi danh sách.
            {donation.status === "CONFIRMED" &&
              " Khoản đã xác nhận này cũng sẽ bị gỡ khỏi sao kê công khai và báo cáo."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <DonationActionError message={error} />}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Hủy</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            disabled={pending}
            onClick={(event) => {
              event.preventDefault();
              onSubmit();
            }}
          >
            {pending ? "Đang xóa…" : "Xóa khoản ủng hộ"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function DonationActionError({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-2xl bg-destructive/5 p-4 text-sm font-medium text-destructive">
      {message}
    </p>
  );
}
