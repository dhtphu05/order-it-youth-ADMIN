import type {
  CheckoutOrderDto,
  OrderResponseDto,
} from "@/lib/api/generated/models";

export interface CartItem {
  type: "PRODUCT" | "COMBO";
  variant_id?: string;
  combo_id?: string;
  quantity: number;
  price_version: number;
  clientPriceVnd: number;
  productName: string;
}

export const formatVnd = (amount: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
    amount,
  );
export const getCartTotal = (items: CartItem[]) =>
  items.reduce((total, item) => total + item.quantity * item.clientPriceVnd, 0);

export function mergeCartItem(items: CartItem[], added: CartItem): CartItem[] {
  const matches = (item: CartItem) =>
    added.type === item.type &&
    (added.type === "COMBO"
      ? added.combo_id === item.combo_id
      : added.variant_id === item.variant_id);
  if (!items.some(matches)) return [...items, added];
  return items.map((item) =>
    matches(item)
      ? { ...added, quantity: item.quantity + added.quantity }
      : item,
  );
}

export interface CheckoutAttempt {
  fingerprint: string;
  payload: CheckoutOrderDto;
}

export function createCheckoutAttempt(
  previous: CheckoutAttempt | null,
  data: Omit<CheckoutOrderDto, "idem_scope" | "idem_key">,
  createKey: () => string,
): CheckoutAttempt {
  const fingerprint = JSON.stringify(data);
  if (previous?.fingerprint === fingerprint) return previous;
  return {
    fingerprint,
    payload: { ...data, idem_scope: "quick_order", idem_key: createKey() },
  };
}

export async function submitQuickOrder(
  payload: CheckoutOrderDto,
  create: (data: CheckoutOrderDto) => Promise<OrderResponseDto>,
) {
  const order = await create(payload);
  return { order, shipperAssignmentFailed: false };
}

export type CheckoutReceipt = {
  order: Pick<
    OrderResponseDto,
    "code" | "payment_method" | "fulfillment_type" | "items" | "grand_total_vnd"
  >;
  shipperAssignmentFailed: boolean;
};

export const checkoutAttemptKey = "oiy_quick_order_attempt";
export const checkoutReceiptKey = (code: string) =>
  `oiy_quick_order_receipt:${code}`;
