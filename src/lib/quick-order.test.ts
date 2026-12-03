import { describe, expect, it, vi } from "vitest";
import type {
  CheckoutOrderDto,
  OrderResponseDto,
} from "@/lib/api/generated/models";
import {
  createCheckoutAttempt,
  getCartTotal,
  mergeCartItem,
  submitQuickOrder,
  type CartItem,
} from "./quick-order";

const item: CartItem = {
  type: "PRODUCT",
  variant_id: "variant-small",
  quantity: 1,
  price_version: 1,
  clientPriceVnd: 25000,
  productName: "Áo – Nhỏ",
};
const payload: Omit<CheckoutOrderDto, "idem_key" | "idem_scope"> = {
  team_ref_code: "IT",
  payment_method: "CASH",
  items: [{ variant_id: "variant-small", quantity: 1, price_version: 1 }],
};
const order = { code: "IT-001" } as OrderResponseDto;

describe("quick-order cart", () => {
  it("merges the same variant without changing the previous cart", () => {
    const original = [item];
    const next = mergeCartItem(original, { ...item, quantity: 2 });
    expect(next).toHaveLength(1);
    expect(next[0].quantity).toBe(3);
    expect(original[0].quantity).toBe(1);
    expect(next[0].productName).toBe("Áo – Nhỏ");
  });

  it("keeps different variants and combos distinct and totals quantity × price", () => {
    const next = mergeCartItem([item], {
      ...item,
      variant_id: "variant-large",
      productName: "Áo – Lớn",
      quantity: 2,
    });
    const withCombo = mergeCartItem(next, {
      ...item,
      type: "COMBO",
      variant_id: undefined,
      combo_id: "combo",
      clientPriceVnd: 0,
    });
    expect(withCombo).toHaveLength(3);
    expect(getCartTotal(withCombo)).toBe(75000);
  });
});

describe("quick-order retry", () => {
  it("reuses the idempotency key for unchanged checkout data", () => {
    const key = vi
      .fn()
      .mockReturnValueOnce("attempt-1")
      .mockReturnValueOnce("attempt-2");
    const first = createCheckoutAttempt(null, payload, key);
    expect(createCheckoutAttempt(first, { ...payload }, key)).toEqual(first);
    expect(key).toHaveBeenCalledTimes(1);
    expect(
      createCheckoutAttempt(
        first,
        { ...payload, payment_method: "VIETQR" },
        key,
      ).payload.idem_key,
    ).toBe("attempt-2");
  });

  it.each(['DELIVERY', 'PICKUP_SCHOOL'] as const)('submits %s once and relies on atomic backend creator assignment', async (fulfillmentType) => {
    const create = vi.fn().mockResolvedValue(order);
    const attempt = createCheckoutAttempt(null, { ...payload, fulfillment_type: fulfillmentType }, () => 'attempt-1');
    const result = await submitQuickOrder(attempt.payload, create);
    expect(create).toHaveBeenCalledExactlyOnceWith(attempt.payload);
    expect(result).toEqual({ order, shipperAssignmentFailed: false });
  });

  it('propagates checkout failure while keeping the caller idempotency payload unchanged', async () => {
    const create = vi.fn().mockRejectedValue(new Error('checkout failed'));
    const attempt = createCheckoutAttempt(null, payload, () => 'attempt-1');
    await expect(submitQuickOrder(attempt.payload, create)).rejects.toThrow('checkout failed');
    expect(create).toHaveBeenCalledExactlyOnceWith(attempt.payload);
    expect(attempt.payload.idem_key).toBe('attempt-1');
  });
});
