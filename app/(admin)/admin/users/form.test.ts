import { describe, expect, it } from "vitest";
import { userFormSchema } from "./form";

const validUser = {
  full_name: "Nguyễn Văn A",
  email: "a@example.com",
  phone: "",
  password: "secret123",
  role: "STAFF",
};

describe("admin user creation form", () => {
  it("rejects a whitespace-only name and malformed email before submitting", () => {
    expect(
      userFormSchema.safeParse({ ...validUser, full_name: "   " }).success,
    ).toBe(false);
    expect(
      userFormSchema.safeParse({ ...validUser, email: "a@" }).success,
    ).toBe(false);
  });

  it("rejects short passwords and unsupported account roles", () => {
    expect(
      userFormSchema.safeParse({ ...validUser, password: "12345" }).success,
    ).toBe(false);
    expect(
      userFormSchema.safeParse({ ...validUser, role: "MANAGER" }).success,
    ).toBe(false);
    expect(
      userFormSchema.safeParse({ ...validUser, role: "SHIPPER" }).success,
    ).toBe(false);
  });

  it("trims profile fields while preserving the exact password", () => {
    expect(
      userFormSchema.parse({
        ...validUser,
        full_name: "  Nguyễn Văn A  ",
        email: " a@example.com ",
        phone: " 0901234567 ",
        password: " secret123 ",
      }),
    ).toEqual({ ...validUser, phone: "0901234567", password: " secret123 " });
  });
});
