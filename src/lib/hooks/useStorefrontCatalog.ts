"use client";

import { campaignLabel } from "@/src/lib/campaign-brand";

import { useMemo } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import {
  useCombosControllerListCombos,
  useProductsControllerListProducts,
} from "@/lib/api/generated/endpoints/orderITYouthAdminAPI";
import type {
  ComboComponentDto,
  ComboResponseDto,
  ProductResponseDto,
  ProductVariantDto,
} from "@/lib/api/generated/models";

export type StorefrontProductVariant = {
  id: string;
  label: string;
  sku?: string;
  priceVnd: number;
  priceVersion: number;
  stock: number;
};
export type StorefrontProduct = {
  id: string;
  name: string;
  imageUrl?: string;
  imageUrls?: string[];
  description?: string;
  variants: StorefrontProductVariant[];
};
export type StorefrontCombo = {
  id: string;
  name: string;
  imageUrl?: string;
  priceVnd: number;
  priceVersion: number;
  stock?: number;
  components: ComboComponentDto[];
};

function getOptionText(option: unknown): string | undefined {
  if (typeof option === "string") return option;
  if (option && typeof option === "object") {
    const values = option as Record<string, unknown>;
    const label = values.value ?? values.label;
    if (typeof label === "string") return label;
  }
  return undefined;
}

const getVariantLabel = (productName: string, variant: ProductVariantDto) => {
  const options = [
    getOptionText(variant.option1),
    getOptionText(variant.option2),
  ].filter(Boolean);
  const suffix = options.length ? options.join(" / ") : variant.sku;
  return suffix ? `${productName} – ${suffix}` : productName;
};

function getComboPrice(combo: ComboResponseDto): number {
  const computedPrice = (
    combo as ComboResponseDto & { computed_price_vnd?: number }
  ).computed_price_vnd;
  if (
    typeof computedPrice === "number" &&
    Number.isFinite(computedPrice) &&
    computedPrice >= 0
  )
    return computedPrice;
  if (combo.pricing_type === "FIXED_PRICE")
    return Math.max(0, combo.list_price_vnd);

  const componentTotal = (combo.components ?? []).reduce(
    (total, component) =>
      total + component.quantity * component.variant.price_vnd,
    0,
  );
  const price =
    combo.pricing_type === "SUM_MINUS_AMOUNT"
      ? componentTotal - combo.amount_off_vnd
      : combo.pricing_type === "SUM_MINUS_PERCENT"
        ? Math.round((componentTotal * (100 - combo.percent_off)) / 100)
        : componentTotal;
  return Math.max(0, price);
}

export function useStorefrontCatalog() {
  const productsQuery = useProductsControllerListProducts({
    query: { placeholderData: keepPreviousData },
  });
  const combosQuery = useCombosControllerListCombos({
    query: { placeholderData: keepPreviousData },
  });
  const products = useMemo<StorefrontProduct[]>(
    () =>
      (productsQuery.data ?? [])
        .map((product: ProductResponseDto) => {
          const description: unknown = product.description;
          const name = campaignLabel(product.name);
          const imageUrls: unknown = "image_urls" in product ? product.image_urls : undefined;
          return {
            id: product.id,
            name,
            imageUrl: "image_url" in product && typeof product.image_url === "string"
              ? product.image_url : undefined,
            imageUrls: Array.isArray(imageUrls)
              ? imageUrls.filter((url): url is string => typeof url === "string" && Boolean(url.trim())).map((url) => url.trim())
              : undefined,
            description:
              typeof description === "string"
                ? description
                : description && typeof description === "object" && "text" in description && typeof description.text === "string"
                  ? description.text
                  : undefined,
            variants: (product.variants ?? []).map((variant) => ({
              id: variant.id,
              label: getVariantLabel(name, variant),
              sku: variant.sku,
              priceVnd: variant.price_vnd,
              priceVersion: variant.price_version,
              stock: variant.stock,
            })),
          };
        })
        .filter((product) => product.variants.length > 0),
    [productsQuery.data],
  );
  const combos = useMemo<StorefrontCombo[]>(
    () =>
      (combosQuery.data ?? []).map((combo: ComboResponseDto) => ({
        id: combo.id,
        name: campaignLabel(combo.name),
        imageUrl: "image_url" in combo && typeof combo.image_url === "string"
          ? combo.image_url : undefined,
        priceVersion: combo.price_version,
        priceVnd: getComboPrice(combo),
        stock: "stock" in combo && typeof combo.stock === "number" ? combo.stock : undefined,
        components: combo.components ?? [],
      })),
    [combosQuery.data],
  );
  return {
    products,
    combos,
    isLoading: productsQuery.isLoading || combosQuery.isLoading,
    isFetching: productsQuery.isFetching || combosQuery.isFetching,
    error: productsQuery.error ?? combosQuery.error,
    refetch: () =>
      Promise.all([productsQuery.refetch(), combosQuery.refetch()]),
  };
}
