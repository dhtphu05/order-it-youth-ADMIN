import type { AdminProduct } from "@/lib/hooks/useAdminProducts";

const knownNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
export const formatProductPrice = (value: unknown) =>
  knownNumber(value) ? `${value.toLocaleString("vi-VN")} đ` : "Chưa có giá";
export const formatProductStock = (value: unknown) =>
  knownNumber(value) ? value.toLocaleString("vi-VN") : "Chưa rõ";

export function getProductPresentation(product: AdminProduct) {
  const variants = product.variants;
  const prices = variants.map((variant) => variant.price_vnd);
  const stocks = variants.map((variant) => variant.stock);
  const allStockKnown = stocks.every(knownNumber);
  const totalStock =
    stocks.length && allStockKnown ? stocks.reduce((total, stock) => total + stock, 0) : null;
  const stockStatus: "IN_STOCK" | "OUT_OF_STOCK" | "UNCONFIGURED" | null = !variants.length
    ? "UNCONFIGURED"
    : stocks.some((stock) => knownNumber(stock) && stock > 0)
      ? "IN_STOCK"
      : allStockKnown
        ? "OUT_OF_STOCK"
        : null;
  let priceLabel = "Chưa có giá";
  if (prices.length) {
    if (!prices.every(knownNumber)) priceLabel = "Chưa đủ giá";
    else {
      const min = Math.min(...prices);
      const max = Math.max(...prices);
      priceLabel =
        min === max
          ? formatProductPrice(min)
          : `${min.toLocaleString("vi-VN")} – ${max.toLocaleString("vi-VN")} đ`;
    }
  }
  return { priceLabel, totalStock, variantCount: variants.length, stockStatus };
}
