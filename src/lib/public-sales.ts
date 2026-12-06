import { cleanProductTitle } from "@/src/lib/order-item-presentation";
import { z } from "zod";
import customInstance from "@/lib/api/custom-instance";
import type {
  CheckoutItemDto,
  OrderResponseDto,
} from "@/lib/api/generated/models";

export interface PublicSaleCheckoutInput {
  customer_name: string;
  customer_phone?: string;
  payment_method?: "CASH" | "VIETQR";
  seller_code: string;
  idem_key: string;
  items: CheckoutItemDto[];
}

export interface PublicSalePayment {
  order_code: string;
  payment_status: "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED";
  payment_method?: "CASH" | "VIETQR" | "MANUAL_TRANSFER";
  fulfillment_type?: "DELIVERY" | "PICKUP_SCHOOL";
  amount_vnd: number;
  transfer_content: string;
  bank: { bank_code: string; account_no: string; account_name: string };
  qr_image_url?: string;
  qr_download_url?: string;
  is_public_sale?: boolean;
  order_status?: string;
}

export interface PublicSaleCheckoutResult {
  order: OrderResponseDto;
  payment: PublicSalePayment;
  seller: { name: string; team_name: string };
}

const receiptSchema = z.object({
  code: z.string().min(1),
  customer_name: z.string(),
  amount_vnd: z.number().int().nonnegative(),
  items: z.array(
    z.object({
      title: z.string(),
      variant_id: z.string().nullable().optional(),
      combo_id: z.string().nullable().optional(),
      quantity: z.number().int().positive(),
      unit_price_vnd: z.number().nonnegative(),
      line_total_vnd: z.number().nonnegative(),
    }),
  ),
  seller: z.object({ name: z.string(), team_name: z.string() }),
});

export type PublicSaleReceipt = z.infer<typeof receiptSchema>;
export const publicSaleReceiptKey = (code: string) =>
  `oiy_public_sale_receipt:${code}`;

export function submitPublicSale(
  input: PublicSaleCheckoutInput,
): Promise<PublicSaleCheckoutResult> {
  return customInstance<PublicSaleCheckoutResult>({
    url: "/api/public/sales/checkout",
    method: "POST",
    data: input,
  });
}

export function savePublicSaleReceipt(result: PublicSaleCheckoutResult): void {
  try {
    const receipt = receiptSchema.parse({
      code: result.order.code,
      customer_name: result.order.full_name,
      amount_vnd: result.order.grand_total_vnd,
      items: result.order.items.map(
        ({
          title,
          variant_id,
          combo_id,
          quantity,
          unit_price_vnd,
          line_total_vnd,
        }) => ({
          title,
          ...(typeof variant_id === "string" ? { variant_id } : {}),
          ...(typeof combo_id === "string" ? { combo_id } : {}),
          quantity,
          unit_price_vnd,
          line_total_vnd,
        }),
      ),
      seller: { name: result.seller.name, team_name: result.seller.team_name },
    });
    sessionStorage.setItem(
      publicSaleReceiptKey(receipt.code),
      JSON.stringify(receipt),
    );
  } catch {
    // A storage failure must not discard an order already created by the server.
  }
}

export function loadPublicSaleReceipt(code: string): PublicSaleReceipt | null {
  try {
    const raw = sessionStorage.getItem(publicSaleReceiptKey(code));
    const parsed = raw ? receiptSchema.safeParse(JSON.parse(raw)) : null;
    return parsed?.success && parsed.data.code === code ? parsed.data : null;
  } catch {
    return null;
  }
}

export function getPublicSaleMessage(
  payment: PublicSalePayment,
  receipt?: PublicSaleReceipt | null,
): string {
  const amount = new Intl.NumberFormat("vi-VN").format(payment.amount_vnd);
  const items = receipt?.items
    .map((item) => `${item.quantity} × ${cleanProductTitle(item.title)}`)
    .join(", ");
  return [
    `Đơn ${payment.order_code}${items ? `: ${items}` : ""}.`,
    `Tổng thanh toán: ${amount}đ.`,
    ...(payment.payment_status === "SUCCESS"
      ? ["Đơn đã thanh toán. Bạn không cần chuyển khoản thêm."]
      : payment.payment_method === "CASH"
        ? ["Thanh toán khi nhận hàng bằng tiền mặt hoặc chuyển khoản."]
        : [
            `Nội dung chuyển khoản: ${payment.transfer_content}.`,
            "Bạn quét mã QR và kiểm tra đúng số tiền, nội dung trước khi chuyển nhé.",
          ]),
    "Cảm ơn bạn đã ủng hộ Dệt Nắng Miền Quế · Xuân Tình Nguyện 2027!",
  ].join("\n");
}

export async function fetchPublicSaleQr(code: string): Promise<Blob> {
  const blob = await customInstance<Blob>({
    url: `/api/orders/${encodeURIComponent(code)}/payment-qr.png`,
    method: "GET",
    responseType: "blob",
  });
  if (!(blob instanceof Blob) || !blob.type.startsWith("image/"))
    throw new Error("Chưa tải được ảnh QR. Vui lòng thử lại.");
  return blob;
}
