import { Input } from "@/components/ui/input";
import { preparationDateRange } from "@/src/lib/order-preparation";

export const warehouseSelectClass = "min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50";

export const emptyWarehouseDateRange = { fromDate: "", fromTime: "", toDate: "", toTime: "" };
export type WarehouseDateRange = typeof emptyWarehouseDateRange;
export type WarehouseFilterTeam = { id: string; name: string; isActive: boolean };

const timeOptions = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"))
  .flatMap((hour) => [`${hour}:00`, `${hour}:30`]);
const boundaries = [
  { date: "fromDate", time: "fromTime", dateLabel: "Ngày tạo từ", timeLabel: "Giờ bắt đầu", emptyLabel: "Từ đầu ngày" },
  { date: "toDate", time: "toTime", dateLabel: "Ngày tạo đến", timeLabel: "Giờ kết thúc", emptyLabel: "Đến hết ngày" },
] as const;

export function readWarehouseDateRange(value: WarehouseDateRange): { dates: ReturnType<typeof preparationDateRange>; error: string } {
  try {
    return { dates: preparationDateRange(value.fromDate, value.toDate, value), error: "" };
  } catch (error) {
    return { dates: {}, error: error instanceof RangeError ? error.message : "Ngày lọc không hợp lệ." };
  }
}

export function WarehouseDateRangeFields({ value, onChange, invalid }: {
  value: WarehouseDateRange;
  onChange: (value: WarehouseDateRange) => void;
  invalid: boolean;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-xs font-medium text-muted-foreground">Thời gian tạo đơn · Giờ Việt Nam (UTC+7)</legend>
      <div className="grid gap-3 min-[380px]:grid-cols-2">
        {boundaries.map(({ date, time, dateLabel, timeLabel, emptyLabel }) => (
          <div className="grid min-w-0 gap-2" key={date}>
            <label className="grid min-w-0 gap-1.5 text-sm font-medium">
              {dateLabel}
              <Input type="date" value={value[date]} aria-invalid={invalid}
                className="min-h-11 min-w-0 bg-background px-2 sm:px-3"
                onChange={(event) => {
                  const next = event.target.value;
                  onChange({ ...value, [date]: next, [time]: next ? value[time] : "" });
                }} />
            </label>
            <label className="grid min-w-0 gap-1.5 text-sm font-medium">
              {timeLabel}
              <select value={value[time]} disabled={!value[date]} aria-invalid={invalid} className={warehouseSelectClass}
                onChange={(event) => onChange({ ...value, [time]: event.target.value })}>
                <option value="">{emptyLabel}</option>
                {timeOptions.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
