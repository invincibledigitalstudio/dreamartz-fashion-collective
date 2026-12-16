import { describe, expect, it } from "vitest";
import { passwordSchema, safeRedirect, signUpSchema } from "./auth";

const valid = {
  full_name: "Aanya Rao",
  account_type: "model",
  city: "Mumbai",
  state: "Maharashtra",
  gender: "female",
  birth_date: "2000-05-01",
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

  it("accepts model measurements entered in inches", () => {\n    expect(signUpSchema.safeParse({ ...valid, height_in: "68.9", bust_in: "34.5", waist_in: "26.0", hips_in: "36.0" }).success).toBe(true);\n    expect(signUpSchema.safeParse({ ...valid, height_in: "175" }).success).toBe(false);\n  });\n\n  it("keeps Parent / Guardian as a child-management option, not a standalone join category", () => {\n    expect(signUpSchema.safeParse({ ...valid, account_type: "guardian", birth_date: "" }).success).toBe(false);\n  });\n\n  it("requires a city", () => {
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
