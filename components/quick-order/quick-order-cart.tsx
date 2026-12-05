"use client";

import { cleanProductTitle } from "@/src/lib/order-item-presentation";

import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatVnd, getCartTotal, type CartItem } from "@/src/lib/quick-order";
import { toast } from "@/components/ui/use-toast";

export type { CartItem } from "@/src/lib/quick-order";

interface QuickOrderCartProps {
  items: CartItem[];
  onItemsChange: (items: CartItem[]) => void;
  disabled?: boolean;
}

export function QuickOrderCart({
  items,
  onItemsChange,
  disabled,
}: QuickOrderCartProps) {
  const quantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const updateQuantity = (index: number, value: number) => {
    onItemsChange(
      items.map((item, current) =>
        current === index ? { ...item, quantity: Math.max(1, value) } : item,
      ),
    );
  };

  return (
    <Card className="surface min-w-0 border-0">
      <CardHeader className="pb-0">
        <CardTitle className="flex items-center justify-between gap-3 text-lg">
          <span className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-primary" aria-hidden="true" />
            Giỏ hàng
          </span>
          <span className="text-sm font-normal text-muted-foreground">
            {quantity} sản phẩm
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-5">
        {items.length === 0 ? (
          <div className="surface-inset rounded-2xl px-4 py-8 text-center">
            <p className="font-medium text-foreground">Giỏ hàng đang trống</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Chọn sản phẩm trong danh sách để bắt đầu.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border/40">
            {items.map((item, index) => (
              <li
                key={
                  item.combo_id
                    ? `combo-${item.combo_id}`
                    : `variant-${item.variant_id}`
                }
                className="py-4 first:pt-0"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words font-medium text-foreground">
                      {cleanProductTitle(item.productName)}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {item.type === "COMBO" ? "Combo · " : ""}
                      {formatVnd(item.clientPriceVnd)} /{" "}
                      {item.type === "COMBO" ? "combo" : "sản phẩm"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11 w-11 shrink-0 p-0 text-muted-foreground hover:bg-red-50 hover:text-red-700"
                    disabled={disabled}
                    aria-label={`Xóa ${cleanProductTitle(item.productName)} khỏi giỏ hàng`}
                    onClick={() => {
                      onItemsChange(
                        items.filter((_, current) => current !== index),
                      );
                      toast({
                        title: "Đã bỏ sản phẩm khỏi giỏ",
                        description: cleanProductTitle(item.productName),
                      });
                    }}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <div className="inline-flex items-center rounded-full bg-muted/70 text-primary">
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-11 w-11 p-0"
                      disabled={disabled || item.quantity <= 1}
                      aria-label={`Giảm số lượng ${cleanProductTitle(item.productName)}`}
                      onClick={() => updateQuantity(index, item.quantity - 1)}
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <span
                      className="min-w-10 text-center text-sm font-medium tabular-nums"
                      aria-label={`Số lượng: ${item.quantity}`}
                    >
                      {item.quantity}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-11 w-11 p-0"
                      disabled={disabled}
                      aria-label={`Tăng số lượng ${cleanProductTitle(item.productName)}`}
                      onClick={() => updateQuantity(index, item.quantity + 1)}
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                  <span className="font-semibold tabular-nums text-primary">
                    {formatVnd(item.clientPriceVnd * item.quantity)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div
          className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-primary/5 p-4"
          aria-live="polite"
          aria-atomic="true"
        >
          <span className="font-medium text-foreground">Tổng tạm tính</span>
          <span className="text-2xl font-bold tabular-nums text-primary">
            {formatVnd(getCartTotal(items))}
          </span>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Giá cuối cùng được xác nhận khi tạo đơn.
        </p>
      </CardContent>
    </Card>
  );
}
