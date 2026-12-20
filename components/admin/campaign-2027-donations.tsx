"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  HeartHandshake,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { PageHeader } from "@/components/ui/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  getReconciliationError,
  useAdminCampaign2027Donations,
  useCampaign2027DonationAction,
  type Campaign2027Donation,
  type Campaign2027DonationAction,
  type Campaign2027DonationStatus,
} from "@/src/lib/hooks/useAdminCampaign2027Donations";
import {
  Campaign2027DeleteDialog,
  Campaign2027ReconciliationDialog,
  donationCurrency,
} from "./campaign-2027-reconciliation-dialog";

const dateFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});

function StudentEmail({ donation }: { donation: Campaign2027Donation }) {
  if (donation.donorType !== "student" || !donation.studentEmail) return null;

  return (
    <p className="mt-1 text-xs leading-5 text-muted-foreground">
      <span className="font-medium">Email </span>
      <span className="select-all break-all">{donation.studentEmail}</span>
    </p>
  );
}

const pageSize = 20;
const initialFilters = { search: "", status: "" } as const;
type Filters = { search: string; status: "" | Campaign2027DonationStatus };
type SelectedDonation = {
  donation: Campaign2027Donation;
  action: Campaign2027DonationAction;
};

export function AdminCampaign2027Donations() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState<Filters>(initialFilters);
  const [selected, setSelected] = useState<SelectedDonation | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [actionError, setActionError] = useState("");
  const inFlight = useRef(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const listHeading = useRef<HTMLHeadingElement>(null);

  const list = useAdminCampaign2027Donations({
    page,
    limit: pageSize,
    search: appliedFilters.search || undefined,
    status: appliedFilters.status || undefined,
  });
  const records = list.data?.data ?? [];
  const total = list.data?.meta.total ?? 0;
  const pages = Math.max(1, list.data?.meta.pages ?? 1);
  const currentPage = list.data?.meta.page ?? page;
  const mutation = useCampaign2027DonationAction();

  useEffect(() => {
    if (list.isSuccess && page > pages) setPage(pages);
  }, [list.isSuccess, page, pages]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = { search: filters.search.trim(), status: filters.status };
    setPage(1);
    setAppliedFilters(next);
  }

  function restoreDialogFocus() {
    if (trigger.current?.isConnected) trigger.current.focus();
    else listHeading.current?.focus();
  }

  function openAction(
    action: Campaign2027DonationAction,
    donation: Campaign2027Donation,
    button: HTMLButtonElement,
  ) {
    trigger.current = button;
    setActionError("");
    setSelected({ action, donation });
  }

  function closeAction() {
    if (!inFlight.current) setSelected(null);
  }

  async function submitAction() {
    if (!selected || inFlight.current) return;
    const { action, donation } = selected;
    inFlight.current = true;
    setActionError("");
    try {
      await mutation.mutateAsync({ action, id: donation.id });
      const label = action === "delete" ? "Đã xóa" : "Đã ghi nhận";
      setAnnouncement(`${label} khoản ủng hộ ${donation.transferCode}.`);
      trigger.current = null;
      setSelected(null);
    } catch (error) {
      setActionError(getReconciliationError(error, action));
    } finally {
      inFlight.current = false;
    }
  }

  const confirmed = records.filter((record) => record.status === "CONFIRMED");
  const pending = records.filter((record) => record.status === "PENDING");
  const summaries = [
    {
      label: "Đã đối soát · trang này",
      value: donationCurrency.format(
        confirmed.reduce((sum, record) => sum + record.amount, 0),
      ),
      detail: `${confirmed.length} khoản đã xác nhận`,
      icon: CheckCircle2,
    },
    {
      label: "Chờ đối soát · trang này",
      value: donationCurrency.format(
        pending.reduce((sum, record) => sum + record.amount, 0),
      ),
      detail: `${pending.length} khoản cần kiểm tra sao kê`,
      icon: Clock3,
    },
    {
      label: "Khoản ủng hộ · trang này",
      value: String(records.length),
      detail: "Theo bộ lọc đang áp dụng",
      icon: HeartHandshake,
    },
  ];
  const donationActions = (donation: Campaign2027Donation) => (
    <div className="inline-flex flex-wrap gap-2">
      {donation.status === "PENDING" && (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="min-h-11"
          disabled={list.isFetching}
          aria-label={`Xác nhận ${donation.transferCode}`}
          onClick={(event) =>
            openAction("confirm", donation, event.currentTarget)
          }
        >
          <CheckCircle2 className="size-4" aria-hidden="true" />
          Xác nhận
        </Button>
      )}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="min-h-11 text-destructive"
        disabled={list.isFetching}
        aria-label={`Xóa khoản ủng hộ ${donation.transferCode}`}
        onClick={(event) => openAction("delete", donation, event.currentTarget)}
      >
        <Trash2 className="size-4" aria-hidden="true" />
        Xóa
      </Button>
    </div>
  );
  const ActionDialog =
    selected?.action === "delete"
      ? Campaign2027DeleteDialog
      : Campaign2027ReconciliationDialog;

  return (
    <section
      aria-labelledby="campaign-2027-donations-title"
      className="min-w-0 space-y-6"
    >
      <PageHeader
        id="campaign-2027-donations-title"
        title="Ủng hộ 2027"
        eyebrow="Dệt Nắng Miền Quế"
        description="Theo dõi khoản ủng hộ và đối soát giao dịch từ sao kê ngân hàng."
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={() => void list.refetch()}
            disabled={list.isFetching}
          >
            <RefreshCw
              className={`size-4 ${list.isFetching ? "animate-spin motion-reduce:animate-none" : ""}`}
              aria-hidden="true"
            />
            Làm mới
          </Button>
        }
      />

      <section
        aria-label="Chỉ số khoản ủng hộ trên trang hiện tại"
        className="grid grid-cols-2 gap-3 [&>*:last-child]:col-span-2 sm:grid-cols-3 sm:gap-4 sm:[&>*:last-child]:col-span-1"
      >
        {summaries.map(({ label, value, detail, icon: Icon }) => (
          <div
            key={label}
            className="surface flex min-w-0 items-start gap-3 p-3 sm:p-5"
          >
            <span className="hidden size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary sm:flex">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground sm:text-sm">{label}</p>
              <p className="mt-2 break-words text-lg font-bold tracking-tight text-primary tabular-nums sm:text-2xl">
                {list.isSuccess ? value : "—"}
              </p>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                {list.isSuccess ? detail : "Chưa có dữ liệu"}
              </p>
            </div>
          </div>
        ))}
      </section>
      <p className="-mt-2 text-xs leading-5 text-muted-foreground">
        Chỉ tính các bản ghi trên trang danh sách hiện tại; không phải tổng của
        toàn chiến dịch.
      </p>

      <div className="surface overflow-hidden">
        <form
          onSubmit={applyFilters}
          className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(10rem,.4fr)_auto] sm:items-end sm:p-5"
        >
          <div className="min-w-0 space-y-1.5">
            <label
              htmlFor="campaign-donation-search"
              className="text-sm font-medium"
            >
              Tìm khoản ủng hộ
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="campaign-donation-search"
                type="search"
                className="pl-10"
                value={filters.search}
                maxLength={120}
                placeholder="Họ tên, MSSV, mã ủng hộ hoặc nội dung CK"
                onChange={(event) =>
                  setFilters({ ...filters, search: event.target.value })
                }
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="campaign-donation-status"
              className="text-sm font-medium"
            >
              Trạng thái
            </label>
            <select
              id="campaign-donation-status"
              className="h-11 w-full min-w-0 rounded-xl border border-input bg-card px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
              value={filters.status}
              onChange={(event) => {
                const status = event.target.value as Filters["status"];
                setFilters({ ...filters, status });
              }}
            >
              <option value="">Tất cả</option>
              <option value="PENDING">Chờ xác nhận</option>
              <option value="CONFIRMED">Đã xác nhận</option>
            </select>
          </div>
          <Button type="submit">
            <Search className="size-4" aria-hidden="true" />
            Tìm kiếm
          </Button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-4 sm:px-6">
          <div>
            <h2
              tabIndex={-1}
              ref={listHeading}
              className="text-lg font-semibold"
            >
              Khoản ủng hộ
            </h2>
            <p className="mt-1 text-sm text-muted-foreground" role="status">
              {list.isFetching
                ? "Đang tải danh sách…"
                : list.isSuccess
                  ? `${total} kết quả`
                  : "Danh sách chưa tải được."}
            </p>
          </div>
          <span className="rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground">
            {appliedFilters.search || appliedFilters.status
              ? "Đã áp dụng bộ lọc"
              : "Tất cả khoản ủng hộ"}
          </span>
        </div>
        {announcement && (
          <p
            role="status"
            className="mx-4 mb-4 flex items-center gap-2 rounded-2xl bg-emerald-50 p-4 text-sm font-medium text-emerald-900 sm:mx-5"
          >
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            {announcement}
          </p>
        )}
        {list.isLoading && (
          <div className="flex items-center justify-center gap-3 px-5 py-14 text-sm text-muted-foreground">
            <Loader2
              className="size-5 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            Đang chuẩn bị danh sách ủng hộ…
          </div>
        )}
        {list.isError && (
          <div
            role="alert"
            className="mx-4 mb-5 rounded-2xl bg-destructive/5 p-5 sm:mx-5"
          >
            <p className="text-sm text-destructive">
              {getReconciliationError(list.error, "list")}
            </p>
            <Button
              type="button"
              variant="outline"
              className="mt-4"
              disabled={list.isFetching}
              onClick={() => void list.refetch()}
            >
              Thử lại
            </Button>
          </div>
        )}
        {list.isSuccess && records.length === 0 && (
          <div className="px-5 py-12 text-center">
            <HeartHandshake
              className="mx-auto size-10 text-primary/60"
              aria-hidden="true"
            />
            <p className="mt-4 text-sm text-muted-foreground">
              {appliedFilters.search || appliedFilters.status
                ? "Không tìm thấy khoản ủng hộ phù hợp."
                : "Trang này chưa có khoản ủng hộ."}
            </p>
          </div>
        )}
        {list.isSuccess && records.length > 0 && (
          <>
            <div className="hidden px-5 pb-2 lg:block">
              <Table
                aria-label="Danh sách đối soát 2027"
                aria-busy={list.isFetching}
                className="data-table min-w-[760px]"
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Mã ủng hộ</TableHead>
                    <TableHead>Người ủng hộ</TableHead>
                    <TableHead className="text-right">Số tiền</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map((donation) => (
                    <TableRow
                      key={donation.id}
                      data-state={
                        selected?.donation.id === donation.id
                          ? "selected"
                          : undefined
                      }
                    >
                      <TableCell>
                        <p className="font-mono font-semibold text-primary">
                          {donation.transferCode}
                        </p>
                        {donation.transferContent && (
                          <p className="mt-1 max-w-64 whitespace-normal text-xs leading-5 text-muted-foreground">
                            Nội dung chuyển khoản
                            <span className="block break-all font-mono">
                              {donation.transferContent}
                            </span>
                          </p>
                        )}
                        <p className="mt-1 text-xs text-muted-foreground">
                          {dateFormatter.format(new Date(donation.createdAt))}
                        </p>
                      </TableCell>
                      <TableCell className="min-w-44 whitespace-normal">
                        <p className="font-semibold">
                          {donation.fullName || "Khách ẩn danh"}
                        </p>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          {donation.donorType === "student"
                            ? [donation.studentId, donation.studentClass]
                                .filter(Boolean)
                                .join(" · ")
                            : "Khách ủng hộ"}
                        </p>
                        <StudentEmail donation={donation} />
                      </TableCell>
                      <TableCell className="table-money text-right text-base font-bold">
                        {donationCurrency.format(donation.amount)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={donation.status}
                          kind="payment"
                          label={
                            donation.status === "PENDING"
                              ? "Chờ xác nhận"
                              : "Đã xác nhận"
                          }
                        />
                        {donation.status === "CONFIRMED" && (
                          <div className="mt-2 max-w-56 whitespace-normal text-xs leading-5 text-muted-foreground">
                            {donation.confirmedAt && (
                              <p>
                                {dateFormatter.format(
                                  new Date(donation.confirmedAt),
                                )}
                              </p>
                            )}
                            {donation.bankTransactionRef && (
                              <p className="break-all">
                                Mã GD: {donation.bankTransactionRef}
                              </p>
                            )}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {donationActions(donation)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul
              aria-label="Danh sách khoản ủng hộ 2027"
              aria-busy={list.isFetching}
              className="space-y-3 px-4 pb-4 lg:hidden"
            >
              {records.map((donation) => (
                <li
                  key={donation.id}
                  className="min-w-0 rounded-2xl bg-muted/45 p-4"
                >
                  <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                    <p className="min-w-0 break-all font-mono text-sm font-semibold text-primary">
                      {donation.transferCode}
                    </p>
                    <p className="text-lg font-bold tabular-nums text-primary">
                      {donationCurrency.format(donation.amount)}
                    </p>
                  </div>
                  {donation.transferContent && (
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      Nội dung chuyển khoản
                      <span className="block break-all font-mono">
                        {donation.transferContent}
                      </span>
                    </p>
                  )}
                  <p className="mt-3 break-words font-semibold">
                    {donation.fullName || "Khách ẩn danh"}
                  </p>
                  <p className="mt-1 break-words text-xs leading-5 text-muted-foreground">
                    {donation.donorType === "student"
                      ? ["Sinh viên", donation.studentId, donation.studentClass]
                          .filter(Boolean)
                          .join(" · ")
                      : "Khách ủng hộ"}
                  </p>
                  <StudentEmail donation={donation} />
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge
                      status={donation.status}
                      kind="payment"
                      label={
                        donation.status === "PENDING"
                          ? "Chờ xác nhận"
                          : "Đã xác nhận"
                      }
                    />
                    <p className="text-xs text-muted-foreground">
                      {dateFormatter.format(new Date(donation.createdAt))}
                    </p>
                  </div>
                  <div className="mt-4">
                    {donation.status === "CONFIRMED" && (
                      <div className="mb-2 text-xs leading-5 text-muted-foreground">
                        {donation.confirmedAt && (
                          <p>
                            Đã đối soát:{" "}
                            {dateFormatter.format(
                              new Date(donation.confirmedAt),
                            )}
                          </p>
                        )}
                        {donation.bankTransactionRef && (
                          <p className="break-all">
                            Mã GD: {donation.bankTransactionRef}
                          </p>
                        )}
                      </div>
                    )}
                    {donationActions(donation)}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        {list.isSuccess && (pages > 1 || currentPage > 1) && (
          <nav
            aria-label="Phân trang khoản ủng hộ"
            className="flex flex-wrap items-center justify-between gap-3 border-t border-border/50 p-4 sm:px-6"
          >
            <p className="text-sm text-muted-foreground">
              Trang {currentPage} / {pages}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPage(Math.max(1, currentPage - 1))}
                disabled={currentPage <= 1 || list.isFetching}
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
                Trang trước
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPage(currentPage + 1)}
                disabled={currentPage >= pages || list.isFetching}
              >
                Trang sau
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </nav>
        )}
      </div>
      {selected && (
        <ActionDialog
          donation={selected.donation}
          pending={mutation.isPending}
          error={actionError}
          onClose={closeAction}
          onSubmit={submitAction}
          onRestoreFocus={restoreDialogFocus}
        />
      )}
    </section>
  );
}
