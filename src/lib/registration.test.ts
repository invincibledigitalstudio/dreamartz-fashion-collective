import { describe, expect, it } from "vitest";
import { pendingAccess, registrationAccepted, safeRegistrationError } from "./registration";
import { signupResult } from "../../supabase/functions/register-member/result";
import { MAX_PORTFOLIO_PHOTOS, PREMIUM_PORTFOLIO_PHOTOS, fitToRemainingSlots } from "./model-profile";

describe("registration receipt", () => {
  it("accepts both new registrations and successful rejected-account resubmissions", () => {
    expect(registrationAccepted({ accepted: true, user_created: true }, null)).toBe(true);
    expect(registrationAccepted({ accepted: true, user_created: false }, null)).toBe(true);
  });
  it("rejects failed signup and duplicate-account obfuscated responses", () => {
    expect(signupResult({ id: "test" }, { code: "unexpected_failure", status: 500 }).status).toBe(400);
    expect(registrationAccepted({ accepted: true, user_created: true }, new Error("failed"))).toBe(false);
    expect(signupResult({ id: "test", identities: [] }, null).status).toBe(400);
  });
  it("does not expose provider details", () => {
    expect(safeRegistrationError({ error: "private provider details" })).not.toContain("private provider details");
  });
  it("propagates rate limiting as a non-success", () => {
    expect(signupResult(null, { status: 429 }).status).toBe(429);
  });
});

describe("24-hour provisional member access", () => {
  const now = Date.parse("2026-12-08T12:00:00Z");
  const started = "2026-12-08T00:00:00Z";
  it("allows pending members to use chat, reactions and casting applications for 24 hours", () => {
    const access = pendingAccess("pending", started, now);
    expect([access.chat, access.react, access.apply, access.provisional]).toEqual([true, true, true, true]);
    expect(access.publish).toBe(false);
  });
  it("pauses restricted features after the 24-hour window", () => {
    const access = pendingAccess("pending", started, now + 12 * 60 * 60 * 1000);
    expect([access.chat, access.react, access.apply, access.provisional]).toEqual([false, false, false, false]);
  });
  it.each(["rejected", "changes_requested", null, undefined, "email_verified"])("does not grant provisional access for %s", status => {
    const access = pendingAccess(status, started, now);
    expect([access.chat, access.react, access.apply]).toEqual([false, false, false]);
  });
  it("keeps approved members enabled without a provisional timestamp", () => {
    expect(pendingAccess("approved").chat).toBe(true);
  });
  it("preserves private profile editing and uploads", () => {
    expect(pendingAccess("pending").editOwnProfile).toBe(true);
    expect(pendingAccess("pending").uploadOwnPhotosPrivately).toBe(true);
  });
  it("preserves 7 regular / 20 premium portfolio limits", () => {
    expect(MAX_PORTFOLIO_PHOTOS).toBe(7);
    expect(PREMIUM_PORTFOLIO_PHOTOS).toBe(20);
    expect(fitToRemainingSlots([1], 7).accepted).toEqual([]);
    expect(fitToRemainingSlots([1, 2], 19, 20).accepted).toEqual([1]);
  });
});
