import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type {
  StorefrontCombo,
  StorefrontProduct,
} from "@/src/lib/hooks/useStorefrontCatalog";
import { QuickOrderProductGrid } from "./quick-order-product-grid";

const mocks = vi.hoisted(() => ({
  catalog: {
    products: [] as StorefrontProduct[],
    combos: [] as StorefrontCombo[],
    isLoading: false,
    isFetching: false,
    error: null as unknown,
    refetch: vi.fn(),
  },
}));
vi.mock("@/src/lib/hooks/useStorefrontCatalog", () => ({
  useStorefrontCatalog: () => mocks.catalog,
}));
const product: StorefrontProduct = {
  id: "p1",
  name: "Áo thiện nguyện",
  description: "Chất liệu cotton",
  variants: [
    { id: "v1", label: "Áo – Nhỏ", priceVersion: 3, priceVnd: 25000, stock: 5 },
    { id: "v2", label: "Áo – Lớn", priceVersion: 4, priceVnd: 30000, stock: 0 },
  ],
};
const combo: StorefrontCombo = {
  id: "c1",
  name: "Combo Áo",
  priceVersion: 5,
  priceVnd: 45000,
  components: [
    {
      quantity: 2,
      unit_price_override_vnd: null,
      variant: { id: "v1", sku: "AO_NHO", price_vnd: 25000, price_version: 3, stock: 5 },
    },
    {
      quantity: 1,
      unit_price_override_vnd: null,
      variant: { id: "other", sku: "Tặng kèm", price_vnd: 0, price_version: 1, stock: 5 },
    },
  ],
};

beforeEach(() => {
  Object.assign(mocks.catalog, {
    products: [product],
    combos: [combo],
    isLoading: false,
    isFetching: false,
    error: null,
  });
  mocks.catalog.refetch.mockReset();
});

describe("quick order catalog", () => {
  it("adds the selected variant and combo with their real prices and labels", () => {
    const onAddItem = vi.fn();
    render(<QuickOrderProductGrid onAddItem={onAddItem} />);
    expect(
      screen.getByRole("button", { name: "Thêm Áo – Lớn" }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Thêm Áo – Nhỏ" }));
    expect(onAddItem).toHaveBeenLastCalledWith(
      expect.objectContaining({
        variant_id: "v1",
        productName: "Áo – Nhỏ",
        clientPriceVnd: 25000,
        price_version: 3,
      }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Đã thêm Áo – Nhỏ vào giỏ hàng.",
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Thêm combo Combo Áo" }),
    );
    expect(onAddItem).toHaveBeenLastCalledWith(
      expect.objectContaining({
        combo_id: "c1",
        type: "COMBO",
        productName: "Combo Áo",
        clientPriceVnd: 45000,
      }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Đã thêm Combo Áo vào giỏ hàng.",
    );
  });

  it("filters variants and helps users clear a search with no results", () => {
    render(<QuickOrderProductGrid onAddItem={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Tìm sản phẩm hoặc combo"), {
      target: { value: "nhỏ" },
    });
    expect(screen.getByRole("button", { name: "Thêm Áo – Nhỏ" })).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Thêm Áo – Lớn" }),
    ).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Tìm sản phẩm hoặc combo"), {
      target: { value: "không tồn tại" },
    });
    expect(screen.getByText("Không có sản phẩm phù hợp")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Xóa tìm kiếm" }));
    expect(screen.getByRole("button", { name: "Thêm Áo – Nhỏ" })).toBeVisible();
  });

  it("offers retry on catalog failure and displays a real empty catalog separately", () => {
    mocks.catalog.error = new Error("offline");
    const view = render(<QuickOrderProductGrid onAddItem={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Chưa tải được danh sách sản phẩm.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(mocks.catalog.refetch).toHaveBeenCalledOnce();
    Object.assign(mocks.catalog, { error: null, products: [], combos: [] });
    view.rerender(<QuickOrderProductGrid onAddItem={vi.fn()} />);
    expect(screen.getByText("Chưa có sản phẩm")).toBeVisible();
  });

  it("announces loading and prevents adding items while checkout is pending", () => {
    mocks.catalog.isLoading = true;
    const view = render(<QuickOrderProductGrid onAddItem={vi.fn()} />);
    expect(screen.getByText("Đang tải sản phẩm…")).toBeVisible();
    mocks.catalog.isLoading = false;
    view.rerender(<QuickOrderProductGrid onAddItem={vi.fn()} disabled />);
    expect(
      screen.getByRole("button", { name: "Thêm Áo – Nhỏ" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Thêm combo Combo Áo" }),
    ).toBeDisabled();
  });

  it("lets users refresh prices and shows refresh progress", () => {
    const view = render(<QuickOrderProductGrid onAddItem={vi.fn()} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Cập nhật danh sách sản phẩm" }),
    );
    expect(mocks.catalog.refetch).toHaveBeenCalledOnce();
    mocks.catalog.isFetching = true;
    view.rerender(<QuickOrderProductGrid onAddItem={vi.fn()} />);
    expect(
      screen.getByRole("button", { name: "Cập nhật danh sách sản phẩm" }),
    ).toBeDisabled();
    expect(screen.getByText("Đang tải…")).toBeVisible();
  });
});
