import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getPublicSaleMessage,
  loadPublicSaleReceipt,
  publicSaleReceiptKey,
  savePublicSaleReceipt,
  submitPublicSale,
  type PublicSaleCheckoutResult,
} from "./public-sales";

const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api/custom-instance", () => ({ default: mocks.request }));

const result = {
  order: {
    code: "SALE-1",
    full_name: "Nguyễn Văn An",
    grand_total_vnd: 50000,
    items: [
      {
        title: "Túi vải",
        quantity: 2,
        unit_price_vnd: 25000,
        line_total_vnd: 50000,
      },
    ],
  },
  payment: {
    order_code: "SALE-1",
    amount_vnd: 50000,
    payment_status: "PENDING",
    transfer_content: "NguyenVanAn_GayquyXTN2027_SALE-1",
    bank: {
      bank_code: "VCB",
      account_no: "123456789",
      account_name: "IT Youth",
    },
  },
  seller: { name: "TNV A", team_name: "Đội A" },
} as PublicSaleCheckoutResult;

beforeEach(() => {
  sessionStorage.clear();
  mocks.request.mockReset();
});

describe("public sale API", () => {
  it("sends the code only in the POST body without logging in", async () => {
    mocks.request.mockResolvedValue(result);
    const input = {
      customer_name: "Nguyễn Văn An",
      seller_code: "K7M9X",
      idem_key: "attempt-1",
      items: [{ variant_id: "variant", quantity: 2, price_version: 1 }],
    };
    expect(await submitPublicSale(input)).toEqual(result);
    expect(mocks.request).toHaveBeenCalledWith({
      url: "/api/public/sales/checkout",
      method: "POST",
      data: input,
    });
  });
});

describe("public sale receipt storage", () => {
  it("includes the official campaign name and payment details in the customer message", () => {
    const message = getPublicSaleMessage(result.payment);
    expect(message).toContain("Dệt Nắng Miền Quế");
    expect(message).toContain("50.000đ");
    expect(message).toContain(result.payment.transfer_content);
  });

  it("offers either receipt payment channel without requesting an advance transfer", () => {
    const message = getPublicSaleMessage({ ...result.payment, payment_method: "CASH" });
    expect(message).toContain("Thanh toán khi nhận hàng bằng tiền mặt hoặc chuyển khoản.");
    expect(message).toContain("50.000đ");
    expect(message).toContain("Dệt Nắng Miền Quế");
    expect(message).not.toContain(result.payment.transfer_content);
    expect(message).not.toMatch(/quét mã QR|Nội dung chuyển khoản|chuyển lại vào quỹ/i);
  });

  it.each(["CASH", "VIETQR"] as const)("does not invite another payment for a paid %s order", (method) => {
    const message = getPublicSaleMessage({ ...result.payment, payment_method: method, payment_status: "SUCCESS" });
    expect(message).toMatch(/đã thanh toán/i);
    expect(message).toContain("Bạn không cần chuyển khoản thêm.");
    expect(message).not.toMatch(/Bạn quét mã QR|trước khi chuyển|Thanh toán khi nhận hàng/i);
  });

  it("persists an explicit receipt without the seller code or extra server fields", () => {
    savePublicSaleReceipt({
      ...result,
      seller_code: "K7M9X",
      order: { ...result.order, seller_code: "K7M9X" },
    } as PublicSaleCheckoutResult);
    const stored = sessionStorage.getItem(publicSaleReceiptKey("SALE-1"))!;
    expect(stored).not.toContain("K7M9X");
    const receipt = loadPublicSaleReceipt("SALE-1");
    expect(receipt?.customer_name).toBe("Nguyễn Văn An");
    expect(receipt?.items[0].quantity).toBe(2);
    expect(receipt?.seller.team_name).toBe("Đội A");
  });

  it("rejects invalid or mismatched saved data without breaking the page", () => {
    sessionStorage.setItem(publicSaleReceiptKey("SALE-1"), "{broken");
    expect(loadPublicSaleReceipt("SALE-1")).toBeNull();
    savePublicSaleReceipt(result);
    sessionStorage.setItem(
      publicSaleReceiptKey("SALE-2"),
      sessionStorage.getItem(publicSaleReceiptKey("SALE-1"))!,
    );
    expect(loadPublicSaleReceipt("SALE-2")).toBeNull();
  });

  it("does not turn a successfully created order into an error when storage is unavailable", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    expect(() => savePublicSaleReceipt(result)).not.toThrow();
  });
});
