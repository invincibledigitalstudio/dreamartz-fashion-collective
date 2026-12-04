import { describe, expect, it } from "vitest";
import { isCacheablePublicNavigation, shouldDisableAppWorker } from "./pwa-safety";

describe("Public-only offline cache", () => {
  it("allows only the two static editorial pages without search state", () => {
    expect(isCacheablePublicNavigation(new URL("https://dreamartz.example/"))).toBe(true);
    expect(isCacheablePublicNavigation(new URL("https://dreamartz.example/about"))).toBe(true);
    for (const path of ["/chat", "/account", "/model-profile", "/models/real-id", "/login", "/join", "/premium-models", "/discover", "/api/public/messages", "/?token=private", "/~oauth"]) {
      expect(isCacheablePublicNavigation(new URL(path, "https://dreamartz.example")), path).toBe(false);
    }
  });
  it("refuses worker registration in development, frames and all preview hosts", () => {
    const base = { production: true, hostname: "dreamartz.example", framed: false, search: "" };
    expect(shouldDisableAppWorker(base)).toBe(false);
    expect(shouldDisableAppWorker({ ...base, production: false })).toBe(true);
    expect(shouldDisableAppWorker({ ...base, framed: true })).toBe(true);
    expect(shouldDisableAppWorker({ ...base, search: "?sw=off" })).toBe(true);
    for (const hostname of ["id-preview--project.lovable.app", "preview-2--project.gpt-eng.com", "project--project-dev.lovable.app", "demo.lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"]) {
      expect(shouldDisableAppWorker({ ...base, hostname }), hostname).toBe(true);
    }
    expect(shouldDisableAppWorker({ ...base, hostname: "preview-v2--shop.example.com" })).toBe(false);
  });
});