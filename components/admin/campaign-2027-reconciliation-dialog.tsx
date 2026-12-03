"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { CheckCircle2, Landmark, Loader2 } from "lucide-react";
import {
  getReconciliationError,
  useConfirmCampaign2027Donation,
  type BankStatementDetails,
  type Campaign2027Donation,
} from "@/src/lib/hooks/useAdminCampaign2027Donations";

export const donationCurrency = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
});

type EntryError = { field?: keyof BankStatementDetails; message: string };

function validateBankStatement(
  values: FormData,
  donation: Campaign2027Donation,
): BankStatementDetails | EntryError {
  const amountValue = String(values.get("amount") ?? "").trim();
  const transferCode = String(values.get("transferCode") ?? "").trim();
  const bankTransactionRef = String(values.get("bankTransactionRef") ?? "")
    .trim()
    .toUpperCase();
  const amount = Number(amountValue);

  if (
    !/^\d+$/.test(amountValue) ||
    !Number.isSafeInteger(amount) ||
    amount !== donation.amount
  ) {
    return {
      field: "amount",
      message: "Số tiền trên sao kê chưa khớp với khoản ủng hộ.",
    };
  }
  if (transferCode !== donation.transferCode) {
    return {
      field: "transferCode",
      message: "Nội dung chuyển khoản trên sao kê chưa khớp mã ủng hộ.",
    };
  }
  if (!/^[A-Z0-9][A-Z0-9._:/-]{0,119}$/.test(bankTransactionRef)) {
    return {
      field: "bankTransactionRef",
      message:
        "Nhập mã giao dịch ngân hàng theo sao kê, tối đa 120 ký tự và không có khoảng trắng.",
    };
  }
  return { amount, transferCode, bankTransactionRef };
}

export function Campaign2027ReconciliationDialog({
  donation,
  onClose,
  onConfirmed,
  onRestoreFocus,
}: {
  donation: Campaign2027Donation;
  onClose: () => void;
  onConfirmed: () => void;
  onRestoreFocus: () => void;
}) {
  const [error, setError] = useState<EntryError | null>(null);
  const submissionInFlight = useRef(false);
  const mutation = useConfirmCampaign2027Donation();
  const pending = mutation.isPending;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submissionInFlight.current) return;

    const form = event.currentTarget;
    const details = validateBankStatement(new FormData(form), donation);
    if ("message" in details) {
      setError(details);
      if (details.field) {
        (
          form.elements.namedItem(details.field) as HTMLInputElement | null
        )?.focus();
      }
      return;
    }

    submissionInFlight.current = true;
    setError(null);
    try {
      await mutation.mutateAsync({ id: donation.id, details });
      onConfirmed();
    } catch (cause) {
      setError({ message: getReconciliationError(cause, "confirm") });
    } finally {
      submissionInFlight.current = false;
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !submissionInFlight.current) onClose();
      }}
    >
      <DialogContent
        className="max-h-[calc(100dvh-1rem)] max-w-xl"
        showCloseButton={!pending}
        onEscapeKeyDown={(event) => {
          if (submissionInFlight.current) event.preventDefault();
        }}
        onInteractOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
      >
        <DialogHeader>
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Landmark className="size-6" aria-hidden="true" />
          </span>
          <DialogTitle className="text-2xl font-bold tracking-tight">
            Xác nhận khoản ủng hộ
          </DialogTitle>
          <DialogDescription>
            Chỉ xác nhận khi giao dịch đã vào tài khoản nhận ủng hộ 2027. Nhập
            đủ ba thông tin từ sao kê để đối chiếu.
          </DialogDescription>
        </DialogHeader>
        <dl className="grid min-w-0 gap-4 rounded-2xl bg-primary/5 p-4 sm:grid-cols-2 sm:p-5">
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">Mã ủng hộ</dt>
            <dd className="mt-2 select-all break-all font-mono text-lg font-bold text-primary">
              {donation.transferCode}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">Số tiền ủng hộ</dt>
            <dd className="mt-2 break-words text-2xl font-bold tracking-tight text-primary tabular-nums">
              {donationCurrency.format(donation.amount)}
            </dd>
          </div>
        </dl>
        <form className="min-w-0 space-y-5" onSubmit={submit}>
          <fieldset disabled={pending} className="min-w-0 space-y-4">
            <div className="space-y-1.5">
              <label
                className="text-sm font-medium"
                htmlFor="campaign-bank-amount"
              >
                Số tiền trên sao kê (₫)
              </label>
              <Input
                id="campaign-bank-amount"
                name="amount"
                inputMode="numeric"
                maxLength={10}
                required
                className="h-12"
                placeholder="Nhập số tiền từ sao kê"
                aria-invalid={error?.field === "amount" || undefined}
                aria-describedby={
                  error?.field === "amount" ? "campaign-bank-error" : undefined
                }
              />
            </div>
            <div className="space-y-1.5">
              <label
                className="text-sm font-medium"
                htmlFor="campaign-bank-code"
              >
                Nội dung chuyển khoản
              </label>
              <Input
                id="campaign-bank-code"
                name="transferCode"
                autoComplete="off"
                spellCheck={false}
                maxLength={40}
                required
                className="h-12 font-mono"
                placeholder="Nhập nội dung trên sao kê"
                aria-invalid={error?.field === "transferCode" || undefined}
                aria-describedby={
                  error?.field === "transferCode"
                    ? "campaign-bank-error"
                    : undefined
                }
              />
            </div>
            <div className="space-y-1.5">
              <label
                className="text-sm font-medium"
                htmlFor="campaign-bank-reference"
              >
                Mã giao dịch ngân hàng
              </label>
              <Input
                id="campaign-bank-reference"
                name="bankTransactionRef"
                autoComplete="off"
                spellCheck={false}
                maxLength={120}
                required
                className="h-12 font-mono"
                placeholder="Mã do ngân hàng cung cấp"
                aria-invalid={
                  error?.field === "bankTransactionRef" || undefined
                }
                aria-describedby={
                  error?.field === "bankTransactionRef"
                    ? "campaign-bank-error"
                    : undefined
                }
              />
            </div>
          </fieldset>
          {error && (
            <p
              id="campaign-bank-error"
              className="rounded-2xl bg-destructive/5 p-4 text-sm font-medium leading-6 text-destructive"
              role="alert"
            >
              {error.message}
            </p>
          )}
          <DialogFooter className="sticky bottom-0 bg-card pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={pending}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? (
                <Loader2
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2 className="size-4" aria-hidden="true" />
              )}
              {pending ? "Đang xác nhận…" : "Xác nhận đã nhận"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
