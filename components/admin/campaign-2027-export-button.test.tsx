import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Campaign2027ExportButton } from "./campaign-2027-export-button";

const { request, toast } = vi.hoisted(() => ({ request: vi.fn(), toast: vi.fn() }));
vi.mock("@/lib/api/custom-instance", () => ({ customInstance: request }));
vi.mock("@/components/ui/use-toast", () => ({ toast }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  request.mockReset();
});

it.each([
  ["Đã xác nhận", "CONFIRMED", "da-xac-nhan"],
  ["Toàn bộ", undefined, "toan-bo"],
  ["Chưa xác nhận", "PENDING", "chua-xac-nhan"],
] as const)("downloads the complete %s workbook", async (label, status, suffix) => {
  const user = userEvent.setup();
  const workbook = new Blob(["workbook"]);
  request.mockResolvedValue(workbook);
  const createObjectURL = vi.fn(() => "blob:campaign");
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL = createObjectURL;
    static revokeObjectURL = vi.fn();
  });
  const filenames: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    filenames.push(this.download);
  });

  render(<Campaign2027ExportButton />);
  await user.click(screen.getByRole("button", { name: "Xuất Excel" }));
  await user.click(await screen.findByRole("menuitem", { name: label }));
  await waitFor(() => expect(filenames).toHaveLength(1));
  expect(filenames[0]).toMatch(new RegExp("^ung-ho-2027-" + suffix + "-[0-9-]+[.]xlsx$"));
  expect(request).toHaveBeenCalledTimes(1);
  expect(request.mock.calls[0][0]).toMatchObject({
    url: "/api/admin/campaigns/2027/donations/export.xlsx",
    responseType: "blob",
  });
  expect(request.mock.calls[0][0].params ?? {}).toEqual(status ? { status } : {});
  expect(createObjectURL).toHaveBeenCalledWith(workbook);
});

it("prevents duplicate exports and enables retry after a failure", async () => {
  const user = userEvent.setup();
  let reject!: (error: Error) => void;
  request.mockReturnValue(new Promise((_, fail) => { reject = fail; }));
  render(<Campaign2027ExportButton />);
  await user.click(screen.getByRole("button", { name: "Xuất Excel" }));
  await user.click(await screen.findByRole("menuitem", { name: "Toàn bộ" }));
  expect(screen.getByRole("button", { name: /Đang xuất/ })).toBeDisabled();
  reject(new Error("network"));
  await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive" })));
  expect(screen.getByRole("button", { name: "Xuất Excel" })).toBeEnabled();
});
