"use client";

import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import {
  Award,
  BadgeDollarSign,
  CheckCircle2,
  Clock3,
  Loader2,
  RefreshCcw,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";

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
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { validateDateRange } from "@/src/lib/utils/admin-ux";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/use-toast";
import {
  type AdminDonation,
  type AdminDonationListParams,
  type DonationPaymentStatus,
  useAdminDonationsList,
  useConfirmDonation,
  useDeleteDonation,
} from "@/src/lib/hooks/useAdminDonations";

type StatusFilter = "ALL" | DonationPaymentStatus;

type FilterState = {
  mssv: string;
  status: StatusFilter;
  startDate: string;
  endDate: string;
};

const INITIAL_FILTERS: FilterState = {
  mssv: "",
  status: "ALL",
  startDate: "",
  endDate: "",
};

const STATUS_LABELS: Record<DonationPaymentStatus, string> = {
  PENDING: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  FAILED: "Thất bại",
};

const PVCD_RULES = [
  { range: "< 20.000đ", points: 0 },
  { range: "20.000đ – dưới 30.000đ", points: 5 },
  { range: "30.000đ – dưới 50.000đ", points: 7 },
  { range: "50.000đ – dưới 100.000đ", points: 8 },
  { range: "Từ 100.000đ", points: 10 },
];

const currencyFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

const formatCurrency = (value?: number | null) => currencyFormatter.format(Math.max(0, value ?? 0));

const formatDateTime = (value?: string | null) => {
  if (!value) {
    return "—";
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("vi-VN", { hour12: false });
};

const PAGE_SIZE = 20;

export function AdminDonations() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [selectedDonation, setSelectedDonation] = useState<AdminDonation | null>(null);
  const [donationToDelete, setDonationToDelete] = useState<AdminDonation | null>(null);
  const [mutationError, setMutationError] = useState("");
  const confirmTrigger = useRef<HTMLElement | null>(null);
  const deleteTrigger = useRef<HTMLElement | null>(null);
  const rangeError = validateDateRange(filters.startDate, filters.endDate);

  const queryParams = useMemo<AdminDonationListParams>(() => {
    const params: AdminDonationListParams = {
      page,
      limit: PAGE_SIZE,
    };

    if (appliedFilters.mssv.trim()) {
      params.mssv = appliedFilters.mssv.trim();
    }
    if (appliedFilters.status !== "ALL") {
      params.status = appliedFilters.status;
    }
    if (appliedFilters.startDate) {
      params.startDate = appliedFilters.startDate;
    }
    if (appliedFilters.endDate) {
      params.endDate = appliedFilters.endDate;
    }

    return params;
  }, [page, appliedFilters]);

  const { data, isLoading, isFetching, refetch, error } = useAdminDonationsList(queryParams);
  const { confirmDonation, isPending: confirmLoading } = useConfirmDonation();
  const { deleteDonation, isPending: deleteLoading } = useDeleteDonation();

  const donations: AdminDonation[] = data?.data ?? [];
  const meta = data?.meta;

  const stats = useMemo(() => {
    const pending = donations.filter((item) => item.payment_status === "PENDING");
    const confirmed = donations.filter((item) => item.payment_status === "CONFIRMED");

    const sumAmount = (items: AdminDonation[]) => items.reduce((sum, item) => sum + (item.amount ?? 0), 0);
    const sumPoints = confirmed.reduce((sum, item) => sum + Math.max(0, item.pvcd_points ?? 0), 0);

    return {
      pendingCount: pending.length,
      pendingAmount: sumAmount(pending),
      confirmedCount: confirmed.length,
      confirmedAmount: sumAmount(confirmed),
      totalPoints: sumPoints,
    };
  }, [donations]);

  const handleApplyFilters = () => {
    if (rangeError) return;
    setAppliedFilters(filters);
    setPage(1);
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setAppliedFilters(INITIAL_FILTERS);
    setPage(1);
  };

  const handleConfirmDonation = async () => {
    if (!selectedDonation) {
      return;
    }

    setMutationError("");
    try {
      await confirmDonation(selectedDonation.id);
      toast({
        variant: "success",
        title: "Đã xác nhận quyên góp",
        description: `Mã ${selectedDonation.donation_code} đã được xác nhận thành công.`,
      });
      setSelectedDonation(null);
    } catch (err) {
      setMutationError("Không thể xác nhận. Vui lòng thử lại hoặc kiểm tra kết nối.");
      toast({
        title: "Không thể xác nhận",
        description: "Vui lòng thử lại hoặc kiểm tra kết nối.",
        variant: "destructive",
      });
    }
  };

  const deleteDialogOpen = Boolean(donationToDelete);

  const handleDeleteDialogOpenChange = (open: boolean) => {
    if (!open && !deleteLoading) {
      setDonationToDelete(null);
    }
  };

  const handleDeleteDonation = async () => {
    if (!donationToDelete) {
      return;
    }

    setMutationError("");
    const donationCode = donationToDelete.donation_code;

    try {
      await deleteDonation(donationToDelete.id);
      toast({
        variant: "success",
        title: "Đã xoá quyên góp",
        description: `Mã ${donationCode} đã được xoá khỏi hệ thống.`,
      });
      setDonationToDelete(null);
    } catch (err) {
      setMutationError("Không thể xóa quyên góp. Vui lòng thử lại.");
      toast({
        title: "Không thể xoá quyên góp",
        description: "Vui lòng thử lại hoặc kiểm tra kết nối.",
        variant: "destructive",
      });
    }
  };

  const totalPages = Math.max(1, meta?.pages ?? 1);
  useEffect(() => {
    if (meta && !isFetching && page > totalPages) setPage(totalPages);
  }, [meta, isFetching, page, totalPages]);
  const currentPage = meta?.page ?? page;
  const totalItems = meta?.total ?? donations.length;
  const pageLimit = meta?.limit ?? PAGE_SIZE;
  const rangeStart = totalItems === 0 ? 0 : (currentPage - 1) * pageLimit + 1;
  const rangeEnd = Math.min(currentPage * pageLimit, totalItems);

  const renderActions = (donation: AdminDonation) => (
    <div className="flex flex-wrap items-center gap-2 lg:justify-end">
      <Button
        size="sm"
        variant="secondary"
        disabled={donation.payment_status !== "PENDING" || confirmLoading || deleteLoading || isFetching}
        onClick={() => {
          setMutationError("");
          confirmTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          setSelectedDonation(donation);
        }}
      >
        <CheckCircle2 className="size-4" aria-hidden="true" />
        Xác nhận
      </Button>
      <Button
        size="sm"
        variant="ghost"
        className="text-destructive hover:bg-destructive/5 hover:text-destructive"
        disabled={deleteLoading || confirmLoading}
        onClick={() => {
          setMutationError("");
          deleteTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          setDonationToDelete(donation);
        }}
      >
        <Trash2 className="size-4" aria-hidden="true" />
        Xoá
      </Button>
    </div>
  );

  return (
    <section aria-labelledby="admin-donations-title" className="min-w-0 space-y-6">
      <PageHeader
        id="admin-donations-title"
        title="Xác nhận ủng hộ học sinh"
        eyebrow="Quản lý quyên góp"
        description="Theo dõi khoản ủng hộ, xác nhận tiền đã nhận và điểm PVCĐ tự động."
        actions={
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCcw
              className={`size-4 ${isFetching ? "animate-spin motion-reduce:animate-none" : ""}`}
              aria-hidden="true"
            />
            {isFetching ? "Đang cập nhật…" : "Làm mới"}
          </Button>
        }
      />
      <section aria-label="Chỉ số quyên góp trên trang hiện tại" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <SummaryCard
          label="Đã xác nhận · trang này"
          value={isLoading || error ? "—" : formatCurrency(stats.confirmedAmount)}
          subLabel={isLoading || error ? "Chưa có dữ liệu" : `${stats.confirmedCount} lượt quyên góp`}
          icon={CheckCircle2}
          accent="bg-primary/10 text-primary"
        />
        <SummaryCard
          label="Đang chờ · trang này"
          value={isLoading || error ? "—" : formatCurrency(stats.pendingAmount)}
          subLabel={isLoading || error ? "Chưa có dữ liệu" : `${stats.pendingCount} khoản cần xác nhận`}
          icon={Clock3}
          accent="bg-primary/10 text-primary"
        />
        <SummaryCard
          label="Điểm PVCĐ · trang này"
          value={isLoading || error ? "—" : `${stats.totalPoints} điểm`}
          subLabel="Từ các khoản đã xác nhận"
          icon={Award}
          accent="bg-primary/10 text-primary"
        />
        <SummaryCard
          label="Bản ghi · trang này"
          value={isLoading || error ? "—" : String(donations.length)}
          subLabel={isLoading || error ? "Chưa có dữ liệu" : `${totalItems} kết quả theo bộ lọc`}
          icon={BadgeDollarSign}
          accent="bg-primary/10 text-primary"
        />
      </section>
      <p className="-mt-2 text-xs leading-5 text-muted-foreground">
        Số liệu chỉ tính trên trang danh sách hiện tại, theo bộ lọc đã áp dụng.
      </p>

      <div className="surface overflow-hidden">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            handleApplyFilters();
          }}
          className="grid items-end gap-3 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-[minmax(9rem,1fr)_minmax(10rem,1fr)_minmax(9rem,.85fr)_minmax(9rem,.85fr)_auto]"
        >
          <div className="min-w-0 space-y-1.5">
            <label htmlFor="donation-mssv" className="text-sm font-medium">
              MSSV
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="donation-mssv"
                className="pl-10"
                placeholder="VD: HS123"
                value={filters.mssv}
                onChange={(event) => setFilters((prev) => ({ ...prev, mssv: event.target.value }))}
              />
            </div>
          </div>
          <div className="min-w-0 space-y-1.5">
            <label htmlFor="donation-status" className="text-sm font-medium">
              Trạng thái
            </label>
            <Select
              value={filters.status}
              onValueChange={(value) =>
                setFilters((prev) => ({
                  ...prev,
                  status: value as StatusFilter,
                }))
              }
            >
              <SelectTrigger id="donation-status" className="min-h-11 w-full">
                <SelectValue placeholder="Tất cả trạng thái" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
                <SelectItem value="PENDING">Chờ xác nhận</SelectItem>
                <SelectItem value="CONFIRMED">Đã xác nhận</SelectItem>
                <SelectItem value="FAILED">Hủy / thất bại</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-0 space-y-1.5">
            <label htmlFor="donation-from" className="text-sm font-medium">
              Từ ngày
            </label>
            <Input
              type="date"
              id="donation-from"
              max={filters.endDate || undefined}
              aria-invalid={Boolean(rangeError)}
              aria-describedby={rangeError ? "donation-range-error" : undefined}
              value={filters.startDate}
              onChange={(event) =>
                setFilters((prev) => ({
                  ...prev,
                  startDate: event.target.value,
                }))
              }
            />
          </div>
          <div className="min-w-0 space-y-1.5">
            <label htmlFor="donation-to" className="text-sm font-medium">
              Đến ngày
            </label>
            <Input
              type="date"
              id="donation-to"
              min={filters.startDate || undefined}
              aria-invalid={Boolean(rangeError)}
              aria-describedby={rangeError ? "donation-range-error" : undefined}
              value={filters.endDate}
              onChange={(event) => setFilters((prev) => ({ ...prev, endDate: event.target.value }))}
            />
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-1">
            <Button type="submit" disabled={isLoading || Boolean(rangeError)}>
              <ShieldCheck className="size-4" aria-hidden="true" />
              Áp dụng bộ lọc
            </Button>
            <Button type="button" variant="ghost" onClick={handleResetFilters} disabled={isLoading}>
              Đặt lại
            </Button>
          </div>
          {rangeError && (
            <p id="donation-range-error" role="alert" className="text-sm text-destructive sm:col-span-2 xl:col-span-5">
              {rangeError}
            </p>
          )}
        </form>
        <div className="flex flex-wrap items-end justify-between gap-3 px-5 pb-4 sm:px-6">
          <div>
            <h2 className="text-lg font-semibold">Danh sách quyên góp</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {isLoading
                ? "Đang tải danh sách…"
                : error
                  ? "Danh sách chưa tải được."
                  : `Hiển thị ${rangeStart}-${rangeEnd} trên tổng ${totalItems} bản ghi`}
            </p>
          </div>
          <span className="rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground">
            {appliedFilters.mssv ||
            appliedFilters.status !== "ALL" ||
            appliedFilters.startDate ||
            appliedFilters.endDate
              ? "Đã áp dụng bộ lọc"
              : "Tất cả quyên góp"}
          </span>
        </div>
        {error && (
          <div role="alert" className="mx-4 mb-5 rounded-2xl bg-destructive/5 p-5 sm:mx-5">
            <p className="text-sm text-destructive">Không thể tải dữ liệu quyên góp.</p>
            <Button variant="outline" className="mt-4" onClick={() => refetch()} disabled={isFetching}>
              Thử lại
            </Button>
          </div>
        )}
        {isLoading ? (
          <div role="status" className="flex items-center justify-center gap-3 py-14 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            Đang tải dữ liệu quyên góp...
          </div>
        ) : error ? null : donations.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <BadgeDollarSign className="mx-auto size-10 text-primary/60" aria-hidden="true" />
            <p className="mt-4 text-sm text-muted-foreground">Không có bản ghi quyên góp phù hợp với bộ lọc.</p>
          </div>
        ) : (
          <>
            <div className="hidden px-5 pb-2 lg:block">
              <Table
                aria-label="Danh sách quyên góp học sinh"
                aria-busy={isFetching}
                className="data-table min-w-[860px]"
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Mã ủng hộ</TableHead>
                    <TableHead>Học sinh</TableHead>
                    <TableHead className="text-right">Số tiền</TableHead>
                    <TableHead>PVCĐ</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Thời gian</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {donations.map((donation) => (
                    <TableRow
                      key={donation.id}
                      data-state={selectedDonation?.id === donation.id ? "selected" : undefined}
                    >
                      <TableCell className="font-mono font-semibold text-primary">{donation.donation_code}</TableCell>
                      <TableCell className="min-w-40 whitespace-normal">
                        <p className="font-semibold">{donation.student_name}</p>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          {donation.mssv}
                          {donation.student_class ? ` · Lớp ${donation.student_class}` : ""}
                        </p>
                      </TableCell>
                      <TableCell className="table-money text-base font-bold">
                        {formatCurrency(donation.amount)}
                      </TableCell>
                      <TableCell>
                        {donation.payment_status === "CONFIRMED" ? `${donation.pvcd_points ?? 0} điểm` : "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={donation.payment_status}
                          kind="payment"
                          label={STATUS_LABELS[donation.payment_status]}
                        />
                      </TableCell>
                      <TableCell className="text-xs leading-5 text-muted-foreground">
                        <p>Tạo: {formatDateTime(donation.created_at)}</p>
                        {donation.confirmed_at && <p>XN: {formatDateTime(donation.confirmed_at)}</p>}
                      </TableCell>
                      <TableCell>{renderActions(donation)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul
              aria-label="Quyên góp học sinh trên thiết bị di động"
              aria-busy={isFetching}
              className="space-y-3 px-4 pb-4 lg:hidden"
            >
              {donations.map((donation) => (
                <li key={donation.id} className="min-w-0 rounded-2xl bg-muted/45 p-4">
                  <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                    <p className="break-all font-mono text-sm font-semibold text-primary">{donation.donation_code}</p>
                    <p className="text-lg font-bold tabular-nums text-primary">{formatCurrency(donation.amount)}</p>
                  </div>
                  <p className="mt-3 break-words font-semibold">{donation.student_name}</p>
                  <p className="mt-1 break-words text-xs text-muted-foreground">
                    {donation.mssv}
                    {donation.student_class ? ` · Lớp ${donation.student_class}` : ""}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge
                      status={donation.payment_status}
                      kind="payment"
                      label={STATUS_LABELS[donation.payment_status]}
                    />
                    <span className="text-xs text-muted-foreground">
                      PVCĐ:{" "}
                      {donation.payment_status === "CONFIRMED" ? `${donation.pvcd_points ?? 0} điểm` : "Chưa tính"}
                    </span>
                  </div>
                  <div className="mt-3 text-xs leading-5 text-muted-foreground">
                    <p>Tạo: {formatDateTime(donation.created_at)}</p>
                    {donation.confirmed_at && <p>Xác nhận: {formatDateTime(donation.confirmed_at)}</p>}
                  </div>
                  <div className="mt-4">{renderActions(donation)}</div>
                </li>
              ))}
            </ul>
          </>
        )}
        <nav
          aria-label="Phân trang quyên góp học sinh"
          className="flex flex-wrap items-center justify-between gap-3 border-t border-border/50 p-4 sm:px-6"
        >
          <p className="text-sm text-muted-foreground">
            Trang {currentPage}/{totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={currentPage <= 1 || isFetching}
              onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
            >
              Trang trước
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={currentPage >= totalPages || isFetching}
              onClick={() => setPage((prev) => prev + 1)}
            >
              Trang sau
            </Button>
          </div>
        </nav>
      </div>
      <details className="surface p-5 sm:p-6">
        <summary className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
          <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
          Quy tắc tính điểm PVCĐ
        </summary>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Hệ thống tự động quy đổi số tiền ủng hộ thành điểm PVCĐ theo quy định dưới đây.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {PVCD_RULES.map((rule) => (
            <div key={rule.range} className="surface-inset p-4 text-center">
              <p className="text-xs text-muted-foreground">{rule.range}</p>
              <p className="mt-1 text-lg font-semibold">{rule.points} điểm</p>
            </div>
          ))}
        </div>
      </details>
      <Dialog
        open={Boolean(selectedDonation)}
        onOpenChange={(open) => {
          if (!open && !confirmLoading) setSelectedDonation(null);
        }}
      >
        <DialogContent
          showCloseButton={!confirmLoading}
          className="max-h-[calc(100dvh-1rem)] max-w-xl overflow-y-auto"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (confirmTrigger.current?.isConnected) confirmTrigger.current.focus();
            else document.getElementById("donation-mssv")?.focus();
          }}
        >
          <DialogHeader>
            <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <CheckCircle2 className="size-6" aria-hidden="true" />
            </span>
            <DialogTitle className="text-2xl font-bold">Xác nhận quyên góp</DialogTitle>
            <DialogDescription>
              Mã {selectedDonation?.donation_code}. Chỉ xác nhận khi đã nhận đủ số tiền ủng hộ.
            </DialogDescription>
          </DialogHeader>
          {selectedDonation && (
            <>
              <dl className="surface-inset space-y-4 p-5 text-sm text-foreground">
                <DetailRow label="Học sinh" value={selectedDonation.student_name} />
                <DetailRow label="MSSV" value={selectedDonation.mssv} />
                <DetailRow
                  label="Lớp"
                  value={selectedDonation.student_class ? `Lớp ${selectedDonation.student_class}` : "—"}
                />
                <DetailRow label="Số tiền" value={formatCurrency(selectedDonation.amount)} highlight />
                <DetailRow
                  label="Trạng thái"
                  value={
                    <StatusBadge
                      status={selectedDonation.payment_status}
                      kind="payment"
                      label={STATUS_LABELS[selectedDonation.payment_status]}
                    />
                  }
                />
                <DetailRow
                  label="Điểm PVCĐ dự kiến"
                  value={
                    selectedDonation.payment_status === "CONFIRMED"
                      ? `${selectedDonation.pvcd_points ?? 0} điểm`
                      : "Sẽ tính sau khi xác nhận"
                  }
                />
              </dl>
              {mutationError && (
                <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">
                  {mutationError}
                </p>
              )}
              <DialogFooter className="sticky bottom-0 bg-card pt-3">
                <Button variant="outline" onClick={() => setSelectedDonation(null)} disabled={confirmLoading}>
                  Huỷ
                </Button>
                <Button
                  className="bg-primary text-primary-foreground hover:bg-primary/90"
                  onClick={handleConfirmDonation}
                  disabled={confirmLoading}
                >
                  {confirmLoading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                  )}
                  Xác nhận ngay
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={handleDeleteDialogOpenChange}>
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (deleteTrigger.current?.isConnected) deleteTrigger.current.focus();
            else document.getElementById("donation-mssv")?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Xoá quyên góp</AlertDialogTitle>
            <AlertDialogDescription>
              {donationToDelete
                ? `Bạn có chắc chắn muốn xoá mã ${donationToDelete.donation_code}? Thao tác này không thể hoàn tác.`
                : "Không có quyên góp nào được chọn."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {donationToDelete && (
            <div className="surface-inset p-4 text-sm text-muted-foreground">
              <p className="font-semibold text-foreground">{donationToDelete.student_name}</p>
              <p className="mt-1">MSSV: {donationToDelete.mssv}</p>
              <p className="mt-1">Số tiền: {formatCurrency(donationToDelete.amount)}</p>
              <p className="mt-2">
                <StatusBadge
                  status={donationToDelete.payment_status}
                  kind="payment"
                  label={STATUS_LABELS[donationToDelete.payment_status]}
                />
              </p>
            </div>
          )}
          {mutationError && (
            <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">
              {mutationError}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteLoading || confirmLoading}>Huỷ</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteLoading || !donationToDelete}
              onClick={(event) => {
                event.preventDefault();
                handleDeleteDonation();
              }}
            >
              {deleteLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
              Xoá ngay
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

type SummaryCardProps = {
  label: string;
  value: string;
  subLabel: string;
  icon: ComponentType<{ className?: string }>;
  accent: string;
};

function SummaryCard({ label, value, subLabel, icon: Icon, accent }: SummaryCardProps) {
  return (
    <div className="surface flex min-w-0 items-start gap-3 p-3 sm:p-5">
      <span className={`hidden size-11 shrink-0 items-center justify-center rounded-2xl sm:flex ${accent}`}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground sm:text-sm">{label}</p>
        <p className="mt-2 break-words text-lg font-bold tracking-tight text-primary tabular-nums sm:text-2xl">{value}</p>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">{subLabel}</p>
      </div>
    </div>
  );
}

type DetailRowProps = {
  label: string;
  value: React.ReactNode;
  highlight?: boolean;
};
function DetailRow({ label, value, highlight }: DetailRowProps) {
  return (
    <div className="flex items-start justify-between gap-4 text-sm">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd
        className={`min-w-0 break-words text-right ${highlight ? "text-lg font-bold tabular-nums text-primary" : "font-medium text-foreground"}`}
      >
        {value}
      </dd>
    </div>
  );
}
