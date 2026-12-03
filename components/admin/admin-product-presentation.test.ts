import { describe, expect, it } from "vitest";
import type { AdminProduct } from "@/lib/hooks/useAdminProducts";
import {
  formatProductPrice,
  formatProductStock,
  getProductPresentation,
} from "./admin-product-presentation";

const product: AdminProduct = {
  id: "p1",
  name: "Áo gây quỹ",
  description: null,
  is_donation_item: false,
  variants: [],
};
const variant = { id: "v1", sku: "AO-S", price_vnd: 50000, price_version: 1, stock: 4 };

describe("catalog card information", () => {
  it("distinguishes an unconfigured product from a stocked item", () => {
    expect(getProductPresentation(product)).toEqual({
      priceLabel: "Chưa có giá",
      totalStock: null,
      variantCount: 0,
      stockStatus: "UNCONFIGURED",
    });
  });
  it("uses the actual variant price and stock", () => {
    expect(getProductPresentation({ ...product, variants: [variant] })).toEqual({
      priceLabel: "50.000 đ",
      totalStock: 4,
      variantCount: 1,
      stockStatus: "IN_STOCK",
    });
  });
  it("shows a price range and sums variant stock without fabricating a sale price", () => {
    expect(
      getProductPresentation({
        ...product,
        variants: [variant, { ...variant, id: "v2", price_vnd: 70000, stock: 2 }],
      }),
    ).toEqual({
      priceLabel: "50.000 – 70.000 đ",
      totalStock: 6,
      variantCount: 2,
      stockStatus: "IN_STOCK",
    });
  });
  it("marks configured variants with no stock as sold out and does not repeat equal prices", () => {
    expect(
      getProductPresentation({
        ...product,
        variants: [
          { ...variant, stock: 0 },
          { ...variant, id: "v2", stock: 0 },
        ],
      }),
    ).toEqual({
      priceLabel: "50.000 đ",
      totalStock: 0,
      variantCount: 2,
      stockStatus: "OUT_OF_STOCK",
    });
  });
});

it("does not treat missing stock or price as zero", () => {
  const incomplete = {
    ...variant,
    price_vnd: undefined as unknown as number,
    stock: undefined as unknown as number,
  };
  expect(getProductPresentation({ ...product, variants: [incomplete] })).toEqual({
    priceLabel: "Chưa đủ giá",
    totalStock: null,
    variantCount: 1,
    stockStatus: null,
  });
});

it("preserves valid zero prices and reports unavailable values honestly", () => {
  expect(formatProductPrice(0)).toBe("0 đ");
  expect(formatProductPrice(undefined)).toBe("Chưa có giá");
  expect(formatProductStock(null)).toBe("Chưa rõ");
  expect(formatProductStock(5)).toBe("5");
});
