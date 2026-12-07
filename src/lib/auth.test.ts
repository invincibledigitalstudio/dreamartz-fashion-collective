import { describe, expect, it } from "vitest";
import { passwordSchema, safeRedirect, signUpSchema } from "./auth";

const valid = {
  full_name: "Aanya Rao",
  date_of_birth: "1990-01-01",
  account_type: "model",
  city: "Mumbai",
  state: "Maharashtra",
  gender: "female",
  contact_phone: "+919876543210",
  whatsapp_number: "+919876543210",
  country: "India",
  email: "aanya@example.com",
  password: "runway2026",
};

describe("sign-up rules", () => {
  it("accepts a complete sign-up", () => {
    expect(signUpSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects passwords shorter than 8 characters", () => {
    expect(passwordSchema.safeParse("abc123").success).toBe(false);
  });

  it("requires a password with a letter and a number", () => {
    expect(passwordSchema.safeParse("onlyletters").success).toBe(false);
    expect(passwordSchema.safeParse("12345678").success).toBe(false);
  });

  it("only accepts the six DREAMARTZ account types", () => {
    expect(signUpSchema.safeParse({ ...valid, account_type: "admin" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...valid, account_type: "makeup_artist", gender: undefined }).success).toBe(true);
  });

  it("requires a valid date of birth and rejects under-18 registrations", () => {
    const { date_of_birth: _dateOfBirth, ...withoutBirthDate } = valid;
    expect(signUpSchema.safeParse(withoutBirthDate).success).toBe(false);
    expect(signUpSchema.safeParse({ ...valid, date_of_birth: "2015-06-01" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...valid, date_of_birth: "2099-01-01" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...valid, date_of_birth: "1990-02-31" }).success).toBe(false);
  });

  it("requires a city", () => {
    expect(signUpSchema.safeParse({ ...valid, city: "" }).success).toBe(false);
  });
});

describe("post sign-in redirect", () => {
  it("keeps same-site paths", () => {
    expect(safeRedirect("/castings")).toBe("/castings");
  });

  it("blocks other websites", () => {
    expect(safeRedirect("https://evil.example")).toBe("/account");
    expect(safeRedirect("//evil.example")).toBe("/account");
  });
});
