"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { customInstance } from "@/lib/api/custom-instance";
import { validateDateRange } from "@/src/lib/utils/admin-ux";
import { WarehouseLoadError, warehouseQuantity, warehouseTableClass } from "./admin-warehouse-detail";
import { warehouseSelectClass } from "./admin-warehouse-picker";

type SalesItem = {
  id: string;
  kind: "variant" | "combo" | "legacy";
  name: string;
  sku: string | null;
  paidQuantity: number;
  pendingQuantity: number;
  totalQuantity: number;
};

type ItemSales = {
  items: SalesItem[];
  teams: { id: string; name: string; isActive: boolean }[];
};

const columns = [
  ["paidQuantity", "Đã thanh toán"],
  ["pendingQuantity", "Chờ thanh toán"],
  ["totalQuantity", "Tổng số lượng"],
] as const;

function SalesItems({ items }: { items: SalesItem[] }) {
  if (!items.length) {
    return <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">Chưa có số lượng bán theo bộ lọc này.</p>;
  }

  return (
    <>
      <table aria-labelledby="warehouse-sales-title" className={`hidden md:table ${warehouseTableClass}`}>
        <colgroup><col className="w-[40%]" /><col span={3} className="w-[20%]" /></colgroup>
        <thead>
          <tr>
            <th scope="col">Mặt hàng / SKU</th>
            {columns.map(([key, label]) => <th key={key} scope="col" className="text-right">{label}</th>)}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td>
                <p className="break-words font-medium">{item.name}</p>
                {(item.sku || item.kind === "combo") && <p className="break-all text-xs text-muted-foreground">{item.sku ?? "Combo"}</p>}
              </td>
              {columns.map(([key]) => (
                <td key={key} className={`text-right tabular-nums ${key === "paidQuantity" ? "bg-emerald-50/60 font-semibold text-emerald-800" : ""}`}>
                  {warehouseQuantity(item[key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="grid gap-2 sm:grid-cols-2 md:hidden" aria-labelledby="warehouse-sales-title">
        {items.map((item) => (
          <li key={item.id} className="min-w-0 rounded-xl border border-border">
            <div className="p-3">
              <p className="break-words text-sm font-semibold">{item.name}</p>
              {(item.sku || item.kind === "combo") && <p className="mt-0.5 break-all text-xs text-muted-foreground">{item.sku ?? "Combo"}</p>}
            </div>
            <dl className="grid grid-cols-3 border-t border-border bg-muted/30 px-2 py-2">
              {columns.map(([key, label]) => (
                <div key={key} className="min-w-0 px-1">
                  <dt className="text-xs leading-snug text-muted-foreground">{label}</dt>
                  <dd className={`mt-1 break-words text-sm font-semibold tabular-nums ${key === "paidQuantity" ? "text-emerald-800" : ""}`}>{warehouseQuantity(item[key])}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

export function AdminWarehouseSales() {
  const [teamId, setTeamId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const error = Boolean(from) !== Boolean(to) ? "Chọn cả ngày bắt đầu và ngày kết thúc." : validateDateRange(from, to);
  const params = { teamId: teamId || undefined, from: from || undefined, to: to || undefined };
  const query = useQuery<ItemSales>({
    queryKey: ["admin-warehouse-item-sales", params],
    enabled: !error,
    placeholderData: (previous) => previous,
    queryFn: ({ signal }) => customInstance<ItemSales>({ url: "/api/admin/statistics/items", params, signal }),
  });

  return (
    <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5" aria-labelledby="warehouse-sales-title" aria-busy={query.isFetching}>
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="warehouse-sales-title" className="text-lg font-bold">Số lượng bán theo mặt hàng</h2>
          <p className="mt-1 text-sm text-muted-foreground">Xếp theo số lượng đã thanh toán. Khoảng ngày tính theo ngày tạo đơn, giờ Việt Nam.</p>
        </div>
        <Button type="button" variant="outline" className="min-h-11" onClick={() => void query.refetch()} disabled={query.isFetching || !!error}>
          <RefreshCw aria-hidden="true" className={query.isFetching ? "animate-spin" : ""} /> Làm mới
        </Button>
      </div>
      <div className="grid min-w-0 gap-3 rounded-xl border border-border bg-muted/30 p-3 sm:grid-cols-3">
        <label className="grid min-w-0 gap-1.5 text-sm font-medium">
          Đội bán hàng
          <select className={warehouseSelectClass} value={teamId} onChange={(event) => setTeamId(event.target.value)}>
            <option value="">Tất cả đội</option>
            {query.data?.teams.map((team) => <option key={team.id} value={team.id}>{team.name}{team.isActive ? "" : " · Ngừng hoạt động"}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1.5 text-sm font-medium">
          Từ ngày
          <Input type="date" className="min-h-11 min-w-0 w-full" value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label className="grid min-w-0 gap-1.5 text-sm font-medium">
          Đến ngày
          <Input type="date" className="min-h-11 min-w-0 w-full" value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
        {Boolean(teamId || from || to) && (
          <Button type="button" variant="ghost" className="min-h-11 justify-self-start" onClick={() => { setTeamId(""); setFrom(""); setTo(""); }}>
            Xóa bộ lọc
          </Button>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {!error && (query.isPending || query.isPlaceholderData) && <p role="status" className="text-sm text-muted-foreground">Đang tải số lượng bán…</p>}
      {!error && query.isError && <WarehouseLoadError onRetry={() => void query.refetch()}>Không tải được số lượng bán.</WarehouseLoadError>}
      {!error && query.data && !query.isPlaceholderData && !query.isError && <SalesItems items={query.data.items} />}
    </section>
  );
}
