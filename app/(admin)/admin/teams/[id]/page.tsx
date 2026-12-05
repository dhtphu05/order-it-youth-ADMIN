"use client";

import { campaignLabel } from "@/src/lib/campaign-brand";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useRef, useState } from "react";
import { isAxiosError } from "axios";
import {
  ArrowLeft,
  ChevronRight,
  ChevronDown,
  CalendarDays,
  ShieldCheck,
  UserRound,
  UserPlus,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Users,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { toast } from "@/components/ui/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
  useAdminTeamDetail,
  useAddTeamMember,
  useRemoveTeamMember,
  useUpdateTeamMemberRole,
} from "@/src/lib/hooks/useAdminTeams";
import { useAdminUsersList } from "@/src/lib/hooks/useAdminUsers";
import { TeamSalesCodes } from "@/components/admin/team-sales-codes";
import type {
  AdminAddTeamMemberDto,
  AdminTeamMemberDto,
} from "@/lib/api/generated/models";

const ROLE_LABELS: Record<string, string> = {
  STAFF: "Nhân viên",
  MANAGER: "Trưởng nhóm",
  SHIPPER: "Nhân viên",
  ADMIN: "Quản trị viên",
};

export default function AdminTeamDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const teamQuery = useAdminTeamDetail(id);
  const addMember = useAddTeamMember();
  const removeMember = useRemoveTeamMember();
  const updateRole = useUpdateTeamMemberRole();
  const [roleEdit, setRoleEdit] = useState<{ member: AdminTeamMemberDto; role: "MANAGER" | "STAFF" } | null>(null);
  const [roleEditError, setRoleEditError] = useState("");
  const roleTrigger = useRef<HTMLButtonElement | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [userSearchQ, setUserSearchQ] = useState("");
  const [addError, setAddError] = useState("");
  const [removeError, setRemoveError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [memberToRemove, setMemberToRemove] =
    useState<AdminTeamMemberDto | null>(null);
  const removeTriggerRef = useRef<HTMLButtonElement | null>(null);
  const usersQuery = useAdminUsersList(
    { q: userSearchQ.trim() || undefined, limit: 10, page: 1 },
    { enabled: isAddOpen },
  );
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AdminAddTeamMemberDto>({
    defaultValues: { role: "STAFF", userId: "" },
  });
  const selectedUserId = watch("userId");
  const isAdding = addMember.isPending || isSubmitting;
  const [isRemoving, setIsRemoving] = useState(false);

  const handleAddOpenChange = (open: boolean) => {
    if (isAdding) return;
    setIsAddOpen(open);
    setAddError("");
    if (open) {
      reset({ role: "STAFF", userId: "" });
      setUserSearchQ("");
    }
  };

  const onAddSubmit = async (data: AdminAddTeamMemberDto) => {
    setAddError("");
    try {
      await addMember.mutateAsync({ id, data });
      setIsAddOpen(false);
      reset({ role: "STAFF", userId: "" });
      setSuccessMessage("Đã thêm thành viên vào đội.");
      toast({ variant: "success", title: "Đã thêm thành viên vào đội" });
    } catch (error) {
      setAddError(
        isAxiosError(error) && error.response?.status === 409
          ? "Tài khoản này đã là thành viên của đội. Vui lòng chọn tài khoản khác."
          : "Không thể thêm thành viên. Vui lòng kiểm tra kết nối và thử lại.",
      );
    }
  };

  const onRemoveMember = async () => {
    if (!memberToRemove) return;
    setRemoveError("");
    setIsRemoving(true);
    try {
      await removeMember.mutateAsync({ id, memberId: memberToRemove.id });
      setMemberToRemove(null);
      setSuccessMessage("Đã xóa thành viên khỏi đội.");
      toast({ variant: "success", title: "Đã xóa thành viên khỏi đội", description: memberToRemove.fullName || memberToRemove.email });
    } catch {
      setRemoveError("Không thể xóa thành viên. Vui lòng thử lại.");
    } finally {
      setIsRemoving(false);
    }
  };

  async function saveRole() {
    if (!roleEdit || roleEdit.member.role === roleEdit.role || updateRole.isPending) return;
    setRoleEditError("");
    try {
      await updateRole.mutateAsync({ id, memberId: roleEdit.member.id, role: roleEdit.role });
      setRoleEdit(null);
      setSuccessMessage("Đã cập nhật vai trò trong đội.");
      toast({ variant: "success", title: "Đã cập nhật vai trò trong đội" });
    } catch (error) {
      const message: unknown = isAxiosError(error) ? error.response?.data?.message : undefined;
      setRoleEditError(typeof message === "string" ? message : "Không thể cập nhật vai trò. Vui lòng thử lại.");
    }
  }

  if (teamQuery.isLoading)
    return (
      <p
        role="status"
        className="flex items-center justify-center gap-2 p-10 text-sm text-slate-600"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Đang tải thông tin đội...
      </p>
    );
  if (teamQuery.isError || !teamQuery.data)
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" className="min-h-11">
          <Link href="/admin/teams">
            <ArrowLeft aria-hidden="true" />
            Danh sách đội
          </Link>
        </Button>
        <div
          role="alert"
          className="space-y-3 rounded-3xl bg-red-50 p-8 text-center"
        >
          <p className="text-sm text-red-700">Không thể tải thông tin đội.</p>
          <Button
            variant="outline"
            className="min-h-11"
            onClick={() => void teamQuery.refetch()}
          >
            <RefreshCw aria-hidden="true" />
            Thử lại
          </Button>
        </div>
      </div>
    );
  const team = teamQuery.data;
  const teamName = campaignLabel(team.name);
  const members = team.members ?? [];
  const managers = members.filter((member) => member.role === "MANAGER").length;
  const staff = members.filter((member) => member.role === "STAFF").length;
  const initials = (name?: string) => name?.trim().split(/\s+/).slice(-2).map((part) => part[0]).join("").toLocaleUpperCase("vi-VN") || "?";
  const dateLabel = (value?: string) => value && !Number.isNaN(Date.parse(value)) ? new Date(value).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) : "—";
  const roleClass = (role: string) => role === "MANAGER" ? "bg-primary/10 text-primary" : "bg-slate-100 text-slate-600";
  const removeButton = (member: AdminTeamMemberDto) => <Button variant="ghost" size="icon" className="shrink-0 text-slate-400 hover:bg-rose-50 hover:text-rose-700" onClick={(event) => { removeTriggerRef.current = event.currentTarget; setMemberToRemove(member); setRemoveError(""); }} disabled={isRemoving} aria-label={`Xóa ${member.fullName || member.email || "thành viên"} khỏi đội`}><Trash2 className="size-4" aria-hidden="true" /></Button>;

  const editRoleButton = (member: AdminTeamMemberDto) => {
    if (member.role !== "STAFF" && member.role !== "MANAGER") return null;
    const role = member.role;
    return (
      <Button variant="ghost" size="icon" className="min-h-11 min-w-11 shrink-0 text-slate-500 hover:bg-primary/10 hover:text-primary"
        onClick={(event) => {
          roleTrigger.current = event.currentTarget;
          setRoleEdit({ member, role });
          setRoleEditError("");
        }}
        aria-label={`Đổi vai trò ${member.fullName || member.email || "thành viên"}`}
        title="Đổi vai trò">
        <Pencil className="size-4" aria-hidden="true" />
      </Button>
    );
  };
  const memberActions = (member: AdminTeamMemberDto) => (
    <div className="flex shrink-0 flex-wrap justify-end">{editRoleButton(member)}{removeButton(member)}</div>
  );

  return (
    <div className="space-y-6">
      <nav aria-label="Đường dẫn" className="flex min-w-0 items-center gap-2 text-sm text-slate-500"><Link href="/admin/teams" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg hover:text-primary"><ArrowLeft className="size-4" aria-hidden="true" />Danh sách đội</Link><ChevronRight className="size-3.5 shrink-0" aria-hidden="true" /><span aria-current="page" className="truncate text-slate-700">{teamName}</span></nav>
      <section className="space-y-5" aria-label="Hồ sơ đội">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5"><span className="flex size-16 shrink-0 items-center justify-center rounded-[20px] bg-primary/10 text-2xl font-bold tracking-tight text-primary">{initials(teamName)}</span><div className="min-w-0 flex-1"><PageHeader title={teamName} eyebrow="Đội bán hàng" description={<span>Mã đội: <code className="font-semibold text-slate-700">{team.code}</code></span>} actions={<><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${team.isActive ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}><span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{team.isActive ? "Đang hoạt động" : "Ngừng hoạt động"}</span><Button variant="outline" size="icon" onClick={() => void teamQuery.refetch()} disabled={teamQuery.isFetching} aria-label="Làm mới thông tin đội"><RefreshCw className={teamQuery.isFetching ? "animate-spin" : ""} aria-hidden="true" /></Button></>} /></div></div>
        <div className="grid grid-cols-3 gap-2 sm:gap-3"><p className="surface flex flex-col items-center justify-center gap-2 px-2 py-3 text-center text-xs font-semibold text-slate-700 sm:flex-row sm:justify-start sm:gap-3 sm:px-4 sm:py-4 sm:text-left sm:text-sm"><span className="flex size-10 items-center justify-center rounded-xl bg-primary/8 text-primary"><Users className="size-5" aria-hidden="true" /></span>{members.length} thành viên</p><p className="surface flex flex-col items-center justify-center gap-2 px-2 py-3 text-center text-xs font-semibold text-slate-700 sm:flex-row sm:justify-start sm:gap-3 sm:px-4 sm:py-4 sm:text-left sm:text-sm"><span className="flex size-10 items-center justify-center rounded-xl bg-primary/8 text-primary"><ShieldCheck className="size-5" aria-hidden="true" /></span>{managers} trưởng nhóm</p><p className="surface flex flex-col items-center justify-center gap-2 px-2 py-3 text-center text-xs font-semibold text-slate-700 sm:flex-row sm:justify-start sm:gap-3 sm:px-4 sm:py-4 sm:text-left sm:text-sm"><span className="flex size-10 items-center justify-center rounded-xl bg-primary/8 text-primary"><UserRound className="size-5" aria-hidden="true" /></span>{staff} nhân viên</p></div>
      </section>
      {successMessage && <p role="status" className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{successMessage}</p>}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(340px,1fr)]">
        <Dialog open={isAddOpen} onOpenChange={handleAddOpenChange}>
          <section className="surface overflow-hidden" aria-labelledby="team-members-title">
            <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-6"><div><h2 id="team-members-title" className="text-lg font-bold tracking-tight text-slate-950">Thành viên</h2><p className="mt-1 text-sm text-slate-500">{members.length} thành viên trong đội</p></div><DialogTrigger asChild><Button id="add-team-member"><Plus aria-hidden="true" />Thêm thành viên</Button></DialogTrigger></div>
            {members.length ? <>
              <div className="divide-y divide-slate-100 px-4 md:hidden">{members.map((member) => <article key={member.id} className="flex items-start gap-3 py-4"><span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/8 text-xs font-semibold text-primary">{initials(member.fullName)}</span><div className="min-w-0 flex-1"><h3 className="break-words text-sm font-semibold text-slate-900">{member.fullName || "Chưa có tên"}</h3><p className="mt-0.5 break-all text-xs text-slate-500">{member.email || "—"}</p><span className={`mt-2 inline-block rounded-full px-2 py-1 text-[11px] font-medium ${roleClass(member.role)}`}>{ROLE_LABELS[member.role] ?? member.role}</span></div>{memberActions(member)}</article>)}</div>
              <div className="hidden overflow-x-auto px-2 pb-2 md:block"><table className="data-table w-full text-left text-sm"><caption className="sr-only">Thành viên đội {teamName}</caption><thead><tr><th scope="col">Thành viên</th><th scope="col">Vai trò trong đội</th><th scope="col" className="text-right"><span className="sr-only">Thao tác</span></th></tr></thead><tbody>{members.map((member) => <tr key={member.id}><td><div className="flex min-w-0 items-center gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/8 text-xs font-semibold text-primary">{initials(member.fullName)}</span><div className="min-w-0"><p className="break-words font-semibold text-slate-900">{member.fullName || "Chưa có tên"}</p><p className="mt-0.5 break-all text-xs text-slate-500">{member.email || "—"}</p></div></div></td><td><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${roleClass(member.role)}`}>{ROLE_LABELS[member.role] ?? member.role}</span></td><td className="text-right">{memberActions(member)}</td></tr>)}</tbody></table></div>
            </> : <div className="px-5 pb-10 pt-5 text-center"><Users className="mx-auto mb-3 size-9 text-primary/50" aria-hidden="true" /><p className="font-medium text-slate-900">Đội chưa có thành viên.</p><p className="mt-2 text-sm text-slate-500">Thêm thành viên để bắt đầu phân công đơn hàng.</p></div>}
          </section>
        <DialogContent
          showCloseButton={!isAdding}
          className="max-h-[90dvh] overflow-y-auto"
        >
          <DialogHeader>
            <DialogTitle>Thêm thành viên</DialogTitle>
            <DialogDescription>
              Chọn một tài khoản và vai trò trong đội {teamName}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onAddSubmit)} className="space-y-5">
            <fieldset disabled={isAdding} className="space-y-5">
            {addError && (
              <p
                role="alert"
                className="rounded-2xl bg-red-50 p-4 text-sm text-red-700"
              >
                {addError}
              </p>
            )}
            <div className="space-y-2">
              <label htmlFor="member-search" className="text-sm font-medium">
                Tìm tài khoản
              </label>
              <Input
                id="member-search"
                type="search"
                placeholder="Họ tên, email hoặc số điện thoại"
                value={userSearchQ}
                onChange={(e) => {
                  setUserSearchQ(e.target.value);
                  setValue("userId", "");
                }}
                className="min-h-11"
                aria-describedby="member-search-help"
              />
              <p id="member-search-help" className="text-sm text-slate-500">
                Hiển thị tối đa 10 kết quả. Nhập từ khóa để tìm tài khoản khác.
              </p>
            </div>
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium">
                Chọn tài khoản
              </legend>
              <div className="surface-inset max-h-56 overflow-y-auto rounded-2xl divide-y divide-white">
                {usersQuery.isLoading ? (
                  <p role="status" className="p-4 text-sm text-slate-600">
                    Đang tải tài khoản...
                  </p>
                ) : usersQuery.isError ? (
                  <div role="alert" className="space-y-2 p-4">
                    <p className="text-sm text-red-700">
                      Không thể tải danh sách tài khoản.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      onClick={() => void usersQuery.refetch()}
                    >
                      Thử lại
                    </Button>
                  </div>
                ) : (
                  usersQuery.data?.data.map((user) => {
                    const isMember = team.members?.some(
                      (member) => member.userId === user.id,
                    );
                    return (
                      <label
                        key={user.id}
                        className={`flex min-h-14 cursor-pointer items-center gap-3 px-3 py-3 ${isMember ? "cursor-not-allowed bg-slate-50 opacity-60" : selectedUserId === user.id ? "bg-primary/10" : "hover:bg-slate-50"}`}
                      >
                        <input
                          type="radio"
                          value={user.id}
                          disabled={isMember || isAdding}
                          className="size-4 shrink-0 accent-primary"
                          {...register("userId", {
                            required: "Vui lòng chọn một tài khoản.",
                          })}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium text-slate-900">
                            {user.full_name || "Chưa có tên"}
                          </span>
                          <span className="block break-all text-sm text-slate-600">
                            {user.email}
                          </span>
                          {isMember && (
                            <span className="block text-xs text-slate-500">
                              Đã ở trong đội
                            </span>
                          )}
                        </span>
                      </label>
                    );
                  })
                )}
                {!usersQuery.isLoading &&
                  !usersQuery.isError &&
                  !usersQuery.data?.data.length && (
                    <p className="p-4 text-sm text-slate-600">
                      Không tìm thấy tài khoản phù hợp.
                    </p>
                  )}
              </div>
              {errors.userId && (
                <p role="alert" className="text-sm text-red-700">
                  {errors.userId.message}
                </p>
              )}
            </fieldset>
            <div className="space-y-2">
              <label htmlFor="member-role" className="text-sm font-medium">
                Vai trò trong đội
              </label>
              <select
                id="member-role"
                className="min-h-11 w-full rounded-xl border-0 bg-muted/70 px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary"
                {...register("role", { required: true })}
              >
                <option value="STAFF">Nhân viên</option>
                <option value="MANAGER">Trưởng nhóm</option>
              </select>
            </div>
            </fieldset>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={isAdding}
                onClick={() => handleAddOpenChange(false)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                className="min-h-11"
                disabled={isAdding || !selectedUserId || usersQuery.isFetching}
              >
                {isAdding && (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                )}
                {isAdding ? "Đang thêm..." : "Thêm thành viên"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>

        </Dialog>
        <TeamSalesCodes teamId={id} memberIds={members.map((member) => member.id)} />
      </div>

      <details className="surface group px-5 sm:px-6"><summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-lg py-4 text-sm font-semibold text-slate-700 focus-visible:outline-2 focus-visible:outline-ring"><CalendarDays className="size-4 text-slate-400" aria-hidden="true" />Thông tin bổ sung<ChevronDown className="ml-auto size-4 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" /></summary><dl className="grid gap-4 border-t border-slate-100 py-5 text-sm sm:grid-cols-2"><div><dt className="text-slate-500">Ngày tạo đội</dt><dd className="mt-1 text-slate-800">{dateLabel(team.createdAt)}</dd></div><div><dt className="text-slate-500">Cập nhật gần nhất</dt><dd className="mt-1 text-slate-800">{dateLabel(team.updatedAt)}</dd></div></dl></details>
      <Dialog open={roleEdit !== null} onOpenChange={(open) => {
        if (!open && !updateRole.isPending) setRoleEdit(null);
      }}>
        <DialogContent showCloseButton={!updateRole.isPending} onCloseAutoFocus={(event) => {
          if (roleTrigger.current?.isConnected) { event.preventDefault(); roleTrigger.current.focus(); }
        }}>
          <DialogHeader>
            <DialogTitle>Đổi vai trò trong đội</DialogTitle>
            <DialogDescription className="break-words">
              {roleEdit?.member.fullName || roleEdit?.member.email || "Thành viên"} · {teamName}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(event) => { event.preventDefault(); void saveRole(); }} className="space-y-4">
            <label className="grid gap-1.5 text-sm font-medium">
              Vai trò mới
              <select value={roleEdit?.role ?? "STAFF"} disabled={updateRole.isPending}
                className="min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring"
                onChange={(event) => {
                  const role = event.target.value;
                  if (roleEdit && (role === "STAFF" || role === "MANAGER")) {
                    setRoleEdit({ ...roleEdit, role });
                    setRoleEditError("");
                  }
                }}>
                <option value="STAFF">Nhân viên</option>
                <option value="MANAGER">Trưởng nhóm</option>
              </select>
            </label>
            {roleEditError && <p role="alert" className="break-words rounded-lg bg-red-50 p-3 text-sm text-red-700">{roleEditError}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" className="min-h-11" disabled={updateRole.isPending} onClick={() => setRoleEdit(null)}>Quay lại</Button>
              <Button type="submit" className="min-h-11" disabled={!roleEdit || roleEdit.member.role === roleEdit.role || updateRole.isPending}>
                {updateRole.isPending ? "Đang lưu…" : "Lưu vai trò"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={!!memberToRemove}
        onOpenChange={(open) => {
          if (!open && !isRemoving) {
            setMemberToRemove(null);
            setRemoveError("");
          }
        }}
      >
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const trigger = removeTriggerRef.current;
            if (trigger?.isConnected) trigger.focus();
            else document.getElementById("add-team-member")?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa thành viên khỏi đội?</AlertDialogTitle>
            <AlertDialogDescription>
              {memberToRemove?.fullName ||
                memberToRemove?.email ||
                "Thành viên này"}{" "}
              sẽ không còn thuộc đội {teamName}. Tài khoản vẫn được giữ lại.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {removeError && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              {removeError}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11" disabled={isRemoving}>
              Hủy
            </AlertDialogCancel>
            <AlertDialogAction
              className="min-h-11 bg-red-600 text-white hover:bg-red-700"
              disabled={isRemoving}
              onClick={(event) => {
                event.preventDefault();
                void onRemoveMember();
              }}
            >
              {isRemoving && (
                <Loader2 className="animate-spin" aria-hidden="true" />
              )}
              {isRemoving ? "Đang xóa..." : "Xóa khỏi đội"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
