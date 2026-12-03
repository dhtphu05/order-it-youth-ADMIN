"use client";

import { useState } from "react";
import { isAxiosError } from "axios";
import {
  CircleCheck,
  Clock3,
  KeyRound,
  Loader2,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { toast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";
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
  useAdminUsersList,
  useCreateAdminUser,
  type AdminUsersControllerListParams,
  type AdminUserResponseDto,
} from "@/src/lib/hooks/useAdminUsers";
import { userFormSchema, type UserForm } from "./form";

const PAGE_SIZE = 20;
const ROLE_LABELS = {
  ADMIN: "Quản trị viên",
  STAFF: "Nhân viên",
};

const ROLE_APPEARANCE = {
  ADMIN: { icon: ShieldCheck, tone: "bg-secondary text-secondary-foreground" },
  STAFF: { icon: UsersRound, tone: "bg-emerald-50 text-emerald-800" },
};

function UserRole({ role }: { role: AdminUserResponseDto["role"] }) {
  const displayRole = role === "SHIPPER" ? "STAFF" : role;
  const { icon: Icon, tone } = ROLE_APPEARANCE[displayRole];
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold",
        tone,
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {ROLE_LABELS[displayRole]}
    </span>
  );
}

function UserIdentity({ user }: { user: AdminUserResponseDto }) {
  const name = user.full_name?.trim();
  const initials = name
    ? name
        .split(/\s+/)
        .slice(-2)
        .map((part) => part[0])
        .join("")
        .toUpperCase()
    : user.email.slice(0, 1).toUpperCase();
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span
        aria-hidden="true"
        className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-sm font-semibold text-secondary-foreground md:size-10"
      >
        {initials}
      </span>
      <div className="min-w-0">
        <p className="break-words font-semibold text-foreground">
          {name || "Chưa có tên"}
        </p>
        <p className="mt-1 break-all text-sm text-muted-foreground">
          {user.email}
        </p>
      </div>
    </div>
  );
}

