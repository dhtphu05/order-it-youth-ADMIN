"use client";

import { useState } from "react";
import { CheckCircle2, ChevronDown, Clock3, FileDown, List, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/use-toast";
import {
  exportCampaign2027Donations,
  type Campaign2027DonationSummary,
} from "@/src/lib/hooks/useAdminCampaign2027Donations";

const options = [
  { label: "Đã xác nhận", status: "CONFIRMED", count: "confirmedCount", suffix: "da-xac-nhan", icon: CheckCircle2 },
  { label: "Toàn bộ", status: undefined, count: "totalCount", suffix: "toan-bo", icon: List },
  { label: "Chưa xác nhận", status: "PENDING", count: "pendingCount", suffix: "chua-xac-nhan", icon: Clock3 },
] as const;
const fileDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });

export function Campaign2027ExportButton({ summary }: { summary?: Campaign2027DonationSummary }) {
  const [exporting, setExporting] = useState(false);

  async function download({ status, suffix }: (typeof options)[number]) {
    setExporting(true);
    try {
      const file = await exportCampaign2027Donations(status);
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = `ung-ho-2027-${suffix}-${fileDate.format(new Date())}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast({
        variant: "destructive",
        title: "Không thể xuất Excel",
        description: "Vui lòng thử lại.",
      });
    } finally {
      setExporting(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" disabled={exporting} aria-busy={exporting}>
          {exporting ? <Loader2 aria-hidden="true" className="animate-spin" /> : <FileDown aria-hidden="true" />}
          {exporting ? "Đang xuất Excel…" : "Xuất Excel"}
          <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={16} className="w-60 rounded-2xl p-2 shadow-lg">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          Toàn chiến dịch 2027
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {options.map((option) => (
          <DropdownMenuItem
            key={option.suffix}
            className="min-h-11 cursor-pointer gap-3 rounded-xl"
            onSelect={() => void download(option)}
          >
            <option.icon aria-hidden="true" />
            {option.label}
            {summary && (
              <span className="ml-auto text-xs tabular-nums text-muted-foreground">
                {summary[option.count]}
              </span>
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
