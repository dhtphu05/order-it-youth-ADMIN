"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowDown, Check, ChevronLeft, ChevronRight, ClipboardList, Copy, Filter, Loader2, PackageOpen, RefreshCw, ShoppingBasket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { ProductPhoto } from "@/components/ui/product-photo";
import { StatusBadge } from "@/components/ui/status-badge";
import { CashOrderBadge } from "@/components/orders/cash-order-badge";
import { OrderPaymentQr } from "@/components/orders/order-payment-qr";
import { useStorefrontCatalog } from "@/src/lib/hooks/useStorefrontCatalog";
import { useOrderPreparationOrders, useOrderPreparationSummary } from "@/src/lib/hooks/useOrderPreparation";
import { preparationClipboardText, preparationDateRange, type PreparationFilters, type PreparationSelection } from "@/src/lib/order-preparation";
import { formatVnd } from "@/src/lib/quick-order";
import { useTeamWarehouseQuery } from "./warehouse-data";
import styles from "./order-preparation.module.css";

type Props = { teamId: string; teamName?: string };
type FilterForm = { q: string; volunteerId: string; orderStatus: string; paymentStatus: string; paymentMethod: string; fromDate: string; toDate: string; variantId: string; batchState: string };
const blankFilters: FilterForm = { q: "", volunteerId: "", orderStatus: "", paymentStatus: "", paymentMethod: "", fromDate: "", toDate: "", variantId: "", batchState: "ALL" };
const emptySelection = (): PreparationSelection => ({ mode: "EXPLICIT", orderIds: [] });
const dateLabel = (value: string) => new Date(value).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" });
const number = (value: number) => value.toLocaleString("vi-VN");

export function OrderPreparation(props: Props) {
    return <PreparationContent key={props.teamId} {...props} />;
}

