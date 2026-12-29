import { describe, it, expect } from "vitest";
import { estimateReadingMinutes } from "@/lib/reading/reading-time";

describe("estimateReadingMinutes", () => {
  it("returns 1 for empty or whitespace-only text", () => {
    expect(estimateReadingMinutes("")).toBe(1);
    expect(estimateReadingMinutes("   \n\t  ")).toBe(1);
  });

  it("strips markdown images so long URLs and alt text do not inflate duration", () => {
    const manyImages = Array.from(
      { length: 20 },
      (_, i) =>
        `![Uzun görsel açıklaması ${i}](https://example.com/assets/very/long/path/image-${i}-with-extra-segments.webp)`
    ).join("\n");
    const content = `Kısa bir giriş cümlesi.\n${manyImages}`;
    expect(estimateReadingMinutes(content)).toBe(1);
  });

  it("keeps link label words and discards link URLs", () => {
    const words = Array.from({ length: 198 }, (_, i) => `kelime${i}`).join(" ");
    const content = `${words} [iki sözcük](https://example.com/very/long/url/with/many/query/params?a=1&b=2&c=3)`;
    expect(estimateReadingMinutes(content, 200)).toBe(1);
  });

  it("strips HTML tags and fenced code blocks", () => {
    const codeBlock = "```ts\n" + "const x = 1; ".repeat(400) + "\n```";
    const html = "<div class='box'><p>Merhaba dünya</p></div>";
    expect(estimateReadingMinutes(`${html}\n${codeBlock}`)).toBe(1);
  });

  it("counts Turkish words accurately and rounds up by wpm", () => {
    const text = "İstanbul kültür sanat sergisi tiyatro gösterisi ".repeat(100); // 600 words
    expect(estimateReadingMinutes(text, 200)).toBe(3);
    expect(estimateReadingMinutes(`${text} ekstra`, 200)).toBe(4);
    expect(estimateReadingMinutes(text, 300)).toBe(2);
  });
});
