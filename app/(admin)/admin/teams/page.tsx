"use client";

import { campaignLabel } from "@/src/lib/campaign-brand";

import Link from "next/link";
import { useEffect, useState } from "react";
import { isAxiosError } from "axios";
import { AlertCircle, ArrowRight, CalendarDays, Loader2, Plus, RefreshCw, Search, Users } from "lucide-react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { toast } from "@/components/ui/use-toast";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useAdminTeamsList, useCreateAdminTeam } from "@/src/lib/hooks/useAdminTeams";
import type { AdminCreateTeamDto } from "@/lib/api/generated/models";

const PAGE_SIZE = 20;
const initials = (name: string) => name.trim().split(/\s+/).slice(-2).map((part) => part[0]).join("").toLocaleUpperCase("vi-VN");

export default function AdminTeamsPage() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [isActive, setIsActive] = useState<boolean>();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const listQuery = useAdminTeamsList({ page, limit: PAGE_SIZE, q: q.trim() || undefined, isActive });
  const createTeam = useCreateAdminTeam();
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<AdminCreateTeamDto>({ defaultValues: { name: "", code: "" } });
  const isSaving = createTeam.isPending || isSubmitting;
  const teams = listQuery.data?.data ?? [];
  const total = listQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / (listQuery.data?.limit || PAGE_SIZE)));
  useEffect(() => {
    if (listQuery.data && !listQuery.isFetching && !listQuery.isError && page > totalPages) setPage(totalPages);
  }, [listQuery.data, listQuery.isFetching, listQuery.isError, page, totalPages]);
  const clearFilters = () => { setQ(""); setIsActive(undefined); setPage(1); };

  const onSubmit = async (data: AdminCreateTeamDto) => {
    setSubmitError("");
    try {
      await createTeam.mutateAsync({ name: data.name.trim(), code: data.code.trim() });
      setIsCreateOpen(false);
      reset();
      setSuccessMessage(`Đã tạo đội ${data.name.trim()}.`);
      toast({ variant: "success", title: "Đã tạo đội bán hàng", description: data.name.trim() });
    } catch (error) {
      setSubmitError(isAxiosError(error) && error.response?.status === 409 ? "Mã đội này đã được sử dụng. Vui lòng chọn mã khác." : "Không thể tạo đội. Vui lòng kiểm tra kết nối và thử lại.");
    }
  };

  return (
    <Dialog open={isCreateOpen} onOpenChange={(open) => { if (!isSaving) { setIsCreateOpen(open); setSubmitError(""); } }}>
      <div className="space-y-6 sm:space-y-7">
        <PageHeader title="Đội bán hàng" eyebrow="Đội nhóm" description="Kết nối thành viên, điều phối hoạt động và quản lý mã bán hàng của từng đội." actions={<><Button variant="outline" size="icon" onClick={() => void listQuery.refetch()} disabled={listQuery.isFetching} aria-label="Làm mới danh sách đội"><RefreshCw className={listQuery.isFetching ? "animate-spin" : ""} aria-hidden="true" /></Button><DialogTrigger asChild><Button><Plus aria-hidden="true" />Thêm đội</Button></DialogTrigger></>} />
        {successMessage && <p role="status" className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{successMessage}</p>}

        <section aria-label="Tìm kiếm đội" className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1"><label htmlFor="team-search" className="sr-only">Tìm đội</label><Search className="pointer-events-none absolute left-4 top-3.5 size-4 text-slate-400" aria-hidden="true" /><Input id="team-search" type="search" placeholder="Tìm theo tên hoặc mã đội…" value={q} onChange={(event) => { setQ(event.target.value); setPage(1); }} className="h-12 rounded-2xl border-0 bg-white pl-11 shadow-[var(--shadow-control)]" /></div>
          <div className="sm:w-52"><label htmlFor="team-status" className="sr-only">Trạng thái</label><select id="team-status" value={isActive === undefined ? "" : String(isActive)} onChange={(event) => { setIsActive(event.target.value === "" ? undefined : event.target.value === "true"); setPage(1); }} className="h-12 w-full rounded-2xl border-0 bg-white px-4 text-sm text-slate-700 shadow-[var(--shadow-control)] focus:outline-none focus:ring-2 focus:ring-ring"><option value="">Tất cả trạng thái</option><option value="true">Đang hoạt động</option><option value="false">Ngừng hoạt động</option></select></div>
        </section>
        {(q || isActive !== undefined) && teams.length > 0 && <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500"><span>Đang áp dụng bộ lọc · {total} đội</span><Button variant="ghost" className="text-primary" onClick={clearFilters}>Xóa bộ lọc</Button></div>}

        <section aria-label="Danh sách đội bán hàng" aria-busy={listQuery.isFetching}>
          {listQuery.isError ? <div role="alert" className="surface space-y-3 p-8 text-center"><AlertCircle className="mx-auto size-9 text-rose-500" aria-hidden="true" /><p className="text-sm font-medium text-slate-900">Không thể tải danh sách đội.</p><p className="text-sm text-slate-500">Kiểm tra kết nối và thử lại để xem các đội mới nhất.</p><Button variant="outline" onClick={() => void listQuery.refetch()}><RefreshCw aria-hidden="true" />Thử lại</Button></div>
            : listQuery.isLoading ? <p role="status" className="surface flex items-center justify-center gap-2 p-12 text-sm text-slate-500"><Loader2 className="size-5 animate-spin" aria-hidden="true" />Đang tải danh sách đội...</p>
            : teams.length === 0 ? <div className="surface px-5 py-14 text-center"><span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary/8 text-primary"><Users className="size-7" aria-hidden="true" /></span><h2 className="font-semibold text-slate-900">Không tìm thấy đội phù hợp.</h2><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">{q || isActive !== undefined ? "Thử tìm bằng tên hoặc mã khác, hoặc xóa bộ lọc." : "Tạo đội đầu tiên để bắt đầu thêm thành viên và điều phối bán hàng."}</p>{(q || isActive !== undefined) && <Button variant="ghost" className="mt-3 text-primary" onClick={clearFilters}>Xóa bộ lọc</Button>}</div>
            : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{teams.map((team) => <article key={team.id} className="surface group flex flex-col p-5 transition-colors focus-within:bg-primary/5 sm:p-6">
              <div className="mb-5 flex items-center justify-between gap-3"><span className="flex size-12 items-center justify-center rounded-2xl bg-primary/8 text-primary"><Users className="size-6" aria-hidden="true" /></span><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${team.isActive ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}><span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{team.isActive ? "Đang hoạt động" : "Ngừng hoạt động"}</span></div>
              <h2 className="break-words text-xl font-bold tracking-tight text-slate-950">{campaignLabel(team.name)}</h2>
              <p className="mt-2"><code className="inline-block rounded-lg bg-primary/5 px-2.5 py-1 text-xs font-semibold text-primary">{team.code}</code></p>
              <div className="my-5 flex min-h-9 items-center gap-3"><div className="flex -space-x-2">{team.members?.slice(0, 3).map((member) => <span key={member.id} title={member.fullName || member.email || "Thành viên"} className="flex size-8 items-center justify-center rounded-full bg-orange-100 text-[10px] font-semibold text-primary ring-2 ring-white">{member.fullName ? initials(member.fullName) : <Users className="size-3.5" aria-hidden="true" />}</span>)}</div><p className="text-sm text-slate-600">{team.members ? team.members.length ? `${team.members.length} thành viên` : "Chưa có thành viên" : "Xem thành viên của đội"}</p></div>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3"><p className="flex items-center gap-1.5 text-xs text-slate-400">{team.createdAt && !Number.isNaN(Date.parse(team.createdAt)) && <><CalendarDays className="size-3.5" aria-hidden="true" /><time dateTime={team.createdAt}>{new Date(team.createdAt).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</time></>}</p><Link href={`/admin/teams/${team.id}`} aria-label={`Xem đội ${campaignLabel(team.name)}`} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline">Xem chi tiết<ArrowRight className="size-4" aria-hidden="true" /></Link></div>
            </article>)}</div>}
        </section>
        {!listQuery.isError && !listQuery.isLoading && total > 0 && <nav aria-label="Phân trang đội" className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500"><p>Trang {page} / {totalPages} · {total} đội</p><div className="flex gap-2"><Button variant="outline" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1 || listQuery.isFetching}>Trước</Button><Button variant="outline" onClick={() => setPage((value) => value + 1)} disabled={page >= totalPages || listQuery.isFetching}>Sau</Button></div></nav>}
      </div>

      <DialogContent showCloseButton={!isSaving} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader><span className="mb-1 flex size-12 items-center justify-center rounded-2xl bg-primary/8 text-primary"><Users className="size-6" aria-hidden="true" /></span><DialogTitle className="text-xl">Thêm đội bán hàng</DialogTitle><DialogDescription>Tạo đội mới để quản lý thành viên và đơn hàng.</DialogDescription></DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          {submitError && <p role="alert" className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-700">{submitError}</p>}
          <fieldset disabled={isSaving} className="space-y-4">
            <div className="space-y-2"><label htmlFor="new-team-name" className="text-sm font-medium">Tên đội <span aria-hidden="true">*</span></label><Input id="new-team-name" placeholder="Ví dụ: Đội Ánh Dương" aria-invalid={!!errors.name} aria-describedby={errors.name ? "new-team-name-error" : undefined} {...register("name", { validate: (value) => !!value.trim() || "Vui lòng nhập tên đội.", maxLength: { value: 120, message: "Tên đội tối đa 120 ký tự." } })} />{errors.name && <p id="new-team-name-error" role="alert" className="text-sm text-rose-700">{errors.name.message}</p>}</div>
            <div className="space-y-2"><label htmlFor="new-team-code" className="text-sm font-medium">Mã đội <span aria-hidden="true">*</span></label><Input id="new-team-code" placeholder="VD: TEAM-A" className="font-mono" aria-invalid={!!errors.code} aria-describedby="new-team-code-help" {...register("code", { validate: (value) => !!value.trim() || "Vui lòng nhập mã đội.", maxLength: { value: 40, message: "Mã đội tối đa 40 ký tự." } })} /><p id="new-team-code-help" role={errors.code ? "alert" : undefined} className={`text-xs leading-5 ${errors.code ? "text-rose-700" : "text-slate-500"}`}>{errors.code?.message ?? "Mã riêng của đội, tối đa 40 ký tự."}</p></div>
          </fieldset>
          <DialogFooter><Button type="button" variant="outline" disabled={isSaving} onClick={() => setIsCreateOpen(false)}>Hủy</Button><Button type="submit" disabled={isSaving}>{isSaving && <Loader2 className="animate-spin" aria-hidden="true" />}{isSaving ? "Đang tạo..." : "Tạo đội"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
