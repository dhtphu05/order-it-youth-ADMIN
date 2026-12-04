import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SaleCart } from "./sale-cart";
import type { CartItem } from "@/src/lib/quick-order";

const item: CartItem = {
  type: "PRODUCT", variant_id: "small", productName: "Trà đào – Ly nhỏ",
  quantity: 2, clientPriceVnd: 20000, price_version: 1,
};
const products = [{
  id: "tea", name: "Trà đào", variants: [{
    id: "small", label: "Trà đào – Ly nhỏ", priceVnd: 20000, priceVersion: 1, stock: 2,
  }],
}];

describe("public sale cart", () => {
  it("shows the variant, line total and adjusts or removes only the requested line", () => {
    const onQuantity = vi.fn();
    render(<SaleCart items={[item]} products={products} disabled={false} onQuantity={onQuantity} />);
    expect(screen.getByRole("heading", { name: "Trà đào" })).toBeVisible();
    expect(screen.getByText("Ly nhỏ")).toBeVisible();
    expect(screen.getByText(/40\.000/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Giảm số lượng Trà đào – Ly nhỏ" }));
    expect(onQuantity).toHaveBeenLastCalledWith(0, 1);
    fireEvent.click(screen.getByRole("button", { name: "Xóa Trà đào – Ly nhỏ" }));
    expect(onQuantity).toHaveBeenLastCalledWith(0, 0);
  });

  it("prevents increases past product stock while still allowing removal", () => {
    render(<SaleCart items={[item]} products={products} disabled={false} onQuantity={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Tăng số lượng Trà đào – Ly nhỏ" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Giảm số lượng Trà đào – Ly nhỏ" })).toBeEnabled();
  });

  it("locks all quantity and removal actions during checkout, including combos", () => {
    const onQuantity = vi.fn();
    render(<SaleCart items={[{ ...item, type: "COMBO", variant_id: undefined, combo_id: "sharing", productName: "Combo sẻ chia" }]} disabled onQuantity={onQuantity} />);
    for (const button of screen.getAllByRole("button")) {
      expect(button).toBeDisabled();
      fireEvent.click(button);
    }
    expect(onQuantity).not.toHaveBeenCalled();
  });

  it("marks a combo that sold out after it was added and still allows reducing the quantity", () => {
    const combo = { id: "sharing", name: "Combo sẻ chia", priceVnd: 45000, priceVersion: 1, components: [], stock: 0 };
    render(<SaleCart items={[{ ...item, type: "COMBO", variant_id: undefined, combo_id: combo.id, productName: combo.name }]} combos={[combo]} disabled={false} onQuantity={vi.fn()} />);
    expect(screen.getByText("Hết hàng")).toBeVisible();
    expect(screen.getByRole("button", { name: "Tăng số lượng Combo sẻ chia" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Giảm số lượng Combo sẻ chia" })).toBeEnabled();
  });
});
