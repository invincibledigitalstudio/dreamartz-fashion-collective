/**
 * Browser-side photo optimisation: every portfolio photo and profile photograph is decoded,
 * turned upright (EXIF orientation), resized without distortion, re-encoded as WebP (JPEG when the
 * browser can't write WebP) and given a smaller thumbnail. Re-encoding drops all metadata,
 * including GPS location. Only the optimised files are uploaded — originals never leave the device.
 */

export type ImagePreset = { maxEdge: number; quality: number };
export type ImageVariantSpec = { full: ImagePreset; thumb: ImagePreset };
export type OptimisedType = "image/webp" | "image/jpeg";
export type ImageVariant = { blob: Blob; width: number; height: number; type: OptimisedType };
export type OptimisedImage = { full: ImageVariant; thumb: ImageVariant };

/** Portfolio: sharp enough for full-screen viewing; thumbnails sized for gallery columns on retina screens. */
export const PORTFOLIO_IMAGE: ImageVariantSpec = {
  full: { maxEdge: 2048, quality: 0.85 },
  thumb: { maxEdge: 1080, quality: 0.78 },
};

/** Main profile photograph: large enough for the profile header; small thumbnail for previews and lists. */
export const AVATAR_IMAGE: ImageVariantSpec = {
  full: { maxEdge: 1400, quality: 0.85 },
  thumb: { maxEdge: 480, quality: 0.8 },
};

/** Larger thumbnails than this are refused by the database. */
export const MAX_THUMB_BYTES = 1.5 * 1024 * 1024;
/** Photos larger than this many pixels are refused before decoding to protect phone memory. */
export const MAX_SOURCE_PIXELS = 60_000_000;

export class ImageProcessingError extends Error {}

/** Scale (width, height) down so the longest edge fits maxEdge; never upscales, always keeps the aspect ratio. */
export function fitWithin(width: number, height: number, maxEdge: number): { width: number; height: number } {
  if (!(width > 0 && height > 0)) throw new ImageProcessingError("Invalid image size");
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export const optimisedExtension = (type: OptimisedType) => (type === "image/webp" ? "webp" : "jpg");

/** Storage paths for an optimised photo and its thumbnail inside the member's own folder. */
export function optimisedPaths(userId: string, id: string, type: OptimisedType, prefix = "") {
  const ext = optimisedExtension(type);
  return { path: `${userId}/${prefix}${id}.${ext}`, thumbPath: `${userId}/${prefix}${id}-thumb.${ext}` };
}

type Decoded = { source: CanvasImageSource; width: number; height: number; release: () => void };

async function decode(file: Blob): Promise<Decoded> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, release: () => bmp.close() };
    } catch {
      // fall through to <img> decoding (also applies EXIF orientation in modern browsers)
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new ImageProcessingError("This file couldn't be read as a photo");
  }
}

function draw(src: CanvasImageSource, width: number, height: number, background?: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ImageProcessingError("Your browser couldn't process this photo");
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, width, height);
  return canvas;
}

/** Downscale in halving steps first so large reductions stay sharp instead of aliased. */
function resize(src: CanvasImageSource, sw: number, sh: number, tw: number, th: number): HTMLCanvasElement {
  let current = src;
  let w = sw;
  let h = sh;
  while (w / 2 >= tw && h / 2 >= th) {
    w = Math.round(w / 2);
    h = Math.round(h / 2);
    current = draw(current, w, h);
  }
  return draw(current, tw, th);
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

async function encode(canvas: HTMLCanvasElement, quality: number, type?: OptimisedType): Promise<ImageVariant> {
  const { width, height } = canvas;
  if (type !== "image/jpeg") {
    const webp = await toBlob(canvas, "image/webp", quality);
    if (webp && webp.type === "image/webp") return { blob: webp, width, height, type: "image/webp" };
  }
  // JPEG has no transparency: flatten onto white so transparent PNG areas don't turn black
  const jpeg = await toBlob(draw(canvas, width, height, "#ffffff"), "image/jpeg", quality);
  if (!jpeg) throw new ImageProcessingError("Your browser couldn't compress this photo");
  return { blob: jpeg, width, height, type: "image/jpeg" };
}

/** Optimise one photo into a full-size image and a thumbnail (same format, same aspect ratio). */
export async function optimiseImage(file: Blob, spec: ImageVariantSpec): Promise<OptimisedImage> {
  const decoded = await decode(file);
  try {
    if (decoded.width * decoded.height > MAX_SOURCE_PIXELS)
      throw new ImageProcessingError("This photo's dimensions are too large (maximum 60 megapixels)");
    const fullSize = fitWithin(decoded.width, decoded.height, spec.full.maxEdge);
    const fullCanvas = resize(decoded.source, decoded.width, decoded.height, fullSize.width, fullSize.height);
    const full = await encode(fullCanvas, spec.full.quality);
    const thumbSize = fitWithin(fullSize.width, fullSize.height, spec.thumb.maxEdge);
    const thumbCanvas = resize(fullCanvas, fullSize.width, fullSize.height, thumbSize.width, thumbSize.height);
    const thumb = await encode(thumbCanvas, spec.thumb.quality, full.type);
    if (thumb.blob.size > MAX_THUMB_BYTES) throw new ImageProcessingError("This photo couldn't be compressed enough");
    return { full, thumb };
  } finally {
    decoded.release();
  }
}

export const imageErrorMessage = (fileName: string, error: unknown) =>
  `We couldn't optimise “${fileName}”. ${
    error instanceof ImageProcessingError ? `${error.message}.` : "Please try a different JPG, PNG or WebP photo."
  }`;
