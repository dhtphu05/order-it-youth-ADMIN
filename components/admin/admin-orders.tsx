"use client";

import {
  PAYMENT_STATUS_OPTIONS,
  canRunAdminOrderAction,
  getOrderId,
  formatCurrency,
  getErrorMessage,
  getAssigneeName,
  getTeamName,
  type OrderListItem,
} from "./admin-order-display";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, RefreshCcw, Search, Plus, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { AdminOrderActionDialog, ORDER_ACTION_LABELS } from "./admin-order-action-dialog";
import { AdminOrderDetailContent } from "./admin-order-detail-content";
import { Input } from "@/components/ui/input";
import { AdminOrderMobileList } from "./admin-order-mobile-list";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { OrderPaymentMethodBadge } from "@/components/orders/cash-order-badge";
import { AdminOrderDeliveryStatus } from "./admin-order-delivery-status";
import { OrderWarehouseBadge } from "@/components/orders/order-delivery-badge";
import { OrderPaymentQr } from "@/components/orders/order-payment-qr";
import { OrderListSummary } from "@/components/orders/order-list-summary";
import { AdminOrderExportButton } from "./admin-order-export-button";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import type { OrderAction } from "@/src/lib/utils/admin-ux";
import { useAdminOrdersList, useAdminOrderDetail, type AdminOrdersListParams } from "@/src/lib/hooks/useAdminOrders";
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
const PAYMENT_METHOD_OPTIONS = [
  { value: "all", label: "Tất cả phương thức" },
  { value: "CASH", label: "Thanh toán khi nhận hàng" },
  { value: "TRANSFER", label: "Chuyển khoản" },
] as const;
type PaymentMethodFilter = (typeof PAYMENT_METHOD_OPTIONS)[number]["value"];

