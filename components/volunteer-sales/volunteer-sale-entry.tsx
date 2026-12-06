"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Banknote,
  Eye,
  EyeOff,
  LoaderCircle,
  QrCode,
  Truck,
  UserRound,
  Zap,
} from "lucide-react";
import { CampaignLogo } from "@/components/ui/campaign-logo";
import { CAMPAIGN_NAME, FUNDRAISER_NAME } from "@/src/lib/campaign-brand";
import { useStorefrontCatalog } from "@/src/lib/hooks/useStorefrontCatalog";
import {
  formatVnd,
  getCartTotal,
  mergeCartItem,
  type CartItem,
} from "@/src/lib/quick-order";
import {
  savePublicSaleReceipt,
  submitPublicSale,
} from "@/src/lib/public-sales";
import {
  clearVolunteerSaleDraft,
  createVolunteerSaleDraft,
  loadVolunteerSaleDraft,
  saveVolunteerSaleDraft,
  type VolunteerSaleDraft,
} from "@/src/lib/volunteer-sale-draft";
import { SaleCatalog } from "./sale-catalog";
import { SaleCart } from "./sale-cart";
import styles from "./volunteer-sales.module.css";
import entryStyles from "./volunteer-sale-entry.module.css";

type CheckoutError = {
  response?: {
    status?: number;
    data?: { error_code?: string; message?: string | string[] };
  };
};

