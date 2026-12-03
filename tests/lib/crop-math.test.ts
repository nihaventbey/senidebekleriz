import { describe, it, expect } from "vitest";
import sharp from "sharp";
import { convertBufferToCleanWebp } from "@/lib/storage/upload-image-from-url";
import {
  computeCoverFit,
  computeOffsetForFocalPreset,
  computePixelExtractRect,
  isVerticalImage,
  validateNormalizedCrop,
} from "@/lib/media/crop-math";

describe("crop-math geometry & validation helpers", () => {
  it("detects vertical images accurately with tolerance for nearly-square photos", () => {
    expect(isVerticalImage(900, 1600)).toBe(true);
    expect(isVerticalImage(800, 1000)).toBe(true);
    expect(isVerticalImage(1000, 1000)).toBe(false);
    expect(isVerticalImage(1000, 1015)).toBe(false);
    expect(isVerticalImage(1600, 900)).toBe(false);
    expect(isVerticalImage(0, 500)).toBe(false);
  });

  it("maps vertical 900x1600 image into 16:9 frame across center, upper-third portrait, and edges", () => {
    const frameW = 480;
    const frameH = 270; // exact 16:9

    // 1. Default centered crop
    const centered = computeCoverFit({
      imgW: 900,
      imgH: 1600,
      frameW,
      frameH,
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
    });
    expect(centered.cropRect.width).toBeCloseTo(1, 5);
    expect(centered.cropRect.x).toBeCloseTo(0, 5);
    const centeredPx = computePixelExtractRect(centered.cropRect, 900, 1600);
    expect(centeredPx.width).toBe(900);
    expect(centeredPx.height).toBe(506); // 900 * 9 / 16 = 506.25
    expect(centeredPx.left + centeredPx.width).toBeLessThanOrEqual(900);
    expect(centeredPx.top + centeredPx.height).toBeLessThanOrEqual(1600);

    // 2. Top focal preset (y=0) captures top edge (top=0)
    const topPreset = computeOffsetForFocalPreset({
      imgW: 900,
      imgH: 1600,
      frameW,
      frameH,
      zoom: 1,
      focalX: 50,
      focalY: 0,
    });
    const topFit = computeCoverFit({
      imgW: 900,
      imgH: 1600,
      frameW,
      frameH,
      zoom: 1,
      offsetX: topPreset.offsetX,
      offsetY: topPreset.offsetY,
    });
    expect(topFit.cropRect.y).toBeCloseTo(0, 5);
    expect(computePixelExtractRect(topFit.cropRect, 900, 1600).top).toBe(0);

    // 3. Upper-third portrait preset (y=22) keeps upper half instead of cropping heads
    const portraitPreset = computeOffsetForFocalPreset({
      imgW: 900,
      imgH: 1600,
      frameW,
      frameH,
      zoom: 1,
      focalX: 50,
      focalY: 22,
    });
    const portraitFit = computeCoverFit({
      imgW: 900,
      imgH: 1600,
      frameW,
      frameH,
      zoom: 1,
      offsetX: portraitPreset.offsetX,
      offsetY: portraitPreset.offsetY,
    });
    expect(portraitFit.cropRect.y).toBeLessThan(centered.cropRect.y);

    // 4. Zoom 2x halves crop dimensions cleanly
    const zoomed = computeCoverFit({
      imgW: 900,
      imgH: 1600,
      frameW,
      frameH,
      zoom: 2,
      offsetX: 0,
      offsetY: 0,
    });
    expect(zoomed.cropRect.width).toBeCloseTo(0.5, 4);
  });

  it("maps vertical and horizontal photos into 1:1 author avatar frame within bounds", () => {
    const verticalAvatar = computeCoverFit({
      imgW: 800,
      imgH: 1200,
      frameW: 320,
      frameH: 320,
      zoom: 1,
      offsetX: 0,
      offsetY: 9999, // extreme pan gets clamped
    });
    const pxV = computePixelExtractRect(verticalAvatar.cropRect, 800, 1200);
    expect(pxV).toEqual({ left: 0, top: 0, width: 800, height: 800 });

    const horizontalAvatar = computeCoverFit({
      imgW: 1600,
      imgH: 900,
      frameW: 320,
      frameH: 320,
      zoom: 1,
      offsetX: -9999, // pan all the way to right edge
      offsetY: 0,
    });
    const pxH = computePixelExtractRect(horizontalAvatar.cropRect, 1600, 900);
    expect(pxH.width).toBe(900);
    expect(pxH.height).toBe(900);
    expect(pxH.left + pxH.width).toBe(1600);
    expect(pxH.top).toBe(0);
  });

  it("validates untrusted crop payloads strictly", () => {
    expect(validateNormalizedCrop(null)).toBeNull();
    expect(validateNormalizedCrop({ x: -0.1, y: 0, width: 0.5, height: 0.5 })).toBeNull();
    expect(validateNormalizedCrop({ x: 0.2, y: 0.2, width: 0.01, height: 0.5 })).toBeNull();
    expect(validateNormalizedCrop({ x: 0.98, y: 0, width: 0.2, height: 0.5 })).toBeNull();

    const valid = validateNormalizedCrop({ x: 0.5, y: 0.2, width: 0.6, height: 0.5 });
    expect(valid).toEqual({ x: 0.5, y: 0.2, width: 0.5, height: 0.5 });
  });

  it("extracts exact normalized crop region cleanly using Sharp in convertBufferToCleanWebp", async () => {
    const verticalPng = await sharp({
      create: {
        width: 120,
        height: 240,
        channels: 3,
        background: { r: 220, g: 140, b: 60 },
      },
    })
      .png()
      .toBuffer();

    const croppedWebp = await convertBufferToCleanWebp(verticalPng, {
      crop: { x: 0, y: 0.25, width: 1, height: 0.5 },
      maxDimension: 800,
    });

    const meta = await sharp(croppedWebp).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.width).toBe(120);
    expect(meta.height).toBe(120);
  });
});
