import { describe, expect, it } from "vitest";
import {
  applyInlineImageLayout,
  extractMarkdownImages,
  parseInlineImageLayout,
  updateMarkdownImageLayoutAtIndex,
} from "@/lib/media/inline-image-layout";
import { renderMarkdown } from "@/lib/markdown";

describe("inline markdown image layout engine", () => {
  const baseUrl = "https://cdn.example.com/media/news/sergi.webp";

  it("parses and applies size & align hashes cleanly without altering base URL", () => {
    expect(applyInlineImageLayout(baseUrl, { size: "full", align: "center" })).toBe(baseUrl);
    expect(applyInlineImageLayout(baseUrl, { size: "md", align: "left" })).toBe(
      `${baseUrl}#size=md&align=left`
    );

    const parsed = parseInlineImageLayout(`${baseUrl}#align=right&size=sm`);
    expect(parsed).toEqual({
      src: baseUrl,
      size: "sm",
      align: "right",
      hasCustomLayout: true,
    });
  });

  it("extracts and updates only the targeted image index in markdown", () => {
    const md = [
      "Giriş paragrafı.",
      `![Birinci](${baseUrl})`,
      "Orta paragraf.",
      `![İkinci](${baseUrl})`,
    ].join("\n\n");

    expect(extractMarkdownImages(md)).toHaveLength(2);
    const updated = updateMarkdownImageLayoutAtIndex(md, 1, {
      size: "sm",
      align: "right",
    });
    expect(updated).toContain(`![Birinci](${baseUrl})`);
    expect(updated).toContain(`![İkinci](${baseUrl}#size=sm&align=right)`);
  });

  it("renders clean src without layout hash and emits responsive layout classes", () => {
    const mdWithCaption = `![Mozaik](${baseUrl}#size=md&align=left)\n\n*Kazıdan bir detay.*`;
    const htmlWithCaption = renderMarkdown(mdWithCaption);
    expect(htmlWithCaption).toContain(`src="${baseUrl}"`);
    expect(htmlWithCaption).not.toContain("#size=md");
    expect(htmlWithCaption).toContain("editorial-img-size-md");
    expect(htmlWithCaption).toContain("editorial-img-align-left");
    expect(htmlWithCaption).toContain("<figcaption>Kazıdan bir detay.</figcaption>");

    const mdPlain = `![Salon](${baseUrl}#size=lg&align=center)`;
    const htmlPlain = renderMarkdown(mdPlain);
    expect(htmlPlain).toContain(`src="${baseUrl}"`);
    expect(htmlPlain).toContain("editorial-img-size-lg");
    expect(htmlPlain).toContain("editorial-img-align-center");
  });
});