function UserCreatedAt({ value }: { value?: string }) {
  if (!value || Number.isNaN(Date.parse(value))) return <span>—</span>;
  return (
    <time dateTime={value}>
      {new Date(value).toLocaleString("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })}
    </time>
  );
}

export default function AdminUsersPage() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [role, setRole] = useState<AdminUsersControllerListParams["role"]>();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const listQuery = useAdminUsersList({
    page,
    limit: PAGE_SIZE,
    q: q.trim() || undefined,
    role,
  });
  const createUser = useCreateAdminUser();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<UserForm>({
    resolver: zodResolver(userFormSchema),
    defaultValues: {
      role: "STAFF",
      full_name: "",
      email: "",
      phone: "",
      password: "",
    },
  });
  const isSaving = createUser.isPending || isSubmitting;
  const totalPages = Math.max(
    1,
    Math.ceil(
      (listQuery.data?.total ?? 0) / (listQuery.data?.limit || PAGE_SIZE),
    ),
  );

  const onSubmit = async (data: UserForm) => {
    setSubmitError("");
    try {
      await createUser.mutateAsync({
        full_name: data.full_name.trim(),
        email: data.email.trim(),
        password: data.password,
        phone: data.phone.trim() || undefined,
        role: data.role,
      });
      setIsCreateOpen(false);
      reset({
        role: "STAFF",
        full_name: "",
        email: "",
        phone: "",
        password: "",
      });
      setSuccessMessage(`Đã tạo tài khoản cho ${data.full_name.trim()}.`);
      toast({
        variant: "success",
        title: "Đã tạo tài khoản",
        description: data.full_name.trim(),
      });
    } catch (error) {
      const message = isAxiosError<{ message?: string }>(error)
        ? error.response?.data?.message
        : undefined;
      setSubmitError(
        message === "EMAIL_TAKEN"
          ? "Email này đã được sử dụng. Vui lòng nhập email khác."
          : "Không thể tạo tài khoản. Vui lòng kiểm tra kết nối và thử lại.",
      );
    }
  };

  const clearFilters = () => {
    setQ("");
    setRole(undefined);
    setPage(1);
  };
  const users = listQuery.data?.data ?? [];

  return (
    <Dialog
      open={isCreateOpen}
      onOpenChange={(open) => {
        if (!isSaving) {
          setIsCreateOpen(open);
          setSubmitError("");
        }
      }}
    >
      <div className="space-y-6">
        <PageHeader
          title="Tài khoản"
          eyebrow="Quản lý truy cập"
          description="Quản lý người dùng và vai trò truy cập hệ thống."
          actions={
            <DialogTrigger asChild>
              <Button>
                <Plus aria-hidden="true" />
                Thêm tài khoản
              </Button>
            </DialogTrigger>
          }
        />
        {successMessage && (
          <p
            role="status"
            aria-live="off"
            className="flex items-start gap-2 text-sm text-emerald-800"
          >
            <CircleCheck
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            {successMessage}
          </p>
        )}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <label htmlFor="user-search" className="sr-only">
              Tìm tài khoản
            </label>
            <Input
              id="user-search"
              type="search"
              placeholder="Tìm họ tên, số điện thoại hoặc email…"
              value={q}
              onChange={(event) => {
                setQ(event.target.value);
                setPage(1);
              }}
              className="bg-card pl-12"
            />
          </div>
          <div className="flex min-w-0 items-center gap-2 sm:shrink-0">
            <label htmlFor="user-role-filter" className="sr-only">
              Vai trò
            </label>
            <select
              id="user-role-filter"
              value={role ?? ""}
              onChange={(event) => {
                const value = event.target.value;
                setRole(
                  value === "ADMIN" || value === "STAFF"
                    ? value
                    : undefined,
                );
                setPage(1);
              }}
              className="h-12 min-w-0 flex-1 rounded-xl bg-card px-4 text-sm shadow-[var(--shadow-control)] focus-visible:outline-2 focus-visible:outline-primary sm:w-48"
            >
              <option value="">Tất cả vai trò</option>
              {Object.entries(ROLE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            {(q || role) && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Xóa bộ lọc tài khoản"
                title="Xóa bộ lọc"
                onClick={clearFilters}
              >
                <X aria-hidden="true" />
              </Button>
            )}
            <Button
              variant="outline"
              size="icon"
              aria-label="Làm mới tài khoản"
              title="Làm mới"
              onClick={() => void listQuery.refetch()}
              disabled={listQuery.isFetching}
            >
              <RefreshCw
                aria-hidden="true"
                className={listQuery.isFetching ? "animate-spin" : undefined}
              />
            </Button>
          </div>
        </div>
        <section
          className="surface overflow-hidden"
          aria-labelledby="account-list-title"
          aria-busy={listQuery.isFetching}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3 pt-5 sm:px-6">
            <div>
              <h2
                id="account-list-title"
                className="text-lg font-semibold tracking-tight"
              >
                Danh sách tài khoản
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {q || role
                  ? "Kết quả theo bộ lọc hiện tại."
                  : "Thông tin liên hệ và vai trò của từng thành viên."}
              </p>
            </div>
            {!listQuery.isLoading && !listQuery.isError && listQuery.data && (
              <span className="rounded-full bg-muted px-3 py-1.5 text-xs font-semibold text-muted-foreground">
                {listQuery.data.total} tài khoản
              </span>
            )}
          </div>
          {listQuery.isError ? (
            <div
              role="alert"
              className="flex min-h-64 flex-col items-center justify-center gap-3 p-6 text-center"
            >
              <span className="flex size-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-700">
                <Users className="size-6" aria-hidden="true" />
              </span>
              <p className="font-medium">Không thể tải danh sách tài khoản.</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                Kiểm tra kết nối và thử tải lại danh sách.
              </p>
              <Button
                variant="secondary"
                onClick={() => void listQuery.refetch()}
                disabled={listQuery.isFetching}
              >
                <RefreshCw aria-hidden="true" />
                Thử lại
              </Button>
            </div>
          ) : listQuery.isLoading ? (
            <p
              role="status"
              className="flex min-h-64 items-center justify-center gap-2 p-6 text-sm text-muted-foreground"
            >
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Đang tải tài khoản...
            </p>
          ) : (
            <>
              {listQuery.isFetching && (
                <p
                  role="status"
                  className="px-5 py-2 text-xs text-muted-foreground sm:px-6"
                >
                  Đang cập nhật danh sách…
                </p>
              )}
              {!users.length ? (
                <div className="flex min-h-64 flex-col items-center justify-center gap-3 p-6 text-center">
                  <span className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-primary">
                    <Users className="size-6" aria-hidden="true" />
                  </span>
                  <p className="font-semibold">
                    Không tìm thấy tài khoản phù hợp.
                  </p>
                  <p className="max-w-sm text-sm text-muted-foreground">
                    {q || role
                      ? "Thử từ khóa hoặc vai trò khác để tìm thành viên."
                      : "Thêm tài khoản đầu tiên để bắt đầu quản lý đội ngũ."}
                  </p>
                  {(q || role) && (
                    <Button variant="secondary" onClick={clearFilters}>
                      Xóa bộ lọc
                    </Button>
                  )}
                </div>
              ) : (
                <>
                  <div className="hidden overflow-x-auto px-3 pb-2 md:block">
                    <table className="data-table w-full min-w-[680px] text-left text-sm [&_tbody_td]:py-3">
                      <caption className="sr-only">
                        Danh sách tài khoản trên desktop
                      </caption>
                      <thead>
                        <tr>
                          <th scope="col">Tài khoản</th>
                          <th scope="col">Vai trò</th>
                          <th scope="col">Số điện thoại</th>
                          <th scope="col">Ngày tạo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {users.map((user) => (
                          <tr key={user.id}>
                            <td className="max-w-xs">
                              <UserIdentity user={user} />
                            </td>
                            <td className="whitespace-nowrap">
                              <UserRole role={user.role} />
                            </td>
                            <td className="whitespace-nowrap text-muted-foreground">
                              {user.phone ? (
                                <a
                                  href={`tel:${user.phone}`}
                                  className="inline-flex min-h-11 items-center gap-2 text-primary hover:underline"
                                >
                                  <Phone
                                    className="size-4"
                                    aria-hidden="true"
                                  />
                                  {user.phone}
                                </a>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="whitespace-nowrap text-xs text-muted-foreground">
                              <UserCreatedAt value={user.created_at} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <ul
                    aria-label="Tài khoản trên di động"
                    className="space-y-3 px-4 pb-4 md:hidden"
                  >
                    {users.map((user) => (
                      <li key={user.id} className="rounded-2xl bg-muted/40 p-4">
                        <div className="space-y-3">
                          <UserIdentity user={user} />
                          <UserRole role={user.role} />
                        </div>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border/60 pt-2">
                          {user.phone ? (
                            <a
                              href={`tel:${user.phone}`}
                              className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary"
                            >
                              <Phone className="size-4" aria-hidden="true" />
                              {user.phone}
                            </a>
                          ) : (
                            <p className="py-2 text-xs text-muted-foreground">
                              Chưa có số điện thoại
                            </p>
                          )}
                          <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Clock3
                              className="size-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <UserCreatedAt value={user.created_at} />
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <div className="flex flex-col gap-3 border-t border-border/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <p className="text-sm text-muted-foreground">
                  Trang {page} / {totalPages} · {listQuery.data?.total ?? 0} tài
                  khoản
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                    disabled={page <= 1 || listQuery.isFetching}
                  >
                    Trước
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setPage((value) => value + 1)}
                    disabled={page >= totalPages || listQuery.isFetching}
                  >
                    Sau
                  </Button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
      <DialogContent
        showCloseButton={!isSaving}
        className="flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden sm:max-w-xl"
      >
        <DialogHeader>
          <span
            aria-hidden="true"
            className="mb-1 flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary"
          >
            <Users className="size-6" />
          </span>
          <DialogTitle>Thêm tài khoản</DialogTitle>
          <DialogDescription>
            Nhập thông tin đăng nhập và chọn vai trò cho thành viên mới.
          </DialogDescription>
        </DialogHeader>
        <form
          method="post"
          onSubmit={handleSubmit(onSubmit)}
          className="flex min-h-0 flex-col gap-5"
          noValidate
          aria-busy={isSaving}
        >
          <div className="min-h-0 space-y-5 overflow-y-auto overscroll-contain pr-1">
            {submitError && (
              <p
                role="alert"
                className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-800"
              >
                {submitError}
              </p>
            )}
            <fieldset
              disabled={isSaving}
              className="min-w-0 space-y-4 border-0 p-0"
            >
              <legend className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <UsersRound
                  className="size-4 text-primary"
                  aria-hidden="true"
                />
                Thông tin cá nhân
              </legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label
                    htmlFor="new-user-name"
                    className="text-sm font-medium"
                  >
                    Họ tên <span aria-hidden="true">*</span>
                  </label>
                  <Input
                    id="new-user-name"
                    autoComplete="name"
                    placeholder="Ví dụ: Nguyễn Minh Anh"
                    aria-invalid={!!errors.full_name}
                    aria-describedby={
                      errors.full_name ? "new-user-name-error" : undefined
                    }
                    {...register("full_name")}
                  />
                  {errors.full_name && (
                    <p
                      id="new-user-name-error"
                      role="alert"
                      className="text-sm text-rose-700"
                    >
                      {errors.full_name.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="new-user-phone"
                    className="text-sm font-medium"
                  >
                    Số điện thoại{" "}
                    <span className="font-normal text-muted-foreground">
                      (tùy chọn)
                    </span>
                  </label>
                  <Input
                    id="new-user-phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="Ví dụ: 090 123 4567"
                    {...register("phone")}
                  />
                </div>
              </div>
            </fieldset>
            <fieldset
              disabled={isSaving}
              className="min-w-0 space-y-4 border-0 p-0"
            >
              <legend className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <KeyRound className="size-4 text-primary" aria-hidden="true" />
                Thông tin đăng nhập
              </legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label
                    htmlFor="new-user-email"
                    className="text-sm font-medium"
                  >
                    Email <span aria-hidden="true">*</span>
                  </label>
                  <Input
                    id="new-user-email"
                    type="email"
                    autoComplete="email"
                    placeholder="ten@donvi.com"
                    aria-invalid={!!errors.email}
                    aria-describedby={
                      errors.email ? "new-user-email-error" : undefined
                    }
                    {...register("email")}
                  />
                  {errors.email && (
                    <p
                      id="new-user-email-error"
                      role="alert"
                      className="text-sm text-rose-700"
                    >
                      {errors.email.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="new-user-password"
                    className="text-sm font-medium"
                  >
                    Mật khẩu <span aria-hidden="true">*</span>
                  </label>
                  <Input
                    id="new-user-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Tạo mật khẩu có ít nhất 6 ký tự"
                    aria-invalid={!!errors.password}
                    aria-describedby="new-user-password-help"
                    {...register("password")}
                  />
                  <p
                    id="new-user-password-help"
                    role={errors.password ? "alert" : undefined}
                    className={cn(
                      "text-xs",
                      errors.password
                        ? "text-rose-700"
                        : "text-muted-foreground",
                    )}
                  >
                    {errors.password?.message ??
                      "Ít nhất 6 ký tự. Thành viên dùng mật khẩu này để đăng nhập."}
                  </p>
                </div>
              </div>
            </fieldset>
            <fieldset
              disabled={isSaving}
              className="min-w-0 rounded-2xl border-0 bg-muted/50 p-4"
            >
              <legend className="sr-only">Quyền truy cập</legend>
              <label
                htmlFor="new-user-role"
                className="mb-2 flex items-center gap-2 text-sm font-semibold"
              >
                <ShieldCheck
                  className="size-4 text-primary"
                  aria-hidden="true"
                />
                Vai trò
              </label>
              <select
                id="new-user-role"
                className="h-12 w-full rounded-xl border border-input bg-card px-3 text-base focus-visible:outline-2 focus-visible:outline-primary sm:text-sm"
                {...register("role")}
              >
                {Object.entries(ROLE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                Tài khoản sẽ mở khu vực tương ứng sau khi đăng nhập.
              </p>
            </fieldset>
          </div>
          <DialogFooter className="shrink-0">
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => setIsCreateOpen(false)}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving && (
                <Loader2 className="animate-spin" aria-hidden="true" />
              )}
              {isSaving ? "Đang tạo..." : "Tạo tài khoản"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