export function VolunteerSaleEntry() {
  const router = useRouter();
  const catalog = useStorefrontCatalog();
  const [draft, setDraft] = useState<VolunteerSaleDraft | null>(null);
  const [sellerCode, setSellerCode] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [submitPhase, setSubmitPhase] = useState<
    "idle" | "creating" | "opening"
  >("idle");
  const pending = submitPhase !== "idle";
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    phone?: string;
    code?: string;
  }>({});
  const [refreshPrices, setRefreshPrices] = useState(false);
  const [needsPriceRefresh, setNeedsPriceRefresh] = useState(false);
  const submitting = useRef(false);
  const customerInput = useRef<HTMLInputElement>(null);
  const phoneInput = useRef<HTMLInputElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const page = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = loadVolunteerSaleDraft() ?? createVolunteerSaleDraft();
    setDraft(saved);
    setReviewing(saved.attempted);
  }, []);
  useEffect(() => {
    if (draft) saveVolunteerSaleDraft(draft);
  }, [draft]);
  useEffect(() => {
    if (reviewing) reviewHeading.current?.focus();
  }, [reviewing]);
  useEffect(() => {
    if (!pending && error) codeInput.current?.focus();
  }, [pending, error]);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const updateInset = () => {
      const keyboardHeight = Math.max(
        0,
        window.innerHeight - viewport.height - viewport.offsetTop,
      );
      const editing =
        document.activeElement instanceof HTMLInputElement &&
        page.current?.contains(document.activeElement);
      page.current?.toggleAttribute(
        "data-keyboard-open",
        keyboardHeight > 120 && Math.abs(viewport.scale - 1) < 0.05 && Boolean(editing),
      );
    };
    updateInset();
    viewport.addEventListener("resize", updateInset);
    viewport.addEventListener("scroll", updateInset);
    document.addEventListener("focusin", updateInset);
    document.addEventListener("focusout", updateInset);
    return () => {
      viewport.removeEventListener("resize", updateInset);
      viewport.removeEventListener("scroll", updateInset);
      document.removeEventListener("focusin", updateInset);
      document.removeEventListener("focusout", updateInset);
    };
  }, []);
  useEffect(() => {
    if (!refreshPrices || catalog.isFetching) return;
    const current = new Map<string, { price: number; version: number }>([
      ...catalog.products.flatMap((product) =>
        product.variants.map(
          (variant) =>
            [
              variant.id,
              { price: variant.priceVnd, version: variant.priceVersion },
            ] as const,
        ),
      ),
      ...catalog.combos.map(
        (combo) =>
          [
            combo.id,
            { price: combo.priceVnd, version: combo.priceVersion },
          ] as const,
      ),
    ]);
    setDraft(
      (previous) =>
        previous && {
          ...previous,
          items: previous.items.map((item) => {
            const latest = current.get(item.combo_id ?? item.variant_id ?? "");
            return latest
              ? {
                  ...item,
                  clientPriceVnd: latest.price,
                  price_version: latest.version,
                }
              : item;
          }),
        },
    );
    setRefreshPrices(false);
    setNeedsPriceRefresh(false);
  }, [refreshPrices, catalog.isFetching, catalog.products, catalog.combos]);

  async function refreshCatalog(forPriceChange = needsPriceRefresh) {
    try {
      const results = await catalog.refetch();
      if (results.some((result) => result.error))
        throw new Error("Catalog unavailable");
      if (forPriceChange) setRefreshPrices(true);
    } catch {
      if (forPriceChange)
        setError(
          "Chưa cập nhật được giá mới. Cập nhật giá thành công trước khi xác nhận lại đơn.",
        );
    }
  }

  const locked = pending || draft?.attempted === true;
  const updateItems = (items: CartItem[]) => {
    if (locked) return;
    setDraft((previous) => previous && { ...previous, items });
  };
  const updateQuantity = (index: number, quantity: number) => {
    if (!draft || index < 0) return;
    updateItems(
      quantity <= 0
        ? draft.items.filter((_, current) => current !== index)
        : draft.items.map((item, current) =>
            current === index ? { ...item, quantity } : item,
          ),
    );
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !draft ||
      submitting.current ||
      pending ||
      draft.items.length === 0 ||
      needsPriceRefresh ||
      refreshPrices
    )
      return;
    const rawPhone = draft.customerPhone.trim();
    const phone = rawPhone.replace(/[\s().-]/g, "");
    const validation = {
      name: !draft.customerName.trim()
        ? "Nhập tên khách hàng."
        : draft.customerName.trim().length > 60
          ? "Tên khách hàng tối đa 60 ký tự."
          : undefined,
      phone: rawPhone && !/^\+?\d{8,15}$/.test(phone)
        ? "Số điện thoại không hợp lệ."
        : undefined,
      code: !/^[A-Z0-9]{5}$/.test(sellerCode)
        ? "Nhập mã TNV gồm 5 ký tự chữ hoặc số."
        : undefined,
    };
    setFieldErrors(validation);
    const invalidContact = validation.name ? customerInput : validation.phone ? phoneInput : null;
    if (invalidContact || validation.code) {
      setReviewing(!invalidContact);
      requestAnimationFrame(() => (invalidContact ?? codeInput).current?.focus());
      return;
    }

    submitting.current = true;
    setSubmitPhase("creating");
    setError(null);
    const attempt = { ...draft, attempted: true };
    setDraft(attempt);
    saveVolunteerSaleDraft(attempt);
    const code = sellerCode;
    setSellerCode("");
    setShowCode(false);
    try {
      const result = await submitPublicSale({
        customer_name: draft.customerName.trim(),
        ...(phone && { customer_phone: phone }),
        payment_method: draft.paymentMethod,
        seller_code: code,
        idem_key: draft.idemKey,
        items: draft.items.map((item) => ({
          variant_id: item.variant_id,
          combo_id: item.combo_id,
          quantity: item.quantity,
          price_version: item.price_version,
          client_price_vnd: item.clientPriceVnd,
        })),
      });
      savePublicSaleReceipt(result);
      clearVolunteerSaleDraft();
      setSubmitPhase("opening");
      router.push(`/orders/${encodeURIComponent(result.order.code)}/success`);
    } catch (caught) {
      const response = (caught as CheckoutError)?.response;
      const payload = response?.data;
      const definitive =
        typeof response?.status === "number" &&
        response.status >= 400 &&
        response.status < 500 &&
        response.status !== 408;
      if (definitive) {
        const preservesUncertainty =
          draft.attempted &&
          !["PRICE_CHANGED", "OUT_OF_STOCK"].includes(
            payload?.error_code ?? "",
          );
        if (!preservesUncertainty)
          setDraft((previous) => previous && { ...previous, attempted: false });
        if (payload?.error_code === "PRICE_CHANGED") {
          setError(
            "Giá sản phẩm vừa thay đổi. Kiểm tra tổng tiền mới rồi nhập lại mã TNV để xác nhận.",
          );
          setNeedsPriceRefresh(true);
          await refreshCatalog(true);
        } else if (payload?.error_code === "OUT_OF_STOCK") {
          setError(
            "Một số sản phẩm không còn đủ số lượng. Cập nhật giỏ hàng rồi thử lại.",
          );
          void catalog.refetch();
        } else if (response.status === 429) {
          setError("Bạn thao tác hơi nhanh. Vui lòng đợi một lát rồi thử lại.");
        } else if (
          payload?.error_code === "SALE_CODE_INVALID" ||
          response.status === 403
        ) {
          setError(
            "Mã TNV chưa hợp lệ hoặc đã ngừng hoạt động. Kiểm tra mã và nhập lại nhé.",
          );
        } else {
          setError(
            typeof payload?.message === "string"
              ? payload.message
              : "Chưa tạo được đơn. Kiểm tra thông tin rồi thử lại.",
          );
        }
      } else {
        setError(
          "Chưa nhận được kết quả tạo đơn. Giỏ hàng được giữ nguyên để tránh tạo trùng. Nhập lại mã TNV đã dùng và thử lại đơn này.",
        );
      }
    } finally {
      submitting.current = false;
      setSubmitPhase((phase) => (phase === "opening" ? phase : "idle"));
    }
  }

  const total = getCartTotal(draft?.items ?? []);
  const itemCount = draft?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;

  return (
    <div className={`${styles.page} ${styles.entry}`} ref={page} data-reviewing={reviewing}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand} aria-label={`${FUNDRAISER_NAME} — Trang tạo đơn`}>
          <CampaignLogo className="size-10 sm:size-12" />
          <span>
            <strong>{FUNDRAISER_NAME}</strong>
            <small>{CAMPAIGN_NAME} · XTN 2027</small>
          </span>
        </Link>
        <div className={styles.headerActions}>
          <span className={styles.quickBadge}><Zap size={18} aria-hidden="true" /> Ghi đơn nhanh</span>
          <Link href="/login" className={styles.loginLink} aria-label="Đăng nhập quản lý">
            <UserRound size={20} aria-hidden="true" />
          </Link>
        </div>
      </header>
      <main className={styles.main}>
        {!draft ? (
          <div className={styles.catalogState} role="status">Đang mở đơn hàng…</div>
        ) : (
          <form noValidate autoComplete="off" onSubmit={(event) => void handleSubmit(event)} className={styles.layout}>
            <div className={styles.intro}>
              <div className={styles.pageHeading}>
                <h1>Tạo đơn gây quỹ</h1>
                <p>Chọn món, nhập thông tin và gửi mã QR cho khách.</p>
              </div>
              <div className={styles.campaignArt} aria-hidden="true">
                <img src="/campaign/fields.webp" width={840} height={560} alt="" />
              </div>
              <ol className={styles.steps} aria-label="Các bước ghi đơn">
                <li aria-current={draft.items.length === 0 ? "step" : undefined}><span>1</span> Chọn món</li>
                <li aria-current={draft.items.length > 0 ? "step" : undefined}><span>2</span> Xác nhận</li>
                <li><span>3</span> Gửi QR</li>
              </ol>
            </div>
            <section className={styles.customerPanel} aria-labelledby="sale-customer-title">
              <h2 id="sale-customer-title">Đơn của khách</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <label className={styles.label} htmlFor="sale-customer-name">
                    Tên khách hàng <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="sale-customer-name"
                    ref={customerInput}
                    className={styles.input}
                    name="customer_name"
                    type="text"
                    autoComplete="name"
                    enterKeyHint="next"
                    placeholder="Ví dụ: Nguyễn Văn An"
                    maxLength={60}
                    aria-required="true"
                    value={draft.customerName}
                    disabled={locked}
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={fieldErrors.name ? "sale-name-error" : undefined}
                    onChange={(event) => {
                      setDraft({ ...draft, customerName: event.target.value });
                      setFieldErrors((previous) => ({ ...previous, name: undefined }));
                    }}
                  />
                  {fieldErrors.name && <p className={styles.fieldError} id="sale-name-error">{fieldErrors.name}</p>}
                </div>
                <div className="min-w-0">
                  <label className={styles.label} htmlFor="sale-customer-phone">
                    Số điện thoại khách <small className="font-normal text-muted-foreground">(tùy chọn)</small>
                  </label>
                  <input
                    id="sale-customer-phone"
                    ref={phoneInput}
                    className={styles.input}
                    name="customer_phone"
                    type="tel"
                    autoComplete="tel"
                    enterKeyHint="next"
                    placeholder="Ví dụ: 090 123 4567"
                    maxLength={30}
                    value={draft.customerPhone}
                    disabled={locked}
                    aria-invalid={Boolean(fieldErrors.phone)}
                    aria-describedby={fieldErrors.phone ? "sale-phone-error" : undefined}
                    onChange={(event) => {
                      setDraft({ ...draft, customerPhone: event.target.value });
                      setFieldErrors((previous) => ({ ...previous, phone: undefined }));
                    }}
                  />
                  {fieldErrors.phone && <p className={styles.fieldError} id="sale-phone-error">{fieldErrors.phone}</p>}
                </div>
              </div>
            </section>
            <div className={styles.catalogColumn}>
              <SaleCatalog
                {...catalog}
                disabled={locked}
                items={draft.items}
                onAdd={(item) => updateItems(mergeCartItem(draft.items, item))}
                onQuantity={(item, quantity) => updateQuantity(
                  draft.items.findIndex((candidate) =>
                    candidate.type === item.type &&
                    (item.type === "COMBO"
                      ? candidate.combo_id === item.combo_id
                      : candidate.variant_id === item.variant_id),
                  ),
                  quantity,
                )}
                onRetry={() => void refreshCatalog()}
              />
            </div>
            <aside id="sale-order-details" className={styles.orderColumn} aria-labelledby="sale-review-title">
              <div className={styles.orderPanel}>
                <div className={styles.reviewHeading}>
                  <button type="button" className={`${styles.textButton} ${styles.backToCatalog}`} disabled={pending} onClick={() => {
                    setReviewing(false);
                    requestAnimationFrame(() => document.getElementById("sale-catalog-title")?.focus());
                  }}>← Chọn thêm món / sửa thông tin</button>
                  <h2 id="sale-review-title" ref={reviewHeading} tabIndex={-1}>Kiểm tra đơn</h2>
                  {draft.customerName.trim() && <p>Khách hàng: <strong>{draft.customerName}</strong></p>}
                  {draft.customerPhone.trim() && <p>Số điện thoại: <strong>{draft.customerPhone.trim()}</strong></p>}
                </div>
                <SaleCart items={draft.items} products={catalog.products} combos={catalog.combos} disabled={locked} onQuantity={updateQuantity} />
                <section className={styles.confirmation} aria-labelledby="sale-confirm-title">
                  <h2 id="sale-confirm-title" className="sr-only">Thông tin xác nhận đơn</h2>
                  <div className={styles.fulfillmentInfo}>
                    <span className={styles.fulfillmentItem}><Truck size={19} aria-hidden="true" /> Giao cho khách</span>
                  </div>
                  <fieldset className={entryStyles.paymentMethods} disabled={locked}>
                    <legend>Phương thức thanh toán</legend>
                    <div className={entryStyles.paymentOptions}>
                      <label className={entryStyles.paymentOption}>
                        <input type="radio" name="payment_method" value="VIETQR" checked={draft.paymentMethod === "VIETQR"} onChange={() => setDraft({ ...draft, paymentMethod: "VIETQR" })} />
                        <QrCode size={20} aria-hidden="true" />
                        <span>Chuyển khoản</span>
                      </label>
                      <label className={entryStyles.paymentOption}>
                        <input type="radio" name="payment_method" value="CASH" checked={draft.paymentMethod === "CASH"} onChange={() => setDraft({ ...draft, paymentMethod: "CASH" })} />
                        <Banknote size={20} aria-hidden="true" />
                        <span>Thanh toán khi nhận hàng</span>
                      </label>
                    </div>
                    <p>Cả hai phương thức đều có QR của đơn. {draft.paymentMethod === "CASH" ? "Khách có thể thanh toán bằng tiền mặt hoặc chuyển khoản khi nhận hàng." : "Khách chuyển khoản vào quỹ trước khi nhận hàng."}</p>
                  </fieldset>
                  <label className={styles.label} htmlFor="sale-seller-code">
                    Mã tình nguyện viên <span aria-hidden="true">*</span>
                  </label>
                  <div className={styles.codeInputWrap}>
                    <input
                      id="sale-seller-code"
                      name="seller_code"
                      ref={codeInput}
                      className={styles.codeInput}
                      type={showCode ? "text" : "password"}
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      maxLength={5}
                      aria-required="true"
                      placeholder="MÃ 5 KÝ TỰ"
                      value={sellerCode}
                      disabled={pending}
                      aria-invalid={Boolean(fieldErrors.code)}
                      aria-describedby={fieldErrors.code ? "sale-code-error" : "sale-code-hint"}
                      onChange={(event) => {
                        setSellerCode(event.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 5));
                        setFieldErrors((previous) => ({ ...previous, code: undefined }));
                      }}
                    />
                    <button
                      type="button"
                      className={styles.revealCode}
                      aria-label={showCode ? "Ẩn mã TNV" : "Hiện mã TNV"}
                      aria-pressed={showCode}
                      disabled={pending}
                      onClick={() => setShowCode((visible) => !visible)}
                    >
                      {showCode ? <EyeOff size={21} aria-hidden="true" /> : <Eye size={21} aria-hidden="true" />}
                    </button>
                  </div>
                  {fieldErrors.code && <p className={styles.fieldError} id="sale-code-error">{fieldErrors.code}</p>}
                  <p className={styles.codeHint} id="sale-code-hint">Mã cá nhân gồm 5 ký tự, do ban tổ chức cấp.</p>
                  {error && <div className={styles.error} role="alert">{error}</div>}
                  {needsPriceRefresh && !pending && (
                    <button type="button" className={styles.textButton} disabled={catalog.isFetching} onClick={() => void refreshCatalog(true)}>Cập nhật giá</button>
                  )}
                  {!error && draft.attempted && !pending && (
                    <div className={styles.recovery} role="status">Đơn trước chưa có kết quả. Nhập lại mã TNV đã dùng để tiếp tục kiểm tra đơn này.</div>
                  )}
                </section>
                <div className={styles.cartTotal} aria-live="polite" aria-atomic="true">
                  <span>Tổng thanh toán</span><strong>{formatVnd(total)}</strong>
                </div>
                <div className={styles.checkoutBar}>
                  <button
                    className={styles.submitButton}
                    type="submit"
                    disabled={pending || draft.items.length === 0 || refreshPrices || needsPriceRefresh}
                  >
                    {pending
                      ? <LoaderCircle size={22} className={styles.spinning} aria-hidden="true" />
                      : <QrCode size={22} aria-hidden="true" />}
                    <span>{submitPhase === "opening" ? "Đang mở QR…" : pending ? "Đang tạo QR…" : draft.attempted ? "Thử lại đơn này" : "Xác nhận & tạo QR"}</span>
                  </button>
                  <p className={styles.totalHint}>QR có sẵn số tiền và nội dung chuyển khoản.</p>
                </div>
              </div>
            </aside>
            {itemCount > 0 && (
              <div className={styles.mobileCartBar}>
                <div><span>{itemCount} món đã chọn</span><strong>{formatVnd(total)}</strong></div>
                <button type="button" className={styles.submitButton} aria-controls="sale-order-details" disabled={pending} onClick={() => {
                  setReviewing(true);
                  window.scrollTo({ top: 0, behavior: "auto" });
                }}>Xem đơn <span aria-hidden="true">→</span></button>
              </div>
            )}
          </form>
        )}
      </main>
    </div>
  );
}
