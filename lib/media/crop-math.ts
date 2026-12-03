/**
 * Pure geometry and validation helpers for interactive image cropping.
 * Shared between client canvas/preview cropping and server-side Sharp extraction.
 */

export type CropRect = {
  /** Normalized horizontal origin (0..1) relative to oriented image width */
  x: number;
  /** Normalized vertical origin (0..1) relative to oriented image height */
  y: number;
  /** Normalized crop width (0..1) relative to oriented image width */
  width: number;
  /** Normalized crop height (0..1) relative to oriented image height */
  height: number;
};

export type PixelRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type CropAspectPreset = {
  id: string;
  label: string;
  ratio: number;
};

export const COVER_CROP_PRESETS: readonly CropAspectPreset[] = [
  { id: "16:9", label: "16:9 Kapak", ratio: 16 / 9 },
  { id: "4:3", label: "4:3 Kart", ratio: 4 / 3 },
  { id: "1:1", label: "1:1 Kare", ratio: 1 },
  { id: "4:5", label: "4:5 Dikey", ratio: 4 / 5 },
  { id: "3:4", label: "3:4 Afiş", ratio: 3 / 4 },
  { id: "21:9", label: "21:9 Hero", ratio: 21 / 9 },
] as const;

export const AVATAR_CROP_PRESETS: readonly CropAspectPreset[] = [
  { id: "1:1", label: "1:1 Profil", ratio: 1 },
  { id: "4:5", label: "4:5 Portre", ratio: 4 / 5 },
  { id: "3:4", label: "3:4 Dikey", ratio: 3 / 4 },
] as const;

export function isVerticalImage(width: number, height: number): boolean {
  return (
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width > 0 &&
    height > 0 &&
    height > width * 1.02
  );
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export type CoverFitResult = {
  dispW: number;
  dispH: number;
  offsetX: number;
  offsetY: number;
  maxOffsetX: number;
  maxOffsetY: number;
  cropRect: CropRect;
};

/**
 * Computes CSS cover-fit dimensions, clamped pan offsets, and normalized (0..1)
 * crop rectangle for an oriented image displayed inside a fixed-aspect frame.
 */
export function computeCoverFit(params: {
  imgW: number;
  imgH: number;
  frameW: number;
  frameH: number;
  zoom: number;
  offsetX: number;
  offsetY: number;
}): CoverFitResult {
  const imgW = Math.max(1, params.imgW || 1);
  const imgH = Math.max(1, params.imgH || 1);
  const frameW = Math.max(1, params.frameW || 1);
  const frameH = Math.max(1, params.frameH || 1);
  const zoom = clamp(params.zoom, 1, 3);

  const baseScale = Math.max(frameW / imgW, frameH / imgH);
  const scale = baseScale * zoom;
  const dispW = imgW * scale;
  const dispH = imgH * scale;

  const maxOffsetX = Math.max(0, (dispW - frameW) / 2);
  const maxOffsetY = Math.max(0, (dispH - frameH) / 2);
  const offsetX = clamp(params.offsetX, -maxOffsetX, maxOffsetX);
  const offsetY = clamp(params.offsetY, -maxOffsetY, maxOffsetY);

  const visLeft = (dispW - frameW) / 2 - offsetX;
  const visTop = (dispH - frameH) / 2 - offsetY;

  const normWidth = clamp(frameW / dispW, 0.01, 1);
  const normHeight = clamp(frameH / dispH, 0.01, 1);
  const normX = clamp(visLeft / dispW, 0, Math.max(0, 1 - normWidth));
  const normY = clamp(visTop / dispH, 0, Math.max(0, 1 - normHeight));

  return {
    dispW,
    dispH,
    offsetX,
    offsetY,
    maxOffsetX,
    maxOffsetY,
    cropRect: {
      x: normX,
      y: normY,
      width: normWidth,
      height: normHeight,
    },
  };
}

/**
 * Converts a 0..100 focal point preset (e.g. y=10 top, y=22 portrait, y=50 center)
 * into pan offsets compatible with `computeCoverFit`.
 */
export function computeOffsetForFocalPreset(params: {
  imgW: number;
  imgH: number;
  frameW: number;
  frameH: number;
  zoom: number;
  focalX: number;
  focalY: number;
}): { offsetX: number; offsetY: number } {
  const fit = computeCoverFit({
    imgW: params.imgW,
    imgH: params.imgH,
    frameW: params.frameW,
    frameH: params.frameH,
    zoom: params.zoom,
    offsetX: 0,
    offsetY: 0,
  });

  const fx = clamp(params.focalX, 0, 100) / 100;
  const fy = clamp(params.focalY, 0, 100) / 100;

  // focal 0% -> +maxOffset (top/left visible), focal 100% -> -maxOffset (bottom/right visible)
  const offsetX = (0.5 - fx) * 2 * fit.maxOffsetX;
  const offsetY = (0.5 - fy) * 2 * fit.maxOffsetY;

  return { offsetX, offsetY };
}

/**
 * Converts a normalized CropRect (0..1) into safe integer pixel extraction bounds
 * guaranteed to fit inside `imgW x imgH` for Sharp `.extract(...)`.
 */
export function computePixelExtractRect(
  crop: CropRect,
  imgW: number,
  imgH: number
): PixelRect {
  const safeW = Math.max(1, Math.floor(imgW));
  const safeH = Math.max(1, Math.floor(imgH));

  const normX = clamp(crop.x, 0, 0.99);
  const normY = clamp(crop.y, 0, 0.99);
  const normWidth = clamp(crop.width, 0.01, 1 - normX);
  const normHeight = clamp(crop.height, 0.01, 1 - normY);

  const left = clamp(Math.floor(normX * safeW), 0, safeW - 1);
  const top = clamp(Math.floor(normY * safeH), 0, safeH - 1);
  const width = clamp(Math.round(normWidth * safeW), 1, safeW - left);
  const height = clamp(Math.round(normHeight * safeH), 1, safeH - top);

  return { left, top, width, height };
}

/**
 * Validates and normalizes an untrusted crop payload (from JSON body or FormData).
 */
export function validateNormalizedCrop(raw: unknown): CropRect | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }

  const record = raw as Record<string, unknown>;
  const x = Number(record.x);
  const y = Number(record.y);
  const width = Number(record.width);
  const height = Number(record.height);

  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height)
  ) {
    return null;
  }

  if (x < 0 || x >= 1 || y < 0 || y >= 1 || width < 0.05 || width > 1 || height < 0.05 || height > 1) {
    return null;
  }

  const safeWidth = Math.min(width, 1 - x);
  const safeHeight = Math.min(height, 1 - y);
  if (safeWidth < 0.05 || safeHeight < 0.05) {
    return null;
  }

  return {
    x,
    y,
    width: safeWidth,
    height: safeHeight,
  };
}

/**
 * Browser-only helper that loads an object URL in memory to inspect its pixel dimensions.
 */
export function probeImageDimensions(
  src: string
): Promise<{ width: number; height: number } | null> {
  if (typeof window === "undefined" || typeof Image === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      } else {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
