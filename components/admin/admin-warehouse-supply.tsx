"use client";

import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ClipboardCheck, Clock3 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { warehouseRequest } from "@/src/lib/hooks/useWarehouseTeamFlow";
import { getErrorMessage } from "./admin-order-display";
import { WarehouseLoadError, warehouseQuantity } from "./admin-warehouse-detail";
import { warehouseSelectClass } from "./admin-warehouse-filters";
import { adminWarehouseKey, type WarehouseAdminTeam } from "./admin-warehouse-picker";
import { SupplyPlanList, type SupplyPlan } from "./admin-warehouse-supply-plans";

const api = "/api/admin/warehouse/supply";
const supplyKey = [...adminWarehouseKey, "supply"] as const;
const vietnam = "Asia/Ho_Chi_Minh";
const day = new Intl.DateTimeFormat("sv-SE", { timeZone: vietnam, dateStyle: "short" });
const dateTime = new Intl.DateTimeFormat("vi-VN", { timeZone: vietnam, dateStyle: "short", timeStyle: "short" });
const times = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"))
  .flatMap(hour => [`${hour}:00`, `${hour}:30`]);

type Scope = { teamId: string; leaderId: string; cutoff: string };
type RequestAttempt = { signature: string; id: string };
type SupplyLine = {
  variantId: string;
  name: string;
  sku: string;
  demand: number;
  volunteerHeld: number;
  legacyCovered: number;
  teamAvailable: number;
  incoming: number;
  required: number;
};
type SupplyPreview = {
  cutoff: string;
  orderCount: number;
  orderCodes: string[];
  invalidOrderCodes: string[];
  reconciliation?: { variantId: string | null; name: string; quantity: number }[];
  version: string;
  lines: SupplyLine[];
};

const columns = [
  { key: "demand", title: "Cần cho đơn" },
  { key: "volunteerHeld", title: "TNV có" },
  { key: "legacyCovered", title: "Đợt cũ đã bố trí" },
  { key: "teamAvailable", title: "Kho đội có" },
  { key: "incoming", title: "Đã đặt chờ về" },
  { key: "required", title: "Cần lấy thêm" },
] as const;

