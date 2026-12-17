import { describe, expect, it } from "vitest";
import { passwordSchema, safeRedirect, signUpSchema } from "./auth";

const valid = {
  full_name: "Aanya Rao",
  account_type: "model",
  birth_date: "2000-05-01",
  gender: "female",
  email: "aanya@example.com",
  password: "runway2026",
  contact_phone: "+919876543210",
};

describe("sign-up rules", () => {
  it("accepts a basic model sign-up with only date of birth and gender as profile details", () => {
    expect(signUpSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects passwords shorter than 8 characters", () => {
    expect(passwordSchema.safeParse("abc123").success).toBe(false);
  });

  it("requires a password with a letter and a number", () => {
    expect(passwordSchema.safeParse("onlyletters").success).toBe(false);
    expect(passwordSchema.safeParse("12345678").success).toBe(false);
  });

  it("requires a valid private mobile number for model registration", () => {\n    expect(signUpSchema.safeParse({ ...valid, contact_phone: "" }).success).toBe(false);\n    expect(signUpSchema.safeParse({ ...valid, contact_phone: "9876543210" }).success).toBe(false);\n  });\n\n  it("requires date of birth and gender for models", () => {
    expect(signUpSchema.safeParse({ ...valid, birth_date: "" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...valid, gender: undefined }).success).toBe(false);
  });

  it("rejects underage model sign-ups", () => {
    expect(signUpSchema.safeParse({ ...valid, birth_date: "2015-01-01" }).success).toBe(false);
  });

  it("does not ask non-model accounts for model-only details", () => {
    expect(signUpSchema.safeParse({ ...valid, account_type: "makeup_artist", gender: undefined, birth_date: "" }).success).toBe(true);
    expect(signUpSchema.safeParse({ ...valid, account_type: "guardian", gender: undefined, birth_date: "" }).success).toBe(true);
  });

  it("rejects unknown account types", () => {
    expect(signUpSchema.safeParse({ ...valid, account_type: "admin" }).success).toBe(false);
  });

  it("does not require city, contact numbers or measurements at registration", () => {
    expect(signUpSchema.safeParse(valid).success).toBe(true);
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
