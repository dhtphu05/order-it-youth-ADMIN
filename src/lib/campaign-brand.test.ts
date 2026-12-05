import { describe, expect, it } from "vitest";
import { campaignLabel } from "./campaign-brand";

describe("campaign labels", () => {
  it.each([
    ["Order IT Youth", "Gây quỹ XTN 2027"],
    ["IT YOUTH", "Gây quỹ XTN 2027"],
    ["Đội IT-YOUTH", "Đội Gây quỹ XTN 2027"],
    ["Móc khóa IT Youth", "Móc khóa Gây quỹ XTN 2027"],
    ["Khoa Công nghệ thông tin", "Khoa Công nghệ thông tin"],
  ])("displays %s with the campaign brand", (label, expected) => {
    expect(campaignLabel(label)).toBe(expected);
  });
});
