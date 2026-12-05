import { describe, expect, it } from "vitest";
import {
  isWebLink,
  modelProfileSchema,
  normalizeInstagram,
  normalizeWebsite,
  parseTags,
  photoFileError,
  movePhoto,
  MAX_PORTFOLIO_PHOTOS,
  PREMIUM_PORTFOLIO_PHOTOS,
  PORTFOLIO_LIMIT_MESSAGE,
  fitToRemainingSlots,
  isPortfolioLimitError,
  portfolioCounter,
} from "./model-profile";

const valid = {
  bio: "Mumbai-based runway model.",
  experience_years: 3,
  categories: ["Runway"],
  skills: ["Catwalk"],
  gender: "female",
  show_gender: true,
  birth_date: "2000-05-01",
  show_age: false,
  height_cm: 175,
  show_height: true,
  instagram_url: "https://instagram.com/aarav",
  website_url: null,
};

describe("model profile rules", () => {
  it("accepts a complete profile", () => {
    expect(modelProfileSchema.safeParse(valid).success).toBe(true);
  });
  it("limits the biography to 2,000 characters", () => {
    expect(modelProfileSchema.safeParse({ ...valid, bio: "a".repeat(2001) }).success).toBe(false);
  });
  it("only accepts heights from 100 to 230 cm", () => {
    expect(modelProfileSchema.safeParse({ ...valid, height_cm: 99 }).success).toBe(false);
    expect(modelProfileSchema.safeParse({ ...valid, height_cm: 231 }).success).toBe(false);
    expect(modelProfileSchema.safeParse({ ...valid, height_cm: 230 }).success).toBe(true);
  });
  it("rejects a birth date in the future", () => {
    expect(modelProfileSchema.safeParse({ ...valid, birth_date: "2999-01-01" }).success).toBe(false);
  });
  it("rejects script links", () => {
    expect(modelProfileSchema.safeParse({ ...valid, website_url: "javascript:alert(1)" }).success).toBe(false);
    expect(isWebLink("javascript:alert(1)")).toBe(false);
  });
  it("allows at most 20 skills", () => {
    expect(modelProfileSchema.safeParse({ ...valid, skills: Array.from({ length: 21 }, (_, i) => `s${i}`) }).success).toBe(false);
  });
});

describe("helpers", () => {
  it("cleans comma-separated skills", () => {
    expect(parseTags(" Catwalk, catwalk ,  Acting,, ")).toEqual(["Catwalk", "Acting"]);
  });
  it("turns an Instagram handle into a link", () => {
    expect(normalizeInstagram("@aarav.k")).toBe("https://instagram.com/aarav.k");
    expect(normalizeInstagram("")).toBeNull();
    expect(normalizeWebsite("aarav.in")).toBe("https://aarav.in");
  });
  it("only accepts JPG, PNG or WebP photos up to 10 MB", () => {
    expect(photoFileError({ type: "image/jpeg", size: 10 * 1024 * 1024 })).toBeNull();
    expect(photoFileError({ type: "image/jpeg", size: 10 * 1024 * 1024 + 1 })).not.toBeNull();
    expect(photoFileError({ type: "image/gif", size: 100 })).not.toBeNull();
  });
  it("moves a photo one place and renumbers only what changed", () => {
    const photos = [
      { id: "a", sort_order: 0 },
      { id: "b", sort_order: 1 },
      { id: "c", sort_order: 2 },
    ];
    expect(movePhoto(photos, "b", -1)).toEqual([
      { id: "b", sort_order: 0 },
      { id: "a", sort_order: 1 },
    ]);
    expect(movePhoto(photos, "a", -1)).toEqual([]);
    expect(movePhoto(photos, "c", 1)).toEqual([]);
  });
});

describe("portfolio photo limit", () => {
  it("allows at most 7 photos for regular members and 20 for Premium members", () => {
    expect(MAX_PORTFOLIO_PHOTOS).toBe(7);
    expect(PREMIUM_PORTFOLIO_PHOTOS).toBe(20);
  });
  it("only keeps the photos that fit in the free slots", () => {
    expect(fitToRemainingSlots(["a", "b", "c", "d"], 13)).toEqual({ accepted: ["a", "b"], skipped: 2 });
    expect(fitToRemainingSlots(["a", "b"], 0)).toEqual({ accepted: ["a", "b"], skipped: 0 });
  });
  it("enforces the regular-member limit of 7 photos", () => {
    expect(fitToRemainingSlots(["a"], 7)).toEqual({ accepted: [], skipped: 1 });
  });
  it("enforces the Premium limit of 20 photos", () => {
    expect(fitToRemainingSlots(["a"], 19, PREMIUM_PORTFOLIO_PHOTOS)).toEqual({ accepted: ["a"], skipped: 0 });
    expect(fitToRemainingSlots(["a"], 20, PREMIUM_PORTFOLIO_PHOTOS)).toEqual({ accepted: [], skipped: 1 });
  });
  it("shows the regular and Premium counters and regular limit message", () => {
    expect(portfolioCounter(7)).toBe("7 / 7 photos uploaded");
    expect(portfolioCounter(20, PREMIUM_PORTFOLIO_PHOTOS)).toBe("20 / 20 photos uploaded");
    expect(PORTFOLIO_LIMIT_MESSAGE).toBe(
      "You have reached your portfolio limit of 7 photos. Please delete an existing photo to upload another.",
    );
  });
  it("recognises the database's portfolio-full refusal", () => {
    expect(isPortfolioLimitError({ message: "PORTFOLIO_LIMIT_REACHED" })).toBe(true);
    expect(isPortfolioLimitError({ message: "permission denied" })).toBe(false);
  });
});
