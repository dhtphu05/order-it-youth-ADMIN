"use client";

import { useRef, useState } from "react";
import { isAxiosError } from "axios";
import { CheckCircle2, Copy, KeyRound, Loader2, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";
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
import {
  type SaleCredential,
  useAdminSaleCredentials,
  useRevokeSaleCode,
  useRotateSaleCode,
} from "@/src/lib/hooks/useSalesCodes";

const STATUS_LABELS = {
  NOT_ISSUED: "Chưa cấp mã",
  ACTIVE: "Đang hoạt động",
  REVOKED: "Đã thu hồi",
};

export function TeamSalesCodes({
  teamId,
  memberIds,
}: {
  teamId: string;
  memberIds: string[];
}) {
  const credentials = useAdminSaleCredentials(teamId, memberIds);
  const [issued, setIssued] = useState<{
    code: string;
    sellerName: string;
  } | null>(null);
  const [confirmation, setConfirmation] = useState<{
    action: "rotate" | "revoke";
    member: SaleCredential;
  } | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  const actionTrigger = useRef<HTMLButtonElement | null>(null);
  const rotate = useRotateSaleCode((result) => {
    const member = credentials.data?.data.find(
      (item) => item.member_id === result.member_id,
    );
    setIssued({
      code: result.code,
      sellerName: member?.seller_name ?? "thành viên",
    });
    setCopyMessage("");
  });
  const revoke = useRevokeSaleCode();
  const pending = rotate.isPending || revoke.isPending;
  const members =
    credentials.data?.data.filter((member) => member.team_id === teamId) ?? [];

  const issueCode = async (member: SaleCredential) => {
    setError("");
    setSuccess("");
    try {
      await rotate.mutateAsync(member.member_id);
      toast({ variant: "success", title: "Đã cấp mã bán hàng", description: member.seller_name });
      setConfirmation(null);
    } catch (cause) {
      const errorCode = isAxiosError(cause)
        ? cause.response?.data?.error_code
        : undefined;
      setError(
        errorCode === "TEAM_INACTIVE"
          ? "Đội đã ngừng hoạt động. Hãy kích hoạt đội trước khi cấp mã."
          : errorCode === "SALE_CODE_NOT_CONFIGURED"
            ? "Chức năng cấp mã chưa được cấu hình. Vui lòng liên hệ người quản lý hệ thống."
            : "Không thể cấp mã bán hàng. Vui lòng thử lại.",
      );
    }
  };

  const confirmAction = async () => {
    if (!confirmation || pending) return;
    if (confirmation.action === "rotate") {
      await issueCode(confirmation.member);
      return;
    }
    setError("");
    setSuccess("");
    try {
      await revoke.mutateAsync(confirmation.member.member_id);
      toast({ variant: "success", title: "Đã thu hồi mã bán hàng", description: confirmation.member.seller_name });
      setSuccess(
        `Đã thu hồi mã bán hàng của ${confirmation.member.seller_name}.`,
      );
      setConfirmation(null);
    } catch {
      setError("Không thể thu hồi mã. Vui lòng thử lại.");
    }
  };

  const copyCode = async () => {
    if (!issued) return;
    try {
      await navigator.clipboard.writeText(issued.code);
      setCopyMessage("Đã sao chép mã.");
    } catch {
      setCopyMessage("Không thể sao chép. Hãy chọn mã và sao chép thủ công.");
    }
  };

  const activeCount = members.filter((member) => member.status === "ACTIVE").length;

  return (
    <section aria-labelledby="team-sales-codes-title" className="surface overflow-hidden">
      <div className="flex items-start justify-between gap-3 px-5 pb-4 pt-5 sm:px-6"><div className="flex min-w-0 gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-primary"><ShieldCheck className="size-5" aria-hidden="true" /></span><div><h2 id="team-sales-codes-title" className="text-lg font-bold tracking-tight text-slate-950">Mã bán hàng TNV</h2><p className="mt-1 text-xs leading-5 text-slate-500">Quyền tạo đơn dành riêng cho từng thành viên.</p></div></div><Button variant="ghost" size="icon" className="-mr-2 shrink-0 text-slate-400" disabled={credentials.isFetching || pending} aria-label="Làm mới mã bán hàng" onClick={() => void credentials.refetch()}><RefreshCw className={credentials.isFetching ? "animate-spin" : ""} aria-hidden="true" /></Button></div>
      {!credentials.isLoading && !credentials.isError && members.length > 0 && <p className="px-5 pb-4 text-xs font-medium text-slate-500 sm:px-6">{activeCount} mã đang hoạt động</p>}
      <div className="space-y-3 px-5 pb-5 sm:px-6 sm:pb-6">
        {credentials.isLoading ? <p role="status" className="flex items-center gap-2 py-5 text-sm text-slate-500"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Đang tải mã bán hàng…</p>
          : credentials.isError ? <div role="alert" className="space-y-3 rounded-xl bg-rose-50 p-4 text-sm text-rose-700"><p>Không thể tải mã bán hàng.</p><Button variant="outline" onClick={() => void credentials.refetch()}><RefreshCw aria-hidden="true" />Thử lại</Button></div>
          : members.length === 0 ? <div className="rounded-2xl bg-muted/50 px-4 py-7 text-center"><KeyRound className="mx-auto mb-3 size-7 text-slate-300" aria-hidden="true" /><p className="text-sm text-slate-500">Đội chưa có thành viên để cấp mã.</p></div>
          : <ul className="space-y-2">{members.map((member) => <li key={member.member_id} className="rounded-2xl bg-muted/40 p-3.5 transition-colors focus-within:bg-primary/5">
              <div className="flex flex-wrap items-start justify-between gap-2"><p className="min-w-0 flex-1 break-words text-sm font-semibold text-slate-900">{member.seller_name}</p><span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-semibold ${member.status === "ACTIVE" ? "bg-emerald-100 text-emerald-800" : member.status === "REVOKED" ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-500"}`}><span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{STATUS_LABELS[member.status]}</span></div>
              {!member.team_active && <p className="mt-2 text-xs leading-5 text-amber-800">Đội ngừng hoạt động; mã hiện không thể sử dụng.</p>}
              <div className="mt-2.5 flex flex-wrap items-center gap-2"><Button variant="outline" className="min-h-11 gap-1.5 px-3 text-xs text-primary" disabled={pending || !member.team_active} aria-label={`${member.status === "ACTIVE" ? "Đổi mã" : "Cấp mã"} cho ${member.seller_name}`} onClick={(event) => { actionTrigger.current = event.currentTarget; setError(""); if (member.status === "ACTIVE") setConfirmation({ action: "rotate", member }); else void issueCode(member); }}><KeyRound className="size-3.5" aria-hidden="true" />{member.status === "ACTIVE" ? "Đổi mã" : "Cấp mã"}</Button>{member.status === "ACTIVE" && <Button variant="ghost" className="min-h-11 px-3 text-xs text-rose-700 hover:bg-rose-50 hover:text-rose-800" disabled={pending} aria-label={`Thu hồi mã của ${member.seller_name}`} onClick={(event) => { actionTrigger.current = event.currentTarget; setError(""); setConfirmation({ action: "revoke", member }); }}>Thu hồi</Button>}{member.updated_at && !Number.isNaN(Date.parse(member.updated_at)) && <p className="ml-auto text-[10px] text-slate-400"><time dateTime={member.updated_at} title={new Date(member.updated_at).toLocaleString("vi-VN")}>{new Date(member.updated_at).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</time></p>}</div>
            </li>)}</ul>}
        {error && !confirmation && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        {success && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{success}</p>}
        {pending && <p role="status" className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Đang xử lý mã bán hàng…</p>}
        <details className="pt-1 text-xs text-slate-500"><summary className="min-h-11 cursor-pointer py-3 font-medium text-slate-600">Cách sử dụng mã bán hàng</summary><p className="pb-1 leading-6">Cấp mã 5 ký tự cho từng thành viên để tạo đơn bán hàng không cần đăng nhập. Mã chỉ hiển thị khi vừa cấp; đổi mã sẽ làm mã cũ mất hiệu lực.</p></details>
      </div>
      <AlertDialog
        open={!!confirmation}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setConfirmation(null);
            setError("");
          }
        }}
      >
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (!issued) actionTrigger.current?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmation?.action === "rotate"
                ? "Đổi mã bán hàng?"
                : "Thu hồi mã bán hàng?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmation?.action === "rotate"
                ? `Mã cũ sẽ mất hiệu lực ngay khi đổi mã cho ${confirmation.member.seller_name}. Hãy gửi mã mới cho thành viên sau khi cấp.`
                : `Mã của ${confirmation?.member.seller_name ?? "thành viên"} sẽ mất hiệu lực. Thành viên cần được cấp mã mới để tiếp tục tạo đơn.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11" disabled={pending}>
              Hủy
            </AlertDialogCancel>
            <AlertDialogAction
              className={`min-h-11 ${confirmation?.action === "revoke" ? "bg-rose-600 text-white hover:bg-rose-700" : ""}`}
              disabled={pending}
              onClick={(event) => {
                event.preventDefault();
                void confirmAction();
              }}
            >
              {pending
                ? "Đang xử lý…"
                : confirmation?.action === "rotate"
                  ? "Đổi mã"
                  : "Thu hồi mã"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Dialog
        open={!!issued}
        onOpenChange={(open) => {
          if (!open) {
            setIssued(null);
            setCopyMessage("");
          }
        }}
      >
        <DialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            actionTrigger.current?.focus();
          }}
        >
          <DialogHeader>
            <span className="mb-1 flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><CheckCircle2 className="size-6" aria-hidden="true" /></span>
            <DialogTitle>Đã cấp mã bán hàng</DialogTitle>
            <DialogDescription>
              Mã của {issued?.sellerName}. Mã chỉ dùng để tạo đơn bán hàng.
            </DialogDescription>
          </DialogHeader>
          <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-sm font-medium text-amber-800">
            Mã chỉ hiển thị lần này.
          </p>
          <p className="select-all rounded-2xl bg-primary/8 px-4 py-6 text-center font-mono text-4xl font-bold tracking-[0.2em] text-primary">
            {issued?.code}
          </p>
          <p className="text-sm text-slate-600">
            Sao chép và gửi riêng cho thành viên trước khi đóng.
          </p>
          {copyMessage && (
            <p role={copyMessage.startsWith("Không thể") ? "alert" : "status"} className={`rounded-xl px-3 py-2.5 text-sm ${copyMessage.startsWith("Không thể") ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-800"}`}>
              {copyMessage}
            </p>
          )}
          <DialogFooter>
            <Button
              className="min-h-11"
              onClick={() => void copyCode()}
            >
              <Copy aria-hidden="true" />
              Sao chép mã
            </Button>
            <Button
              variant="outline"
              className="min-h-11"
              onClick={() => {
                setIssued(null);
                setCopyMessage("");
              }}
            >
              Đã lưu mã
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
