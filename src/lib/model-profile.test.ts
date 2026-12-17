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
  city: "Mumbai",
  state: "Maharashtra",
  country: "India",
  contact_phone: "+919876543210",
  whatsapp_number: "+919876543210",
  experience_years: 3,
  categories: ["Runway"],
  skills: ["Catwalk"],
  gender: "female",
  show_gender: true,
  birth_date: "2000-05-01",
  show_age: false,
  height_in: 68.9,
  show_height: true,
  bust_in: 34.5,
  chest_in: null,
  waist_in: 26,
  hips_in: 36,
  clothing_size: "M",
  hair_colour: "Black",
  eye_colour: "Brown",
  instagram_url: "https://instagram.com/aarav",
  website_url: "https://aanya.in",
};

describe("model profile rules", () => {
  it("accepts a complete profile", () => {
    expect(modelProfileSchema.safeParse(valid).success).toBe(true);
  });
  it("keeps WhatsApp optional while requiring the contact phone", () => {
    expect(modelProfileSchema.safeParse({ ...valid, whatsapp_number: "" }).success).toBe(true);
    expect(modelProfileSchema.safeParse({ ...valid, contact_phone: "" }).success).toBe(false);
  });
  it("keeps biography optional", () => {
    const { bio: _bio, ...withoutBio } = valid;
    expect(modelProfileSchema.safeParse(withoutBio).success).toBe(true);
  });
  it("requires all listed profile details", () => {
    expect(modelProfileSchema.safeParse({ ...valid, city: "" }).success).toBe(false);
    expect(modelProfileSchema.safeParse({ ...valid, contact_phone: "" }).success).toBe(false);
    expect(modelProfileSchema.safeParse({ ...valid, clothing_size: "" }).success).toBe(false);
    expect(modelProfileSchema.safeParse({ ...valid, categories: [] }).success).toBe(false);
  });
  it("only accepts heights from 39.4 to 90.6 inches", () => {
    expect(modelProfileSchema.safeParse({ ...valid, height_in: 39 }).success).toBe(false);
    expect(modelProfileSchema.safeParse({ ...valid, height_in: 91 }).success).toBe(false);
    expect(modelProfileSchema.safeParse({ ...valid, height_in: 90.6 }).success).toBe(true);
  });
  it("requires the applicable gender-based measurement", () => {
    expect(modelProfileSchema.safeParse({ ...valid, bust_in: null }).success).toBe(false);
    expect(modelProfileSchema.safeParse({ ...valid, gender: "male", bust_in: null, chest_in: 40 }).success).toBe(true);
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
  it("allows 7 regular or 20 Premium portfolio photos", () => {
    expect(MAX_PORTFOLIO_PHOTOS).toBe(7);
    expect(PREMIUM_PORTFOLIO_PHOTOS).toBe(20);
  });
  it("only keeps the photos that fit in the free slots", () => {
    expect(fitToRemainingSlots(["a", "b", "c", "d"], 5)).toEqual({ accepted: ["a", "b"], skipped: 2 });
    expect(fitToRemainingSlots(["a", "b"], 0)).toEqual({ accepted: ["a", "b"], skipped: 0 });
  });
  it("accepts nothing once 7 regular photos are uploaded", () => {
    expect(fitToRemainingSlots(["a"], 7)).toEqual({ accepted: [], skipped: 1 });
    expect(fitToRemainingSlots(["a"], 20)).toEqual({ accepted: [], skipped: 1 });
  });
  it("shows the counter and the limit message", () => {
    expect(portfolioCounter(6)).toBe("6 / 7 photos uploaded");
    expect(PORTFOLIO_LIMIT_MESSAGE).toBe("You have reached your portfolio limit of 7 photos. Please delete an existing photo to upload another.");
  });
  it("recognises the database's portfolio-full refusal", () => {
    expect(isPortfolioLimitError({ message: "PORTFOLIO_LIMIT_REACHED" })).toBe(true);
    expect(isPortfolioLimitError({ message: "permission denied" })).toBe(false);
  });
});
