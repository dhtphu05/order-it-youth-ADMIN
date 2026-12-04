"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { endOfDay, format, formatISO, startOfDay } from "date-fns";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  CalendarDays,
  ChartNoAxesCombined,
  CircleCheck,
  Package,
  Percent,
  Plus,
  RefreshCw,
  ShoppingCart,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { getRangeDates, useAdminStats } from "@/src/lib/hooks/useAdminStats";
import { validateDateRange } from "@/src/lib/utils/admin-ux";
import { AdminRecentOrders } from "./admin-recent-orders";

type StatisticsData = NonNullable<ReturnType<typeof useAdminStats>["data"]>;
const money = (value: number) => `${value.toLocaleString("vi-VN")} đ`;
const axisMoney = (value: number) =>
  value >= 1000000
    ? `${value / 1000000}tr`
    : value >= 1000
      ? `${value / 1000}k`
      : `${value}`;

export function AdminStatistics() {
  const [range, setRange] = useState<"7d" | "30d">("7d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [datesOpen, setDatesOpen] = useState(false);
  const gradientId = useId().replace(/:/g, "");
  const quickRange = useMemo(() => getRangeDates(range), [range]);
  const from = customFrom || format(new Date(quickRange.from), "yyyy-MM-dd");
  const to = customTo || format(new Date(quickRange.to), "yyyy-MM-dd");
  const rangeError = validateDateRange(from, to);
  const params = {
    from: rangeError ? quickRange.from : formatISO(startOfDay(new Date(from))),
    to: rangeError ? quickRange.to : formatISO(endOfDay(new Date(to))),
  };
  const stats = useAdminStats(params, !rangeError);
  const data = stats.data;
  const periodLabel =
    customFrom || customTo
      ? "theo ngày"
      : range === "7d"
        ? "7 ngày"
        : "30 ngày";

  return (
    <div className="space-y-5 lg:space-y-6">
      <PageHeader title="Tổng quan chiến dịch" />
      <div className="grid min-w-0 gap-4 min-[960px]:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section className="surface flex min-w-0 flex-col justify-center gap-4 p-4 sm:p-6" aria-labelledby="campaign-revenue">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="campaign-revenue" className="font-semibold">Doanh thu đã thanh toán</h2>
            <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="group"
            aria-label="Khoảng thống kê nhanh"
            className="flex rounded-lg bg-muted p-0.5"
          >
            {(["7d", "30d"] as const).map((value) => {
              const selected = range === value && !customFrom && !customTo;
              return (
                <Button
                  key={value}
                  variant="ghost"
                  aria-pressed={selected}
                  className={`px-2.5 ${selected ? "bg-[var(--forest)] text-white hover:bg-[var(--forest)] hover:text-white" : "text-muted-foreground"}`}
                  onClick={() => {
                    setRange(value);
                    setCustomFrom("");
                    setCustomTo("");
                    setDatesOpen(false);
                  }}
                >
                  {value === "7d" ? "7 ngày" : "30 ngày"}
                </Button>
              );
            })}
          </div>
          <Popover open={datesOpen} onOpenChange={setDatesOpen}>
            <PopoverTrigger asChild>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Khoảng ngày tùy chọn"
                title="Khoảng ngày tùy chọn"
              >
                <CalendarDays aria-hidden="true" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              aria-label="Chọn khoảng ngày thống kê"
              className="w-80 max-w-[calc(100vw-2rem)] rounded-2xl p-5"
            >
              <p className="mb-4 font-semibold">Khoảng ngày tùy chọn</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <label htmlFor="stats-from" className="text-sm font-medium">
                    Từ ngày
                  </label>
                  <input
                    id="stats-from"
                    type="date"
                    value={from}
                    max={to}
                    onChange={(event) => setCustomFrom(event.target.value)}
                    className="min-h-11 w-full min-w-0 rounded-xl border bg-card px-2 text-sm"
                    aria-invalid={Boolean(rangeError)}
                    aria-describedby={
                      rangeError ? "stats-range-error" : undefined
                    }
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="stats-to" className="text-sm font-medium">
                    Đến ngày
                  </label>
                  <input
                    id="stats-to"
                    type="date"
                    value={to}
                    min={from}
                    onChange={(event) => setCustomTo(event.target.value)}
                    className="min-h-11 w-full min-w-0 rounded-xl border bg-card px-2 text-sm"
                    aria-invalid={Boolean(rangeError)}
                    aria-describedby={
                      rangeError ? "stats-range-error" : undefined
                    }
                  />
                </div>
              </div>
              <Button
                variant="outline"
                className="mt-4 w-full"
                onClick={() => {
                  setCustomFrom("");
                  setCustomTo("");
                }}
              >
                Đặt lại
              </Button>
            </PopoverContent>
          </Popover>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Làm mới"
            title="Làm mới thống kê"
            onClick={() => stats.refetch()}
            disabled={stats.isFetching || Boolean(rangeError)}
          >
            <RefreshCw
              aria-hidden="true"
              className={stats.isFetching ? "animate-spin" : ""}
            />
          </Button>
            </div>
          </div>
          {data && !stats.isError && !rangeError && (
            <>
              <p className="break-words font-display text-[clamp(2.25rem,4.6vw,4.5rem)] leading-none font-bold text-primary tabular-nums">
                {money(data.overview.totalRevenue)}
              </p>
              <p className="border-t pt-3 text-sm text-muted-foreground">Đơn có thanh toán thành công</p>
            </>
          )}
          <Button asChild variant="outline" className="self-start">
            <Link href="/"><Plus aria-hidden="true" />Tạo đơn hàng</Link>
          </Button>
        </section>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="w-full self-stretch rounded-lg bg-[var(--sun)] object-contain max-[959px]:max-h-48"
          src="/WebElement/BF.png"
          width={5000}
          height={3333}
          alt="Dệt Nắng Miền Quế – Xuân Tình Nguyện 2027"
        />
      </div>
      {rangeError && (
        <p
          id="stats-range-error"
          role="alert"
          className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
        >
          {rangeError}
        </p>
      )}
      {stats.isError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl bg-red-50 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex gap-3">
            <AlertCircle
              className="size-5 shrink-0 text-red-700"
              aria-hidden="true"
            />
            <div>
              <p className="font-medium text-red-900">Không thể tải thống kê</p>
              <p className="mt-1 text-sm text-red-700">
                Dữ liệu chưa được xác nhận. Vui lòng thử lại.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            onClick={() => stats.refetch()}
            disabled={stats.isFetching}
          >
            Thử lại
          </Button>
        </div>
      )}
      {stats.isLoading && !rangeError && (
        <div role="status" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3].map((key) => (
            <div key={key} className="surface h-28 animate-pulse p-5">
              <div className="h-3 w-24 rounded bg-muted" />
              <div className="mt-3 h-7 w-32 rounded bg-muted" />
            </div>
          ))}
          <span className="sr-only">Đang tải thống kê</span>
        </div>
      )}
      {data && !stats.isError && !rangeError && (
        <div className="space-y-5 lg:space-y-6" aria-busy={stats.isFetching}>
          <p className="sr-only">
            Khoảng thống kê: {format(new Date(from), "dd/MM/yyyy")} –{" "}
            {format(new Date(to), "dd/MM/yyyy")}
          </p>
          {stats.isFetching && (
            <p role="status" className="text-sm text-muted-foreground">
              Đang cập nhật dữ liệu…
            </p>
          )}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Kpi
              title="Tổng số đơn"
              icon={ShoppingCart}
              value={data.overview.totalOrders.toLocaleString("vi-VN")}
              hint={
                customFrom || customTo
                  ? "Trong khoảng ngày đã chọn"
                  : `Trong ${periodLabel}`
              }
            />
            <Kpi
              title="Đơn hoàn tất"
              icon={CircleCheck}
              value={data.overview.fulfilledOrders.toLocaleString("vi-VN")}
              hint="Đã giao hoặc đã nhận hàng"
            />
            <Kpi
              title="Tỉ lệ hoàn tất"
              icon={Percent}
              value={`${data.overview.successRate.toLocaleString("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`}
              hint={`${data.overview.fulfilledOrders} / ${data.overview.totalOrders} đơn hàng`}
            />
          </div>
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <ChartCard
              title={`Doanh thu ${periodLabel}`}
              description="Doanh thu đã thanh toán, đơn vị VNĐ."
              empty={!data.revenueByDay.length}
              compact
            >
              <ResponsiveContainer width="100%" height={210}>
                <AreaChart
                  accessibilityLayer
                  data={data.revenueByDay}
                  margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="var(--chart-1)"
                        stopOpacity={0.48}
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--chart-1)"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    vertical={false}
                    stroke="var(--border)"
                    strokeDasharray="3 3"
                  />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(value: string) =>
                      format(new Date(value), "dd/MM")
                    }
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                  />
                  <YAxis
                    width={52}
                    tickFormatter={axisMoney}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                  />
                  <Tooltip
                    formatter={(value) => money(Number(value))}
                    labelFormatter={(label) =>
                      format(new Date(String(label)), "dd/MM/yyyy")
                    }
                    contentStyle={{
                      border: 0,
                      borderRadius: 14,
                      boxShadow: "var(--shadow-surface)",
                    }}
                  />
                  <Area
                    name="Doanh thu"
                    type="monotone"
                    dataKey="revenue"
                    stroke="var(--chart-1)"
                    strokeWidth={2.5}
                    fill={`url(#${gradientId})`}
                    dot={{ r: 3.5, fill: "var(--card)", strokeWidth: 2 }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>
            <StatusDistribution data={data} />
          </div>
          <AdminRecentOrders from={params.from} to={params.to} />
          <div className="grid gap-5 lg:grid-cols-2">
            <ChartCard
              title="Doanh thu theo đội"
              description="6 đội có doanh thu đã thanh toán cao nhất, đơn vị VNĐ."
              empty={!data.teamBreakdown.length}
            >
              <ResponsiveContainer width="100%" height={210}>
                <BarChart
                  data={data.teamBreakdown.slice(0, 6)}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    vertical={false}
                    stroke="var(--border)"
                    strokeDasharray="3 3"
                  />
                  <XAxis
                    dataKey="team"
                    tick={{ fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    width={52}
                    tickFormatter={axisMoney}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip formatter={(value) => money(Number(value))} />
                  <Bar
                    name="Doanh thu"
                    dataKey="revenue"
                    fill="var(--chart-1)"
                    radius={[5, 5, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
            <ChartCard
              title="Số đơn theo ngày"
              description="Số đơn được tạo, gồm tất cả trạng thái."
              empty={!data.revenueByDay.length}
            >
              <ResponsiveContainer width="100%" height={210}>
                <BarChart data={data.revenueByDay}>
                  <CartesianGrid
                    vertical={false}
                    stroke="var(--border)"
                    strokeDasharray="3 3"
                  />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(value: string) =>
                      format(new Date(value), "dd/MM")
                    }
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    width={40}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    labelFormatter={(label) =>
                      format(new Date(String(label)), "dd/MM/yyyy")
                    }
                  />
                  <Bar
                    name="Số đơn"
                    dataKey="orders"
                    fill="var(--chart-3)"
                    radius={[5, 5, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        </div>
      )}
    </div>
  );
}

function Kpi({
  title,
  value,
  hint,
  icon: Icon,
}: {
  title: string;
  value: string;
  hint: string;
  icon: LucideIcon;
}) {
  return (
    <div className="surface flex flex-wrap items-start gap-2 p-3 sm:gap-3 sm:p-4 xl:p-5">
      <span className="hidden size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary sm:flex">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium leading-5 text-muted-foreground">
          {title}
        </p>
        <p className="mt-1 text-2xl font-bold leading-8 tracking-tight text-primary tabular-nums break-words">
          {value}
        </p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">{hint}</p>
      </div>
    </div>
  );
}

function StatusDistribution({ data }: { data: StatisticsData }) {
  const count = (status: string) =>
    data.statusBreakdown.find((item) => item.status === status)?.orders ?? 0;
  const rows = [
    { label: "Hoàn tất", orders: count("FULFILLED"), color: "bg-emerald-600" },
    { label: "Đang xử lý", orders: count("FULFILLING"), color: "bg-blue-500" },
    {
      label: "Chờ xử lý",
      orders: count("CREATED") + count("PAID"),
      color: "bg-amber-500",
    },
    {
      label: "Giao thất bại",
      orders: count("DELIVERY_FAILED"),
      color: "bg-rose-600",
    },
    { label: "Đã hủy", orders: count("CANCELLED"), color: "bg-slate-400" },
  ];
  return (
    <ChartCard
      title="Trạng thái đơn hàng"
      description="Chờ xử lý gồm đơn mới và đơn đã thanh toán."
      empty={data.overview.totalOrders === 0}
      icon={Package}
      compact
    >
      <ul className="space-y-4 py-2 sm:space-y-5 sm:py-3">
        {rows.map((row) => {
          const percentage = data.overview.totalOrders
            ? Number(
                ((row.orders / data.overview.totalOrders) * 100).toFixed(1),
              )
            : 0;
          const label = `${row.orders} đơn (${percentage.toLocaleString("vi-VN")}%)`;
          return (
            <li
              key={row.label}
              className="grid grid-cols-[minmax(6rem,0.9fr)_minmax(3rem,1fr)_auto] items-center gap-3 text-xs sm:text-sm"
            >
              <span className="flex items-center gap-2 font-medium">
                <span
                  className={`size-2.5 shrink-0 rounded-full ${row.color}`}
                  aria-hidden="true"
                />
                {row.label}
              </span>
              <div
                role="progressbar"
                aria-label={row.label}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percentage}
                aria-valuetext={label}
                className="h-2.5 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className={`h-full rounded-full ${row.color}`}
                  style={{ width: `${percentage}%` }}
                />
              </div>
              <span className="text-right text-xs text-muted-foreground tabular-nums">
                {label}
              </span>
            </li>
          );
        })}
      </ul>
    </ChartCard>
  );
}

function ChartCard({
  title,
  description,
  empty,
  children,
  icon: Icon = ChartNoAxesCombined,
  compact = false,
}: {
  title: string;
  description: string;
  empty: boolean;
  children: ReactNode;
  icon?: LucideIcon;
  compact?: boolean;
}) {
  return (
    <section className={`surface min-w-0 p-5 ${compact ? "" : "sm:p-6"}`}>
      <h3
        className={`flex items-center gap-2.5 text-lg font-semibold tracking-tight text-foreground ${compact ? "mb-3" : ""}`}
      >
        <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />
        {title}
      </h3>
      <p
        className={
          compact
            ? "sr-only"
            : "mb-4 mt-1 text-xs leading-5 text-muted-foreground"
        }
      >
        {description}
      </p>
      {empty ? (
        <p className="flex h-52 items-center justify-center text-center text-sm text-muted-foreground">
          Chưa có dữ liệu trong khoảng thời gian này.
        </p>
      ) : (
        children
      )}
    </section>
  );
}
