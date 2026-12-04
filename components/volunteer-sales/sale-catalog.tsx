"use client";

import { useState } from "react";
import {
  Check,
  Gift,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import type {
  StorefrontCombo,
  StorefrontProduct,
} from "@/src/lib/hooks/useStorefrontCatalog";
import { formatVnd, type CartItem } from "@/src/lib/quick-order";
import shared from "./volunteer-sales.module.css";
import styles from "./sale-catalog.module.css";

interface SaleCatalogProps {
  products: StorefrontProduct[];
  combos: StorefrontCombo[];
  items: CartItem[];
  isLoading: boolean;
  isFetching: boolean;
  error: unknown;
  disabled: boolean;
  onRetry: () => void;
  onAdd: (item: CartItem) => void;
  onQuantity?: (item: CartItem, quantity: number) => void;
}

type CatalogOption = { item: CartItem; label: string; stock?: number };

function CatalogCard({
  name,
  imageUrl,
  description,
  options,
  items,
  disabled,
  onAdd,
  onQuantity,
}: {
  name: string;
  imageUrl?: string;
  description?: string;
  options: CatalogOption[];
  items: CartItem[];
  disabled: boolean;
  onAdd: (item: CartItem) => void;
  onQuantity?: (item: CartItem, quantity: number) => void;
}) {
  const [selectedId, setSelectedId] = useState("");
  const [failedImage, setFailedImage] = useState("");
  const visibleImageUrl =
    imageUrl && imageUrl !== failedImage ? imageUrl : undefined;
  const selected =
    options.find(
      (option) =>
        (option.item.variant_id ?? option.item.combo_id) === selectedId,
    ) ??
    options.find((option) => option.stock === undefined || option.stock > 0) ??
    options[0];
  if (!selected) return null;
  const entry = selected.item;
  const combo = entry.type === "COMBO";
  const quantity =
    items.find(
      (item) =>
        item.type === entry.type &&
        (combo
          ? item.combo_id === entry.combo_id
          : item.variant_id === entry.variant_id),
    )?.quantity ?? 0;
  const soldOut = selected.stock !== undefined && selected.stock <= 0;
  const atStockLimit = selected.stock !== undefined && quantity >= selected.stock;

  return (
    <article
      className={`${styles.product} ${quantity ? styles.productSelected : ""} ${soldOut ? styles.soldOut : ""}`}
    >
      <div
        className={styles.productMedia}
        role={visibleImageUrl ? undefined : "img"}
        aria-label={visibleImageUrl ? undefined : `Chưa có ảnh ${name}`}
      >
        {visibleImageUrl ? (
          <img
            src={visibleImageUrl}
            alt={name}
            loading="lazy"
            className={styles.productImage}
            onError={() => setFailedImage(visibleImageUrl)}
          />
        ) : (
          <>
            <span className={styles.placeholderIcon}>
              {combo ? (
                <Gift size={48} strokeWidth={1.25} aria-hidden="true" />
              ) : (
                <Package size={48} strokeWidth={1.25} aria-hidden="true" />
              )}
            </span>
            <span className={styles.placeholderLabel}>Chưa có ảnh</span>
          </>
        )}
      </div>
      <div className={styles.productInfo}>
        <span className={styles.productKind}>
          {combo ? "Combo" : "Sản phẩm gây quỹ"}
        </span>
        <h3 className={styles.productName}>{name}</h3>
        {description && <p className={styles.description}>{description}</p>}
        {options.length > 1 && (
          <div
            className={styles.variantChoices}
            role="group"
            aria-label={`Lựa chọn ${name}`}
          >
            {options.map((option) => (
              <button
                type="button"
                key={option.item.variant_id ?? option.item.combo_id}
                className={`${styles.variantChoice} ${option === selected ? styles.selectedVariant : ""}`}
                disabled={disabled}
                aria-label={`Chọn ${option.item.productName}`}
                aria-pressed={option === selected}
                onClick={() =>
                  setSelectedId(
                    option.item.variant_id ?? option.item.combo_id ?? "",
                  )
                }
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
        <strong className={styles.productPrice}>
          {formatVnd(entry.clientPriceVnd)}
        </strong>
        {quantity > 0 && onQuantity ? (
          <div
            className={styles.quantityControls}
            role="group"
            aria-label={`Điều chỉnh ${entry.productName} trong danh mục`}
          >
            <button
              type="button"
              disabled={disabled}
              aria-label={`Giảm số lượng trong danh mục ${entry.productName}`}
              onClick={() => onQuantity(entry, quantity - 1)}
            >
              <Minus size={18} aria-hidden="true" />
            </button>
            <output aria-label={`Đã chọn ${entry.productName}`}>{quantity}</output>
            <button
              type="button"
              disabled={disabled || atStockLimit}
              aria-label={`Tăng số lượng trong danh mục ${entry.productName}`}
              onClick={() => onQuantity(entry, quantity + 1)}
            >
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            className={styles.addButton}
            disabled={disabled || soldOut || atStockLimit}
            aria-label={`Thêm ${entry.productName}`}
            onClick={() => onAdd(entry)}
          >
            <Plus size={19} aria-hidden="true" />
            <span>
              {soldOut ? "Hết hàng" : atStockLimit ? "Đã chọn đủ" : "Thêm"}
            </span>
          </button>
        )}
        {quantity > 0 && !onQuantity && (
          <span className={styles.selectedCount}>
            <Check size={14} aria-hidden="true" />
            Đã chọn {quantity}
          </span>
        )}
      </div>
    </article>
  );
}

export function SaleCatalog({
  products,
  combos,
  items,
  isLoading,
  isFetching,
  error,
  disabled,
  onRetry,
  onAdd,
  onQuantity,
}: SaleCatalogProps) {
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<"ALL" | "PRODUCT" | "COMBO">("ALL");
  const keyword = search.trim().toLocaleLowerCase("vi-VN");
  const visibleProducts =
    kind === "COMBO"
      ? []
      : products
          .map((product) => ({
            ...product,
            variants: product.name.toLocaleLowerCase("vi-VN").includes(keyword)
              ? product.variants
              : product.variants.filter((variant) =>
                  variant.label.toLocaleLowerCase("vi-VN").includes(keyword),
                ),
          }))
          .filter((product) => product.variants.length > 0);
  const visibleCombos =
    kind === "PRODUCT"
      ? []
      : combos.filter((combo) =>
          combo.name.toLocaleLowerCase("vi-VN").includes(keyword),
        );
  const empty = visibleProducts.length === 0 && visibleCombos.length === 0;

  return (
    <section className={styles.catalog} aria-labelledby="sale-catalog-title">
      <div className={styles.catalogHeader}>
        <h2 id="sale-catalog-title">Chọn món gây quỹ</h2>
        <button
          type="button"
          className={styles.iconButton}
          aria-label="Cập nhật sản phẩm"
          disabled={disabled || isFetching}
          onClick={onRetry}
        >
          <RefreshCw
            size={18}
            className={isFetching ? shared.spinning : ""}
            aria-hidden="true"
          />
        </button>
      </div>
      <div className={styles.search}>
        <Search size={22} aria-hidden="true" />
        <input
          aria-label="Tìm sản phẩm hoặc combo"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault();
          }}
          placeholder="Tìm món hoặc combo"
          disabled={disabled}
        />
      </div>
      <div className={styles.filters} role="group" aria-label="Loại sản phẩm">
        {(
          [
            { value: "ALL", label: "Tất cả" },
            { value: "PRODUCT", label: "Sản phẩm", icon: Package },
            { value: "COMBO", label: "Combo", icon: Gift },
          ] as const
        ).map((filter) => (
          <button
            key={filter.value}
            type="button"
            className={`${styles.filterButton} ${kind === filter.value ? styles.activeFilter : ""}`}
            aria-pressed={kind === filter.value}
            disabled={disabled}
            onClick={() => setKind(filter.value)}
          >
            {"icon" in filter && <filter.icon size={20} aria-hidden="true" />}
            {filter.label}
          </button>
        ))}
      </div>
      {isLoading ? (
        <div className={shared.catalogState} role="status">
          <RefreshCw size={25} className={shared.spinning} aria-hidden="true" />
          <p>Đang chuẩn bị danh mục…</p>
        </div>
      ) : error ? (
        <div className={shared.catalogState} role="alert">
          <Package size={28} aria-hidden="true" />
          <p>Chưa tải được sản phẩm.</p>
          <button
            type="button"
            className={shared.textButton}
            disabled={isFetching}
            onClick={onRetry}
          >
            Thử lại
          </button>
        </div>
      ) : empty ? (
        <div className={shared.catalogState}>
          <Search size={25} aria-hidden="true" />
          <p>
            {keyword || kind !== "ALL"
              ? "Không tìm thấy sản phẩm phù hợp."
              : "Danh mục đang được cập nhật."}
          </p>
          {(keyword || kind !== "ALL") && (
            <button
              type="button"
              className={shared.textButton}
              onClick={() => {
                setSearch("");
                setKind("ALL");
              }}
            >
              Xóa tìm kiếm
            </button>
          )}
        </div>
      ) : (
        <div className={styles.productGrid}>
          {visibleProducts.map((product) => (
            <CatalogCard
              key={product.id}
              name={product.name}
              imageUrl={product.imageUrl}
              description={product.description}
              items={items}
              disabled={disabled}
              onAdd={onAdd}
              onQuantity={onQuantity}
              options={product.variants.map((variant) => ({
                label: variant.label.startsWith(`${product.name} – `)
                  ? variant.label.slice(product.name.length + 3)
                  : variant.label,
                stock: variant.stock,
                item: {
                  type: "PRODUCT",
                  variant_id: variant.id,
                  productName: variant.label,
                  quantity: 1,
                  clientPriceVnd: variant.priceVnd,
                  price_version: variant.priceVersion,
                },
              }))}
            />
          ))}
          {visibleCombos.map((combo) => (
            <CatalogCard
              key={combo.id}
              name={combo.name}
              items={items}
              disabled={disabled}
              onAdd={onAdd}
              onQuantity={onQuantity}
              options={[
                {
                  label: "Combo",
                  item: {
                    type: "COMBO",
                    combo_id: combo.id,
                    productName: combo.name,
                    quantity: 1,
                    clientPriceVnd: combo.priceVnd,
                    price_version: combo.priceVersion,
                  },
                },
              ]}
            />
          ))}
        </div>
      )}
    </section>
  );
}
