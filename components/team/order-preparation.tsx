"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ChevronRight, Copy, Loader2, PackageOpen, RefreshCw, Search, ShoppingBasket, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { ProductPhoto } from "@/components/ui/product-photo";
import { StatusBadge } from "@/components/ui/status-badge";
import { toast } from "@/components/ui/use-toast";
import { OrderPaymentMethodBadge } from "@/components/orders/cash-order-badge";
import { OrderPaymentQr } from "@/components/orders/order-payment-qr";
import { useStorefrontCatalog } from "@/src/lib/hooks/useStorefrontCatalog";
import { useOrderPreparationOrders, useOrderPreparationSummary } from "@/src/lib/hooks/useOrderPreparation";
import { preparationClipboardText, preparationDateRange, type PreparationFilters, type PreparationSelection } from "@/src/lib/order-preparation";
import { formatVnd } from "@/src/lib/quick-order";
import { useTeamWarehouseQuery } from "./warehouse-data";
import { WarehousePager } from "./warehouse-shared";
import styles from "./order-preparation.module.css";

type Props = { teamId: string; teamName?: string };
type FilterForm = {
    q: string; volunteerId: string; orderStatus: string; paymentStatus: string; paymentMethod: string;
    fromDate: string; fromTime: string; toDate: string; toTime: string; variantId: string; batchState: string;
};
const blankFilters: FilterForm = {
    q: "", volunteerId: "", orderStatus: "", paymentStatus: "", paymentMethod: "",
    fromDate: "", fromTime: "", toDate: "", toTime: "", variantId: "", batchState: "ALL",
};
const dateFields = [
    { date: "fromDate", time: "fromTime", dateLabel: "Từ ngày", timeLabel: "Từ giờ", defaultTime: "Đầu ngày" },
    { date: "toDate", time: "toTime", dateLabel: "Đến ngày", timeLabel: "Đến giờ", defaultTime: "Cuối ngày" },
] as const;
const timeOptions = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"))
    .flatMap(hour => [`${hour}:00`, `${hour}:30`]);
const emptySelection = (): PreparationSelection => ({ mode: "EXPLICIT", orderIds: [] });
const orderCreatedAt = (value: string) => new Date(value).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const number = (value: number) => value.toLocaleString("vi-VN");

export function OrderPreparation(props: Props) {
    return <PreparationContent key={props.teamId} {...props} />;
}