export function AdminOrders() {
  const searchParams = useSearchParams();
  const urlSearchQuery = searchParams?.get("q") ?? "";
  const urlPaymentStatus =
    PAYMENT_STATUS_OPTIONS.find((option) => option.value === searchParams?.get("paymentStatus"))
      ?.value ?? "all";
  const urlVisibility = searchParams?.get("visibility") === "deleted" ? "deleted" : "active";
  const urlPaymentMethod = PAYMENT_METHOD_OPTIONS.find((option) => option.value === searchParams?.get("paymentMethod"))?.value ?? "all";
  const navigationKey = `${urlVisibility}:${urlPaymentStatus}:${urlPaymentMethod}:${urlSearchQuery}`;
  const [appliedNavigationKey, setAppliedNavigationKey] = useState(navigationKey);
  const [searchQuery, setSearchQuery] = useState(urlSearchQuery);
  const [statusFilter, setStatusFilter] = useState<"all" | AdminOrdersControllerListPaymentStatus>(
    urlPaymentStatus,
  );
  const [visibility, setVisibility] = useState<"active" | "deleted">(urlVisibility);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodFilter>(urlPaymentMethod);
  const [completedOnly, setCompletedOnly] = useState(false);
  const viewingDeleted = visibility === "deleted";
  const [page, setPage] = useState(1);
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
  const [isRemoving, setIsRemoving] = useState(false);
  const removing = useRef(false);
  const detailTitle = useRef<HTMLHeadingElement | null>(null);
  const detailTrigger = useRef<HTMLElement | null>(null);
  const actionTrigger = useRef<HTMLElement | null>(null);
  const actionScope = useRef(navigationKey);
  const [isWide, setIsWide] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(min-width: 1536px)");
    const syncWidth = () => setIsWide(query.matches);
    syncWidth();
    query.addEventListener("change", syncWidth);
    return () => query.removeEventListener("change", syncWidth);
  }, []);
  useEffect(() => {
    setSearchQuery(urlSearchQuery);
    setStatusFilter(urlPaymentStatus);
    setVisibility(urlVisibility);
    setPaymentMethod(urlPaymentMethod);
    setCompletedOnly(false);
    setPage(1);
    setAppliedNavigationKey(navigationKey);
  }, [urlSearchQuery, urlPaymentStatus, urlPaymentMethod, urlVisibility, navigationKey]);

  const filters = useMemo<Omit<AdminOrdersListParams, "page" | "limit">>(
    () => ({
      q: searchQuery || undefined,
      paymentStatus: viewingDeleted || statusFilter === "all" ? undefined : statusFilter,
      paymentMethod: paymentMethod === "all" ? undefined : paymentMethod,
      deliveryStatus: !viewingDeleted && completedOnly ? "DELIVERED" : undefined,
      ...(viewingDeleted && { visibility }),
    }),
    [searchQuery, statusFilter, paymentMethod, completedOnly, viewingDeleted, visibility],
  );

  const {
    data: ordersData,
    isLoading,
    isError,
    isFetching,
    isPlaceholderData,
    error: ordersError,
    refetch: refetchOrders,
  } = useAdminOrdersList({ ...filters, page, limit: PAGE_SIZE });

  const orders = ordersData?.data ?? [];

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

  const archivedAt = selectedOrderSnapshot?.deleted_at;
  const detail: OrderListItem | null =
    archivedAt && orderDetailData
      ? { ...orderDetailData, deleted_at: archivedAt, order_status: "CANCELLED", can_delete: false }
      : orderDetailData ?? selectedOrderSnapshot;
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
    isRemoving ||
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
    if (actionBusy || actionScope.current === navigationKey) return;
    actionScope.current = navigationKey;
    setPendingAction(null);
    setActionError("");
    setActionNote("");
  }, [navigationKey, actionBusy]);

  useEffect(() => {
    if (
      !selectedOrderCode ||
      actionBusy ||
      pendingAction ||
      isFetching ||
      isPlaceholderData ||
      isLoading ||
      isError
    )
      return;
    if (orders.some((order) => order.code === selectedOrderCode)) return;
    setSelectedOrderCode(null);
    setSelectedOrderSnapshot(null);
  }, [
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
    if (!order || actionBusy || inspectorUnavailable || !canRunAdminOrderAction(type, order)) return;
    actionTrigger.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setActionError("");
    setActionNote("");
    setFailureReason(AdminFailFulfilmentDtoReasonCode.UNREACHABLE);
    setPendingAction({ type, order });
  };
  const submitAction = async () => {
    if (!pendingAction || actionBusy || removing.current) return;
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
    if (!canRunAdminOrderAction(type, current)) {
      setActionError("Trạng thái đơn đã thay đổi. Hãy đóng hộp thoại và kiểm tra lại đơn hàng.");
      return;
    }
    setActionError("");
    const note = actionNote.trim() || undefined;
    if (type === "cancel" && !note) {
      setActionError("Vui lòng nhập lý do hủy đơn.");
      return;
    }
    const removal = type === "cancel" || type === "delete";
    if (removal) {
      removing.current = true;
      setIsRemoving(true);
    }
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
        case "delete": {
          const id = getOrderId(current);
          if (!id || id === current.code) {
            setActionError("Thông tin đơn chưa đầy đủ. Vui lòng tải lại và thử lại.");
            return;
          }
          await deleteOrderMutation.deleteOrder({ code: order.code, id });
          break;
        }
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
      if (type === "delete" && selectedOrderCode === order.code) closeDetail();
      invalidateOrders();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      if (removal) {
        removing.current = false;
        setIsRemoving(false);
      }
    }
  };

  const toggleDeletedOrders = () => {
    closeDetail();
    setVisibility(viewingDeleted ? "active" : "deleted");
    setPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setPage(1);
  };

  const handleStatusChange = (value: "all" | AdminOrdersControllerListPaymentStatus) => {
    setStatusFilter(value);
    setPage(1);
  };

  const openDetail = (order: OrderListItem) => {
    if (actionBusy || Boolean(order.deleted_at) !== viewingDeleted) return;
    detailTrigger.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSelectedOrderSnapshot(order);
    setSelectedOrderCode(order.code);
  };

  const closeDetail = () => {
    setSelectedOrderCode(null);
    setSelectedOrderSnapshot(null);
    if (isWide && detailTrigger.current?.isConnected) detailTrigger.current.focus();
  };

  const basePage = ordersData?.page ?? page;
  const itemsPerPage = ordersData?.limit ?? PAGE_SIZE;
  const showingFrom = orders.length ? (basePage - 1) * itemsPerPage + 1 : 0;
  const showingTo = orders.length ? showingFrom + orders.length - 1 : 0;
  const showDetailAside = isWide && Boolean(selectedOrderCode);
  useEffect(() => {
    if (showDetailAside) detailTitle.current?.focus({ preventScroll: true });
  }, [showDetailAside, selectedOrderCode]);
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
    <div
      className={cn(
        "grid items-start gap-6",
        showDetailAside && "grid-cols-[minmax(0,1fr)_360px]",
      )}
    >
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
          <div className="flex flex-wrap gap-2">
            <AdminOrderExportButton
              filters={filters}
              disabled={isLoading || isFetching || isError || isPlaceholderData || !ordersData?.total}
            />
            <Button
              variant={viewingDeleted ? "secondary" : "outline"}
              aria-pressed={viewingDeleted}
              disabled={actionBusy || !!pendingAction}
              onClick={toggleDeletedOrders}
            >
              Đã xóa
            </Button>
            <Button asChild>
              <Link href="/">
                <Plus aria-hidden="true" />
                Tạo đơn
              </Link>
            </Button>
          </div>
        </div>

        {!viewingDeleted && <div className="flex flex-wrap gap-2 pb-1" aria-label="Lọc nhanh thanh toán">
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
              className="rounded-2xl px-3 sm:px-5"
            >
              {option.label}
            </Button>
          ))}
        </div>}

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
          {!viewingDeleted && <select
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
          </select>}
          <select
            aria-label="Lọc phương thức thanh toán"
            value={paymentMethod}
            onChange={(event) => { setPaymentMethod(event.target.value as PaymentMethodFilter); setPage(1); }}
            className="min-h-11 max-w-full rounded-xl bg-card px-3 text-sm shadow-[var(--shadow-control)] focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            {PAYMENT_METHOD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          {!viewingDeleted && (
            <Button
              type="button"
              variant={completedOnly ? "secondary" : "outline"}
              aria-pressed={completedOnly}
              onClick={() => { setCompletedOnly(value => !value); setPage(1); }}
            >
              Đã hoàn tất
            </Button>
          )}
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
        {paymentMethod !== "all" && <Button type="button" variant="secondary" aria-label="Bỏ lọc phương thức thanh toán" className="max-w-full whitespace-normal rounded-2xl text-left" onClick={() => { setPaymentMethod("all"); setPage(1); }}>
          {PAYMENT_METHOD_OPTIONS.find((option) => option.value === paymentMethod)?.label}<X className="size-4 shrink-0" aria-hidden="true" />
        </Button>}
        {isFetching && !isLoading && (
          <p role="status" className="text-xs text-slate-500">
            Đang đồng bộ dữ liệu…
          </p>
        )}

        <OrderListSummary data={ordersData} loading={isLoading} refreshing={isFetching || isPlaceholderData} error={isError} />

        <div className="surface overflow-hidden border border-border">
          <AdminOrderMobileList
            orders={orders}
            loading={isLoading}
            error={isError}
            onRetry={() => refetchOrders()}
            onOpen={openDetail}
          />
          <div className="hidden overflow-x-auto p-3 xl:block">
            <table
              aria-label="Danh sách đơn hàng"
              className="data-table w-full min-w-[810px] table-fixed [&_th]:border-b [&_th]:border-border [&_th]:px-2 [&_td]:border-b [&_td]:border-border/70 [&_td]:px-2 [&_td]:py-3 [&_tr:last-child_td]:border-b-0"
            >
              <colgroup>
                <col style={{ width: "15%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "9%" }} />
                <col style={{ width: "13%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "12%" }} />
                <col style={{ width: "13%" }} />
                <col style={{ width: "10%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th>Mã đơn</th>
                  <th>Khách hàng</th>
                  <th>Đội</th>
                  <th>Người phụ trách</th>
                  <th>Thanh toán</th>
                  <th>Bàn giao hàng</th>
                  <th>Giao khách</th>
                  <th className="text-right">Tổng tiền</th>
                </tr>
              </thead>
              <tbody>
                {isLoading && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 aria-hidden="true" className="size-4 animate-spin text-primary" />
                        Đang tải danh sách đơn hàng…
                      </span>
                    </td>
                  </tr>
                )}
                {isError && !isLoading && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-sm text-red-700">
                      Không thể tải danh sách đơn hàng: {getErrorMessage(ordersError)}
                      <Button variant="link" onClick={() => refetchOrders()}>
                        Thử lại
                      </Button>
                    </td>
                  </tr>
                )}
                {!isLoading && !isError && !orders.length && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                      Chưa có đơn hàng nào phù hợp với bộ lọc.
                    </td>
                  </tr>
                )}
                {!isLoading &&
                  !isError &&
                  orders.map((order) => (
                    <tr
                      key={order.code}
                      data-payment-method={order.payment_method}
                      tabIndex={actionBusy ? -1 : 0}
                      aria-current={selectedOrderCode === order.code ? "true" : undefined}
                      data-selected={selectedOrderCode === order.code}
                      className="cash-order-row cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary/40"
                      onClick={() => openDetail(order)}
                      onKeyDown={(event) => {
                        if (
                          event.target === event.currentTarget &&
                          !actionBusy &&
                          (event.key === "Enter" || event.key === " ")
                        ) {
                          event.preventDefault();
                          openDetail(order);
                        }
                      }}
                    >
                      <td>
                        <div className="flex min-w-0 items-center gap-2">
                        <Button
                          variant="link"
                          aria-label="Xem chi tiết đơn hàng"
                          aria-expanded={isWide ? selectedOrderCode === order.code : undefined}
                          title={order.code}
                          disabled={actionBusy}
                          onClick={(event) => {
                            event.stopPropagation();
                            openDetail(order);
                          }}
                          className="h-auto min-h-11 max-w-full justify-start p-0 text-left text-xs leading-5 font-semibold break-all whitespace-normal"
                        >
                          {order.code}
                        </Button>
                        {!order.deleted_at && <OrderPaymentQr compact code={order.code} method={order.payment_method} paymentStatus={order.payment_status} orderStatus={order.order_status} />}
                        </div>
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
                      <td className="break-words text-slate-600">
                        {getTeamName(order) ?? "Chưa có đội"}
                      </td>
                      <td className="break-words text-slate-600">
                        {getAssigneeName(order) ?? "Chưa phân công"}
                      </td>
                      <td>
                        <div className="flex flex-col items-start gap-1.5">
                          <StatusBadge
                            status={order.payment_status}
                            kind="payment"
                            className="text-[11px]"
                          />
                          <OrderPaymentMethodBadge method={order.payment_method} />
                        </div>
                      </td>
                      <td><OrderWarehouseBadge phase={order.warehouse_phase} /></td>
                      <td>
                        <AdminOrderDeliveryStatus order={order} className="text-[11px]" />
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
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4 text-xs text-slate-500">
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

      {showDetailAside && (
        <aside
          role="region"
          aria-labelledby="order-inspector-title"
          className="surface sticky top-24 max-h-[calc(100dvh-7.5rem)] min-w-0 space-y-4 overflow-y-auto border border-border p-5"
        >
          <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
            <h2
              ref={detailTitle}
              id="order-inspector-title"
              tabIndex={-1}
              className="text-xl font-semibold tracking-tight text-slate-900 outline-none"
            >
              Chi tiết đơn hàng
            </h2>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Đóng chi tiết đơn hàng"
              onClick={closeDetail}
              disabled={actionBusy}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
          {detailContent}
        </aside>
      )}

      <Dialog
        open={!isWide && Boolean(selectedOrderCode)}
        onOpenChange={(open) => {
          if (!open && !actionBusy) closeDetail();
        }}
      >
        <DialogContent
          className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl sm:p-0"
          showCloseButton={!actionBusy}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (!isWide && detailTrigger.current?.isConnected) detailTrigger.current.focus();
          }}
        >
          <DialogHeader className="shrink-0 border-b border-border/50 px-5 py-5 pr-12 sm:px-6 sm:pr-12">
            <DialogTitle>Chi tiết đơn hàng</DialogTitle>
            <DialogDescription>
              Kiểm tra thông tin và chọn thao tác phù hợp với trạng thái hiện tại.
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 overflow-y-auto px-5 pb-6 pt-5 sm:px-6">{detailContent}</div>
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