function SupplyPreviewTable({ preview }: { preview: SupplyPreview }) {
  const skuByVariant = new Map(preview.lines.map(line => [line.variantId, line.sku]));
  return (
    <>
      {preview.invalidOrderCodes.length > 0 && (
        <div role="alert" className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <p>Kiểm tra các đơn chưa xác định được mặt hàng trước khi chốt phiếu.</p>
          <ul className="flex flex-wrap gap-x-3 gap-y-1 font-semibold">
            {preview.invalidOrderCodes.map(code => <li key={code}>{code}</li>)}
          </ul>
        </div>
      )}
      {!!preview.reconciliation?.length && (
        <section aria-labelledby="supply-reconciliation" className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <h3 id="supply-reconciliation" className="font-semibold">Hàng cần đối soát</h3>
          <p>Kiểm tra bàn giao trong Kho đội. Hàng chưa ghi nhận có thể làm thay đổi số đang giữ. Các khoản âm dưới đây được theo dõi riêng với số cần lấy thêm.</p>
          <ul className="divide-y divide-amber-200 dark:divide-amber-900">
            {preview.reconciliation.map(item => {
              const sku = item.variantId ? skuByVariant.get(item.variantId) : undefined;
              return (
                <li key={item.variantId ?? item.name} className="flex items-start justify-between gap-2 py-1.5">
                  <span className="min-w-0 break-words">{item.name}{sku && <span className="ml-2 break-all text-xs">{sku}</span>}</span>
                  <span className="shrink-0 font-semibold tabular-nums">{warehouseQuantity(item.quantity)} món</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {preview.lines.length > 0 ? (
        <>
          <div className="hidden overflow-hidden rounded-xl border border-border md:block">
            <table aria-label="Nhu cầu theo từng món" className="w-full border-collapse text-left text-sm">
              <thead className="bg-muted/65 text-xs">
                <tr>
                  <th scope="col" className="px-3 py-2.5">Mặt hàng</th>
                  {columns.map(({ key, title }) => <th key={key} scope="col" className="px-2 py-2.5 text-right">{title}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {preview.lines.map(line => (
                  <tr key={line.variantId}>
                    <th scope="row" className="break-words px-3 py-2.5 font-medium">
                      {line.name}
                      <span className="block break-all text-xs font-normal text-muted-foreground">{line.sku}</span>
                    </th>
                    {columns.map(({ key }) => (
                      <td key={key} className={cn("px-2 py-2.5 text-right tabular-nums", key === "required" && "bg-primary/5 font-bold text-primary")}>
                        {warehouseQuantity(line[key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul aria-label="Nhu cầu theo từng món" className="divide-y divide-border rounded-xl border border-border md:hidden">
            {preview.lines.map(line => (
              <li key={line.variantId} className="space-y-2 p-3">
                <p className="break-words text-sm font-semibold">{line.name} <span className="text-xs font-normal text-muted-foreground">{line.sku}</span></p>
                <dl className="grid grid-cols-2 gap-x-2 gap-y-1.5 text-xs min-[400px]:grid-cols-3">
                  {columns.map(({ key, title }) => (
                    <div key={key}>
                      <dt className="text-muted-foreground">{title}</dt>
                      <dd className={cn("font-semibold tabular-nums", key === "required" && "text-primary")}>{warehouseQuantity(line[key])}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        </>
      ) : <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">Chưa có món xác định được trong các đơn đến mốc này.</p>}
      {preview.orderCodes.length > 0 && (
        <details className="rounded-xl border border-border px-3 text-sm">
          <summary className="min-h-11 cursor-pointer py-3 font-medium">Xem {warehouseQuantity(preview.orderCount)} mã đơn trong nhu cầu</summary>
          <p className="break-words pb-3 leading-6 text-muted-foreground">{preview.orderCodes.join(" · ")}</p>
        </details>
      )}
    </>
  );
}

type CreateRequest = Scope & { name: string; expectedVersion: string };

export function AdminWarehouseSupply({ teams }: { teams: WarehouseAdminTeam[] }) {
  const client = useQueryClient();
  const [teamId, setTeam] = useState("");
  const [leaderSelection, setLeader] = useState("");
  const [date, setDate] = useState(() => day.format(new Date()));
  const [time, setTime] = useState("");
  const [scope, setScope] = useState<Scope | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const createAttempt = useRef<RequestAttempt | undefined>(undefined);
  const createTrigger = useRef<HTMLButtonElement>(null);
  const cutoffHeading = useRef<HTMLHeadingElement>(null);
  const leaders = teams.find(team => team.id === teamId)?.leaders ?? [];
  const leaderId = leaders.some(leader => leader.id === leaderSelection) ? leaderSelection
    : leaders.length === 1 ? leaders[0].id : "";
  const ready = Boolean(teamId && leaderId);
  const rawCutoff = date && time ? new Date(`${date}T${time}:00.000+07:00`) : null;
  const cutoff = rawCutoff && Number.isFinite(rawCutoff.getTime()) ? rawCutoff.toISOString() : "";
  const plans = useQuery({
    queryKey: [...supplyKey, "plans", teamId, leaderId],
    queryFn: ({ signal }) => warehouseRequest<{ data: SupplyPlan[] }>({ url: `${api}/plans`, params: { teamId, leaderId }, signal }),
    enabled: ready,
  });
  const preview = useQuery({
    queryKey: [...supplyKey, "preview", scope],
    queryFn: ({ signal }) => warehouseRequest<SupplyPreview>({ url: `${api}/preview`, params: scope, signal }),
    enabled: Boolean(scope),
  });
  const create = useMutation({
    mutationFn: (input: CreateRequest) => {
      const signature = JSON.stringify(input);
      if (createAttempt.current?.signature !== signature) createAttempt.current = { signature, id: crypto.randomUUID() };
      return warehouseRequest<{ id: string }>({
        url: `${api}/plans`,
        method: "POST",
        data: { ...input, requestId: createAttempt.current.id },
      });
    },
    onSuccess: () => {
      createAttempt.current = undefined;
      setShowCreate(false);
      setName("");
      toast.success("Đã chốt phiếu lấy hàng.");
      void client.invalidateQueries({ queryKey: supplyKey });
    },
  });
  const required = preview.data?.lines.reduce((total, line) => total + line.required, 0) ?? 0;
  const canCreate = required > 0 && !preview.data?.invalidOrderCodes.length && !preview.isFetching && !preview.isError;
  const needsRefresh = isAxiosError(create.error) && create.error.response?.status === 409;

  function calculate(event: FormEvent) {
    event.preventDefault();
    if (!ready || !cutoff) return;
    if (scope?.teamId === teamId && scope.leaderId === leaderId && scope.cutoff === cutoff) {
      void preview.refetch();
    } else {
      setScope({ teamId, leaderId, cutoff });
    }
  }

  function confirmCreate(event: FormEvent) {
    event.preventDefault();
    if (!scope || !preview.data || !canCreate || !name.trim() || create.isPending || needsRefresh) return;
    create.mutate({ ...scope, cutoff: preview.data.cutoff, name: name.trim(), expectedVersion: preview.data.version });
  }

  return (
    <div className="min-w-0 space-y-5">
      <section aria-labelledby="supply-cutoff" className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div>
          <h2 id="supply-cutoff" ref={cutoffHeading} tabIndex={-1} className="flex items-center gap-2 text-base font-bold">
            <Clock3 aria-hidden="true" className="size-5 text-primary" />
            Nhu cầu đến mốc giờ
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">Tính các đơn tạo đến mốc đã chọn còn cần giao, kể cả đơn từ đợt trước.</p>
        </div>
        <form onSubmit={calculate} className="grid min-w-0 items-end gap-3 sm:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
          <label className="grid min-w-0 gap-1.5 text-sm font-medium">Đội bán hàng
            <select className={warehouseSelectClass} value={teamId} onChange={event => { setTeam(event.target.value); setLeader(""); setScope(null); }}>
              <option value="">Chọn đội</option>
              {teams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}
            </select>
          </label>
          <label className="grid min-w-0 gap-1.5 text-sm font-medium">Trưởng nhóm nhận
            <select className={warehouseSelectClass} value={leaderId} disabled={!leaders.length} onChange={event => { setLeader(event.target.value); setScope(null); }}>
              <option value="">Chọn trưởng nhóm</option>
              {leaders.map(leader => <option key={leader.id} value={leader.id}>{leader.name}</option>)}
            </select>
          </label>
          <label className="grid min-w-0 gap-1.5 text-sm font-medium">Ngày chốt
            <Input type="date" value={date} className="min-h-11 min-w-0 bg-background" onChange={event => { setDate(event.target.value); setScope(null); }} />
          </label>
          <label className="grid min-w-0 gap-1.5 text-sm font-medium">Giờ chốt
            <select className={warehouseSelectClass} value={time} onChange={event => { setTime(event.target.value); setScope(null); }} aria-describedby="supply-timezone">
              <option value="">Chọn giờ</option>
              {times.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
          <Button type="submit" className="min-h-11" disabled={!ready || !cutoff || preview.isFetching}>Tính nhu cầu</Button>
        </form>
        <p id="supply-timezone" className="text-xs text-muted-foreground">Mốc chốt theo giờ Việt Nam (UTC+7).</p>
        {scope && preview.isFetching && <p role="status" className="text-sm text-muted-foreground">Đang tính số cần lấy…</p>}
        {scope && preview.isError && <WarehouseLoadError onRetry={() => void preview.refetch()}>Chưa tính được nhu cầu cho mốc này.</WarehouseLoadError>}
        {scope && preview.data && (
          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">{warehouseQuantity(preview.data.orderCount)} đơn · {dateTime.format(new Date(preview.data.cutoff))}</p>
              <div className="flex items-center gap-2 sm:gap-3">
                <p className="text-sm font-semibold text-primary">Cần lấy thêm {warehouseQuantity(required)} món</p>
                <Button ref={createTrigger} type="button" variant="secondary" className="min-h-11" disabled={!canCreate} onClick={() => { create.reset(); setShowCreate(true); }}>
                  <ClipboardCheck aria-hidden="true" className="size-4" /> Chốt phiếu lấy hàng
                </Button>
              </div>
            </div>
            <SupplyPreviewTable preview={preview.data} />
            {preview.data.lines.some(line => line.incoming > 0) && (
              <p className="text-xs text-muted-foreground">Hàng chờ về đã có trong phiếu trước. Kho chỉ ghi nhập khi thực nhận.</p>
            )}
          </div>
        )}
      </section>

      {ready && plans.isPending && <p role="status" className="text-sm text-muted-foreground">Đang tải phiếu lấy hàng…</p>}
      {ready && plans.isError && <WarehouseLoadError onRetry={() => void plans.refetch()}>Chưa tải được các phiếu lấy hàng.</WarehouseLoadError>}
      {ready && plans.data && (
        <SupplyPlanList key={`${teamId}:${leaderId}`} plans={plans.data.data}
          receivePath={id => `${api}/plans/${id}/receive`}
          onReceived={() => void client.invalidateQueries({ queryKey: supplyKey })} />
      )}

      <Dialog open={showCreate} onOpenChange={open => { if (!create.isPending) setShowCreate(open); }}>
        <DialogContent showCloseButton={!create.isPending} onCloseAutoFocus={event => {
          event.preventDefault();
          const trigger = createTrigger.current;
          (trigger && !trigger.disabled ? trigger : cutoffHeading.current)?.focus();
        }}>
          <DialogHeader>
            <DialogTitle>Chốt phiếu lấy hàng</DialogTitle>
            <DialogDescription>Phiếu ghi nhận {warehouseQuantity(required)} món cần lấy thêm cho đội đến mốc giờ đã chọn.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={confirmCreate}>
            <label className="grid gap-1.5 text-sm font-medium">Tên phiếu
              <Input value={name} maxLength={120} required disabled={create.isPending} onChange={event => setName(event.target.value)} />
            </label>
            {create.error && <p role="alert" className="text-sm text-destructive">{getErrorMessage(create.error)}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={create.isPending} onClick={() => setShowCreate(false)}>Hủy</Button>
              {needsRefresh
                ? <Button type="button" onClick={() => { setShowCreate(false); void preview.refetch(); }}>Tính lại nhu cầu</Button>
                : <Button type="submit" disabled={!name.trim() || !canCreate || create.isPending}>{create.isPending ? "Đang chốt…" : "Xác nhận chốt phiếu"}</Button>}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
