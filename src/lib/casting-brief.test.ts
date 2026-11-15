import { describe, expect, it } from "vitest";
import { roughDetailsSchema } from "./casting-brief";

describe("rough casting details", () => {
  it("needs at least 30 characters", () => {
    expect(roughDetailsSchema.safeParse({ details: "need 2 models" }).success).toBe(false);
  });

  it("allows up to 4,000 characters", () => {
    expect(roughDetailsSchema.safeParse({ details: "a".repeat(4000) }).success).toBe(true);
    expect(roughDetailsSchema.safeParse({ details: "a".repeat(4001) }).success).toBe(false);
  });
});
