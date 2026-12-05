import { campaignLabel } from "@/src/lib/campaign-brand";
export const ORDER_STATUS_LABELS = {
  CREATED: "Mới tạo",
  PAID: "Đã thanh toán",
  FULFILLING: "Đang xử lý",
  DELIVERY_FAILED: "Giao thất bại",
  FULFILLED: "Hoàn tất",
  CANCELLED: "Đã hủy",
} as const;

type RecordValue = Record<string, unknown>;
const record = (value: unknown): RecordValue => {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Dữ liệu thống kê không đúng định dạng.");
  return value as RecordValue;
};
const number = (value: unknown): number => {
  if ((typeof value !== "number" && typeof value !== "string") || value === "")
    throw new Error("Thiếu số liệu thống kê.");
  const result = Number(value);
  if (!Number.isFinite(result) || result < 0)
    throw new Error("Số liệu thống kê không hợp lệ.");
  return result;
};

export function parseAdminStatistics(
  overallPayload: unknown,
  teamPayload: unknown,
  dailyPayload: unknown,
) {
  const overall = record(overallPayload);
  const statuses = record(overall.orders_by_status);
  const totalRevenue = number(overall.total_revenue_vnd);
  const totalOrders = number(overall.total_orders);
  const statusBreakdown = Object.entries(ORDER_STATUS_LABELS).map(
    ([status, label]) => ({
      status,
      label,
      orders: statuses[status] === undefined ? 0 : number(statuses[status]),
    }),
  );
  const fulfilledOrders =
    statusBreakdown.find((status) => status.status === "FULFILLED")?.orders ??
    0;
  const teams = record(teamPayload).teams;
  if (!Array.isArray(teams) || !Array.isArray(dailyPayload))
    throw new Error("Thiếu dữ liệu biểu đồ.");
  const teamBreakdown = teams
    .map((value: unknown) => {
      const item = record(value);
      const team = record(item.team);
      if (typeof team.name !== "string")
        throw new Error("Thiếu tên đội trong thống kê.");
      return {
        team: campaignLabel(team.name),
        orders: number(item.total_orders),
        revenue: number(item.total_revenue_vnd),
      };
    })
    .sort((a, b) => b.revenue - a.revenue);
  const revenueByDay = dailyPayload
    .map((value: unknown) => {
      const item = record(value);
      if (typeof item.date !== "string" || Number.isNaN(Date.parse(item.date)))
        throw new Error("Ngày thống kê không hợp lệ.");
      return {
        date: item.date,
        revenue: number(item.revenue),
        orders: number(item.total_orders),
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    overview: {
      totalRevenue,
      totalOrders,
      fulfilledOrders,
      successRate: totalOrders ? (fulfilledOrders / totalOrders) * 100 : 0,
    },
    revenueByDay,
    teamBreakdown,
    statusBreakdown,
  };
}

export function getOrderCreatedAt(order: {
  created_at?: string;
  createdAt?: string;
  fulfilled_at?: string;
  cancelled_at?: string;
}) {
  return order.created_at ?? order.createdAt;
}

export function validateDateRange(from: string, to: string): string | null {
  if (
    (from && Number.isNaN(Date.parse(from))) ||
    (to && Number.isNaN(Date.parse(to)))
  )
    return "Vui lòng nhập ngày hợp lệ.";
  return from && to && from > to
    ? "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc."
    : null;
}

export function productPayload(
  name: string,
  description: string,
  isDonationItem: boolean,
) {
  return { name: name.trim(), description: description.trim(), isDonationItem };
}

export type OrderAction =
  "payment" | "start" | "fail" | "retry" | "complete" | "cancel" | "delete";
export function canRunOrderAction(
  action: OrderAction,
  order: {
    order_status: string;
    payment_status: string;
    seller_name_snapshot?: string | null;
    deleted_at?: string | null;
    can_delete?: boolean;
  },
) {
  if (order.deleted_at) return false;
  switch (action) {
    case "payment":
      return (
        order.payment_status === "PENDING" && order.order_status !== "CANCELLED"
      );
    case "start":
      return order.order_status === "PAID";
    case "fail":
    case "complete":
      return order.order_status === "FULFILLING";
    case "retry":
      return order.order_status === "DELIVERY_FAILED";
    case "cancel":
      return order.seller_name_snapshot != null && order.order_status === "CREATED" && order.payment_status === "PENDING";
    case "delete":
      return order.can_delete === true &&
        ["CREATED", "CANCELLED"].includes(order.order_status) &&
        ["PENDING", "FAILED"].includes(order.payment_status);
  }
}
