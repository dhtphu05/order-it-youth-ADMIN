"use client";

import { useMemo, useState } from "react";
import {
  Check,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useStorefrontCatalog } from "@/src/lib/hooks/useStorefrontCatalog";
import { formatVnd, type CartItem } from "@/src/lib/quick-order";

interface QuickOrderProductGridProps {
  onAddItem: (item: CartItem) => void;
  disabled?: boolean;
}

export function QuickOrderProductGrid({
  onAddItem,
  disabled,
}: QuickOrderProductGridProps) {
  const { products, combos, isLoading, error, refetch, isFetching } =
    useStorefrontCatalog();
  const [search, setSearch] = useState("");
  const [lastAdded, setLastAdded] = useState<string | null>(null);
  const variantLabels = useMemo(
    () =>
      new Map(
        products.flatMap((product) =>
          product.variants.map(
            (variant) => [variant.id, variant.label] as const,
          ),
        ),
      ),
    [products],
  );
  const keyword = search.trim().toLocaleLowerCase("vi-VN");
  const filteredProducts = useMemo(
    () =>
      products
        .map((product) => ({
          ...product,
          variants: product.variants.filter((variant) =>
            variant.label.toLocaleLowerCase("vi-VN").includes(keyword),
          ),
        }))
        .filter((product) => product.variants.length > 0),
    [products, keyword],
  );
  const filteredCombos = combos.filter((combo) =>
    combo.name.toLocaleLowerCase("vi-VN").includes(keyword),
  );
  const addItem = (item: CartItem) => {
    onAddItem(item);
    setLastAdded(item.productName);
  };

  return (
    <Card className="surface min-w-0 border-0">
      <CardHeader className="pb-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShoppingBag className="h-5 w-5 text-primary" aria-hidden="true" />
            Chọn sản phẩm
          </CardTitle>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 text-muted-foreground"
            disabled={isFetching || disabled}
            onClick={() => void refetch()}
            aria-label="Cập nhật danh sách sản phẩm"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {isFetching ? "Đang tải…" : "Cập nhật"}
          </Button>
        </div>
        <label
          htmlFor="catalog-search"
          className="mt-3 text-sm font-medium text-foreground"
        >
          Tìm sản phẩm hoặc combo
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-4 top-4 h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="catalog-search"
            type="search"
            placeholder="Hôm nay bạn muốn chọn gì?"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-12 rounded-2xl pl-11"
          />
        </div>
        <p className="min-h-5 text-sm text-primary" role="status">
          {lastAdded ? (
            <span className="flex items-center gap-1.5">
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              Đã thêm {lastAdded} vào giỏ hàng.
            </span>
          ) : (
            "Chọn “Thêm” để đưa sản phẩm vào giỏ hàng."
          )}
        </p>
      </CardHeader>
      <CardContent className="space-y-6 pt-6">
        {isLoading ? (
          <div
            className="py-12 text-center text-sm text-muted-foreground"
            role="status"
          >
            Đang tải sản phẩm…
          </div>
        ) : error ? (
          <div role="alert" className="rounded-2xl bg-red-50 p-5">
            <p className="font-medium text-red-800">
              Chưa tải được danh sách sản phẩm.
            </p>
            <p className="mt-1 text-sm text-red-700">
              Kiểm tra kết nối và thử lại.
            </p>
            <Button
              className="mt-4 min-h-11"
              variant="outline"
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Thử lại
            </Button>
          </div>
        ) : filteredProducts.length === 0 && filteredCombos.length === 0 ? (
          <div className="py-10 text-center">
            <Package
              className="mx-auto h-8 w-8 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="mt-3 font-medium">
              {keyword ? "Không có sản phẩm phù hợp" : "Chưa có sản phẩm"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {keyword
                ? "Thử từ khóa khác hoặc xóa bộ lọc."
                : "Vui lòng quay lại sau."}
            </p>
            {keyword && (
              <Button
                variant="outline"
                className="mt-4 min-h-11"
                onClick={() => setSearch("")}
              >
                Xóa tìm kiếm
              </Button>
            )}
          </div>
        ) : (
          <>
            {filteredCombos.length > 0 && (
              <section aria-labelledby="combos-heading">
                <h2
                  id="combos-heading"
                  className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Combo
                </h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  {filteredCombos.map((combo) => (
                    <article
                      key={combo.id}
                      className="flex min-w-0 flex-col rounded-[20px] bg-primary/5 p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold text-foreground">
                          {combo.name}
                        </h3>
                        <Badge className="shrink-0 bg-primary/10 text-primary hover:bg-primary/10">
                          Combo
                        </Badge>
                      </div>
                      <ul className="mt-2 flex-1 space-y-1 text-sm text-muted-foreground">
                        {combo.components.map((component) => (
                          <li key={component.variant.id}>
                            {component.quantity} ×{" "}
                            {variantLabels.get(component.variant.id) ??
                              component.variant.sku}
                          </li>
                        ))}
                      </ul>
                      <div className="mt-4 flex items-center justify-between gap-3">
                        <span className="font-bold tabular-nums text-primary">
                          {formatVnd(combo.priceVnd)}
                        </span>
                        <Button
                          className="min-h-11"
                          disabled={disabled}
                          aria-label={`Thêm combo ${combo.name}`}
                          onClick={() =>
                            addItem({
                              type: "COMBO",
                              combo_id: combo.id,
                              quantity: 1,
                              price_version: combo.priceVersion,
                              productName: combo.name,
                              clientPriceVnd: combo.priceVnd,
                            })
                          }
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                          Thêm combo
                        </Button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
            {filteredProducts.length > 0 && (
              <section aria-labelledby="products-heading">
                <h2
                  id="products-heading"
                  className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Sản phẩm
                </h2>
                <div className="space-y-4">
                  {filteredProducts.map((product) => (
                    <article
                      key={product.id}
                      className="rounded-[20px] bg-muted/40 p-4"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"
                          aria-hidden="true"
                        >
                          <Package className="size-6" />
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-semibold text-foreground">
                            {product.name}
                          </h3>
                          {product.description && (
                            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                              {product.description}
                            </p>
                          )}
                        </div>
                      </div>
                      <ul className="mt-4 divide-y divide-border/40">
                        {product.variants.map((variant) => (
                          <li
                            key={variant.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="break-words text-sm font-medium text-foreground">
                                {variant.label}
                              </p>
                              <p className="mt-1 font-semibold tabular-nums text-primary">
                                {formatVnd(variant.priceVnd)}
                              </p>
                            </div>
                            <Button
                              className="min-h-11"
                              disabled={disabled || variant.stock <= 0}
                              aria-label={`Thêm ${variant.label}`}
                              onClick={() =>
                                addItem({
                                  type: "PRODUCT",
                                  variant_id: variant.id,
                                  quantity: 1,
                                  price_version: variant.priceVersion,
                                  productName: variant.label,
                                  clientPriceVnd: variant.priceVnd,
                                })
                              }
                            >
                              <Plus className="h-4 w-4" aria-hidden="true" />
                              {variant.stock <= 0 ? "Hết hàng" : "Thêm vào giỏ"}
                            </Button>
                          </li>
                        ))}
                      </ul>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
