import { getSiteUrl } from "@/lib/agents/site";
import { extractMarkdownImageUrls } from "@/lib/markdown/extract-images";

export const COLUMN_OG_WIDTH = 1200;
export const COLUMN_OG_HEIGHT = 630;
export const COLUMN_OG_MAX_BYTES = 250 * 1024;

export type FocalCropRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

/**
 * Resolves the primary visual source for a column's Open Graph card:
 * 1. Explicit `cover_image` (may carry `#pos=X,Y` focal point hash)
 * 2. First Markdown image inside `content`
 * 3. `null` when the column has no image (triggers typographic OG card)
 */
export function resolveColumnOgSourceImage(
  coverImage: string | null | undefined,
  content: string
): string | null {
  const explicit = (coverImage || "").trim();
  if (explicit) return explicit;
  const embedded = extractMarkdownImageUrls(content || "");
  return embedded[0] ?? null;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

/**
 * Computes the largest source crop rectangle matching `targetW / targetH`,
 * centered around `(focalX%, focalY%)` and clamped strictly inside `(imgW, imgH)`.
 */
export function computeFocalCropRect(
  imgW: number,
  imgH: number,
  targetW: number,
  targetH: number,
  focalX: number = 50,
  focalY: number = 22
): FocalCropRect {
  const safeImgW = Math.max(1, Math.floor(imgW));
  const safeImgH = Math.max(1, Math.floor(imgH));
  const targetRatio = Math.max(0.01, targetW / Math.max(1, targetH));
  const sourceRatio = safeImgW / safeImgH;

  let cropW: number;
  let cropH: number;

  if (sourceRatio > targetRatio) {
    cropH = safeImgH;
    cropW = Math.min(safeImgW, Math.max(1, Math.round(safeImgH * targetRatio)));
  } else {
    cropW = safeImgW;
    cropH = Math.min(safeImgH, Math.max(1, Math.round(safeImgW / targetRatio)));
  }

  const fx = clamp(focalX, 0, 100) / 100;
  const fy = clamp(focalY, 0, 100) / 100;

  const idealLeft = Math.round(safeImgW * fx - cropW / 2);
  const idealTop = Math.round(safeImgH * fy - cropH / 2);

  const left = Math.round(clamp(idealLeft, 0, safeImgW - cropW));
  const top = Math.round(clamp(idealTop, 0, safeImgH - cropH));

  return {
    left,
    top,
    width: cropW,
    height: cropH,
  };
}

/**
 * Produces a short deterministic cache-busting token from the image URL and
 * `updatedAt` timestamp so social crawlers refresh when a cover or post changes.
 */
export function buildColumnOgVersion(
  coverImage?: string | null,
  updatedAt?: string | null
): string {
  const input = `${(coverImage || "").trim()}|${(updatedAt || "").trim()}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

/**
 * Builds the canonical absolute URL for a column's JPEG Open Graph image.
 */
export function buildColumnOgImageUrl(
  slug: string,
  versionSeed?: string | null
): string {
  const base = `${getSiteUrl()}/api/og/kose/${encodeURIComponent(slug)}`;
  return versionSeed ? `${base}?v=${encodeURIComponent(versionSeed)}` : base;
}
