import { describe, expect, it } from 'vitest';
import { CASH_ORDER_REMINDER, getDeliveryAddress, getFulfillmentLabel, shouldShowCashReminder } from './order-payment-copy';

describe('cash reminder guards', () => {
    it('only asks for cash remittance when neither the customer nor the volunteer has already paid the fund', () => {
        expect(CASH_ORDER_REMINDER).toBe('Nếu đã thu tiền mặt của khách, TNV vui lòng chuyển lại vào quỹ theo QR này. Nếu khách đã chuyển thẳng vào quỹ hoặc bạn đã chuyển lại rồi, không chuyển thêm.');
    });
    it.each(['PENDING', 'SUCCESS'])('shows the reminder for active CASH %s', (status) => {
        expect(shouldShowCashReminder('CASH', status, 'FULFILLED')).toBe(true);
    });
    it.each(['PENDING', 'SUCCESS', 'REFUNDED', 'FAILED', undefined])('never prompts cancelled orders for %s', (status) => {
        expect(shouldShowCashReminder('CASH', status, 'CANCELLED')).toBe(false);
    });
    it.each(['REFUNDED', 'FAILED', undefined])('never prompts invalid payment %s', (status) => {
        expect(shouldShowCashReminder('CASH', status, 'FULFILLED')).toBe(false);
    });
    it('does not prompt a transfer order to remit cash', () => expect(shouldShowCashReminder('VIETQR', 'SUCCESS')).toBe(false));
});

describe('order delivery display', () => {
    it.each([null, undefined, '', '   ', 'Mua tại quầy', ' Mua tại quầy '])('does not map placeholder address %j', (address) => {
        expect(getDeliveryAddress(address)).toBeNull();
    });
    it('keeps a real address', () => expect(getDeliveryAddress('  54 Nguyễn Lương Bằng ')).toBe('54 Nguyễn Lương Bằng'));
    it.each([
        ['DELIVERY', 'Giao cho khách'], ['PICKUP_SCHOOL', 'Nhận tại trường'],
        [undefined, 'Chưa rõ hình thức nhận'], ['UNKNOWN', 'Chưa rõ hình thức nhận'],
    ])('labels %j honestly', (value, label) => expect(getFulfillmentLabel(value)).toBe(label));
});
