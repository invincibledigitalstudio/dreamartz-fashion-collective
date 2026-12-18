import { describe, expect, it } from "vitest";
import { memberBadges, premiumStatus } from "./member-badges";
describe("independent member recognition", () => {
  it("never grants Premium to a founding-only member", () => expect(memberBadges(false, true)).toEqual(["founding"]));
  it("shows both independently", () => expect(memberBadges(true, true)).toEqual(["premium", "founding"]));
  it("keeps founding recognition after Premium revocation", () => expect(memberBadges(false, true)).not.toContain("premium"));
  it("allows Premium without founding recognition", () => expect(memberBadges(true, false)).toEqual(["premium"]));
  it("fails closed for missing or truthy non-boolean flags", () => expect(memberBadges("true", undefined)).toEqual([]));
});
describe("Premium validity", () => {
  const now = Date.parse("2026-12-18T00:00:00Z");
  it("expires at the exact end time", () => expect(premiumStatus("active", "2026-12-01", "2026-12-18T00:00:00Z", now)).toBe("expired"));
  it("does not activate a future grant", () => expect(premiumStatus("active", "2026-12-19", "2027-01-19", now)).toBe("scheduled"));
  it("never reactivates revoked entitlement", () => expect(premiumStatus("cancelled", "2026-12-01", "2027-01-19", now)).toBe("cancelled"));
});
