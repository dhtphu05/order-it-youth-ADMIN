import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminOrderExportButton } from "./admin-order-export-button";

const { request, toast } = vi.hoisted(() => ({ request: vi.fn(), toast: vi.fn() }));
vi.mock("@/lib/api/custom-instance", () => ({ customInstance: request }));
vi.mock("@/components/ui/use-toast", () => ({ toast }));

beforeEach(() => {
    request.mockReset();
    toast.mockClear();
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe("AdminOrderExportButton", () => {
    const filters = { deliveryStatus: "DELIVERED", q: "ORD", paymentMethod: "CASH" };

    it("downloads an Excel file for the exact filters", async () => {
        const workbook = new Blob(["test workbook"]);
        request.mockResolvedValue(workbook);
        const createObjectURL = vi.fn().mockReturnValue("blob:test-workbook");
        vi.stubGlobal("URL", class extends URL {
            static createObjectURL = createObjectURL;
            static revokeObjectURL = vi.fn();
        });
        const links: string[] = [];
        vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
            links.push(this.download);
        });
        render(<AdminOrderExportButton filters={filters} />);
        fireEvent.click(screen.getByRole("button", { name: "Xuất Excel" }));
        await waitFor(() => expect(links[0]).toMatch(/^don-hang-\d{4}-\d{2}-\d{2}\.xlsx$/));
        expect(request).toHaveBeenCalledWith({
            url: "/api/admin/orders/export.xlsx",
            params: filters,
            responseType: "blob",
        });
        expect(createObjectURL).toHaveBeenCalledWith(workbook);
    });

    it("shows an error and allows retry after a download fails", async () => {
        request.mockRejectedValue(new Error("offline"));
        render(<AdminOrderExportButton filters={filters} />);
        fireEvent.click(screen.getByRole("button", { name: "Xuất Excel" }));
        await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive" })));
        expect(screen.getByRole("button", { name: "Xuất Excel" })).toBeEnabled();
    });
});
