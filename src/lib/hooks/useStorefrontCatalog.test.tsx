import { useState } from "react";
import { fireEvent, render, renderHook, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ComboResponseDto } from "@/lib/api/generated/models";
import { SaleCart } from "@/components/volunteer-sales/sale-cart";
import type { CartItem } from "@/src/lib/quick-order";
import { useStorefrontCatalog } from "./useStorefrontCatalog";

type CatalogCombo = Omit<ComboResponseDto, "computed_price_vnd"> & { computed_price_vnd?: unknown; stock?: number; image_url?: string | null };
const mocks = vi.hoisted(() => ({ combos: [] as CatalogCombo[] }));
vi.mock("@/lib/api/generated/endpoints/orderITYouthAdminAPI", () => ({
  useProductsControllerListProducts: () => ({
    data: [],
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
  }),
  useCombosControllerListCombos: () => ({
    data: mocks.combos,
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

const makeCombo = (overrides: Partial<CatalogCombo> = {}): CatalogCombo => ({
  id: "combo-1",
  name: "Combo sẻ chia",
  image_url: null,
  stock: 12,
  slug: "combo-se-chia",
  pricing_type: "SUM_MINUS_PERCENT",
  list_price_vnd: 0,
  amount_off_vnd: 5000,
  percent_off: 5,
  price_version: 1,
  components: [
    {
      quantity: 2,
      variant: { id: "v-1", sku: "TRA", price_vnd: 30000, price_version: 1 },
    },
    {
      quantity: 1,
      variant: { id: "v-2", sku: "BANH", price_vnd: 10000, price_version: 1 },
    },
  ],
  ...overrides,
});

function CatalogCart() {
  const { combos } = useStorefrontCatalog();
  const [items, setItems] = useState<CartItem[]>([]);
  return (
    <>
      {combos.map((combo) => (
        <button
          key={combo.id}
          onClick={() =>
            setItems([
              {
                type: "COMBO",
                combo_id: combo.id,
                productName: combo.name,
                quantity: 1,
                clientPriceVnd: combo.priceVnd,
                price_version: combo.priceVersion,
              },
            ])
          }
        >
          Thêm {combo.name}
        </button>
      ))}
      <SaleCart items={items} disabled={false} onQuantity={() => {}} />
    </>
  );
}

beforeEach(() => {
  mocks.combos = [];
});

describe("storefront combo prices", () => {
  it.each([0, 12, undefined])("keeps authoritative combo availability including zero: %s", (stock) => {
    mocks.combos = [makeCombo({ stock })];
    const { result } = renderHook(useStorefrontCatalog);
    expect(result.current.combos[0].stock).toBe(stock);
  });

  it("displays the authoritative computed price when adding a combo with a component override to the cart", () => {
    const overridden = {
      ...makeCombo().components[0],
      unit_price_override_vnd: 25000,
    };
    mocks.combos = [
      makeCombo({
        computed_price_vnd: 57000,
        components: [overridden, makeCombo().components[1]],
      }),
    ];
    render(<CatalogCart />);
    fireEvent.click(screen.getByRole("button", { name: "Thêm Combo sẻ chia" }));
    for (const price of screen.getAllByText(/57\.000/)) expect(price).toBeVisible();
    expect(screen.queryByText(/^0\s*₫$/)).not.toBeInTheDocument();
  });

  it("preserves a computed zero price instead of falling back to a list price", () => {
    mocks.combos = [
      makeCombo({
        pricing_type: "FIXED_PRICE",
        list_price_vnd: 20000,
        computed_price_vnd: 0,
      }),
    ];
    const { result } = renderHook(useStorefrontCatalog);
    expect(result.current.combos[0].priceVnd).toBe(0);
  });

  it.each([
    ["FIXED_PRICE", 20000],
    ["SUM_COMPONENTS", 70000],
    ["SUM_MINUS_AMOUNT", 65000],
    ["SUM_MINUS_PERCENT", 66500],
  ] as const)(
    "calculates %s from the correct source when an older API omits computed prices",
    (pricing_type, expected) => {
      mocks.combos = [makeCombo({ pricing_type, list_price_vnd: 20000 })];
      const { result } = renderHook(useStorefrontCatalog);
      expect(result.current.combos[0].priceVnd).toBe(expected);
    },
  );

  it.each([undefined, null, -1, Number.NaN, Number.POSITIVE_INFINITY, "57000"])(
    "falls back when the computed price is invalid: %s",
    (computed_price_vnd) => {
      mocks.combos = [
        makeCombo({ pricing_type: "SUM_COMPONENTS", computed_price_vnd }),
      ];
      const { result } = renderHook(useStorefrontCatalog);
      expect(result.current.combos[0].priceVnd).toBe(70000);
    },
  );

  it("clamps a legacy amount discount to zero", () => {
    mocks.combos = [
      makeCombo({ pricing_type: "SUM_MINUS_AMOUNT", amount_off_vnd: 90000 }),
    ];
    const { result } = renderHook(useStorefrontCatalog);
    expect(result.current.combos[0].priceVnd).toBe(0);
  });

  it("rounds a legacy percentage discount in the same order as the backend", () => {
    mocks.combos = [
      makeCombo({
        percent_off: 90,
        components: [
          {
            quantity: 1,
                  variant: {
              id: "v-1",
              sku: "LE",
              price_vnd: 15005,
              price_version: 1,
            },
          },
        ],
      }),
    ];
    const { result } = renderHook(useStorefrontCatalog);
    expect(result.current.combos[0].priceVnd).toBe(1501);
  });
});
