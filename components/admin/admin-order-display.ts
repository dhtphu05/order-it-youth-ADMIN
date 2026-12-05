import { campaignLabel } from "@/src/lib/campaign-brand";
import type {
  AdminOrdersControllerListPaymentStatus,
  ErrorResponseDto,
  OrderResponseDto,
  OrderResponseDtoOrderStatus,
  OrderResponseDtoFulfillmentType,
  OrderResponseDtoPaymentMethod,
} from "@/lib/api/generated/models";
import { AdminOrdersControllerListPaymentStatus as PaymentStatusEnum } from "@/lib/api/generated/models/adminOrdersControllerListPaymentStatus";
import type { AdminOrder } from "@/src/lib/hooks/useAdminOrders";

export const FULFILLMENT_LABELS: Record<OrderResponseDtoFulfillmentType, string> = {
  DELIVERY: "Giao cho khách",
  PICKUP_SCHOOL: "Nhận tại trường",
};

export const PAYMENT_METHOD_LABELS: Record<OrderResponseDtoPaymentMethod, string> = {
  VIETQR: "VietQR",
  CASH: "Tiền mặt",
  MANUAL_TRANSFER: "Chuyển khoản",
};

export const PAYMENT_STATUS_OPTIONS: {
  value: "all" | AdminOrdersControllerListPaymentStatus;
  label: string;
}[] = [
  { value: "all", label: "Tất cả trạng thái" },
  { value: PaymentStatusEnum.PENDING, label: "Chờ thanh toán" },
  { value: PaymentStatusEnum.SUCCESS, label: "Đã thanh toán" },
  { value: PaymentStatusEnum.FAILED, label: "Thanh toán lỗi" },
  { value: PaymentStatusEnum.REFUNDED, label: "Đã hoàn" },
];

const DELETABLE_STATUSES: OrderResponseDtoOrderStatus[] = [
  "CREATED",
  "PAID",
  "FULFILLING",
  "DELIVERY_FAILED",
];

export type OrderListItem = AdminOrder & {
  team_note?: string;
  team_name?: string;
  owner_team_name?: string;
  assigned_team_name?: string;
  seller_name_snapshot?: string | null;
  seller_team_name_snapshot?: string | null;
  team?: {
    name?: string;
    display_name?: string;
    code?: string;
  } | null;
  owner_team?: {
    name?: string;
    display_name?: string;
    code?: string;
  };
  shipperName?: string;
  shipper_name?: string;
};

type OrderItem = OrderResponseDto["items"][number];

const readStringField = (source: Record<string, unknown> | undefined, field: string) => {
  if (!source) return undefined;
  const value = (source as Record<string, unknown>)[field];
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
};

export const getReferralCode = (order?: Partial<OrderListItem>) => {
  if (!order) return undefined;
  return (
    order.referral_code ??
    readStringField(order, "referralCode") ??
    readStringField(order, "team_referral_code") ??
    readStringField(order, "teamReferralCode")
  );
};

export const getTeamNote = (order?: Partial<OrderListItem>) => {
  if (!order) return undefined;
  return (
    order.note ??
    order.team_note ??
    readStringField(order, "teamNote") ??
    readStringField(order, "customer_note") ??
    readStringField(order, "customerNote")
  );
};

export const getItemTitle = (item: OrderItem) => {
  const record = item as unknown as Record<string, unknown>;
  return campaignLabel(
    (record.title_snapshot as string | undefined) ??
    (record.titleSnapshot as string | undefined) ??
    (record.product_title as string | undefined) ??
    (record.productTitle as string | undefined) ??
    item.title ??
    "—"
  );
};

export const getTeamName = (order?: Partial<OrderListItem>) => {
  if (!order) return undefined;
  const direct =
    readStringField(order, "team_name") ??
    readStringField(order, "teamName") ??
    readStringField(order, "assigned_team_name") ??
    readStringField(order, "owner_team_name") ??
    readStringField(order, "ownerTeamName");

  if (direct) {
    return campaignLabel(direct);
  }

  const nestedTeam = order.team ?? order.owner_team;
  if (nestedTeam) {
    const nested =
      readStringField(nestedTeam, "display_name") ??
      readStringField(nestedTeam, "displayName") ??
      readStringField(nestedTeam, "name");
    if (nested) {
      return campaignLabel(nested);
    }
  }

  const referral = getReferralCode(order);
  if (referral) {
    const match = referral.match(/team[-_\s]?(\d+)/i);
    if (match) {
      return `Team ${match[1]}`;
    }
    return campaignLabel(referral);
  }

  return undefined;
};

export const getOrderId = (order?: Partial<OrderListItem>) =>
  readStringField(order, "id") ?? readStringField(order, "_id") ?? order?.code;

export const getAssigneeName = (order: OrderListItem) =>
  order.shipment?.assigned_name?.trim() || undefined;

export const canDeleteOrder = (status?: OrderResponseDtoOrderStatus) => {
  if (!status) return false;
  return DELETABLE_STATUSES.includes(status);
};

export const formatCurrency = (value?: number) => {
  if (typeof value !== "number") {
    return "—";
  }

  return `${value.toLocaleString("vi-VN")}đ`;
};

export const formatDateTime = (value?: string) => {
  if (!value) {
    return "—";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("vi-VN");
};

export const getErrorMessage = (error: unknown) => {
  if (!error) {
    return "Đã có lỗi xảy ra";
  }

  if (typeof error === "string") {
    return error;
  }

  const axiosError = error as { response?: { data?: { message?: string | string[] } } };
  const serverMessage = axiosError.response?.data?.message;
  if (Array.isArray(serverMessage)) return serverMessage.join(", ");
  if (serverMessage) return serverMessage;

  const dto = error as ErrorResponseDto;
  if (dto?.message) return dto.message;

  return "Đã có lỗi xảy ra";
};
