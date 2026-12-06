export const CASH_ORDER_REMINDER = 'Nếu đã thu tiền mặt của khách, TNV vui lòng chuyển lại vào quỹ theo QR này. Nếu khách đã chuyển thẳng vào quỹ hoặc bạn đã chuyển lại rồi, không chuyển thêm.';

export function shouldShowCashReminder(method?: string | null, paymentStatus?: string | null, orderStatus?: string | null): boolean {
    return method === 'CASH' && (paymentStatus === 'PENDING' || paymentStatus === 'SUCCESS') && orderStatus !== 'CANCELLED';
}

export function getDeliveryAddress(address?: string | null): string | null {
    const value = address?.trim();
    return value && value !== 'Mua tại quầy' ? value : null;
}

export function getFulfillmentLabel(type?: string | null): string {
    if (type === 'DELIVERY') return 'Giao cho khách';
    if (type === 'PICKUP_SCHOOL') return 'Nhận tại trường';
    return 'Chưa rõ hình thức nhận';
}