function PreparationContent({ teamId, teamName }: Props) {
    const [draft, setDraft] = useState<FilterForm>(blankFilters);
    const [filters, setFilters] = useState<PreparationFilters>({});
    const [filtersOpen, setFiltersOpen] = useState(false);
    const filtersButton = useRef<HTMLButtonElement>(null);
    const [selection, setSelection] = useState<PreparationSelection>(emptySelection);
    const [page, setPage] = useState(1);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [copying, setCopying] = useState(false);
    const list = useOrderPreparationOrders(teamId, filters, page);
    const hasSelection = selection.mode === "ALL" || selection.orderIds.length > 0;
    const summary = useOrderPreparationSummary(teamId, filters, selection, hasSelection);
    const members = useTeamWarehouseQuery<{ data: { id: string; name: string }[] }>("members", { teamId }, true);
    const catalog = useStorefrontCatalog();
    const photos = useMemo(() => new Map(catalog.products.flatMap(product => product.variants.map(variant => [variant.id, product] as const))), [catalog.products]);
    const orders = list.data?.data ?? [];
    const total = list.data?.total ?? 0;
    const pages = Math.max(1, Math.ceil(total / (list.data?.limit ?? 15)));
    const currentIds = orders.map(order => order.id);
    const isSelected = (id: string) => selection.mode === "ALL" ? !selection.excludedOrderIds.includes(id) : selection.orderIds.includes(id);
    const checkedOnPage = currentIds.filter(isSelected).length;
    const pageChecked = currentIds.length > 0 && checkedOnPage === currentIds.length;
    const freshSummary = hasSelection && !summary.isPending && !summary.isFetching && !summary.isError ? summary.data : undefined;
    const copyContext = JSON.stringify([teamId, teamName, filters, selection, freshSummary]);
    const currentCopyContext = useRef(copyContext);
    const selectedCount = !hasSelection ? 0 : freshSummary?.orderCount ?? (selection.mode === "ALL" ? Math.max(0, total - selection.excludedOrderIds.length) : selection.orderIds.length);
    const listBusy = list.isPending || list.isFetching || list.isError;
    const hasAppliedFilters = Object.keys(filters).length > 0;
    const updateDraft = (field: keyof FilterForm, value: string) => setDraft(previous => ({ ...previous, [field]: value }));

    useEffect(() => { currentCopyContext.current = copyContext; }, [copyContext]);
    useEffect(() => {
        if (list.data && !list.isPending && !list.isFetching && !list.isError && page > pages) setPage(pages);
    }, [list.data, list.isPending, list.isFetching, list.isError, page, pages]);

    function changeSelection(ids: string[], checked: boolean) {
        setSelection(previous => {
            const next = new Set(previous.mode === "ALL" ? previous.excludedOrderIds : previous.orderIds);
            for (const id of ids) {
                if (previous.mode === "ALL" ? !checked : checked) next.add(id);
                else next.delete(id);
            }
            return previous.mode === "ALL" ? { mode: "ALL", excludedOrderIds: [...next] } : { mode: "EXPLICIT", orderIds: [...next] };
        });
        setMessage("");
        setError("");
    }

    function applyFilters(event: FormEvent) {
        event.preventDefault();
        try {
            const next: PreparationFilters = {
                ...preparationDateRange(draft.fromDate, draft.toDate, { fromTime: draft.fromTime, toTime: draft.toTime }),
                ...(draft.q.trim() ? { q: draft.q.trim() } : {}),
                ...(draft.volunteerId ? { volunteerId: draft.volunteerId } : {}),
                ...(draft.variantId ? { variantId: draft.variantId } : {}),
                ...(draft.orderStatus ? { orderStatus: draft.orderStatus as PreparationFilters["orderStatus"] } : {}),
                ...(draft.paymentStatus ? { paymentStatus: draft.paymentStatus as PreparationFilters["paymentStatus"] } : {}),
                ...(draft.paymentMethod ? { paymentMethod: draft.paymentMethod as PreparationFilters["paymentMethod"] } : {}),
                ...(draft.batchState !== "ALL" ? { batchState: draft.batchState as PreparationFilters["batchState"] } : {}),
            };
            setFilters(next);
            setSelection(emptySelection());
            setPage(1);
            setError("");
            if (filtersOpen) {
                setFiltersOpen(false);
                filtersButton.current?.focus();
            }
            setMessage("Đã áp dụng bộ lọc và đã xóa lựa chọn trước đó.");
        } catch (cause) {
            setError(cause instanceof RangeError ? cause.message : "Chưa áp dụng được bộ lọc. Vui lòng kiểm tra lại ngày và giờ.");
        }
    }

    function clearFilters() {
        setDraft(blankFilters);
        setFilters({});
        setSelection(emptySelection());
        setPage(1);
        setError("");
        setMessage("Đã xóa bộ lọc và đã xóa lựa chọn trước đó.");
    }

    async function copyList() {
        if (!freshSummary?.orderCount || copying) return;
        const context = copyContext;
        setCopying(true);
        setError("");
        try {
            await navigator.clipboard.writeText(preparationClipboardText(freshSummary, teamName));
            if (currentCopyContext.current === context) {
                toast({ variant: "success", title: "Đã sao chép danh sách mặt hàng", description: `${number(freshSummary.orderCount)} đơn · ${number(freshSummary.totalQuantity)} món` });
            }
        } catch {
            if (currentCopyContext.current === context) setError("Chưa sao chép được danh sách. Vui lòng thử lại hoặc cho phép truy cập bộ nhớ tạm.");
        } finally {
            setCopying(false);
        }
    }

    return (
        <section className={styles.preparation} aria-labelledby="preparation-title" data-selected={hasSelection}>
            <header className={styles.heading}>
                <h2 id="preparation-title">Chuẩn bị đặt đồ</h2>
                <Button
                    type="button"
                    variant="outline"
                    className={styles.refresh}
                    disabled={list.isFetching || summary.isFetching}
                    onClick={() => { void list.refetch(); if (hasSelection) void summary.refetch(); }}
                    aria-label="Làm mới dữ liệu"
                >
                    <RefreshCw className={list.isFetching ? "motion-safe:animate-spin" : ""} aria-hidden="true" />
                    <span>Làm mới</span>
                </Button>
            </header>

            <form className={styles.filters} onSubmit={applyFilters} data-expanded={filtersOpen}>
                <div className={styles.filterBar}>
                    <div className={styles.searchField}>
                        <Input
                            type="search"
                            aria-label="Tìm đơn hàng"
                            value={draft.q}
                            maxLength={120}
                            placeholder="Mã đơn, tên khách hoặc TNV…"
                            onChange={event => updateDraft("q", event.target.value)}
                        />
                        <Button type="submit" variant="ghost" size="icon" aria-label={filtersOpen ? "Tìm đơn" : "Áp dụng bộ lọc"}>
                            <Search aria-hidden="true" />
                        </Button>
                    </div>
                    <Button
                        type="button"
                        ref={filtersButton}
                        variant={hasAppliedFilters ? "secondary" : "outline"}
                        aria-label="Bộ lọc chi tiết"
                        aria-expanded={filtersOpen}
                        aria-controls="preparation-filters"
                        onClick={() => setFiltersOpen(open => !open)}
                    >
                        <SlidersHorizontal aria-hidden="true" />
                        Bộ lọc
                    </Button>
                    <label className={styles.batchFilter}>
                        <span className="sr-only">Đợt hàng</span>
                        <select value={draft.batchState} onChange={event => {
                            updateDraft("batchState", event.target.value);
                            setFiltersOpen(true);
                        }}>
                            <option value="ALL">Tất cả đợt</option>
                            <option value="UNBATCHED">Chưa gom đợt</option>
                            <option value="BATCHED">Đã gom đợt</option>
                        </select>
                    </label>
                </div>
                <div id="preparation-filters" className={styles.filterGrid} hidden={!filtersOpen}>
                    <label>
                        Trạng thái đơn
                        <select value={draft.orderStatus} onChange={event => updateDraft("orderStatus", event.target.value)}>
                            <option value="">Tất cả đơn cần xử lý</option>
                            <option value="CREATED">Mới tạo</option>
                            <option value="PAID">Đã thanh toán</option>
                            <option value="FULFILLING">Đang xử lý</option>
                            <option value="DELIVERY_FAILED">Giao thất bại</option>
                        </select>
                    </label>
                    <label>
                        Thanh toán
                        <select value={draft.paymentStatus} onChange={event => updateDraft("paymentStatus", event.target.value)}>
                            <option value="">Tất cả thanh toán</option>
                            <option value="PENDING">Chờ thanh toán</option>
                            <option value="SUCCESS">Đã thanh toán</option>
                        </select>
                    </label>
                    <label>
                        Phương thức
                        <select value={draft.paymentMethod} onChange={event => updateDraft("paymentMethod", event.target.value)}>
                            <option value="">Tất cả phương thức</option>
                            <option value="CASH">Thanh toán khi nhận hàng</option>
                            <option value="TRANSFER">Chuyển khoản</option>
                        </select>
                    </label>
                    <label>
                        TNV tạo đơn
                        <select value={draft.volunteerId} onChange={event => updateDraft("volunteerId", event.target.value)}>
                            <option value="">Tất cả TNV</option>
                            {members.data?.data.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
                        </select>
                    </label>
                    {dateFields.map(({ date, time, dateLabel, timeLabel, defaultTime }) => (
                        <div key={date} className={styles.dateBoundary}>
                            <label>
                                {dateLabel}
                                <Input type="date" value={draft[date]} onChange={event => {
                                    const value = event.target.value;
                                    setDraft(previous => ({ ...previous, [date]: value, [time]: value ? previous[time] : "" }));
                                }} />
                            </label>
                            <label>
                                {timeLabel}
                                <select value={draft[time]} disabled={!draft[date]} onChange={event => updateDraft(time, event.target.value)}>
                                    <option value="">{defaultTime}</option>
                                    {timeOptions.map(option => <option key={option} value={option}>{option}</option>)}
                                </select>
                            </label>
                        </div>
                    ))}
                    <label className={styles.productFilter}>
                        Mặt hàng trong đơn
                        <select value={draft.variantId} onChange={event => updateDraft("variantId", event.target.value)}>
                            <option value="">Tất cả mặt hàng</option>
                            {catalog.products.flatMap(product => product.variants.map(variant => (
                                <option key={variant.id} value={variant.id}>{variant.label || product.name}</option>
                            )))}
                        </select>
                    </label>
                </div>
                {(filtersOpen || hasAppliedFilters) && (
                    <div className={styles.filterActions}>
                        <Button type="button" variant="ghost" onClick={clearFilters}>Xóa bộ lọc</Button>
                        {filtersOpen && <Button type="submit">Áp dụng bộ lọc</Button>}
                    </div>
                )}
                {filters.variantId && <p className={styles.filterNote}>Lọc theo món chỉ tìm đơn. Bảng tổng hợp vẫn gồm đủ mặt hàng của đơn đã chọn.</p>}
            </form>

            {error && <p role="alert" className={styles.error}>{error}</p>}
            <p role="status" aria-live="polite" className={message ? styles.feedback : "sr-only"}>{message}</p>

            <div className={styles.workspace}>
                <div className={styles.orders} aria-busy={list.isFetching}>
                    <header className={styles.orderHeading}>
                        <h3>Chọn đơn hàng</h3>
                        {!list.isPending && !list.isError && <p>{number(total)} đơn phù hợp</p>}
                    </header>
                    <div className={styles.selectionBar}>
                        <label className={styles.pageChoice}>
                            <Checkbox
                                aria-label="Chọn trang này"
                                checked={pageChecked || (checkedOnPage > 0 ? "indeterminate" : false)}
                                disabled={listBusy || !orders.length}
                                onCheckedChange={checked => changeSelection(currentIds, checked === true)}
                            />
                            <span>Chọn trang này</span>
                        </label>
                        {total > 0 && (
                            <Button
                                type="button"
                                variant="ghost"
                                className={styles.selectAll}
                                disabled={listBusy}
                                onClick={() => { setSelection({ mode: "ALL", excludedOrderIds: [] }); setMessage(""); setError(""); }}
                            >
                                Chọn tất cả {number(total)} đơn phù hợp
                            </Button>
                        )}
                        {hasSelection && (
                            <Button type="button" variant="ghost" className={styles.clearSelection} onClick={() => { setSelection(emptySelection()); setMessage("Đã bỏ chọn tất cả đơn."); }}>
                                Bỏ chọn tất cả
                            </Button>
                        )}
                        <p className={styles.selectionCount}>{number(selectedCount)} đơn đã chọn</p>
                    </div>
                    {list.isPending ? (
                        <div className={styles.empty}><Loader2 aria-hidden="true" className="motion-safe:animate-spin" /><p>Đang tải đơn hàng…</p></div>
                    ) : list.isError ? (
                        <div className={styles.empty}><p role="alert">Chưa tải được danh sách đơn hàng.</p><Button type="button" variant="secondary" onClick={() => void list.refetch()}>Tải lại danh sách</Button></div>
                    ) : !orders.length ? (
                        <div className={styles.empty}><PackageOpen aria-hidden="true" /><p>Không có đơn phù hợp với bộ lọc.</p><span>Thử đổi khoảng ngày hoặc mở rộng bộ lọc.</span></div>
                    ) : (
                        <table role="table" className={styles.table} aria-label="Đơn hàng để chuẩn bị">
                            <colgroup><col className={styles.choiceColumn} /><col className={styles.identityColumn} /><col /><col className={styles.paymentColumn} /><col className={styles.amountColumn} /></colgroup>
                            <thead><tr><th scope="col"><span className="sr-only">Chọn</span></th><th scope="col">Đơn hàng</th><th scope="col">Mặt hàng</th><th scope="col">Thanh toán</th><th scope="col">Giá trị</th></tr></thead>
                            <tbody role="rowgroup">
                                {orders.map(order => (
                                    <tr key={order.id} role="row" className="cash-order-row" data-payment-method={order.paymentMethod} data-selected={isSelected(order.id)}>
                                        <td className={styles.rowChoice} role="cell">
                                            <label>
                                                <Checkbox aria-label={`Chọn đơn ${order.code}`} checked={isSelected(order.id)} disabled={listBusy} onCheckedChange={checked => changeSelection([order.id], checked === true)} />
                                            </label>
                                        </td>
                                        <td className={styles.orderIdentity} role="cell">
                                            <p>{order.customerName}</p>
                                            <div className={styles.orderMeta}><strong>{order.code}</strong><time dateTime={order.createdAt}>{orderCreatedAt(order.createdAt)}</time></div>
                                            <small>{order.volunteerName ? `Người tạo · ${order.volunteerName}` : "Chưa rõ TNV"}</small>
                                            <div className={styles.orderFlags}>
                                                <StatusBadge status={order.orderStatus} kind="order" />
                                                {order.batched && <small>Đã gom đợt</small>}
                                            </div>
                                        </td>
                                        <td className={styles.orderItems} role="cell">
                                            <ul>{order.items.map(line => <li key={line.key}><span>{line.name}</span><b>× {number(line.quantity)}</b></li>)}</ul>
                                        </td>
                                        <td className={styles.orderPayment} role="cell">
                                            <StatusBadge status={order.paymentStatus} kind="payment" />
                                            <p className={styles.paymentMethod}>
                                                {order.paymentMethod === "CASH" ? (
                                                    <>
                                                        <span aria-hidden="true">Khi nhận hàng</span>
                                                        <span className="sr-only">Thanh toán khi nhận hàng</span>
                                                    </>
                                                ) : <OrderPaymentMethodBadge method={order.paymentMethod} />}
                                            </p>
                                        </td>
                                        <td className={styles.orderAmount} role="cell">
                                            <p><span className="sr-only">Giá trị </span>{formatVnd(order.amountVnd)}</p>
                                            <OrderPaymentQr
                                                compact
                                                showLabel
                                                buttonVariant={order.paymentStatus === "PENDING" ? "secondary" : "outline"}
                                                code={order.code}
                                                method={order.paymentMethod}
                                                paymentStatus={order.paymentStatus}
                                                orderStatus={order.orderStatus}
                                                className={styles.qr}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                    {total > 0 && (
                        <div className={styles.pagination}>
                            <WarehousePager numbered page={page} total={total} limit={list.data?.limit ?? 15} busy={listBusy} onChange={setPage} />
                            <p>Trang {page}/{pages} · {number(total)} đơn</p>
                        </div>
                    )}
                </div>

                <aside id="preparation-summary" className={styles.summary} aria-labelledby="preparation-summary-title" aria-busy={hasSelection && summary.isFetching} tabIndex={-1}>
                    <header className={styles.summaryHeading}>
                        <h3 id="preparation-summary-title">Mặt hàng chuẩn bị</h3>
                        {freshSummary && (
                            <p className={styles.summaryCount}>
                                {number(freshSummary.orderCount)} đơn · {number(freshSummary.productCount)} mặt hàng · {number(freshSummary.totalQuantity)} món
                            </p>
                        )}
                        <p className={styles.quantityNote}>Số lượng theo đơn đã chọn, chưa trừ tồn kho.</p>
                    </header>
                    {!hasSelection ? (
                        <div className={styles.empty}><ShoppingBasket aria-hidden="true" /><p>Chọn đơn để xem danh sách món.</p><span>Các món trùng nhau sẽ được cộng số lượng.</span></div>
                    ) : summary.isError ? (
                        <div className={styles.empty}><p role="alert">Chưa tổng hợp được mặt hàng. Danh sách cũ sẽ không được sao chép.</p><Button type="button" variant="secondary" onClick={() => void summary.refetch()}>Tổng hợp lại</Button></div>
                    ) : !freshSummary ? (
                        <div className={styles.empty}><Loader2 aria-hidden="true" className="motion-safe:animate-spin" /><p>Đang tổng hợp mặt hàng…</p></div>
                    ) : (
                        <>
                            {freshSummary.unresolvedComboCount > 0 && <p className={styles.warning}>Có {number(freshSummary.unresolvedComboCount)} combo chưa tách được thành phần. Kiểm tra combo trước khi đặt đồ.</p>}
                            {!freshSummary.orderCount ? (
                                <p className={styles.warning}>Các đơn đã chọn không còn phù hợp. Hãy làm mới và chọn lại.</p>
                            ) : (
                                <ul className={styles.pickList}>{freshSummary.items.map(line => {
                                    const photo = line.variantId ? photos.get(line.variantId) : undefined;
                                    return (
                                        <li key={line.key}>
                                            <ProductPhoto name={line.name} imageUrl={photo?.imageUrl} imageUrls={photo?.imageUrls} className={styles.photo} />
                                            <div><p>{line.name}</p>{line.isUnresolvedCombo && <small>Giữ nguyên combo</small>}</div>
                                            <strong>{number(line.quantity)} <span>món</span></strong>
                                        </li>
                                    );
                                })}</ul>
                            )}
                            <div className={styles.value}><span>Giá trị đơn hàng</span><strong>{formatVnd(freshSummary.totalAmountVnd)}</strong></div>
                        </>
                    )}
                    <Button type="button" className={styles.copyButton} disabled={!freshSummary?.orderCount || copying} onClick={() => void copyList()}>
                        {copying ? <Loader2 className="motion-safe:animate-spin" aria-hidden="true" /> : <Copy aria-hidden="true" />}
                        Sao chép danh sách
                    </Button>
                </aside>
            </div>

            {hasSelection && (
                <section className={styles.mobileSelection} aria-label="Tổng món đã chọn">
                    <p aria-live="polite">
                        {number(selectedCount)} đơn{freshSummary ? ` · ${number(freshSummary.totalQuantity)} món` : ""}
                    </p>
                    <a href="#preparation-summary">Xem tổng món <ChevronRight aria-hidden="true" /></a>
                </section>
            )}
        </section>
    );
}
