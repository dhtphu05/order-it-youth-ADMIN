import { describe, expect, it } from 'vitest';
import { preparationClipboardText, preparationDateRange } from './order-preparation';

describe('preparation dates in Vietnam', () => {
    it('includes the complete chosen local days', () => {
        expect(preparationDateRange('2026-12-06', '2026-12-07')).toEqual({ from: '2026-12-05T17:00:00.000Z', to: '2026-12-07T16:59:59.999Z' });
    });
    it('supports either open boundary and no boundary', () => {
        expect(preparationDateRange('', '')).toEqual({});
        expect(preparationDateRange('2026-12-06', '')).toEqual({ from: '2026-12-05T17:00:00.000Z' });
        expect(preparationDateRange('', '2026-12-06')).toEqual({ to: '2026-12-06T16:59:59.999Z' });
    });
    it.each([['2026-12-07', '2026-12-06'], ['bad-date', ''], ['2026-02-30', ''], ['', '2026-13-01']])('rejects invalid or reversed calendar input %s %s', (from, to) => {
        expect(() => preparationDateRange(from, to)).toThrow(RangeError);
    });
});

describe('preparation clipboard output', () => {
    it('copies authoritative selected quantities and keeps unresolved combos visible', () => {
        const text = preparationClipboardText({ orderCount: 130, totalAmountVnd: 2500000, totalQuantity: 263, productCount: 2, unresolvedComboCount: 1, items: [
            { key: 'variant:a', variantId: 'a', name: 'Bánh tráng Xì Lay vị cay', quantity: 260, sku: 'PRIVATE-SKU', isUnresolvedCombo: false },
            { key: 'combo:b', variantId: null, name: 'Combo gây quỹ', quantity: 3, sku: null, isUnresolvedCombo: true },
        ] }, 'Nhóm 1');
        expect(text).toContain('Nhóm 1');
        expect(text).toContain('130 đơn');
        expect(text).toContain('Bánh tráng Xì Lay vị cay: 260');
        expect(text).toContain('Combo gây quỹ: 3');
        expect(text).toMatch(/chưa tách.*thành phần/i);
        expect(text).toMatch(/chưa trừ tồn kho/i);
        expect(text).not.toContain('PRIVATE-SKU');
        expect(text).not.toMatch(/chi phí nhập|giá vốn/i);
    });
});