function PreparationContent({ teamId, teamName }: Props) {
    const [draft, setDraft] = useState<FilterForm>(blankFilters);
    const [filters, setFilters] = useState<PreparationFilters>({});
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
                ...preparationDateRange(draft.fromDate, draft.toDate),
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
            setMessage("Đã áp dụng bộ lọc và đã xóa lựa chọn trước đó.");
        } catch (cause) {
            setError(cause instanceof RangeError ? cause.message : "Chưa áp dụng được bộ lọc. Vui lòng kiểm tra lại ngày.");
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
            if (currentCopyContext.current === context) setMessage("Đã sao chép danh sách mặt hàng.");
        } catch {
            if (currentCopyContext.current === context) setError("Chưa sao chép được danh sách. Vui lòng thử lại hoặc cho phép truy cập bộ nhớ tạm.");
        } finally {
            setCopying(false);
        }
    }

    return (
        <section className={styles.preparation} aria-labelledby="preparation-title">
            <div className={styles.heading}>
                <div><p className={styles.eyebrow}><ShoppingBasket aria-hidden="true" />Gom đơn, chuẩn bị món</p><h2 id="preparation-title">Chuẩn bị đặt đồ</h2><p>Lọc đơn của nhóm và chọn những đơn cần chuẩn bị. Đơn đã hủy, hoàn tất hoặc lưu trữ không được tính.</p></div>
                <Button type="button" variant="secondary" disabled={list.isFetching || summary.isFetching} onClick={() => { void list.refetch(); if (hasSelection) void summary.refetch(); }} aria-label="Làm mới dữ liệu"><RefreshCw className={list.isFetching ? "animate-spin" : ""} aria-hidden="true" />Làm mới</Button>
            </div>

            <div className={styles.metrics} aria-label="Tổng quan chuẩn bị đặt đồ">
                <div><span>Đơn phù hợp</span><strong>{list.isPending ? "—" : number(total)}</strong><small>Theo bộ lọc hiện tại</small></div>
                <div><span>Đã chọn</span><strong>{number(selectedCount)}</strong><small>{selection.mode === "ALL" ? "Qua tất cả các trang" : "Đơn được đánh dấu"}</small></div>
                <div><span>Số lượng chuẩn bị</span><strong>{freshSummary ? number(freshSummary.totalQuantity) : "—"}</strong><small>{freshSummary ? `${number(freshSummary.productCount)} mặt hàng` : "Tổng hợp sau khi chọn đơn"}</small></div>
            </div>

            <form className={styles.filters} onSubmit={applyFilters}>
                <div className={styles.searchRow}><label>Tìm đơn hàng<Input type="search" value={draft.q} maxLength={120} placeholder="Mã đơn, tên khách hoặc TNV…" onChange={event => updateDraft("q", event.target.value)} /></label><Button type="submit"><Filter aria-hidden="true" />Áp dụng bộ lọc</Button><Button type="button" variant="ghost" onClick={clearFilters}>Xóa bộ lọc</Button></div>
                <details className={styles.advanced}><summary>Bộ lọc chi tiết</summary><div className={styles.filterGrid}>
                    <label>Trạng thái đơn<select value={draft.orderStatus} onChange={event => updateDraft("orderStatus", event.target.value)}><option value="">Tất cả đơn cần xử lý</option><option value="CREATED">Mới tạo</option><option value="PAID">Đã thanh toán</option><option value="FULFILLING">Đang xử lý</option><option value="DELIVERY_FAILED">Giao thất bại</option></select></label>
                    <label>Thanh toán<select value={draft.paymentStatus} onChange={event => updateDraft("paymentStatus", event.target.value)}><option value="">Tất cả thanh toán</option><option value="PENDING">Chờ thanh toán</option><option value="SUCCESS">Đã thanh toán</option></select></label>
                    <label>Phương thức<select value={draft.paymentMethod} onChange={event => updateDraft("paymentMethod", event.target.value)}><option value="">Tất cả phương thức</option><option value="CASH">Thanh toán khi nhận hàng</option><option value="TRANSFER">Chuyển khoản</option></select></label>
                    <label>TNV tạo đơn<select value={draft.volunteerId} onChange={event => updateDraft("volunteerId", event.target.value)}><option value="">Tất cả TNV</option>{members.data?.data.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}</select></label>
                    <label>Từ ngày<Input type="date" value={draft.fromDate} onChange={event => updateDraft("fromDate", event.target.value)} /></label>
                    <label>Đến ngày<Input type="date" value={draft.toDate} onChange={event => updateDraft("toDate", event.target.value)} /></label>
                    <label>Mặt hàng trong đơn<select value={draft.variantId} onChange={event => updateDraft("variantId", event.target.value)}><option value="">Tất cả mặt hàng</option>{catalog.products.flatMap(product => product.variants.map(variant => <option key={variant.id} value={variant.id}>{variant.label || product.name}</option>))}</select></label>
                    <label>Đợt hàng<select value={draft.batchState} onChange={event => updateDraft("batchState", event.target.value)}><option value="ALL">Tất cả đơn</option><option value="UNBATCHED">Chưa gom đợt</option><option value="BATCHED">Đã gom đợt</option></select></label>
                </div></details>
                {filters.variantId && <p className={styles.filterNote}>Lọc theo món chỉ tìm đơn; bảng tổng hợp vẫn gồm đủ mặt hàng của đơn đã chọn.</p>}
            </form>
            {error && <p role="alert" className={styles.error}>{error}</p>}
            <p role="status" aria-live="polite" className={message ? styles.feedback : "sr-only"}>{message}</p>

            <div className={styles.workspace}>
                <div className={styles.orders} aria-busy={list.isFetching}>
                    <div className={styles.orderHeading}><h3>Chọn đơn hàng <span>{number(total)}</span></h3><a href="#preparation-summary">Xem tổng hợp<ArrowDown aria-hidden="true" /></a></div>
                    <div className={styles.selectionBar}>
                        <label className={styles.pageChoice}><Checkbox aria-label="Chọn trang này" checked={pageChecked || (checkedOnPage > 0 ? "indeterminate" : false)} disabled={listBusy || !orders.length} onCheckedChange={checked => changeSelection(currentIds, checked === true)} /><span>Chọn trang này</span></label>
                        {total > 0 && <Button type="button" size="sm" variant="ghost" disabled={listBusy} onClick={() => { setSelection({ mode: "ALL", excludedOrderIds: [] }); setMessage(""); setError(""); }}>Chọn tất cả {number(total)} đơn phù hợp</Button>}
                        {hasSelection && <Button type="button" size="sm" variant="ghost" onClick={() => { setSelection(emptySelection()); setMessage("Đã bỏ chọn tất cả đơn."); }}>Bỏ chọn tất cả</Button>}
                    </div>
                    {list.isPending ? <div className={styles.empty}><Loader2 aria-hidden="true" className="animate-spin" /><p>Đang tải đơn hàng…</p></div> : list.isError ? <div className={styles.empty}><p role="alert">Chưa tải được danh sách đơn hàng.</p><Button type="button" variant="secondary" onClick={() => void list.refetch()}>Tải lại danh sách</Button></div> : !orders.length ? <div className={styles.empty}><PackageOpen aria-hidden="true" /><p>Không có đơn phù hợp với bộ lọc.</p><span>Thử đổi khoảng ngày hoặc mở rộng bộ lọc.</span></div> : <table className={styles.table} aria-label="Đơn hàng để chuẩn bị"><colgroup><col className={styles.choiceColumn} /><col /><col /><col className={styles.paymentColumn} /><col className={styles.amountColumn} /></colgroup><thead><tr><th scope="col"><span className="sr-only">Chọn</span></th><th scope="col">Đơn hàng</th><th scope="col">Mặt hàng</th><th scope="col">Thanh toán</th><th scope="col">Giá trị</th></tr></thead><tbody>{orders.map(order => <tr key={order.id} className="cash-order-row" data-payment-method={order.paymentMethod} data-selected={isSelected(order.id)}>
                        <td className={styles.rowChoice}><label><Checkbox aria-label={`Chọn đơn ${order.code}`} checked={isSelected(order.id)} disabled={listBusy} onCheckedChange={checked => changeSelection([order.id], checked === true)} /><span className="sr-only">{order.code}</span></label></td>
                        <td className={styles.orderIdentity}><strong>{order.code}</strong><p>{order.customerName}</p><small>Tạo bởi {order.volunteerName || "Chưa rõ TNV"}</small><small>{dateLabel(order.createdAt)}</small><StatusBadge status={order.orderStatus} kind="order" />{order.batched && <small>Đã gom đợt</small>}</td>
                        <td className={styles.orderItems}><ul>{order.items.map(line => <li key={line.key}><span>{line.name}</span><b>× {number(line.quantity)}</b></li>)}</ul></td>
                        <td className={styles.orderPayment}><StatusBadge status={order.paymentStatus} kind="payment" /><CashOrderBadge method={order.paymentMethod} />{order.paymentMethod !== "CASH" && <span className={styles.transfer}>Chuyển khoản</span>}</td>
                        <td className={styles.orderAmount}><p>{formatVnd(order.amountVnd)}</p><OrderPaymentQr compact code={order.code} method={order.paymentMethod} paymentStatus={order.paymentStatus} orderStatus={order.orderStatus} className="mt-2" /></td>
                    </tr>)}</tbody></table>}
                    {total > 0 && <nav className={styles.pagination} aria-label="Phân trang đơn chuẩn bị"><p>Trang {page}/{pages} · {number(total)} đơn</p><div><Button type="button" variant="secondary" size="icon" aria-label="Trang trước" disabled={page <= 1 || list.isFetching} onClick={() => setPage(value => value - 1)}><ChevronLeft aria-hidden="true" /></Button><Button type="button" variant="secondary" size="icon" aria-label="Trang sau" disabled={page >= pages || list.isFetching} onClick={() => setPage(value => value + 1)}><ChevronRight aria-hidden="true" /></Button></div></nav>}
                </div>

                <aside id="preparation-summary" className={styles.summary} aria-labelledby="preparation-summary-title" aria-busy={hasSelection && summary.isFetching}>
                    <div className={styles.summaryHeading}><span><ClipboardList aria-hidden="true" /></span><div><p>Từ các đơn đã chọn</p><h3 id="preparation-summary-title">Mặt hàng chuẩn bị</h3></div></div>
                    <p className={styles.quantityNote}>Số lượng theo đơn đã chọn, chưa trừ tồn kho.</p>
                    {!hasSelection ? <div className={styles.empty}><ShoppingBasket aria-hidden="true" /><p>Chọn đơn để xem danh sách món.</p><span>Các món trùng nhau sẽ được cộng số lượng.</span></div> : summary.isError ? <div className={styles.empty}><p role="alert">Chưa tổng hợp được mặt hàng. Danh sách cũ sẽ không được sao chép.</p><Button type="button" variant="secondary" onClick={() => void summary.refetch()}>Tổng hợp lại</Button></div> : !freshSummary ? <div className={styles.empty}><Loader2 aria-hidden="true" className="animate-spin" /><p>Đang tổng hợp mặt hàng…</p></div> : <>
                        <div className={styles.summaryCount}><strong>{number(freshSummary.orderCount)} đơn</strong><span>{number(freshSummary.productCount)} mặt hàng · {number(freshSummary.totalQuantity)} món</span></div>
                        {freshSummary.unresolvedComboCount > 0 && <p className={styles.warning}>Có {number(freshSummary.unresolvedComboCount)} combo chưa tách được thành phần. Kiểm tra combo trước khi đặt đồ.</p>}
                        {!freshSummary.orderCount ? <p className={styles.quantityNote}>Các đơn đã chọn không còn phù hợp. Hãy làm mới và chọn lại.</p> : <ul className={styles.pickList}>{freshSummary.items.map(line => {
                            const photo = line.variantId ? photos.get(line.variantId) : undefined;
                            return <li key={line.key}><ProductPhoto name={line.name} imageUrl={photo?.imageUrl} imageUrls={photo?.imageUrls} className={styles.photo} /><div><p>{line.name}</p>{line.isUnresolvedCombo && <small>Giữ nguyên combo</small>}</div><strong>{number(line.quantity)}<small>món</small></strong></li>;
                        })}</ul>}
                        <div className={styles.value}><span>Giá trị đơn hàng</span><strong>{formatVnd(freshSummary.totalAmountVnd)}</strong></div>
                    </>}
                    <Button type="button" className={styles.copyButton} disabled={!freshSummary?.orderCount || copying} onClick={() => void copyList()}>{copying ? <Loader2 className="animate-spin" aria-hidden="true" /> : message === "Đã sao chép danh sách mặt hàng." ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}Sao chép danh sách</Button>
                    <p className={styles.summaryFootnote}>Chọn đơn và sao chép không thay đổi trạng thái, thanh toán hay tồn kho.</p>
                </aside>
            </div>
        </section>
    );
}
