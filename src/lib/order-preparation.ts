export type PreparationFilters = {
    q?: string;
    volunteerId?: string;
    orderStatus?: 'CREATED' | 'PAID' | 'FULFILLING' | 'DELIVERY_FAILED';
    paymentStatus?: 'PENDING' | 'SUCCESS';
    paymentMethod?: 'CASH' | 'TRANSFER';
    from?: string;
    to?: string;
    variantId?: string;
    batchState?: 'ALL' | 'UNBATCHED' | 'BATCHED';
};

export type PreparationSelection =
    | { mode: 'EXPLICIT'; orderIds: string[] }
    | { mode: 'ALL'; excludedOrderIds: string[] };

export type PreparationItem = {
    key: string;
    name: string;
    sku: string | null;
    quantity: number;
    variantId: string | null;
    isUnresolvedCombo: boolean;
};

export type PreparationOrder = {
    id: string;
    code: string;
    customerName: string;
    volunteerName: string | null;
    createdAt: string;
    orderStatus: string;
    paymentStatus: string;
    paymentMethod: string;
    amountVnd: number;
    batched: boolean;
    items: PreparationItem[];
};

export type PreparationOrdersPage = { data: PreparationOrder[]; total: number; page: number; limit: number };
export type PreparationSummary = {
    orderCount: number;
    totalAmountVnd: number;
    totalQuantity: number;
    productCount: number;
    unresolvedComboCount: number;
    items: PreparationItem[];
};

export function preparationDateRange(
    fromDate: string,
    toDate: string,
    { fromTime = '', toTime = '' }: { fromTime?: string; toTime?: string } = {},
): Pick<PreparationFilters, 'from' | 'to'> {
    for (const date of [fromDate, toDate].filter(Boolean)) {
        const parsed = new Date(`${date}T00:00:00.000Z`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
            throw new RangeError('Ngày lọc không hợp lệ.');
        }
    }
    if (fromDate && toDate && fromDate > toDate) throw new RangeError('Ngày kết thúc phải từ ngày bắt đầu trở đi.');
    const minutes = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
    if ((fromTime && (!fromDate || !minutes.test(fromTime))) || (toTime && (!toDate || !minutes.test(toTime)))) {
        throw new RangeError('Chọn ngày và giờ lọc hợp lệ.');
    }
    const startTime = fromTime || '00:00';
    const endTime = toTime || '23:59';
    if (fromDate === toDate && startTime > endTime) throw new RangeError('Giờ kết thúc phải từ giờ bắt đầu trở đi.');
    return {
        ...(fromDate ? { from: new Date(`${fromDate}T${startTime}:00.000+07:00`).toISOString() } : {}),
        ...(toDate ? { to: new Date(`${toDate}T${endTime}:59.999+07:00`).toISOString() } : {}),
    };
}

export function preparationClipboardText(summary: PreparationSummary, teamName?: string): string {
    const oneLine = (value: string) => value.replace(/\s+/g, ' ').trim();
    return [
        `Chuẩn bị đặt đồ${teamName ? ` · ${oneLine(teamName)}` : ''}`,
        `${summary.orderCount.toLocaleString('vi-VN')} đơn · ${summary.productCount.toLocaleString('vi-VN')} mặt hàng`,
        ...summary.items.map(item => `${oneLine(item.name)}: ${item.quantity.toLocaleString('vi-VN')}${item.isUnresolvedCombo ? ' (chưa tách thành phần)' : ''}`),
        `Tổng số lượng: ${summary.totalQuantity.toLocaleString('vi-VN')}`,
        'Số lượng theo đơn đã chọn, chưa trừ tồn kho.',
    ].join('\n');
}
