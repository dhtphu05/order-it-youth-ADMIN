import { describe, expect, it } from 'vitest';
import { getDeliveryAddress, getFulfillmentLabel } from './order-payment-copy';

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
