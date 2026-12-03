"use client";

import {
  PAYMENT_STATUS_OPTIONS,
  getOrderId,
  formatCurrency,
  getErrorMessage,
  type OrderListItem,
} from "./admin-order-display";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, RefreshCcw, Search, Plus } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { AdminOrderActionDialog, ORDER_ACTION_LABELS } from "./admin-order-action-dialog";
import { AdminOrderDetailContent } from "./admin-order-detail-content";
import { Input } from "@/components/ui/input";
import { AdminOrderMobileList } from "./admin-order-mobile-list";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { toast } from "@/components/ui/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { canRunOrderAction, type OrderAction } from "@/src/lib/utils/admin-ux";
import { useAdminOrdersList, useAdminOrderDetail } from "@/src/lib/hooks/useAdminOrders";
import type { AdminOrdersControllerListParams } from "@/lib/api/generated/models/adminOrdersControllerListParams";
import type { AdminOrdersControllerListPaymentStatus } from "@/lib/api/generated/models/adminOrdersControllerListPaymentStatus";
import { AdminFailFulfilmentDtoReasonCode } from "@/lib/api/generated/models/adminFailFulfilmentDtoReasonCode";
import {
  useAdminOrdersControllerCompleteFulfilment,
  useAdminOrdersControllerFailFulfilment,
  useAdminOrdersControllerRetryFulfilment,
  useAdminOrdersControllerStartFulfilment,
} from "@/lib/api/generated/endpoints/orderITYouthAdminAPI";
import {
  useAdminCancelOrder,
  useAdminConfirmPayment,
  useAdminDeleteOrder,
} from "@/src/lib/hooks/useAdminOrders";

const PAGE_SIZE = 10;

