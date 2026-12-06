import { describe, expect, it } from "vitest";
import { pendingAccess, registrationAccepted, safeRegistrationError } from "./registration";
import { signupResult } from "../../supabase/functions/register-member/result";
import { MAX_PORTFOLIO_PHOTOS, PREMIUM_PORTFOLIO_PHOTOS, fitToRemainingSlots } from "./model-profile";

describe("registration receipt", () => {
  it("returns a real failure status when signup fails even with a user object", () => {
    const result = signupResult({ id: "test" }, { code: "unexpected_failure", status: 500 });
    expect(result.status).toBe(400);
    expect(registrationAccepted(result.body, null)).toBe(false);
  });
  it("requires a created user for success", () => {
    expect(signupResult(null, null).status).toBe(400);
    expect(registrationAccepted({ accepted: true }, null)).toBe(false);
    expect(registrationAccepted(signupResult({ id: "test", identities: [{}] }, null).body, null)).toBe(true);
  });
  it("rejects duplicate-account obfuscated user responses", () => {
    expect(signupResult({ id: "test", identities: [] }, null).status).toBe(400);
  });
  it("never accepts a successful receipt accompanied by a transport error", () => {
    expect(registrationAccepted({ accepted: true, user_created: true }, new Error("failed"))).toBe(false);
  });
  it("does not expose provider details", () => {
    expect(safeRegistrationError({ error: "private provider details" })).not.toContain("private provider details");
  });
  it("propagates rate limiting as a non-success", () => {
    expect(signupResult(null, { status: 429 }).status).toBe(429);
  });
});

describe("pending account restrictions", () => {
  it("allows private owner editing and uploads while pending", () => {
    expect(pendingAccess("pending").editOwnProfile).toBe(true);
    expect(pendingAccess("pending").uploadOwnPhotosPrivately).toBe(true);
  });
  it.each(["pending", "rejected", "changes_requested", null, undefined, "email_verified"])("blocks restricted actions for %s", status => {
    const access = pendingAccess(status);
    expect([access.publish, access.chat, access.react, access.apply]).toEqual([false, false, false, false]);
  });
  it("allows chat and casting applications during verified provisional access only", () => {
    const access = pendingAccess("pending", true, "model");
    expect(access.chat).toBe(true);
    expect(access.apply).toBe(true);
    expect(access.publish).toBe(false);
    expect(access.react).toBe(false);
  });
  it("does not grant Model provisional casting access to guardian accounts", () => {
    // Guardian chat follows existing member rules; the 24-hour Model entitlement does not apply.
    expect(pendingAccess("pending", true, "guardian").apply).toBe(false);
    expect(pendingAccess("pending", true, "guardian").publish).toBe(false);
  });
  it("preserves member chat access for non-model account categories", () => {
    expect(pendingAccess("not_applicable", false, "brand").chat).toBe(true);
  });
  it("recognises only explicit approval for model profile publication", () => {
    expect(pendingAccess("approved", false, "model").chat).toBe(true);
    expect(pendingAccess("approved", false, "model").publish).toBe(true);
  });
  it("preserves 7 regular / 20 premium portfolio limits", () => {
    expect(MAX_PORTFOLIO_PHOTOS).toBe(7);
    expect(PREMIUM_PORTFOLIO_PHOTOS).toBe(20);
    expect(fitToRemainingSlots([1], 7).accepted).toEqual([]);
    expect(fitToRemainingSlots([1, 2], 19, 20).accepted).toEqual([1]);
  });
});