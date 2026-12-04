"use client";

import { useRef, useState } from "react";
import {
  Check,
  Gift,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Search,
  X,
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
  const adjusting = quantity > 0 && Boolean(onQuantity);
  const addLabel = soldOut ? "Hết hàng" : atStockLimit ? "Đã chọn đủ" : "Thêm";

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
          <img src={visibleImageUrl} alt={name} loading="lazy" className={styles.productImage} onError={() => setFailedImage(visibleImageUrl)} />
        ) : combo ? (
          <Gift size={26} strokeWidth={1.5} aria-hidden="true" />
        ) : (
          <Package size={26} strokeWidth={1.5} aria-hidden="true" />
        )}
      </div>
      <div className={styles.productInfo}>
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
                aria-label={`Chọn ${option.item.productName}${option.stock === 0 ? " · Hết hàng" : ""}`}
                aria-pressed={option === selected}
                onClick={() =>
                  setSelectedId(
                    option.item.variant_id ?? option.item.combo_id ?? "",
                  )
                }
              >
                {option.label}{option.stock === 0 && " · Hết hàng"}
              </button>
            ))}
          </div>
        )}
        <strong className={styles.productPrice}>
          {formatVnd(entry.clientPriceVnd)}
        </strong>
        <div
          className={adjusting ? styles.quantityControls : styles.productAction}
          role={adjusting ? "group" : undefined}
          aria-label={adjusting ? `Điều chỉnh ${entry.productName} trong danh mục` : undefined}
        >
          {adjusting && (
            <>
              <button
                type="button"
                disabled={disabled}
                aria-label={`Giảm số lượng trong danh mục ${entry.productName}`}
                onClick={() => onQuantity?.(entry, quantity - 1)}
              >
                <Minus size={18} aria-hidden="true" />
              </button>
              <output aria-label={`Đã chọn ${entry.productName}`}>{quantity}</output>
            </>
          )}
          <button
            type="button"
            className={adjusting ? undefined : styles.addButton}
            disabled={disabled || soldOut || atStockLimit}
            aria-label={`${adjusting ? "Tăng số lượng trong danh mục" : addLabel} ${entry.productName}`}
            onClick={() => adjusting ? onQuantity?.(entry, quantity + 1) : onAdd(entry)}
          >
            <Plus size={19} aria-hidden="true" />
            {!adjusting && <span>{addLabel}</span>}
          </button>
        </div>
        {soldOut && adjusting && <span className={styles.stockNote}>Hết hàng</span>}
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
  const searchInput = useRef<HTMLInputElement>(null);
  const hasFilters = products.length > 0 && combos.length > 0;
  const activeKind = hasFilters ? kind : "ALL";
  const query = search.trim();
  const keyword = query.toLocaleLowerCase("vi-VN");
  const visibleProducts =
    activeKind === "COMBO"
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
    activeKind === "PRODUCT"
      ? []
      : combos.filter((combo) =>
          combo.name.toLocaleLowerCase("vi-VN").includes(keyword),
        );
  const empty = visibleProducts.length === 0 && visibleCombos.length === 0;
  const hasItems = products.length > 0 || combos.length > 0;

  function clearSearch() {
    setSearch("");
    searchInput.current?.focus();
  }

  return (
    <section className={styles.catalog} aria-labelledby="sale-catalog-title">
      <h2 className={styles.catalogHeading} id="sale-catalog-title" tabIndex={-1}>Chọn món gây quỹ</h2>
      <label className={shared.label} htmlFor="sale-menu-search">Tìm món hoặc combo</label>
      <div className={styles.searchRow}>
        <div className={styles.search}>
          <Search size={19} aria-hidden="true" />
          <input
            id="sale-menu-search"
            name="menu_search"
            ref={searchInput}
            type="search"
            autoComplete="off"
            enterKeyHint="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault();
            }}
            placeholder="Ví dụ: trà đào"
          />
          {search && (
            <button type="button" className={styles.clearSearch} aria-label="Xóa từ khóa" onClick={clearSearch}>
              <X size={19} aria-hidden="true" />
            </button>
          )}
        </div>
        <button
          type="button"
          className={styles.iconButton}
          aria-label="Cập nhật sản phẩm"
          aria-busy={isFetching}
          disabled={disabled || isFetching}
          onClick={onRetry}
        >
          <RefreshCw size={18} className={isFetching ? shared.spinning : ""} aria-hidden="true" />
        </button>
      </div>
      {hasFilters && !isLoading && !error && <div className={styles.filters} role="group" aria-label="Loại món">
        {(
          [
            { value: "ALL", label: "Tất cả" },
            { value: "PRODUCT", label: "Sản phẩm" },
            { value: "COMBO", label: "Combo" },
          ] as const
        ).map((filter) => (
          <button
            key={filter.value}
            type="button"
            className={`${styles.filterButton} ${activeKind === filter.value ? styles.activeFilter : ""}`}
            aria-pressed={activeKind === filter.value}
            onClick={() => setKind(filter.value)}
          >
            {filter.label}
          </button>
        ))}
      </div>}
      {isLoading ? (
        <div className={shared.catalogState} role="status">
          <div className={styles.skeletonGrid} aria-hidden="true">
            {[0, 1, 2, 3].map((item) => <div key={item} className={styles.skeleton} />)}
          </div>
          <p>Đang chuẩn bị danh mục…</p>
        </div>
      ) : error ? (
        <div className={shared.catalogState} role="alert">
          <p>Chưa tải được danh mục.</p>
          <button
            type="button"
            className={shared.textButton}
            disabled={isFetching}
            onClick={onRetry}
          >
            Thử lại
          </button>
        </div>
      ) : !hasItems ? (
        <div className={shared.catalogState} role="status">Chiến dịch chưa có món nào.</div>
      ) : empty ? (
        <div className={shared.catalogState}>
          <p role="status">
            {query ? `Không có món nào khớp ‘${query}’` : "Không có món nào trong bộ lọc này."}
          </p>
          <button type="button" className={shared.textButton} onClick={() => {
            clearSearch();
            setKind("ALL");
          }}>Hiện tất cả món</button>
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
              imageUrl={combo.imageUrl}
              items={items}
              disabled={disabled}
              onAdd={onAdd}
              onQuantity={onQuantity}
              options={[
                {
                  label: "Combo",
                  stock: combo.stock,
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