export function AdminOrders() {
  const searchParams = useSearchParams();
  const urlSearchQuery = searchParams?.get("q") ?? "";
  const urlPaymentStatus =
    PAYMENT_STATUS_OPTIONS.find((option) => option.value === searchParams?.get("paymentStatus"))
      ?.value ?? "all";
  const navigationKey = `${urlPaymentStatus}:${urlSearchQuery}`;
  const [appliedNavigationKey, setAppliedNavigationKey] = useState(navigationKey);
  const [searchQuery, setSearchQuery] = useState(urlSearchQuery);
  const [statusFilter, setStatusFilter] = useState<"all" | AdminOrdersControllerListPaymentStatus>(
    urlPaymentStatus,
  );
  const [page, setPage] = useState(1);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedOrderCode, setSelectedOrderCode] = useState<string | null>(null);
  const [selectedOrderSnapshot, setSelectedOrderSnapshot] = useState<OrderListItem | null>(null);
  const [pendingAction, setPendingAction] = useState<{
    type: OrderAction;
    order: OrderListItem;
  } | null>(null);
  const [actionNote, setActionNote] = useState("");
  const [failureReason, setFailureReason] = useState<AdminFailFulfilmentDtoReasonCode>(
    AdminFailFulfilmentDtoReasonCode.UNREACHABLE,
  );
  const [actionError, setActionError] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);
  const detailTrigger = useRef<HTMLElement | null>(null);
  const actionTrigger = useRef<HTMLElement | null>(null);
  const actionScope = useRef({ search: urlSearchQuery, paymentStatus: urlPaymentStatus });
  const [isWide, setIsWide] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(min-width: 1280px)");
    const syncWidth = () => setIsWide(query.matches);
    syncWidth();
    query.addEventListener("change", syncWidth);
    return () => query.removeEventListener("change", syncWidth);
  }, []);
  useEffect(() => {
    setSearchQuery(urlSearchQuery);
    setStatusFilter(urlPaymentStatus);
    setPage(1);
    setAppliedNavigationKey(navigationKey);
  }, [urlSearchQuery, urlPaymentStatus, navigationKey]);

  const listParams = useMemo<AdminOrdersControllerListParams>(
    () => ({
      page,
      limit: PAGE_SIZE,
      q: searchQuery || undefined,
      paymentStatus: statusFilter === "all" ? undefined : statusFilter,
    }),
    [page, searchQuery, statusFilter],
  );

  const {
    data: ordersData,
    isLoading,
    isError,
    isFetching,
    isPlaceholderData,
    error: ordersError,
    refetch: refetchOrders,
  } = useAdminOrdersList(listParams);

  const orders = (ordersData?.data ?? []) as OrderListItem[];

  const totalPages = useMemo(() => {
    if (!ordersData) {
      return 1;
    }

    const currentLimit = ordersData.limit || PAGE_SIZE;
    return Math.max(1, Math.ceil(ordersData.total / currentLimit));
  }, [ordersData]);

  useEffect(() => {
    if (ordersData && page > totalPages) {
      setPage(totalPages);
    }
  }, [ordersData, page, totalPages]);

  const {
    data: orderDetailData,
    isLoading: isOrderDetailLoading,
    isFetching: isOrderDetailFetching,
    isError: isOrderDetailError,
    error: orderDetailError,
    refetch: refetchOrderDetail,
  } = useAdminOrderDetail(selectedOrderCode ?? "");

  const detail: OrderListItem | null = orderDetailData ?? selectedOrderSnapshot;
  const detailLoading = isOrderDetailLoading || isOrderDetailFetching;

  const confirmPaymentMutation = useAdminConfirmPayment();
  const startFulfilmentMutation = useAdminOrdersControllerStartFulfilment();
  const failFulfilmentMutation = useAdminOrdersControllerFailFulfilment();
  const retryFulfilmentMutation = useAdminOrdersControllerRetryFulfilment();
  const completeFulfilmentMutation = useAdminOrdersControllerCompleteFulfilment();
  const deleteOrderMutation = useAdminDeleteOrder();
  const cancelOrderMutation = useAdminCancelOrder();

  const invalidateOrders = () => {
    void refetchOrders();
    if (selectedOrderCode) {
      void refetchOrderDetail();
    }
  };

  const actionBusy =
    confirmPaymentMutation.isPending ||
    startFulfilmentMutation.isPending ||
    failFulfilmentMutation.isPending ||
    retryFulfilmentMutation.isPending ||
    completeFulfilmentMutation.isPending ||
    cancelOrderMutation.isPending ||
    isCancelling ||
    deleteOrderMutation.isPending;
  const inspectorUnavailable =
    appliedNavigationKey !== navigationKey ||
    isLoading ||
    isFetching ||
    Boolean(isPlaceholderData) ||
    isError ||
    detailLoading ||
    isOrderDetailError ||
    !orders.some((order) => order.code === selectedOrderCode);
  useEffect(() => {
    if (
      actionBusy ||
      (actionScope.current.search === urlSearchQuery &&
        actionScope.current.paymentStatus === urlPaymentStatus)
    )
      return;
    actionScope.current = { search: urlSearchQuery, paymentStatus: urlPaymentStatus };
    setPendingAction(null);
    setActionError("");
    setActionNote("");
  }, [urlSearchQuery, urlPaymentStatus, actionBusy]);

  useEffect(() => {
    if (
      !isWide ||
      actionBusy ||
      pendingAction ||
      isFetching ||
      isPlaceholderData ||
      isLoading ||
      isError
    )
      return;
    if (orders.some((order) => order.code === selectedOrderCode)) return;
    const nextOrder = orders[0] ?? null;
    if (!nextOrder && !selectedOrderCode) return;
    setSelectedOrderCode(nextOrder?.code ?? null);
    setSelectedOrderSnapshot(nextOrder);
  }, [
    isWide,
    actionBusy,
    pendingAction,
    isFetching,
    isPlaceholderData,
    isLoading,
    isError,
    orders,
    selectedOrderCode,
  ]);
  const openAction = (type: OrderAction, order: OrderListItem | null | undefined) => {
    if (!order || actionBusy || inspectorUnavailable || !canRunOrderAction(type, order)) return;
    actionTrigger.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setActionError("");
    setActionNote("");
    setFailureReason(AdminFailFulfilmentDtoReasonCode.UNREACHABLE);
    setPendingAction({ type, order });
  };
  const submitAction = async () => {
    if (!pendingAction || actionBusy) return;
    if (inspectorUnavailable) {
      setActionError(
        "Dữ liệu đơn hàng chưa sẵn sàng. Vui lòng chờ cập nhật xong hoặc đóng hộp thoại để chọn lại đơn.",
      );
      return;
    }
    const { type, order } = pendingAction;
    const current =
      detail?.code === order.code
        ? detail
        : (orders.find((item) => item.code === order.code) ?? order);
    if (!canRunOrderAction(type, current)) {
      setActionError("Trạng thái đơn đã thay đổi. Hãy đóng hộp thoại và kiểm tra lại đơn hàng.");
      return;
    }
    setActionError("");
    const note = actionNote.trim() || undefined;
    if (type === "cancel" && !note) {
      setActionError("Vui lòng nhập lý do hủy đơn.");
      return;
    }
    if (type === "cancel") setIsCancelling(true);
    try {
      switch (type) {
        case "payment":
          await confirmPaymentMutation.confirmPayment({
            code: order.code,
            amountVnd: order.grand_total_vnd,
          });
          break;
        case "start":
          await startFulfilmentMutation.mutateAsync({
            code: order.code,
            data: { note },
          });
          break;
        case "fail":
          await failFulfilmentMutation.mutateAsync({
            code: order.code,
            data: { note, reason_code: failureReason },
          });
          break;
        case "retry":
          await retryFulfilmentMutation.mutateAsync({
            code: order.code,
            data: { note },
          });
          break;
        case "complete":
          await completeFulfilmentMutation.mutateAsync({
            code: order.code,
            data: { note, fulfilled_at: new Date().toISOString() },
          });
          break;
        case "delete":
          await deleteOrderMutation.deleteOrder({
            code: order.code,
            id: getOrderId(order),
          });
          break;
        case "cancel":
          await cancelOrderMutation.cancelOrder({ code: order.code, reason: note! });
          break;
      }
      toast({
        variant: "success",
        title: `${ORDER_ACTION_LABELS[type]} thành công`,
        description: `Đơn ${order.code}`,
      });
      setPendingAction(null);
      if (type === "delete" && selectedOrderCode === order.code) closeDetailModal();
      invalidateOrders();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      if (type === "cancel") setIsCancelling(false);
    }
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setPage(1);
  };

  const handleStatusChange = (value: "all" | AdminOrdersControllerListPaymentStatus) => {
    setStatusFilter(value);
    setPage(1);
  };

  const openDetailModal = (order: OrderListItem) => {
    detailTrigger.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSelectedOrderSnapshot(order);
    setSelectedOrderCode(order.code);
    setShowDetailModal(!isWide);
  };

  const closeDetailModal = () => {
    setShowDetailModal(false);
    setSelectedOrderCode(null);
    setSelectedOrderSnapshot(null);
  };

  const basePage = ordersData?.page ?? page;
  const itemsPerPage = ordersData?.limit ?? PAGE_SIZE;
  const showingFrom = orders.length ? (basePage - 1) * itemsPerPage + 1 : 0;
  const showingTo = orders.length ? showingFrom + orders.length - 1 : 0;
  const detailContent = (
    <AdminOrderDetailContent
      order={detail}
      loading={detailLoading}
      error={isOrderDetailError}
      errorMessage={getErrorMessage(orderDetailError)}
      onRetry={() => refetchOrderDetail()}
      onAction={(action) => openAction(action, detail)}
      busy={actionBusy || inspectorUnavailable}
      retryDisabled={actionBusy || detailLoading}
      pendingAction={pendingAction?.type}
    />
  );

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(360px,1fr)] xl:items-start">
      <div className="min-w-0 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              Đơn hàng
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Theo dõi thanh toán và điều phối giao hàng.
            </p>
          </div>
          <Button asChild>
            <Link href="/">
              <Plus aria-hidden="true" />
              Tạo đơn
            </Link>
          </Button>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Lọc nhanh thanh toán">
          {(
            [
              { value: "all", label: "Tất cả" },
              { value: "PENDING", label: "Chờ thanh toán" },
              { value: "SUCCESS", label: "Đã thanh toán" },
            ] as const
          ).map((option) => (
            <Button
              key={option.value}
              variant={statusFilter === option.value ? "secondary" : "outline"}
              aria-pressed={statusFilter === option.value}
              onClick={() => handleStatusChange(option.value)}
              className="rounded-2xl px-5"
            >
              {option.label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search
              aria-hidden="true"
              className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            />
            <Input
              type="search"
              aria-label="Tìm đơn theo mã, tên khách hoặc số điện thoại"
              placeholder="Mã đơn, tên hoặc số điện thoại"
              value={searchQuery}
              onChange={(event) => handleSearchChange(event.target.value)}
              className="pl-10"
            />
          </div>
          <select
            aria-label="Lọc trạng thái thanh toán"
            value={statusFilter}
            onChange={(event) =>
              handleStatusChange(
                event.target.value as "all" | AdminOrdersControllerListPaymentStatus,
              )
            }
            className="min-h-11 max-w-full rounded-xl bg-card px-3 text-sm shadow-[var(--shadow-control)] focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            {PAYMENT_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <Button
            variant="outline"
            size="icon"
            aria-label="Làm mới đơn hàng"
            onClick={() => refetchOrders()}
            disabled={isFetching}
          >
            <RefreshCcw aria-hidden="true" className={isFetching ? "animate-spin" : ""} />
          </Button>
        </div>
        {isFetching && !isLoading && (
          <p role="status" className="text-xs text-slate-500">
            Đang đồng bộ dữ liệu…
          </p>
        )}

        <div className="surface overflow-hidden">
          <AdminOrderMobileList
            orders={orders}
            loading={isLoading}
            error={isError}
            onRetry={() => refetchOrders()}
            onOpen={openDetailModal}
          />
          <div className="hidden overflow-x-auto p-2 md:block sm:p-3">
            <table
              aria-label="Danh sách đơn hàng"
              className="data-table w-full min-w-[640px] table-fixed [&_th]:px-2 [&_td]:px-2 [&_td]:py-4"
            >
              <colgroup>
                <col style={{ width: "18%" }} />
                <col style={{ width: "23%" }} />
                <col style={{ width: "22%" }} />
                <col style={{ width: "20%" }} />
                <col style={{ width: "17%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th>Mã đơn</th>
                  <th>Khách hàng</th>
                  <th>Thanh toán</th>
                  <th>Trạng thái</th>
                  <th className="text-right">Tổng tiền</th>
                </tr>
              </thead>
              <tbody>
                {isLoading && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 aria-hidden="true" className="size-4 animate-spin text-primary" />
                        Đang tải danh sách đơn hàng…
                      </span>
                    </td>
                  </tr>
                )}
                {isError && !isLoading && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-red-700">
                      Không thể tải danh sách đơn hàng: {getErrorMessage(ordersError)}
                      <Button variant="link" onClick={() => refetchOrders()}>
                        Thử lại
                      </Button>
                    </td>
                  </tr>
                )}
                {!isLoading && !isError && !orders.length && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                      Chưa có đơn hàng nào phù hợp với bộ lọc.
                    </td>
                  </tr>
                )}
                {!isLoading &&
                  !isError &&
                  orders.map((order) => (
                    <tr
                      key={order.code}
                      tabIndex={actionBusy ? -1 : 0}
                      aria-current={selectedOrderCode === order.code ? "true" : undefined}
                      data-selected={selectedOrderCode === order.code}
                      className="cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary/40"
                      onClick={() => {
                        if (!actionBusy) openDetailModal(order);
                      }}
                      onKeyDown={(event) => {
                        if (
                          event.target === event.currentTarget &&
                          !actionBusy &&
                          (event.key === "Enter" || event.key === " ")
                        ) {
                          event.preventDefault();
                          openDetailModal(order);
                        }
                      }}
                    >
                      <td>
                        <Button
                          variant="link"
                          aria-label="Xem chi tiết đơn hàng"
                          title={order.code}
                          disabled={actionBusy}
                          onClick={(event) => {
                            event.stopPropagation();
                            openDetailModal(order);
                          }}
                          className="h-auto min-h-11 max-w-full justify-start p-0 text-left text-xs leading-5 font-semibold break-all whitespace-normal"
                        >
                          {order.code}
                        </Button>
                      </td>
                      <td>
                        <span
                          className="block truncate font-semibold text-slate-900"
                          title={order.full_name}
                        >
                          {order.full_name}
                        </span>
                        <span className="mt-1 block text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {order.phone}
                        </span>
                      </td>
                      <td>
                        <StatusBadge
                          status={order.payment_status}
                          kind="payment"
                          className="w-max whitespace-nowrap text-[11px]"
                        />
                      </td>
                      <td>
                        <StatusBadge
                          status={order.order_status}
                          kind="order"
                          className="w-max whitespace-nowrap text-[11px]"
                        />
                      </td>
                      <td className="table-money whitespace-nowrap">
                        {formatCurrency(order.grand_total_vnd)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {ordersData && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs text-slate-500">
              <p>
                Hiển thị {showingFrom || 0}-{showingTo || 0} trong {ordersData.total} đơn hàng
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  onClick={() => setPage((previous) => Math.max(1, previous - 1))}
                  disabled={page === 1 || isFetching}
                >
                  Trước
                </Button>
                <span className="whitespace-nowrap">
                  Trang {ordersData.page} / {totalPages}
                </span>
                <Button
                  variant="ghost"
                  onClick={() => setPage((previous) => Math.min(totalPages, previous + 1))}
                  disabled={page >= totalPages || isFetching}
                >
                  Sau
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {isWide && (
        <aside
          role="region"
          aria-labelledby="order-inspector-title"
          className="surface min-w-0 space-y-5 p-5 xl:sticky xl:top-24 xl:max-h-[calc(100dvh-7.5rem)] xl:overflow-y-auto 2xl:p-6"
        >
          <h2
            id="order-inspector-title"
            className="text-xl font-semibold tracking-tight text-slate-900"
          >
            Chi tiết đơn hàng
          </h2>
          {detailContent}
        </aside>
      )}

      <Dialog
        open={!isWide && showDetailModal}
        onOpenChange={(open) => {
          if (!open && !actionBusy) closeDetailModal();
        }}
      >
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
          showCloseButton={!actionBusy}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (!isWide && detailTrigger.current?.isConnected) detailTrigger.current.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>Chi tiết đơn hàng</DialogTitle>
            <DialogDescription>
              Kiểm tra thông tin và chọn thao tác phù hợp với trạng thái hiện tại.
            </DialogDescription>
          </DialogHeader>
          {detailContent}
        </DialogContent>
      </Dialog>
      <AdminOrderActionDialog
        pendingAction={pendingAction}
        actionBusy={actionBusy}
        actionNote={actionNote}
        setActionNote={setActionNote}
        failureReason={failureReason}
        setFailureReason={setFailureReason}
        actionError={actionError}
        onClose={() => setPendingAction(null)}
        submitAction={submitAction}
        restoreFocus={() => {
          if (actionTrigger.current?.isConnected) actionTrigger.current.focus();
        }}
      />
    </div>
  );
}
