"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, CircleCheck, Clock3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useAdminOrdersList } from "@/src/lib/hooks/useAdminOrders";

export function AdminNotifications() {
  const [open, setOpen] = useState(false);
  const query = useAdminOrdersList({
    page: 1,
    limit: 4,
    paymentStatus: "PENDING",
  });
  const total = query.isError || query.isLoading ? 0 : (query.data?.total ?? 0);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label="Xem thông tin thanh toán"
          className="relative rounded-full"
        >
          <Bell className="size-5" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label="Theo dõi thanh toán"
        align="end"
        sideOffset={12}
        collisionPadding={16}
        className="max-h-[min(32rem,calc(100dvh-6rem))] w-[min(23rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-3xl border-0 p-0 shadow-[var(--shadow-surface)]"
      >
        <div className="px-5 pb-3 pt-5">
          <h2 className="text-lg font-bold">Theo dõi thanh toán</h2>
          {!query.isError && !query.isLoading && total > 0 && (
            <p className="mt-1 text-sm text-muted-foreground">
              {total} đơn chưa ghi nhận thanh toán
            </p>
          )}
        </div>
        {query.isLoading ? (
          <p role="status" className="px-5 pb-5 text-sm text-muted-foreground">
            Đang tải thông tin thanh toán…
          </p>
        ) : query.isError ? (
          <div className="px-5 pb-5">
            <p className="text-sm text-destructive">
              Chưa tải được thông tin thanh toán.
            </p>
            <Button
              variant="secondary"
              className="mt-3"
              onClick={() => query.refetch()}
            >
              Thử lại
            </Button>
          </div>
        ) : total === 0 ? (
          <div className="flex items-start gap-3 px-5 pb-5 text-sm text-muted-foreground">
            <CircleCheck
              className="size-5 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            Không có đơn chưa ghi nhận thanh toán.
          </div>
        ) : (
          <>
            <ul className="px-2">
              {query.data?.data.map((order) => (
                <li key={order.code}>
                  <Link
                    href={`/admin?tab=orders&paymentStatus=PENDING&q=${encodeURIComponent(order.code)}`}
                    onClick={() => setOpen(false)}
                    className="flex min-h-20 items-center gap-3 rounded-2xl p-3 transition-colors hover:bg-secondary focus-visible:bg-secondary"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-800">
                      <Clock3 className="size-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-primary">
                        {order.code}
                      </span>
                      <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                        {order.full_name}
                      </span>
                      <StatusBadge
                        status={order.order_status}
                        kind="order"
                        className="mt-1"
                      />
                    </span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">
                      {order.grand_total_vnd.toLocaleString("vi-VN")} ₫
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="p-3">
              <Button asChild variant="secondary" className="w-full">
                <Link
                  href="/admin?tab=orders&paymentStatus=PENDING"
                  onClick={() => setOpen(false)}
                >
                  Xem danh sách chưa thanh toán
                </Link>
              </Button>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
