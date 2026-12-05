"use client";

import { Gift } from "lucide-react";
import { ProductPhoto } from "@/components/ui/product-photo";
import { cn } from "@/lib/utils";
import { campaignLabel } from "@/src/lib/campaign-brand";
import {
  cleanProductTitle,
  hasProductSkuSuffix,
} from "@/src/lib/order-item-presentation";
import { formatVnd } from "@/src/lib/quick-order";
import {
  useStorefrontCatalog,
  type StorefrontProduct,
  type StorefrontCombo,
} from "@/src/lib/hooks/useStorefrontCatalog";
import styles from "./order-items.module.css";

export type OrderItem = {
  title: string;
  variant_id?: unknown;
  combo_id?: unknown;
  sku?: unknown;
  quantity: number;
  unit_price_vnd?: number | null;
  line_total_vnd?: number | null;
  image_url?: string | null;
  image_urls?: string[] | null;
};

type ItemMedia = {
  name: string;
  imageUrl?: string;
  imageUrls?: string[];
  sku?: string;
  isCombo: boolean;
};
const normalize = (value: string) =>
  campaignLabel(value)
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("vi-VN");
const productMedia = (product: StorefrontProduct, sku?: string): ItemMedia => ({
  name: product.name,
  imageUrl: product.imageUrl,
  imageUrls: product.imageUrls,
  sku,
  isCombo: false,
});
const comboMedia = (combo: StorefrontCombo): ItemMedia => ({
  name: combo.name,
  imageUrl: combo.imageUrl,
  isCombo: true,
});

function resolveMedia(
  item: OrderItem,
  products: StorefrontProduct[],
  combos: StorefrontCombo[],
): ItemMedia | undefined {
  if (typeof item.variant_id === "string") {
    const product = products.find((entry) =>
      entry.variants.some((variant) => variant.id === item.variant_id),
    );
    if (product)
      return productMedia(
        product,
        product.variants.find((variant) => variant.id === item.variant_id)?.sku,
      );
  }
  if (typeof item.combo_id === "string") {
    const combo = combos.find((entry) => entry.id === item.combo_id);
    if (combo) return comboMedia(combo);
  }
  const explicitSku = typeof item.sku === "string" ? item.sku.trim() : "";
  if (explicitSku) {
    const byExplicitSku = products.flatMap((product) =>
      product.variants
        .filter((variant) => variant.sku === explicitSku)
        .map((variant) => productMedia(product, variant.sku)),
    );
    if (byExplicitSku.length)
      return byExplicitSku.length === 1 ? byExplicitSku[0] : undefined;
  }
  if (item.variant_id != null || item.combo_id != null) return undefined;
  const bySku = products.flatMap((product) =>
    product.variants
      .filter((variant) => hasProductSkuSuffix(item.title, variant.sku))
      .map((variant) => productMedia(product, variant.sku)),
  );
  if (bySku.length) return bySku.length === 1 ? bySku[0] : undefined;
  const title = normalize(item.title);
  const byTitle = [
    ...products
      .filter(
        (product) =>
          normalize(product.name) === title ||
          product.variants.some(
            (variant) => normalize(variant.label) === title,
          ),
      )
      .map((product) => productMedia(product)),
    ...combos
      .filter((combo) => normalize(combo.name) === title)
      .map(comboMedia),
  ];
  return byTitle.length === 1 ? byTitle[0] : undefined;
}

export function OrderItems({
  items,
  className,
  compact = false,
}: {
  items: OrderItem[];
  className?: string;
  compact?: boolean;
}) {
  const { products, combos } = useStorefrontCatalog();
  return (
    <ul
      aria-label="Sản phẩm trong đơn"
      className={cn(styles.list, compact && styles.compact, className)}
    >
      {items.map((item, index) => {
        const media = resolveMedia(item, products, combos);
        const title =
          cleanProductTitle(
            item.title,
            typeof item.sku === "string" ? item.sku : media?.sku,
          ) ||
          media?.name ||
          "Sản phẩm";
        const unitPrice = item.unit_price_vnd;
        const lineTotal = item.line_total_vnd;
        const imageUrl =
          typeof item.image_url === "string" && item.image_url.trim()
            ? item.image_url
            : media?.imageUrl;
        const imageUrls = item.image_urls?.length
          ? item.image_urls
          : media?.imageUrls;
        const hasPrices =
          typeof unitPrice === "number" &&
          Number.isFinite(unitPrice) &&
          typeof lineTotal === "number" &&
          Number.isFinite(lineTotal);
        return (
          <li key={index} className={styles.item}>
            <div className={styles.media}>
              <ProductPhoto
                name={title}
                imageUrl={imageUrl}
                imageUrls={imageUrls}
                fallbackIcon={
                  media?.isCombo || typeof item.combo_id === "string"
                    ? Gift
                    : undefined
                }
                className={styles.photo}
              />
              <span className={styles.quantity}>
                <span className="sr-only">Số lượng: </span>
                <span aria-hidden="true">×</span>
                {item.quantity}
              </span>
            </div>
            <div className={styles.content}>
              <h3 className={styles.title}>{title}</h3>
              <div className={styles.pricing}>
                {hasPrices ? (
                  <>
                    <p className={styles.unitPrice}>
                      {item.quantity} × {formatVnd(unitPrice)}
                    </p>
                    <p className={styles.total}>
                      <span className="sr-only">Thành tiền: </span>
                      {formatVnd(lineTotal)}
                    </p>
                  </>
                ) : (
                  <p className={styles.unitPrice}>{item.quantity} sản phẩm</p>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
