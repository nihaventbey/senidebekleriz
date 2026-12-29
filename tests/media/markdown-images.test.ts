import { describe, it, expect } from "vitest";
import {
  extractMarkdownImages,
  removeMarkdownImageAtIndex,
  replaceMarkdownImageAtIndex,
  removeAllMarkdownImages,
} from "@/lib/media/markdown-images";

const SAMPLE = [
  "İlk paragraf burada yer alıyor.",
  "",
  "![Sergi salonu](https://example.com/a.webp)",
  "",
  "İkinci paragraf burada yer alıyor.",
  "",
  '![Atölye görünümü](https://example.com/b.jpg "Fotoğraf")',
  "",
  "Üçüncü paragraf.",
  "",
  "![Son görsel](<https://example.com/c.png>)",
].join("\n");

describe("markdown-images helpers", () => {
  it("extracts all markdown images in order with unwrapped URLs and optional title", () => {
    const imgs = extractMarkdownImages(SAMPLE);
    expect(imgs).toHaveLength(3);
    expect(imgs[0]).toMatchObject({
      index: 0,
      alt: "Sergi salonu",
      url: "https://example.com/a.webp",
    });
    expect(imgs[1]).toMatchObject({
      index: 1,
      alt: "Atölye görünümü",
      url: "https://example.com/b.jpg",
      title: "Fotoğraf",
    });
    expect(imgs[2]).toMatchObject({
      index: 2,
      alt: "Son görsel",
      url: "https://example.com/c.png",
    });
  });

  it("removes a specific image by index and cleans up adjacent blank lines", () => {
    const updated = removeMarkdownImageAtIndex(SAMPLE, 1);
    expect(updated).toContain("![Sergi salonu](https://example.com/a.webp)");
    expect(updated).not.toContain("b.jpg");
    expect(updated).toContain("![Son görsel](<https://example.com/c.png>)");
    expect(updated).not.toMatch(/\n{3,}/);
  });

  it("removes the first or last image without leaving leading or trailing blank lines", () => {
    const startWithImg = "![Kapak](https://example.com/first.webp)\n\nGiriş paragrafı.";
    expect(removeMarkdownImageAtIndex(startWithImg, 0)).toBe("Giriş paragrafı.");

    const endWithImg = "Kapanış paragrafı.\n\n![Son](https://example.com/last.webp)";
    expect(removeMarkdownImageAtIndex(endWithImg, 0)).toBe("Kapanış paragrafı.");
  });

  it("returns input unchanged for out-of-range index", () => {
    expect(removeMarkdownImageAtIndex(SAMPLE, -1)).toBe(SAMPLE);
    expect(removeMarkdownImageAtIndex(SAMPLE, 99)).toBe(SAMPLE);
    expect(replaceMarkdownImageAtIndex(SAMPLE, 99, "https://x.com/new.webp")).toBe(SAMPLE);
  });

  it("replaces image URL and optionally alt text while preserving title", () => {
    const urlOnly = replaceMarkdownImageAtIndex(
      SAMPLE,
      1,
      "https://cdn.example.com/replaced.webp"
    );
    expect(urlOnly).toContain(
      '![Atölye görünümü](https://cdn.example.com/replaced.webp "Fotoğraf")'
    );
    expect(urlOnly).toContain("https://example.com/a.webp");

    const withAlt = replaceMarkdownImageAtIndex(
      SAMPLE,
      0,
      "https://cdn.example.com/new-0.webp",
      "Yeni Alt Metni"
    );
    expect(withAlt).toContain(
      "![Yeni Alt Metni](https://cdn.example.com/new-0.webp)"
    );
  });

  it("removes all markdown images cleanly", () => {
    expect(removeAllMarkdownImages(SAMPLE)).toBe(
      [
        "İlk paragraf burada yer alıyor.",
        "",
        "İkinci paragraf burada yer alıyor.",
        "",
        "Üçüncü paragraf.",
      ].join("\n")
    );
  });
});
