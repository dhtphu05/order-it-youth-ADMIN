import { campaignLabel } from "@/src/lib/campaign-brand";

function skuSuffix(sku: string) {
  const escaped = sku.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[\\s(–—·|:/-])${escaped}\\)?\\s*$`, "i");
}

const isTechnicalSku = (sku?: string) => /^XTN2027(?:[-_][A-Z0-9]+)+$/i.test(sku?.trim() ?? "");

export function hasProductSkuSuffix(title: string, sku?: string) {
  return Boolean(isTechnicalSku(sku) && sku && skuSuffix(sku).test(title.trim()));
}

export function cleanProductTitle(title: string, sku?: string) {
  const original = title.trim();
  const withoutKnownSku = sku && isTechnicalSku(sku)
    ? original.replace(skuSuffix(sku), "")
    : original;
  const cleaned = withoutKnownSku.replace(
    /(?:^|[\s(–—·|:/-])XTN2027(?:[-_][A-Z0-9]+)+\)?\s*$/i,
    "",
  );
  return campaignLabel(
    cleaned === original
      ? original
      : cleaned.replace(/[\s(–—·|:/-]+$/, "").trim(),
  );
}
