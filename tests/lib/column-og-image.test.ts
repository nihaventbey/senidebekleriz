import { describe, expect, it } from "vitest";
import {
  COLUMN_OG_HEIGHT,
  COLUMN_OG_WIDTH,
  buildColumnOgImageUrl,
  buildColumnOgVersion,
  computeFocalCropRect,
  resolveColumnOgSourceImage,
} from "@/lib/columns/og-image";

describe("column OG image helpers", () => {
  it("prefers explicit cover_image over markdown image", () => {
    const result = resolveColumnOgSourceImage(
      "https://example.com/cover.webp#pos=40,20",
      "Metin içi ![ilk](https://example.com/inline.jpg)"
    );
    expect(result).toBe("https://example.com/cover.webp#pos=40,20");
  });

  it("falls back to first markdown image when cover_image is empty", () => {
    const result = resolveColumnOgSourceImage(
      null,
      "Giriş\n\n![one](https://example.com/first.jpg)\n\n![two](https://example.com/second.jpg)"
    );
    expect(result).toBe("https://example.com/first.jpg");
  });

  it("returns null when no cover or markdown image exists", () => {
    expect(resolveColumnOgSourceImage("", "Sadece metin içeren şiir.")).toBeNull();
  });

  it("computes focal crop rect strictly within source bounds for wide images", () => {
    const rect = computeFocalCropRect(2000, 800, COLUMN_OG_WIDTH, COLUMN_OG_HEIGHT, 90, 50);
    expect(rect.height).toBe(800);
    expect(rect.width).toBe(Math.round(800 * (COLUMN_OG_WIDTH / COLUMN_OG_HEIGHT)));
    expect(rect.left + rect.width).toBeLessThanOrEqual(2000);
    expect(rect.top).toBe(0);
    expect(rect.left).toBeGreaterThan(0);
  });

  it("computes focal crop rect prioritizing upper focal point on portrait images", () => {
    const topFocused = computeFocalCropRect(1000, 1600, COLUMN_OG_WIDTH, COLUMN_OG_HEIGHT, 50, 15);
    const bottomFocused = computeFocalCropRect(1000, 1600, COLUMN_OG_WIDTH, COLUMN_OG_HEIGHT, 50, 90);
    expect(topFocused.width).toBe(1000);
    expect(topFocused.height).toBe(Math.round(1000 / (COLUMN_OG_WIDTH / COLUMN_OG_HEIGHT)));
    expect(topFocused.top).toBe(0);
    expect(bottomFocused.top + bottomFocused.height).toBeLessThanOrEqual(1600);
    expect(bottomFocused.top).toBeGreaterThan(topFocused.top);
  });

  it("builds deterministic version token and absolute OG URL", () => {
    const v1 = buildColumnOgVersion("https://example.com/a.webp", "2026-12-26T10:00:00Z");
    const v2 = buildColumnOgVersion("https://example.com/b.webp", "2026-12-26T10:00:00Z");
    expect(v1).not.toBe(v2);
    const url = buildColumnOgImageUrl("nalan-caliskan-26-12-2026-ayna", v1);
    expect(url).toContain("/api/og/kose/nalan-caliskan-26-12-2026-ayna?v=");
    expect(url).toMatch(/^https?:\/\//);
  });
});
