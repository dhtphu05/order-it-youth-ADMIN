import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QuickOrderCart } from "./quick-order-cart";
import { type CartItem } from "@/src/lib/quick-order";

const item: CartItem = {
  type: "PRODUCT",
  variant_id: "v-small",
  productName: "Áo – Nhỏ",
  quantity: 1,
  price_version: 1,
  clientPriceVnd: 25000,
};

describe("quick order cart", () => {
  it("shows an actionable empty state and a zero total", () => {
    render(<QuickOrderCart items={[]} onItemsChange={vi.fn()} />);
    expect(screen.getByText("Giỏ hàng đang trống")).toBeVisible();
    expect(
      screen.getByText("Chọn sản phẩm trong danh sách để bắt đầu."),
    ).toBeVisible();
    expect(screen.getByText(/^0\s₫$/)).toBeVisible();
  });

  it("updates quantities and totals without modifying the original item", () => {
    const Cart = () => {
      const [items, setItems] = useState([item]);
      return <QuickOrderCart items={items} onItemsChange={setItems} />;
    };
    render(<Cart />);
    expect(
      screen.getByRole("button", { name: "Giảm số lượng Áo – Nhỏ" }),
    ).toBeDisabled();
    fireEvent.click(
      screen.getByRole("button", { name: "Tăng số lượng Áo – Nhỏ" }),
    );
    expect(screen.getByLabelText("Số lượng: 2")).toBeVisible();
    expect(screen.getAllByText(/^50\.000\s₫$/)).toHaveLength(2);
    fireEvent.click(
      screen.getByRole("button", { name: "Giảm số lượng Áo – Nhỏ" }),
    );
    expect(screen.getByLabelText("Số lượng: 1")).toBeVisible();
    expect(item.quantity).toBe(1);
    fireEvent.click(
      screen.getByRole("button", { name: "Xóa Áo – Nhỏ khỏi giỏ hàng" }),
    );
    expect(screen.getByText("Giỏ hàng đang trống")).toBeVisible();
  });

  it("keeps free combo prices visible and locks editing during checkout", () => {
    const combo: CartItem = {
      type: "COMBO",
      combo_id: "combo",
      productName: "Combo tặng",
      quantity: 1,
      price_version: 2,
      clientPriceVnd: 0,
    };
    render(
      <QuickOrderCart items={[combo, item]} onItemsChange={vi.fn()} disabled />,
    );
    expect(screen.getByText(/^Combo · 0\s₫ \/ combo$/)).toBeVisible();
    expect(screen.getByText(/^0\s₫$/)).toBeVisible();
    for (const button of screen.getAllByRole("button"))
      expect(button).toBeDisabled();
    expect(screen.queryByText("Price Version")).not.toBeInTheDocument();
  });
});
