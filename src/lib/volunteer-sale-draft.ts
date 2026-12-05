import type { CartItem } from "./quick-order";

export const volunteerSaleDraftKey = "oiy_public_sale_draft:v1";

export interface VolunteerSaleDraft {
  customerName: string;
  customerPhone: string;
  paymentMethod: "CASH" | "VIETQR";
  items: CartItem[];
  idemKey: string;
  attempted: boolean;
}

export function createVolunteerSaleDraft(): VolunteerSaleDraft {
  return {
    customerName: "",
    customerPhone: "",
    paymentMethod: "VIETQR",
    items: [],
    idemKey: crypto.randomUUID(),
    attempted: false,
  };
}

function safeDraft(draft: VolunteerSaleDraft): VolunteerSaleDraft {
  return {
    customerName: draft.customerName,
    customerPhone: typeof draft.customerPhone === "string" ? draft.customerPhone : "",
    paymentMethod: draft.paymentMethod === "CASH" ? "CASH" : "VIETQR",
    idemKey: draft.idemKey,
    attempted: draft.attempted,
    items: draft.items.map((item) => ({
      type: item.type,
      variant_id: item.variant_id,
      combo_id: item.combo_id,
      quantity: item.quantity,
      price_version: item.price_version,
      clientPriceVnd: item.clientPriceVnd,
      productName: item.productName,
    })),
  };
}

export function saveVolunteerSaleDraft(draft: VolunteerSaleDraft): void {
  try {
    sessionStorage.setItem(
      volunteerSaleDraftKey,
      JSON.stringify(safeDraft(draft)),
    );
  } catch {
    /* Keep the in-memory draft when browser storage is unavailable. */
  }
}

export function loadVolunteerSaleDraft(): VolunteerSaleDraft | null {
  try {
    const value = JSON.parse(
      sessionStorage.getItem(volunteerSaleDraftKey) ?? "null",
    );
    if (
      !value ||
      typeof value.customerName !== "string" ||
      typeof value.idemKey !== "string" ||
      !value.idemKey ||
      !Array.isArray(value.items)
    )
      return null;
    const valid = value.items.every(
      (item: CartItem) =>
        item &&
        (item.type === "PRODUCT"
          ? typeof item.variant_id === "string"
          : item.type === "COMBO" && typeof item.combo_id === "string") &&
        typeof item.productName === "string" &&
        Number.isInteger(item.quantity) &&
        item.quantity > 0 &&
        Number.isFinite(item.clientPriceVnd) &&
        item.clientPriceVnd >= 0 &&
        Number.isInteger(item.price_version) &&
        item.price_version > 0,
    );
    return valid
      ? safeDraft({ ...value, attempted: value.attempted === true })
      : null;
  } catch {
    return null;
  }
}

export function clearVolunteerSaleDraft(): void {
  try {
    sessionStorage.removeItem(volunteerSaleDraftKey);
  } catch {
    /* The completed order must still open if storage is unavailable. */
  }
}
