"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Plus,
  Search,
  Package,
  Pencil,
  Trash2,
  RefreshCw,
  MoreHorizontal,
  LockKeyhole,
  Loader2,
  Heart,
  Layers3,
} from "lucide-react";
import { isAxiosError } from "axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { toast } from "@/components/ui/use-toast";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  getProductPresentation,
  formatProductPrice,
  formatProductStock,
} from "./admin-product-presentation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import {
  useAdminProductsList,
  useAdminProductCreate,
  useAdminProductUpdate,
  useAdminProductDelete,
  type AdminProduct,
} from "@/lib/hooks/useAdminProducts";
import { productPayload } from "@/src/lib/utils/admin-ux";

function errorMessage(error: unknown) {
  if (isAxiosError<{ message?: string }>(error) && error.response?.data.message)
    return error.response.data.message;
  return "Không thể lưu thay đổi. Vui lòng kiểm tra kết nối và thử lại.";
}

export function AdminProducts() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState<AdminProduct | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [donation, setDonation] = useState(false);
  const [error, setError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [notice, setNotice] = useState("");
  const editorTrigger = useRef<HTMLElement | null>(null);
  const deleteTrigger = useRef<HTMLElement | null>(null);
  const query = useAdminProductsList({
    page,
    limit: 10,
    q: search.trim() || undefined,
  });
  const create = useAdminProductCreate();
  const update = useAdminProductUpdate();
  const remove = useAdminProductDelete();
  const saving = create.isPending || update.isPending;
  const totalPages = Math.max(
    1,
    Math.ceil((query.pagination?.total ?? 0) / (query.pagination?.limit ?? 10)),
  );
  useEffect(() => {
    if (query.pagination && !query.isFetching && page > totalPages) setPage(totalPages);
  }, [query.pagination, query.isFetching, page, totalPages]);

  function openEditor(product: AdminProduct | null, source?: HTMLElement | null) {
    editorTrigger.current =
      source ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setEditing(product);
    setName(product?.name ?? "");
    setDescription(product?.description ?? "");
    setDonation(product?.is_donation_item ?? false);
    setError("");
    setOpen(true);
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || saving) return;
    setError("");
    setNotice("");
    try {
      const data = productPayload(name, description, donation);
      if (editing) await update.updateProduct({ id: editing.id, data });
      else await create.createProduct({ data });
      setOpen(false);
      setNotice(
        editing
          ? "Đã lưu thông tin sản phẩm."
          : "Đã tạo sản phẩm. Sản phẩm cần có biến thể và giá trước khi nhận đơn.",
      );
      toast({ variant: "success", title: editing ? "Đã cập nhật sản phẩm" : "Đã tạo sản phẩm" });
      await query.refetch();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }
  async function deleteProduct() {
    if (!deleting || remove.isPending) return;
    setDeleteError("");
    setNotice("");
    try {
      await remove.deleteProduct({ id: deleting.id });
      setDeleting(null);
      setNotice("Đã xóa sản phẩm.");
      toast({ variant: "success", title: "Đã xóa sản phẩm" });
      await query.refetch();
    } catch (cause) {
      setDeleteError(errorMessage(cause));
    }
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Sản phẩm"
        description="Quản lý danh mục gây quỹ, theo dõi giá và tồn kho của từng biến thể."
        actions={
          <Button onClick={() => openEditor(null)}>
            <Plus aria-hidden="true" />
            Thêm sản phẩm
          </Button>
        }
      />
      {notice && (
        <p role="status" className="rounded-2xl bg-emerald-50 px-5 py-4 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      <div className="surface flex flex-wrap items-center gap-3 p-4 sm:p-5">
        <div className="relative min-w-[180px] flex-1 sm:max-w-xl">
          <label htmlFor="product-search" className="sr-only">
            Tìm sản phẩm
          </label>
          <Search
            aria-hidden="true"
            className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="product-search"
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Tìm theo tên, mô tả hoặc mã SKU"
            className="pl-10"
          />
        </div>
        <Button variant="outline" onClick={() => query.refetch()} disabled={query.isFetching}>
          <RefreshCw aria-hidden="true" className={query.isFetching ? "animate-spin" : ""} />
          Làm mới
        </Button>
        {query.pagination && (
          <p className="ml-auto text-sm text-muted-foreground tabular-nums">
            {query.pagination.total.toLocaleString("vi-VN")} sản phẩm
          </p>
        )}
      </div>
      {query.isFetching && !query.isLoading && (
        <p role="status" className="text-sm text-muted-foreground">
          Đang cập nhật danh mục…
        </p>
      )}

      {query.isError ? (
        <div role="alert" className="surface space-y-4 p-10 text-center">
          <Package className="mx-auto size-10 text-muted-foreground" aria-hidden="true" />
          <p className="font-semibold">Không thể tải danh sách sản phẩm.</p>
          <p className="text-sm text-muted-foreground">Kiểm tra kết nối rồi thử lại.</p>
          <Button variant="outline" onClick={() => query.refetch()}>
            Thử lại
          </Button>
        </div>
      ) : query.isLoading ? (
        <div role="status" className="surface p-12 text-center">
          <Loader2 aria-hidden="true" className="mx-auto mb-3 size-7 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Đang tải sản phẩm…</p>
        </div>
      ) : query.products.length === 0 ? (
        <div className="surface space-y-4 px-6 py-14 text-center">
          <Package aria-hidden="true" className="mx-auto size-12 text-primary/60" />
          <h2 className="text-lg font-semibold">
            {search ? "Chưa tìm thấy sản phẩm" : "Danh mục đang trống"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {search
              ? "Thử từ khóa khác hoặc xóa tìm kiếm để xem danh mục."
              : "Thêm sản phẩm đầu tiên để bắt đầu xây dựng danh mục."}
          </p>
          {search ? (
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setPage(1);
              }}
            >
              Xóa tìm kiếm
            </Button>
          ) : (
            <Button onClick={() => openEditor(null)}>
              <Plus aria-hidden="true" />
              Thêm sản phẩm đầu tiên
            </Button>
          )}
        </div>
      ) : (
        <ul
          aria-label="Danh mục sản phẩm"
          aria-busy={query.isFetching}
          className="grid min-w-0 gap-3 md:grid-cols-2 lg:grid-cols-1"
        >
          {query.products.map((product) => (
            <li key={product.id} className="min-w-0">
              <ProductCard
                product={product}
                disabled={saving || remove.isPending}
                onEdit={openEditor}
                onDelete={(product, source) => {
                  deleteTrigger.current =
                    source ??
                    (document.activeElement instanceof HTMLElement ? document.activeElement : null);
                  setDeleting(product);
                  setDeleteError("");
                }}
              />
            </li>
          ))}
        </ul>
      )}

      {query.pagination && (
        <nav
          aria-label="Phân trang sản phẩm"
          className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground"
        >
          <p>
            Trang {page}/{totalPages} · {query.pagination.total} sản phẩm
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setPage(page - 1)}
              disabled={page <= 1 || query.isFetching}
            >
              Trước
            </Button>
            <Button
              variant="outline"
              onClick={() => setPage(page + 1)}
              disabled={page >= totalPages || query.isFetching}
            >
              Sau
            </Button>
          </div>
        </nav>
      )}

      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!saving) setOpen(value);
        }}
      >
        <DialogContent
          showCloseButton={!saving}
          className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (editorTrigger.current?.isConnected) editorTrigger.current.focus();
            else document.getElementById("product-search")?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>{editing ? "Chỉnh sửa sản phẩm" : "Thêm sản phẩm"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Cập nhật thông tin hiển thị và đối chiếu các biến thể hiện có."
                : "Bắt đầu bằng tên, mô tả và loại sản phẩm."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={save} className="space-y-6">
            <section aria-labelledby="product-general-title" className="space-y-4">
              <h3 id="product-general-title" className="text-base font-semibold">
                Thông tin sản phẩm
              </h3>
              <div className="space-y-2">
                <label htmlFor="product-name" className="text-sm font-medium">
                  Tên sản phẩm <span className="text-destructive">*</span>
                </label>
                <Input
                  id="product-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  autoFocus
                  maxLength={160}
                  aria-describedby="product-name-hint"
                />
                <p id="product-name-hint" className="text-xs text-muted-foreground">
                  Tối đa 160 ký tự.
                </p>
              </div>
              <div className="space-y-2">
                <label htmlFor="product-description" className="text-sm font-medium">
                  Mô tả
                </label>
                <Textarea
                  id="product-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={3}
                  placeholder="Giới thiệu ngắn về sản phẩm"
                />
              </div>
              <div className="surface-inset flex items-start gap-3 p-4">
                <input
                  id="product-donation"
                  type="checkbox"
                  checked={donation}
                  onChange={(event) => setDonation(event.target.checked)}
                  className="mt-0.5 size-5 accent-primary"
                  aria-describedby="product-donation-hint"
                />
                <div className="min-w-0">
                  <label
                    htmlFor="product-donation"
                    className="inline-flex min-h-7 cursor-pointer items-center text-sm font-semibold"
                  >
                    Sản phẩm quyên góp
                  </label>
                  <p
                    id="product-donation-hint"
                    className="mt-1 text-xs leading-5 text-muted-foreground"
                  >
                    Đánh dấu sản phẩm thuộc nhóm quyên góp trong danh mục.
                  </p>
                </div>
              </div>
            </section>
            <section
              aria-labelledby="product-variants-title"
              className="space-y-3 border-t border-border/70 pt-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id="product-variants-title" className="text-base font-semibold">
                  Giá & tồn kho
                </h3>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                  <LockKeyhole aria-hidden="true" className="size-3.5" />
                  Chỉ xem
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                Giá và tồn kho theo từng biến thể được hiển thị để đối chiếu.
              </p>
              {editing?.variants.length ? (
                <ul aria-label="Biến thể sản phẩm" className="divide-y divide-border/60">
                  {editing.variants.map((variant) => (
                    <li
                      key={variant.id}
                      className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="break-all font-mono text-sm font-semibold">{variant.sku}</p>
                        <p className="mt-1 break-words text-xs text-muted-foreground">
                          {[
                            typeof variant.option1 === "string" ? variant.option1 : "",
                            typeof variant.option2 === "string" ? variant.option2 : "",
                          ]
                            .filter(Boolean)
                            .join(" · ") || "Biến thể mặc định"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-primary tabular-nums">
                          {formatProductPrice(variant.price_vnd)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Tồn kho: {formatProductStock(variant.stock)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="surface-inset flex items-start gap-3 p-4 text-sm">
                  <Package
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                  />
                  <p className="leading-6 text-muted-foreground">
                    {editing
                      ? "Sản phẩm chưa có biến thể để bán. Cần có biến thể và giá trước khi nhận đơn."
                      : "Sản phẩm mới chưa có biến thể. Sau khi tạo, cần bổ sung biến thể và giá trước khi nhận đơn."}
                  </p>
                </div>
              )}
            </section>
            {error && (
              <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-800">
                {error}
              </p>
            )}
            <DialogFooter className="sticky -bottom-1 bg-card pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={saving}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={saving || !name.trim()}>
                {saving ? (
                  <>
                    <Loader2 aria-hidden="true" className="animate-spin" />
                    Đang lưu…
                  </>
                ) : (
                  "Lưu sản phẩm"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(value) => {
          if (!value && !remove.isPending) setDeleting(null);
        }}
      >
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (deleteTrigger.current?.isConnected) deleteTrigger.current.focus();
            else document.getElementById("product-search")?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa sản phẩm?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn sẽ xóa “{deleting?.name}” cùng các biến thể của sản phẩm. Hành động này không thể
              hoàn tác.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && (
            <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-800">
              {deleteError}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>Giữ lại</AlertDialogCancel>
            <Button variant="destructive" onClick={deleteProduct} disabled={remove.isPending}>
              {remove.isPending ? "Đang xóa…" : "Xóa sản phẩm"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ProductCard({
  product,
  disabled,
  onEdit,
  onDelete,
}: {
  product: AdminProduct;
  disabled: boolean;
  onEdit: (product: AdminProduct | null, source?: HTMLElement | null) => void;
  onDelete: (product: AdminProduct, source?: HTMLElement | null) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const openingDialog = useRef(false);
  const presentation = getProductPresentation(product);
  const imageUrl =
    "image_url" in product && typeof product.image_url === "string" && product.image_url.trim()
      ? product.image_url
      : null;
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const skus = product.variants
    .map((variant) => variant.sku)
    .filter(Boolean)
    .join(", ");
  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          ref={trigger}
          variant="ghost"
          size="icon"
          aria-label={`Thao tác với ${product.name}`}
          disabled={disabled}
        >
          <MoreHorizontal aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="rounded-2xl border-0 p-2 shadow-[var(--shadow-surface)]"
        onCloseAutoFocus={(event) => {
          if (openingDialog.current) {
            event.preventDefault();
            openingDialog.current = false;
          }
        }}
      >
        <DropdownMenuItem
          className="min-h-11 rounded-xl px-3"
          onSelect={() => {
            openingDialog.current = true;
            onEdit(product, trigger.current);
          }}
        >
          <Pencil aria-hidden="true" />
          Chỉnh sửa sản phẩm
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          className="min-h-11 rounded-xl px-3"
          onSelect={() => {
            openingDialog.current = true;
            onDelete(product, trigger.current);
          }}
        >
          <Trash2 aria-hidden="true" />
          Xóa sản phẩm
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
  return (
    <article
      aria-label={product.name}
      className="surface relative flex h-full min-w-0 flex-col p-4 sm:p-5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(9rem,22%)_44px] lg:items-center lg:gap-4 lg:p-3"
    >
      <div className="absolute right-2 top-2 lg:static lg:col-start-3 lg:row-start-1">{menu}</div>
      <div className="grid min-w-0 flex-1 grid-cols-[76px_minmax(0,1fr)] items-start gap-3 sm:grid-cols-[84px_minmax(0,1fr)] lg:col-start-1 lg:row-start-1 lg:grid-cols-[56px_minmax(0,1fr)] lg:items-center">
          <div className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg bg-secondary text-center text-primary">
          {imageUrl && failedImage !== imageUrl ? (
            <img
              src={imageUrl}
              alt={product.name}
              width={84}
              height={84}
              loading="lazy"
              className="size-full rounded-2xl object-cover"
              onError={() => setFailedImage(imageUrl)}
            />
          ) : (
            <>
              <Package aria-hidden="true" className="size-7" />
              <span className="text-[10px] font-medium text-secondary-foreground">
                {imageUrl ? "Ảnh chưa sẵn sàng" : "Chưa có ảnh"}
              </span>
            </>
          )}
        </div>
        <div className="min-w-0 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(7rem,36%)] lg:items-center lg:gap-x-3">
          <h2 className="lg:col-start-1 lg:row-start-1">
            <Button
              variant="link"
              className="h-auto min-h-11 w-full min-w-0 items-center justify-start whitespace-normal p-0 pr-7 text-left text-base font-semibold leading-6 text-foreground hover:text-primary hover:no-underline lg:pr-0"
              aria-label={`Xem chi tiết ${product.name}`}
              title={product.name}
              disabled={disabled}
              onClick={(event) => onEdit(product, event.currentTarget)}
            >
              <span className="line-clamp-2 break-words">{product.name}</span>
            </Button>
          </h2>
          <p className="mt-1 line-clamp-2 text-sm leading-5 text-muted-foreground lg:col-start-1 lg:row-start-2 lg:mt-0">
            {product.description || "Chưa có mô tả sản phẩm."}
          </p>
          <p className="mt-3 break-words text-xl font-semibold tracking-tight text-primary tabular-nums lg:col-start-2 lg:row-start-1 lg:mt-0 lg:text-base">
            {presentation.priceLabel}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2 lg:col-start-2 lg:row-start-2 lg:mt-0">
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Layers3 aria-hidden="true" className="size-3.5" />
              {presentation.variantCount} biến thể
            </span>
            <StatusBadge
              status={presentation.stockStatus}
              kind="stock"
              label={presentation.stockStatus ? undefined : "Chưa rõ tồn kho"}
            />
          </div>
          {product.is_donation_item && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800">
              <Heart aria-hidden="true" className="size-3.5" />
              Sản phẩm quyên góp
            </p>
          )}
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 border-t pt-3 text-xs text-muted-foreground lg:col-start-2 lg:row-start-1 lg:mt-0 lg:flex-col lg:items-start lg:gap-1 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
        <p className="min-w-0 truncate" title={skus || undefined}>
          SKU: {skus || "Chưa có SKU"}
        </p>
        <p className="shrink-0">
          Tồn:{" "}
          <strong className="font-semibold text-foreground tabular-nums">
            {formatProductStock(presentation.totalStock)}
          </strong>
        </p>
      </div>
    </article>
  );
}
export default AdminProducts;
