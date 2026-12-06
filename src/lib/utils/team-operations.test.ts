import { describe, expect, it } from 'vitest';
import { canReassignOrder, getDeliveryActions, getFulfillmentContext, getOrderAssigneeName, getTeamOverview, isAssignableTeamMember, normalizeShipmentPage } from './team-operations';

describe('current order assignee name', () => {
    it('shows the current assignee after a handover and trims surrounding whitespace', () => {
        const transferred = { created_by_user_id: 'creator', shipment: { assigned_user_id: 'new-owner', assigned_name: '  Nguyễn Minh An  ' } };
        expect(getOrderAssigneeName(transferred)).toBe('Nguyễn Minh An');
    });

    it('keeps assigned orders distinct when the display name is unavailable', () => {
        expect(getOrderAssigneeName({ shipment: { assigned_user_id: 'owner', assigned_name: ' ' } })).toBe('Đã phân công');
    });

    it.each([undefined, null, {}, { assigned_name: '  ' }])('labels an unassigned shipment clearly: %j', (shipment) => {
        expect(getOrderAssigneeName({ shipment })).toBe('Chưa phân công');
    });
});

describe('staff responsibility and pickup context', () => {
    const order = { order_status: 'FULFILLING', created_by_user_id: 'creator', shipment: { status: 'IN_TRANSIT', assigned_user_id: 'assignee' } };
    const members = [{ id: 'manager', userId: 'manager', role: 'MANAGER' }];

    it('allows the creator, current assignee, team manager and administrator to transfer an active order', () => {
        for (const actor of [{ id: 'creator', role: 'STAFF' }, { id: 'assignee', role: 'STAFF' }, { id: 'manager', role: 'STAFF' }, { id: 'admin', role: 'ADMIN' }]) {
            expect(canReassignOrder(order, actor, members)).toBe(true);
        }
        expect(canReassignOrder(order, { id: 'other', role: 'STAFF' }, members)).toBe(false);
        expect(canReassignOrder(order, null, members)).toBe(false);
    });

    it('keeps failed attempts transferable but blocks terminal orders and delivered shipments', () => {
        expect(canReassignOrder({ ...order, order_status: 'DELIVERY_FAILED', shipment: { status: 'FAILED' } }, { id: 'creator', role: 'STAFF' }, members)).toBe(true);
        for (const terminal of [{ ...order, order_status: 'FULFILLED' }, { ...order, order_status: 'CANCELLED' }, { ...order, shipment: { status: 'DELIVERED' } }]) {
            expect(canReassignOrder(terminal, { id: 'admin', role: 'ADMIN' }, members)).toBe(false);
        }
    });

    it('accepts current STAFF and MANAGER memberships without requiring a SHIPPER role', () => {
        expect(['STAFF', 'MANAGER'].map((role) => isAssignableTeamMember({ role, accountRole: 'STAFF' }))).toEqual([true, true]);
        expect(isAssignableTeamMember({ role: 'STAFF', accountRole: 'ADMIN' })).toBe(false);
        expect(isAssignableTeamMember({ role: 'STAFF' })).toBe(false);
        expect(['SHIPPER', 'MEMBER', '', undefined].some((role) => isAssignableTeamMember({ role, accountRole: 'STAFF' }))).toBe(false);
    });

    it('uses one fulfillment context for pickup statuses, stages and action wording', () => {
        const pickup = getFulfillmentContext('PICKUP_SCHOOL');
        expect(pickup.startLabel).toBe('Bắt đầu chuẩn bị');
        expect(pickup.completeLabel).toBe('Đã bàn giao');
        expect(pickup.stages.map((stage) => stage.label)).toEqual(['Chờ nhận', 'Đã phân công', 'Đang chuẩn bị', 'Đã bàn giao']);
        expect(getFulfillmentContext('DELIVERY').stages.map((stage) => stage.label)).toEqual(['Chờ nhận', 'Đã phân công', 'Đang giao', 'Đã giao']);
    });
});

describe('shipment response contract', () => {
    it.each([9750000, 0, null])('keeps the unpaginated server amount %s when normalizing shipments', (totalAmountVnd) => {
        expect(normalizeShipmentPage({ total: 25, page: 2, limit: 12, data: [], totalAmountVnd } as Parameters<typeof normalizeShipmentPage>[0])).toMatchObject({ total: 25, totalAmountVnd });
    });

    it('reads the order nested in my shipments and keeps shipment status separate', () => {
        const result = normalizeShipmentPage({ total: 25, page: 2, limit: 20, data: [{
            id: 'shipment-1', status: 'IN_TRANSIT', assigned_user_id: 'shipper-1', assigned_name: 'Nguyễn Minh An',
            order: { code: 'OIY-1', full_name: 'Khách', order_status: 'FULFILLING', items: [{ title: 'Áo', quantity: 2, unit_price_vnd: 100000, line_total_vnd: 200000 }] },
        }] });
        expect(result.total).toBe(25);
        expect(result.page).toBe(2);
        expect(result.data[0]).toMatchObject({ code: 'OIY-1', full_name: 'Khách', shipment: { status: 'IN_TRANSIT', assigned_user_id: 'shipper-1', assigned_name: 'Nguyễn Minh An' } });
        expect(result.data[0].items).toHaveLength(1);
    });

    it('supports unassigned order rows without crashing when items are absent', () => {
        const result = normalizeShipmentPage({ total: 1, page: 1, limit: 20, data: [{ code: 'OIY-2', shipment: null }] });
        expect(result.data[0].items).toEqual([]);
        expect(result.data[0].shipment?.status).toBe('PENDING');
    });

    it('uses the item title snapshot returned by shipment endpoints', () => {
        const result = normalizeShipmentPage({ total: 1, page: 1, limit: 20, data: [{
            code: 'OIY-3', items: [{ title_snapshot: 'Áo IT', quantity: 1, unit_price_vnd: 100000, line_total_vnd: 100000 }],
        }] });
        expect(result.data[0].items[0].title).toBe('Áo IT');
    });
});

describe('delivery actions', () => {
    it('only offers the next valid actions', () => {
        expect(getDeliveryActions('PENDING', 'PAID')).toEqual({ canAssign: true, canStart: false, canComplete: false, canFail: false });
        expect(getDeliveryActions('ASSIGNED', 'PAID').canStart).toBe(true);
        expect(getDeliveryActions('IN_TRANSIT', 'FULFILLING')).toMatchObject({ canStart: false, canComplete: true, canFail: true });
    });

    it.each(['FULFILLED', 'CANCELLED'])('never changes a terminal %s order', (status) => {
        expect(Object.values(getDeliveryActions('ASSIGNED', status))).not.toContain(true);
    });

    it('does not allow completing a failed or unknown shipment', () => {
        expect(getDeliveryActions('FAILED', 'DELIVERY_FAILED').canComplete).toBe(false);
        expect(Object.values(getDeliveryActions(undefined, 'PAID'))).not.toContain(true);
    });
});

describe('team overview', () => {
    it('counts actual order lifecycle statuses without treating fulfilled/failed orders as pending', () => {
        const overview = getTeamOverview([{ total_orders: 10, total_revenue_vnd: 500000, orders_by_status: { FULFILLED: 5, DELIVERY_FAILED: 2, CANCELLED: 1, PAID: 2 } }]);
        expect(overview).toMatchObject({ totalOrders: 10, completedOrders: 5, pendingOrders: 2, failedOrders: 3, successRate: 50 });
    });
});
