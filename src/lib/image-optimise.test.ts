import { describe, expect, it } from "vitest";
import { AVATAR_IMAGE, PORTFOLIO_IMAGE, fitWithin, optimisedPaths } from "./image-optimise";

describe("fitWithin", () => {
  it("shrinks a portrait photo so its long edge is 2048px and keeps the 2:3 shape", () => {
    expect(fitWithin(4000, 6000, PORTFOLIO_IMAGE.full.maxEdge)).toEqual({ width: 1365, height: 2048 });
  });
  it("shrinks a landscape photo by its width", () => {
    expect(fitWithin(6000, 4000, 2048)).toEqual({ width: 2048, height: 1365 });
  });
  it("never enlarges a small photo", () => {
    expect(fitWithin(800, 1200, 2048)).toEqual({ width: 800, height: 1200 });
  });
  it("makes portfolio thumbnails 1080px on the long edge", () => {
    expect(fitWithin(1365, 2048, PORTFOLIO_IMAGE.thumb.maxEdge)).toEqual({ width: 720, height: 1080 });
  });
  it("makes profile-photo thumbnails 480px on the long edge", () => {
    expect(fitWithin(1050, 1400, AVATAR_IMAGE.thumb.maxEdge)).toEqual({ width: 360, height: 480 });
  });
  it("rejects an image with no size", () => {
    expect(() => fitWithin(0, 100, 2048)).toThrow();
  });
});

describe("optimisedPaths", () => {
  it("keeps the photo and its thumbnail in the member's own folder", () => {
    expect(optimisedPaths("u1", "abc", "image/webp")).toEqual({ path: "u1/abc.webp", thumbPath: "u1/abc-thumb.webp" });
  });
  it("uses .jpg when the browser had to fall back to JPEG", () => {
    expect(optimisedPaths("u1", "abc", "image/jpeg", "avatar-").thumbPath).toBe("u1/avatar-abc-thumb.jpg");
  });
});
