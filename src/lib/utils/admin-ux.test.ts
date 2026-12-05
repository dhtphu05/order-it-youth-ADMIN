import { describe, expect, it } from "vitest";
import {
  getOrderCreatedAt,
  parseAdminStatistics,
  validateDateRange,
} from "./admin-ux";

describe("admin statistics contract", () => {
  it("reads API revenue, completed orders, team totals and sorted daily points", () => {
    const stats = parseAdminStatistics(
      {
        total_revenue_vnd: 120000,
        total_orders: 4,
        orders_by_status: { CREATED: 1, PAID: 1, FULFILLED: 2 },
      },
      {
        teams: [
          {
            team: { name: "Đội A" },
            total_orders: 4,
            total_revenue_vnd: 120000,
          },
        ],
      },
      [
        { date: "2026-12-02", revenue: "90000", total_orders: "3" },
        { date: "2026-12-01", revenue: 30000, total_orders: 1 },
      ],
    );
    expect(stats.overview).toEqual({
      totalRevenue: 120000,
      totalOrders: 4,
      fulfilledOrders: 2,
      successRate: 50,
    });
    expect(stats.teamBreakdown).toEqual([
      { team: "Đội A", orders: 4, revenue: 120000 },
    ]);
    expect(stats.revenueByDay.map((day) => day.date)).toEqual([
      "2026-12-01",
      "2026-12-02",
    ]);
    expect(
      stats.statusBreakdown.find((status) => status.status === "FULFILLED")
        ?.orders,
    ).toBe(2);
  });

  it("keeps unavailable payloads distinct from a valid zero result", () => {
    expect(() => parseAdminStatistics(undefined, { teams: [] }, [])).toThrow();
    expect(() =>
      parseAdminStatistics({ total_orders: 0 }, { teams: [] }, []),
    ).toThrow();
    expect(
      parseAdminStatistics(
        { total_revenue_vnd: 0, total_orders: 0, orders_by_status: {} },
        { teams: [] },
        [],
      ).overview.successRate,
    ).toBe(0);
  });

  it("rejects invalid chart values instead of silently drawing them as zero", () => {
    expect(() =>
      parseAdminStatistics(
        { total_revenue_vnd: 0, total_orders: 1, orders_by_status: {} },
        { teams: [] },
        [{ date: "invalid", revenue: 5, total_orders: 1 }],
      ),
    ).toThrow();
  });
});

describe("admin display safeguards", () => {
  it("never substitutes fulfillment or cancellation timestamps for creation", () => {
    expect(
      getOrderCreatedAt({
        fulfilled_at: "2026-12-03",
        cancelled_at: "2026-12-04",
      }),
    ).toBeUndefined();
    expect(
      getOrderCreatedAt({
        created_at: "2026-12-01",
        fulfilled_at: "2026-12-03",
      }),
    ).toBe("2026-12-01");
  });

  it("flags reversed and invalid date ranges", () => {
    expect(validateDateRange("2026-12-03", "2026-12-01")).toBeTruthy();
    expect(validateDateRange("invalid", "2026-12-01")).toBeTruthy();
    expect(validateDateRange("2026-12-01", "2026-12-03")).toBeNull();
  });
});

describe("product write contract", () => {
  it("uses the camelCase donation flag and allows clearing the description", async () => {
    const { productPayload } = await import("./admin-ux");
    expect(productPayload("  Áo gây quỹ  ", "", true)).toEqual({
      name: "Áo gây quỹ",
      description: "",
      isDonationItem: true,
    });
  });
});

describe("order action guards", () => {
  it("offers deletion only with server eligibility for new or cancelled sales", async () => {
    const { canRunOrderAction } = await import("./admin-ux");
    const sale = { order_status: "CREATED", payment_status: "PENDING", seller_name_snapshot: "TNV A" };
    expect(canRunOrderAction("cancel", sale)).toBe(true);
    expect(canRunOrderAction("cancel", { ...sale, payment_status: "SUCCESS" })).toBe(false);
    expect(canRunOrderAction("cancel", { ...sale, order_status: "CANCELLED" })).toBe(false);
    expect(canRunOrderAction("cancel", { ...sale, seller_name_snapshot: null })).toBe(false);
    expect(canRunOrderAction("delete", sale)).toBe(false);
    expect(canRunOrderAction("delete", { ...sale, order_status: "PAID" })).toBe(false);
    expect(canRunOrderAction("delete", { ...sale, can_delete: true })).toBe(true);
    expect(canRunOrderAction("delete", { ...sale, order_status: "CANCELLED", can_delete: true })).toBe(true);
    expect(canRunOrderAction("delete", { ...sale, can_delete: true, deleted_at: "2026-12-05" })).toBe(false);
  });
  it("only permits the next lifecycle actions and excludes cancelled payments", async () => {
    const { canRunOrderAction } = await import("./admin-ux");
    expect(
      canRunOrderAction("start", {
        order_status: "CREATED",
        payment_status: "PENDING",
      }),
    ).toBe(false);
    expect(
      canRunOrderAction("start", {
        order_status: "PAID",
        payment_status: "SUCCESS",
      }),
    ).toBe(true);
    expect(
      canRunOrderAction("retry", {
        order_status: "DELIVERY_FAILED",
        payment_status: "SUCCESS",
      }),
    ).toBe(true);
    expect(
      canRunOrderAction("complete", {
        order_status: "FULFILLING",
        payment_status: "SUCCESS",
      }),
    ).toBe(true);
    expect(
      canRunOrderAction("delete", {
        order_status: "FULFILLED",
        payment_status: "SUCCESS",
      }),
    ).toBe(false);
    expect(
      canRunOrderAction("payment", {
        order_status: "CANCELLED",
        payment_status: "PENDING",
      }),
    ).toBe(false);
  });
});
