"use client";

import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { customInstance } from "@/lib/api/custom-instance";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";

const fileDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });

export function AdminOrderExportButton({ filters, disabled }: {
    filters: Record<string, string | undefined>;
    disabled?: boolean;
}) {
    const [exporting, setExporting] = useState(false);

    async function exportOrders() {
        setExporting(true);
        try {
            const file = await customInstance<Blob>({
                url: "/api/admin/orders/export.xlsx",
                params: filters,
                responseType: "blob",
            });
            const url = URL.createObjectURL(file);
            const link = document.createElement("a");
            link.href = url;
            link.download = `don-hang-${fileDate.format(new Date())}.xlsx`;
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

    const Icon = exporting ? Loader2 : FileDown;
    return (
        <Button type="button" variant="outline" disabled={disabled || exporting} aria-busy={exporting} onClick={() => void exportOrders()}>
            <Icon aria-hidden="true" className={exporting ? "animate-spin" : undefined} />
            {exporting ? "Đang xuất Excel…" : "Xuất Excel"}
        </Button>
    );
}
