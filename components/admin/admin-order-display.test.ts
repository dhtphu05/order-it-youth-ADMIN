import { describe, expect, it } from "vitest";
import {
  canDeleteOrder,
  formatCurrency,
  formatDateTime,
  getErrorMessage,
  getItemTitle,
  getOrderId,
  getReferralCode,
  getTeamName,
  getTeamNote,
  type OrderListItem,
} from "./admin-order-display";

// These records represent the aliases accepted from older order snapshots.
const order = (fields: Record<string, unknown>): Partial<OrderListItem> =>
  fields as Partial<OrderListItem>;
const item = (fields: Record<string, unknown>) =>
  ({
    unit_price_vnd: 30000,
    quantity: 1,
    line_total_vnd: 30000,
    ...fields,
  }) as Parameters<typeof getItemTitle>[0];

describe("order display fallbacks", () => {
  it("keeps missing amounts distinct from a real zero amount", () => {
    expect(formatCurrency()).toBe("—");
    expect(formatCurrency(0)).toBe("0đ");
    expect(formatCurrency(127000)).toBe("127.000đ");
  });

  it("handles missing dates and preserves unparseable source data", () => {
    expect(formatDateTime()).toBe("—");
    expect(formatDateTime("")).toBe("—");
    expect(formatDateTime("chưa xác định")).toBe("chưa xác định");
    const formatted = formatDateTime("2026-12-03T09:15:00");
    expect(formatted).toContain("3/12/2026");
    expect(formatted).toContain("09:15:00");
  });

  it.each([
    "referral_code",
    "referralCode",
    "team_referral_code",
    "teamReferralCode",
  ])("reads referral codes from %s snapshots", (key) => {
    expect(getReferralCode(order({ [key]: "TEAM-12" }))).toBe("TEAM-12");
  });

  it("does not invent a referral code when data is absent or malformed", () => {
    expect(getReferralCode()).toBeUndefined();
    expect(
      getReferralCode(order({ referralCode: "  ", team_referral_code: 42 })),
    ).toBeUndefined();
    expect(
      getReferralCode(
        order({ referral_code: "first", referralCode: "second" }),
      ),
    ).toBe("first");
  });

  it.each(["note", "team_note", "teamNote", "customer_note", "customerNote"])(
    "reads team notes from %s snapshots",
    (key) => {
      expect(getTeamNote(order({ [key]: "Giao sau 16 giờ" }))).toBe(
        "Giao sau 16 giờ",
      );
    },
  );

  it("prefers the original note and tolerates missing note data", () => {
    expect(getTeamNote()).toBeUndefined();
    expect(getTeamNote({})).toBeUndefined();
    expect(
      getTeamNote({ note: "Ghi chú khách", team_note: "Ghi chú đội" }),
    ).toBe("Ghi chú khách");
  });

  it.each([
    "title_snapshot",
    "titleSnapshot",
    "product_title",
    "productTitle",
    "title",
  ])("keeps the purchased item name from %s", (key) => {
    expect(getItemTitle(item({ [key]: "Áo IT Youth" }))).toBe("Áo Gây quỹ XTN 2027");
  });

  it("prefers the saved item title over a current catalog name", () => {
    expect(
      getItemTitle(item({ title_snapshot: "Tên lúc mua", title: "Tên mới" })),
    ).toBe("Tên lúc mua");
    expect(getItemTitle(item({}))).toBe("—");
  });

  it.each([
    "team_name",
    "teamName",
    "assigned_team_name",
    "owner_team_name",
    "ownerTeamName",
  ])("reads explicit team names from %s", (key) => {
    expect(getTeamName(order({ [key]: "Đội Công nghệ" }))).toBe(
      "Đội Công nghệ",
    );
  });

  it("reads nested team labels before using a referral fallback", () => {
    expect(
      getTeamName(
        order({
          team: { display_name: "Đội hiển thị", name: "Tên nội bộ" },
          referral_code: "TEAM-1",
        }),
      ),
    ).toBe("Đội hiển thị");
    expect(getTeamName(order({ team: { displayName: "Đội camel" } }))).toBe(
      "Đội camel",
    );
    expect(getTeamName(order({ owner_team: { name: "Đội sở hữu" } }))).toBe(
      "Đội sở hữu",
    );
    expect(getTeamName(order({ team: {}, referral_code: "team_12" }))).toBe(
      "Team 12",
    );
    expect(getTeamName(order({ referral_code: "KHOA-CNTT" }))).toBe(
      "KHOA-CNTT",
    );
  });

  it("leaves the team unknown when no readable label or referral is available", () => {
    expect(getTeamName()).toBeUndefined();
    expect(getTeamName({})).toBeUndefined();
    expect(
      getTeamName(order({ team_name: " ", team: { name: 123 } })),
    ).toBeUndefined();
  });

  it("prefers database IDs and falls back through legacy IDs to the order code", () => {
    expect(
      getOrderId(order({ id: "uuid", _id: "legacy", code: "IT001" })),
    ).toBe("uuid");
    expect(getOrderId(order({ _id: "legacy", code: "IT001" }))).toBe("legacy");
    expect(getOrderId({ code: "IT001" })).toBe("IT001");
    expect(getOrderId()).toBeUndefined();
  });

  it("only offers deletion for active order lifecycle states", () => {
    for (const status of [
      "CREATED",
      "PAID",
      "FULFILLING",
      "DELIVERY_FAILED",
    ] as const)
      expect(canDeleteOrder(status)).toBe(true);
    expect(canDeleteOrder("FULFILLED")).toBe(false);
    expect(canDeleteOrder("CANCELLED")).toBe(false);
    expect(canDeleteOrder()).toBe(false);
  });
});

describe("actionable order errors", () => {
  it("uses the backend message ahead of a generic Axios status message", () => {
    expect(
      getErrorMessage({
        message: "Request failed with status code 400",
        response: { data: { message: "Đơn không còn chờ thanh toán." } },
      }),
    ).toBe("Đơn không còn chờ thanh toán.");
  });

  it("combines validation errors into one readable message", () => {
    expect(
      getErrorMessage({
        response: {
          data: { message: ["Thiếu ghi chú", "Lý do không hợp lệ"] },
        },
      }),
    ).toBe("Thiếu ghi chú, Lý do không hợp lệ");
  });

  it("handles ordinary errors, DTO messages, plain strings and unknown errors", () => {
    expect(getErrorMessage(new Error("Mất kết nối"))).toBe("Mất kết nối");
    expect(getErrorMessage({ message: "Không tìm thấy đơn" })).toBe(
      "Không tìm thấy đơn",
    );
    expect(getErrorMessage("Vui lòng thử lại")).toBe("Vui lòng thử lại");
    expect(getErrorMessage(null)).toBe("Đã có lỗi xảy ra");
    expect(getErrorMessage({ response: { data: {} } })).toBe(
      "Đã có lỗi xảy ra",
    );
  });
});
