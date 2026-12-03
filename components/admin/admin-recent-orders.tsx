"use client";

import Link from "next/link";
import { ArrowUpRight, ListOrdered } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { useAdminOrdersList } from "@/src/lib/hooks/useAdminOrders";
import { getOrderCreatedAt } from "@/src/lib/utils/admin-ux";

type Props = { from?: string; to?: string };
const currency = (amount: number) => `${amount.toLocaleString("vi-VN")} đ`;
const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "KH";
function createdTime(value?: string) {
  if (!value || Number.isNaN(Date.parse(value))) return "—";
  const date = new Date(value);
  const timeZone = "Asia/Ho_Chi_Minh";
  return `${date.toLocaleDateString("vi-VN", { timeZone, day: "2-digit", month: "2-digit", year: "numeric" })} ${date.toLocaleTimeString("vi-VN", { timeZone, hour: "2-digit", minute: "2-digit", hour12: false })}`;
}

export function AdminRecentOrders({ from, to }: Props) {
  const query = useAdminOrdersList({
    page: 1,
    limit: 6,
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  });
  const orders = query.data?.data ?? [];
  return (
    <section
      className="surface overflow-hidden p-4 sm:p-5"
      aria-labelledby="recent-orders-title"
      aria-busy={query.isFetching}
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3
          id="recent-orders-title"
          className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-foreground"
        >
          <ListOrdered
            className="size-5 shrink-0 text-primary"
            aria-hidden="true"
          />
          Đơn hàng gần đây
        </h3>
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="shrink-0 text-primary"
        >
          <Link href="/admin?tab=orders">
            Xem tất cả
            <ArrowUpRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
      {query.isLoading ? (
        <p
          role="status"
          className="py-12 text-center text-sm text-muted-foreground"
        >
          Đang tải đơn hàng gần đây…
        </p>
      ) : query.isError ? (
        <div role="alert" className="space-y-3 py-10 text-center">
          <p className="text-sm text-red-700">
            Không thể tải đơn hàng gần đây.
          </p>
          <Button
            variant="outline"
            onClick={() => query.refetch()}
            disabled={query.isFetching}
          >
            Thử lại
          </Button>
        </div>
      ) : orders.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          Chưa có đơn hàng trong khoảng thời gian này.
        </p>
      ) : (
        <>
          {query.isFetching && (
            <p role="status" className="mb-3 text-xs text-muted-foreground">
              Đang cập nhật đơn hàng…
            </p>
          )}
          <div className="hidden overflow-x-auto md:block">
            <table className="data-table [&_tbody_td]:px-3 [&_tbody_td]:py-2.5 [&_thead_th]:px-3 [&_thead_th]:py-2.5">
              <caption className="sr-only">
                Đơn hàng mới nhất, sắp xếp theo thời gian tạo.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Mã đơn</th>
                  <th scope="col">Khách hàng</th>
                  <th scope="col">Thanh toán</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col" className="text-right">
                    Tổng tiền
                  </th>
                  <th scope="col">Thời gian</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.code} className="hover:bg-secondary/60">
                    <td className="whitespace-nowrap font-semibold text-primary">
                      {order.code}
                    </td>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary"
                        >
                          {initials(order.full_name)}
                        </span>
                        <span
                          className="max-w-44 truncate font-medium"
                          title={order.full_name}
                        >
                          {order.full_name || "Khách vãng lai"}
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap">
                      <StatusBadge
                        status={order.payment_status}
                        kind="payment"
                      />
                    </td>
                    <td className="whitespace-nowrap">
                      <StatusBadge status={order.order_status} kind="order" />
                    </td>
                    <td className="whitespace-nowrap bg-secondary/25 text-right font-semibold text-primary tabular-nums">
                      {currency(order.grand_total_vnd)}
                    </td>
                    <td className="whitespace-nowrap text-xs text-muted-foreground">
                      <time dateTime={getOrderCreatedAt(order)}>
                        {createdTime(getOrderCreatedAt(order))}
                      </time>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul
            aria-label="Đơn hàng gần đây trên di động"
            className="divide-y divide-border/60 md:hidden"
          >
            {orders.map((order) => (
              <li
                key={order.code}
                className="space-y-3 py-4 first:pt-0 last:pb-0"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-primary">
                      {order.code}
                    </p>
                    <p className="mt-1 break-words text-sm font-medium">
                      {order.full_name || "Khách vãng lai"}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-primary tabular-nums">
                    {currency(order.grand_total_vnd)}
                  </p>
                </div>
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="mb-1 text-muted-foreground">Thanh toán</dt>
                    <dd>
                      <StatusBadge
                        status={order.payment_status}
                        kind="payment"
                      />
                    </dd>
                  </div>
                  <div>
                    <dt className="mb-1 text-muted-foreground">Đơn hàng</dt>
                    <dd>
                      <StatusBadge status={order.order_status} kind="order" />
                    </dd>
                  </div>
                </dl>
                <p className="text-xs text-muted-foreground">
                  <time dateTime={getOrderCreatedAt(order)}>
                    {createdTime(getOrderCreatedAt(order))}
                  </time>
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
