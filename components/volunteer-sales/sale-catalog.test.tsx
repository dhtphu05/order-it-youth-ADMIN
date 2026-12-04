import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SaleCatalog } from "./sale-catalog";

const props = {
  products: [
    {
      id: "tea",
      name: "Trà đào",
      variants: [
        {
          id: "small",
          label: "Trà đào – Ly nhỏ",
          priceVnd: 20000,
          priceVersion: 1,
          stock: 4,
        },
        {
          id: "large",
          label: "Trà đào – Ly lớn",
          priceVnd: 25000,
          priceVersion: 2,
          stock: 2,
        },
      ],
    },
  ],
  combos: [
    {
      id: "sharing",
      name: "Combo sẻ chia",
      priceVnd: 45000,
      priceVersion: 3,
      components: [],
    },
  ],
  items: [],
  isLoading: false,
  isFetching: false,
  error: null,
  disabled: false,
  onRetry: vi.fn(),
  onAdd: vi.fn(),
};

describe("public sale product cards", () => {
  it("disables a combo when its components have run out", () => {
    render(<SaleCatalog {...props} combos={[{ ...props.combos[0], stock: 0 }]} />);
    expect(screen.getByRole("button", { name: "Hết hàng Combo sẻ chia" })).toBeDisabled();
  });

  it("searches normally without submitting the checkout form when Enter is pressed", async () => {
    const onSubmit = vi.fn((event) => event.preventDefault());
    render(<form onSubmit={onSubmit}><SaleCatalog {...props} /><button type="submit">Tạo đơn</button></form>);
    await userEvent.setup().type(screen.getByRole("searchbox"), "Ly lớn{Enter}");
    expect(onSubmit.mock.calls.length).toBe(0);
    expect(screen.getByRole("searchbox")).toHaveValue("Ly lớn");
    expect(screen.getByRole("button", { name: "Thêm Trà đào – Ly lớn" })).toBeVisible();
  });

  it("leaves Enter available for completing IME composition", () => {
    render(<SaleCatalog {...props} />);
    const event = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, isComposing: true });
    fireEvent(screen.getByRole("searchbox"), event);
    expect(event.defaultPrevented).toBe(false);
  });

  it("renders the product photo lazily while preserving variant selection and price", () => {
    const onAdd = vi.fn();
    render(<SaleCatalog {...props} products={[{ ...props.products[0], imageUrl: "/tea.webp" }]} onAdd={onAdd} />);
    const card = screen.getAllByRole("article")[0];
    const image = within(card).getByRole("img", { name: "Trà đào" });
    expect(image).toHaveAttribute("src", "/tea.webp");
    expect(image).toHaveAttribute("loading", "lazy");
    expect(within(card).queryByRole("img", { name: "Chưa có ảnh Trà đào" })).not.toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "Chọn Trà đào – Ly lớn" }));
    fireEvent.click(within(card).getByRole("button", { name: "Thêm Trà đào – Ly lớn" }));
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ variant_id: "large", clientPriceVnd: 25000, price_version: 2 }));
  });

  it("restores the existing placeholder after a photo fails and tries a replacement URL", () => {
    const view = render(<SaleCatalog {...props} products={[{ ...props.products[0], imageUrl: "/broken.webp" }]} />);
    fireEvent.error(screen.getByRole("img", { name: "Trà đào" }));
    expect(screen.getByRole("img", { name: "Chưa có ảnh Trà đào" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Thêm Trà đào – Ly nhỏ" })).toBeEnabled();
    view.rerender(<SaleCatalog {...props} products={[{ ...props.products[0], imageUrl: "/replacement.webp" }]} />);
    expect(screen.getByRole("img", { name: "Trà đào" })).toHaveAttribute("src", "/replacement.webp");
  });

  it("keeps the existing placeholder when no photo URL is supplied", () => {
    render(<SaleCatalog {...props} />);
    expect(screen.getByRole("img", { name: "Chưa có ảnh Trà đào" })).toBeVisible();
    expect(screen.queryByRole("img", { name: "Trà đào" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thêm Trà đào – Ly nhỏ" })).toBeEnabled();
  });

  it("groups variants in one product card and adds the explicitly selected variant", () => {
    const onAdd = vi.fn();
    render(<SaleCatalog {...props} onAdd={onAdd} />);
    expect(screen.getAllByRole("article")).toHaveLength(2);
    fireEvent.click(
      screen.getByRole("button", { name: "Chọn Trà đào – Ly lớn" }),
    );
    expect(
      screen.getByRole("button", { name: "Chọn Trà đào – Ly lớn" }),
    ).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(
      screen.getByRole("button", { name: "Thêm Trà đào – Ly lớn" }),
    );
    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "PRODUCT",
        variant_id: "large",
        productName: "Trà đào – Ly lớn",
        clientPriceVnd: 25000,
        price_version: 2,
      }),
    );
  });

  it("filters only by supported product and combo types and keeps search working", () => {
    render(<SaleCatalog {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Combo" }));
    expect(
      screen.getByRole("button", { name: "Thêm Combo sẻ chia" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Thêm Trà đào – Ly nhỏ" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sản phẩm" }));
    expect(
      screen.getByRole("button", { name: "Thêm Trà đào – Ly nhỏ" }),
    ).toBeVisible();
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "Ly lớn" },
    });
    expect(
      screen.getByRole("button", { name: "Thêm Trà đào – Ly lớn" }),
    ).toBeVisible();
  });

  it("clearly identifies image placeholders and sold out variants without making up photos", () => {
    const soldOut = {
      ...props,
      products: [
        {
          ...props.products[0],
          variants: props.products[0].variants.map((variant) => ({
            ...variant,
            stock: 0,
          })),
        },
      ],
    };
    render(<SaleCatalog {...soldOut} />);
    expect(
      screen.getByRole("img", { name: "Chưa có ảnh Trà đào" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Hết hàng Trà đào – Ly nhỏ" }),
    ).toBeDisabled();
    expect(screen.getByText("Hết hàng")).toBeVisible();
  });

  it("adjusts the selected variant directly and removes it when quantity reaches zero", () => {
    const onQuantity = vi.fn();
    const selected = {
      type: "PRODUCT" as const,
      variant_id: "small",
      productName: "Trà đào – Ly nhỏ",
      quantity: 1,
      clientPriceVnd: 20000,
      price_version: 1,
    };
    render(<SaleCatalog {...props} items={[selected]} onQuantity={onQuantity} />);
    fireEvent.click(screen.getByRole("button", { name: "Tăng số lượng trong danh mục Trà đào – Ly nhỏ" }));
    expect(onQuantity).toHaveBeenLastCalledWith(expect.objectContaining({ variant_id: "small" }), 2);
    fireEvent.click(screen.getByRole("button", { name: "Giảm số lượng trong danh mục Trà đào – Ly nhỏ" }));
    expect(onQuantity).toHaveBeenLastCalledWith(expect.objectContaining({ variant_id: "small" }), 0);
    fireEvent.click(screen.getByRole("button", { name: "Chọn Trà đào – Ly lớn" }));
    expect(screen.getByRole("button", { name: "Thêm Trà đào – Ly lớn" })).toBeVisible();
  });

  it("does not increase quantities above available stock or while checkout is locked", () => {
    const item = {
      type: "PRODUCT" as const, variant_id: "small", productName: "Trà đào – Ly nhỏ",
      quantity: 4, clientPriceVnd: 20000, price_version: 1,
    };
    const onQuantity = vi.fn();
    const view = render(<SaleCatalog {...props} items={[item]} onQuantity={onQuantity} />);
    expect(screen.getByRole("button", { name: "Tăng số lượng trong danh mục Trà đào – Ly nhỏ" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Giảm số lượng trong danh mục Trà đào – Ly nhỏ" })).toBeEnabled();
    view.rerender(<SaleCatalog {...props} items={[item]} onQuantity={onQuantity} disabled />);
    expect(screen.getByRole("button", { name: "Giảm số lượng trong danh mục Trà đào – Ly nhỏ" })).toBeDisabled();
    expect(onQuantity).not.toHaveBeenCalled();
  });

  it("keeps combo pricing and quantity changes separate from product variants", () => {
    const onQuantity = vi.fn();
    render(<SaleCatalog {...props} onQuantity={onQuantity} items={[{
      type: "COMBO", combo_id: "sharing", productName: "Combo sẻ chia", quantity: 2,
      clientPriceVnd: 45000, price_version: 3,
    }]} />);
    const combo = screen.getAllByRole("article")[1];
    expect(within(combo).getByText(/45\.000/)).toBeVisible();
    fireEvent.click(within(combo).getByRole("button", { name: "Tăng số lượng trong danh mục Combo sẻ chia" }));
    expect(onQuantity).toHaveBeenCalledWith(expect.objectContaining({
      type: "COMBO", combo_id: "sharing", clientPriceVnd: 45000, price_version: 3,
    }), 3);
  });

  it("keeps loading, retry and empty search recovery available", () => {
    const onRetry = vi.fn();
    const view = render(<SaleCatalog {...props} isLoading onRetry={onRetry} />);
    expect(screen.getByRole("status")).toHaveTextContent("Đang chuẩn bị danh mục");
    view.rerender(<SaleCatalog {...props} error={new Error("offline")} onRetry={onRetry} />);
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(onRetry).toHaveBeenCalledOnce();
    view.rerender(<SaleCatalog {...props} onRetry={onRetry} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Không tồn tại" } });
    expect(screen.getByRole("status")).toHaveTextContent("Không có món nào khớp ‘Không tồn tại’");
    fireEvent.click(screen.getByRole("button", { name: "Hiện tất cả món" }));
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(screen.getAllByRole("article")).toHaveLength(2);
    view.rerender(<SaleCatalog {...props} products={[]} combos={[]} />);
    expect(screen.getByRole("status")).toHaveTextContent("Chiến dịch chưa có món nào.");
    view.rerender(<SaleCatalog {...props} combos={[]} />);
    expect(screen.queryByRole("group", { name: "Loại món" })).not.toBeInTheDocument();
  });
});
