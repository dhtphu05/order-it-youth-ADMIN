import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Currency, displayMoney, money } from "./leaderboard-presentation";

describe("leaderboard currency presentation", () => {
  it.each([
    [6465000, money(6465000)],
    [1_000_000_000, "1 tỷ ₫"],
    [1_500_000_000, "1,5 tỷ ₫"],
    [1_000_000_000_000, "1 nghìn tỷ ₫"],
    [2_500_000_000_000_000, "2,5 triệu tỷ ₫"],
    [Number.MAX_SAFE_INTEGER, "9,01 triệu tỷ ₫"],
  ])("formats %s without an unbounded line of digits", (value, expected) => {
    expect(displayMoney(value as number)).toBe(expected);
  });

  it("preserves the exact large amount for assistive technology and in the tooltip", () => {
    const full = money(Number.MAX_SAFE_INTEGER);
    render(<Currency value={Number.MAX_SAFE_INTEGER} />);
    expect(
      screen.getByTitle(full, { normalizer: (value) => value }),
    ).toHaveTextContent("9,01 triệu tỷ ₫");
    expect(screen.getByText("9,01 triệu tỷ ₫")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(
      screen.getByText(full, { normalizer: (value) => value }),
    ).not.toHaveAttribute("aria-hidden", "true");
  });
});
