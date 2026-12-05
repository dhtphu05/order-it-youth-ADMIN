"use client";

import { cleanProductTitle } from "@/src/lib/order-item-presentation";

import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { formatVnd, type CartItem } from "@/src/lib/quick-order";
import type { StorefrontCombo, StorefrontProduct } from "@/src/lib/hooks/useStorefrontCatalog";
import styles from "./sale-cart.module.css";

interface SaleCartProps {
  items: CartItem[];
  disabled: boolean;
  onQuantity: (index: number, quantity: number) => void;
  products?: StorefrontProduct[];
  combos?: StorefrontCombo[];
}

export function SaleCart({
  items,
  disabled,
  onQuantity,
  products = [],
  combos = [],
}: SaleCartProps) {
  return (
    <section className={styles.cart} aria-labelledby="sale-cart-title">
      <div className={styles.sectionHeading}>
        <div className={styles.headingGroup}>
          <ShoppingCart size={21} aria-hidden="true" />
          <h2 id="sale-cart-title">Món đã chọn</h2>
        </div>
        <span className={styles.itemCount} aria-live="polite" aria-atomic="true">
          {items.reduce((sum, item) => sum + item.quantity, 0)} món
        </span>
      </div>
      {items.length === 0 ? (
        <div className={styles.emptyCart}>
          <p>Chưa có sản phẩm nào</p>
          <span>Chọn món để bắt đầu đơn hàng.</span>
        </div>
      ) : (
        <ul className={styles.cartList}>
          {items.map((item, index) => {
            const product =
              item.type === "PRODUCT"
                ? products.find((candidate) =>
                    candidate.variants.some(
                      (variant) => variant.id === item.variant_id,
                    ),
                  )
                : undefined;
            const variant = product?.variants.find((candidate) => candidate.id === item.variant_id);
            const itemName = cleanProductTitle(item.productName, variant?.sku);
            const name = product?.name ?? itemName;
            const detail =
              product && itemName.startsWith(`${product.name} – `)
                ? itemName.slice(product.name.length + 3)
                : undefined;
            const stock = item.type === "COMBO"
              ? combos.find((combo) => combo.id === item.combo_id)?.stock
              : product?.variants.find((variant) => variant.id === item.variant_id)?.stock;
            return (
              <li
                className={styles.cartItem}
                key={item.combo_id ?? item.variant_id}
              >
                <div className={styles.cartItemInfo}>
                  <h3>{name}</h3>
                  {detail && <span>{detail}</span>}
                  <span>
                    {item.quantity} × {formatVnd(item.clientPriceVnd)}
                  </span>
                  {stock !== undefined && item.quantity > stock && (
                    <span className={styles.stockNote}>{stock <= 0 ? "Hết hàng" : `Chỉ còn ${stock}`}</span>
                  )}
                </div>
                <div className={styles.cartItemActions}>
                  <div className={styles.quantityControls}>
                    <button
                      type="button"
                      disabled={disabled}
                      aria-label={`Giảm số lượng ${itemName}`}
                      onClick={() => onQuantity(index, item.quantity - 1)}
                    >
                      <Minus size={17} aria-hidden="true" />
                    </button>
                    <output aria-label={`Số lượng ${itemName}`}>
                      {item.quantity}
                    </output>
                    <button
                      type="button"
                      disabled={
                        disabled ||
                        (stock !== undefined && item.quantity >= stock)
                      }
                      aria-label={`Tăng số lượng ${itemName}`}
                      onClick={() => onQuantity(index, item.quantity + 1)}
                    >
                      <Plus size={17} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <strong className={styles.cartLinePrice}>
                  {formatVnd(item.quantity * item.clientPriceVnd)}
                </strong>
                <button
                  type="button"
                  className={styles.removeButton}
                  aria-label={`Xóa ${itemName}`}
                  disabled={disabled}
                  onClick={() => onQuantity(index, 0)}
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
