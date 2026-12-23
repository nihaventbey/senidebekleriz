import { describe, expect, it } from "vitest";
import {
  applyTurkishSmartTypography,
  promoteMarkdownImageCaptions,
} from "@/lib/typography/turkish-typography";
import { renderMarkdown } from "@/lib/markdown";
import { enhanceEditorialHtml } from "@/lib/markdown-editorial";

describe("applyTurkishSmartTypography", () => {
  it("converts straight quotes, triple dots, double hyphens, and Turkish apostrophes", () => {
    const input =
      `<p>İstanbul'da düzenlenen sergide küratör "bu eser... benzersiz -- bir dönemin özeti" dedi.</p>`;
    const output = applyTurkishSmartTypography(input);
    expect(output).toBe(
      `<p>İstanbul’da düzenlenen sergide küratör “bu eser… benzersiz — bir dönemin özeti” dedi.</p>`
    );
  });

  it("handles HTML-encoded &quot; and &#39; emitted by markdown renderers and cross-inline-tag quotes", () => {
    const input = `<p>Yazar &quot;<em>Hacı Murat</em>&quot; romanını Ankara&#39;da tanıttı.</p>`;
    const output = applyTurkishSmartTypography(input);
    expect(output).toBe(`<p>Yazar “<em>Hacı Murat</em>” romanını Ankara’da tanıttı.</p>`);
  });

  it("never modifies HTML attributes, URLs, or code/pre blocks", () => {
    const input =
      `<p><a href="https://example.com/istanbul'da?q=1" class="link">AKM'de "konser"</a></p>` +
      `<pre><code>const title = "Istanbul'da...";</code></pre>` +
      `<img src="https://example.com/a.webp" alt="Sergi">`;
    const output = applyTurkishSmartTypography(input);

    expect(output).toContain(`href="https://example.com/istanbul'da?q=1"`);
    expect(output).toContain(`class="link"`);
    expect(output).toContain(`src="https://example.com/a.webp"`);
    expect(output).toContain(`alt="Sergi"`);
    expect(output).toContain(`const title = "Istanbul'da...";`);
    expect(output).toContain(`AKM’de “konser”`);
  });

  it("promotes standalone image followed by single-line italic caption to figure/figcaption", () => {
    const input =
      `<p><img src="https://example.com/m.webp" alt="Mozaik"></p>\n<p><em>Stratonikeia kazılarında bulunan Roma mozaiği.</em></p>`;
    const output = promoteMarkdownImageCaptions(input);
    expect(output).toBe(
      `<figure class="editorial-figure"><img src="https://example.com/m.webp" alt="Mozaik"><figcaption>Stratonikeia kazılarında bulunan Roma mozaiği.</figcaption></figure>`
    );
  });

  it("keeps Turkish topic auto-linking working after renderMarkdown smart typography", () => {
    const md = `Göbeklitepe'de yürütülen çalışmalarda yeni bir bulgu açıklandı.`;
    const rendered = renderMarkdown(md);
    expect(rendered).toContain("Göbeklitepe’de");

    const enhanced = enhanceEditorialHtml(rendered, {
      topicLinks: [{ label: "Göbeklitepe", slug: "gobeklitepe" }],
      maxInlineTopicLinks: 5,
    });
    expect(enhanced.html).toContain('href="/konu/gobeklitepe"');
    expect(enhanced.html).toContain("class=\"editorial-topic-link\"");
  });
});
