import { describe, it, expect } from "vitest";
import {
  extractImagesFromContainerHtml,
  normalizeImageIdentityKey,
} from "@/lib/ai/extract-page-images";
import { extractBodyImagesFromHtml } from "@/lib/ai/fetch-url-content";
import { injectInlineImages } from "@/lib/ai/inline-media";

describe("inline-media & body image extraction", () => {
  it("normalizes image identity keys across query params and dimension suffixes", () => {
    const a = normalizeImageIdentityKey(
      "https://cdn.example.com/uploads/2026/sergi-salon-800x600.jpg?v=2"
    );
    const b = normalizeImageIdentityKey(
      "https://cdn.example.com/uploads/2026/sergi-salon.webp"
    );
    expect(a).toBe(b);
  });

  it("extracts in-body article figures and excludes related-news sidebar images", () => {
    const html = `
      <html>
        <head><meta property="og:image" content="https://cdn.example.com/uploads/kapak.jpg" /></head>
        <body>
          <header><img src="https://cdn.example.com/uploads/site-logo.png" /></header>
          <article class="article-body">
            <p>İstanbul Modern yeni sergisiyle ziyaretçileri ağırlamaya hazırlanıyor ve koleksiyonunu genişletiyor.</p>
            <figure>
              <img src="https://cdn.example.com/uploads/salonda-yerlestirme.jpg" alt="Ana sergi salonu" />
              <figcaption>Merkez salondaki yeni yerleştirme görünümü</figcaption>
            </figure>
            <p>Küratörlerin hazırladığı seçki, 1980 sonrası üretimleri bir araya getiriyor ve belge arşivi sunuyor.</p>
            <img src="https://cdn.example.com/uploads/ikon-kucuk.png" width="80" height="80" />
            <img src="https://cdn.example.com/uploads/atolye-programi.webp" alt="Çocuk ve yetişkin atölye alanı" />
            <div class="related-news">
              <img src="https://cdn.example.com/uploads/ilgili-baska-haber.jpg" alt="İlgili haber" />
            </div>
          </article>
          <aside><img src="https://cdn.example.com/uploads/reklam-afis.jpg" /></aside>
        </body>
      </html>
    `;

    const images = extractBodyImagesFromHtml(html, "https://example.com/haber/sergi");
    const urls = images.map((i) => i.url);

    expect(urls).toEqual([
      "https://cdn.example.com/uploads/salonda-yerlestirme.jpg",
      "https://cdn.example.com/uploads/atolye-programi.webp",
    ]);
    expect(images[0].alt).toBe("Merkez salondaki yeni yerleştirme görünümü");
    expect(urls.some((u) => u.includes("ilgili-baska-haber"))).toBe(false);
    expect(urls.some((u) => u.includes("reklam-afis"))).toBe(false);
    expect(urls.some((u) => u.includes("ikon-kucuk"))).toBe(false);
  });

  it("extracts images directly from container HTML with picture srcset priority", () => {
    const html = `
      <figure>
        <picture>
          <source srcset="https://cdn.example.com/media/eser-600.webp 600w, https://cdn.example.com/media/eser-1200.webp 1200w" />
          <img src="https://cdn.example.com/media/eser-fallback.jpg" alt="Eser detayı" />
        </picture>
        <figcaption>Kazı alanından çıkarılan mozaik pano</figcaption>
      </figure>
    `;

    const extracted = extractImagesFromContainerHtml(html, "https://example.com");
    expect(extracted).toHaveLength(1);
    expect(extracted[0].url).toBe("https://cdn.example.com/media/eser-1200.webp");
    expect(extracted[0].alt).toBe("Kazı alanından çıkarılan mozaik pano");
  });

  it("injects inline WebP images between sections without repeating existing URLs", () => {
    const markdown = [
      "Türkiye arkeolojisi bu sezon yeni buluntularla önemli bir eşikten geçiyor ve bölge tarihini aydınlatıyor.",
      "## Kazı Alanındaki Yeni Bulgular",
      "Uzman ekipler, kuzey yamacında ortaya çıkarılan yapı katmanlarının Roma dönemine tarihlendiğini saptadı.",
      "## Ziyaret ve Koruma Takvimi",
      "Alan çevre düzenlemesi tamamlandıktan sonra bahar aylarında rehberli turlara açılacak.",
    ].join("\n\n");

    const result = injectInlineImages(
      markdown,
      [
        {
          url: "https://storage.example.com/media/news/ornek-inline-1.webp",
          alt: "Kuzey yamacındaki kazı katmanları",
        },
        {
          url: "https://storage.example.com/media/news/ornek-inline-2.webp",
          alt: "Koruma altına alınan mozaik zemin",
        },
        {
          url: "https://storage.example.com/media/news/ornek-inline-1.webp?size=thumb",
          alt: "Tekrar eden kopya",
        },
      ],
      "Antik Kazıda Yeni Bulgular"
    );

    expect(result).toContain(
      "![Kuzey yamacındaki kazı katmanları](https://storage.example.com/media/news/ornek-inline-1.webp)"
    );
    expect(result).toContain(
      "![Koruma altına alınan mozaik zemin](https://storage.example.com/media/news/ornek-inline-2.webp)"
    );
    expect(result).not.toContain("size=thumb");
    // Must not precede the opening lead paragraph
    expect(result.startsWith("![")).toBe(false);
  });

  it("skips injecting images into thin 1-paragraph blurbs", () => {
    const thin = "Kısa etkinlik duyurusu yakında paylaşılacaktır.";
    const result = injectInlineImages(
      thin,
      ["https://storage.example.com/media/events/a-inline-1.webp"],
      "Kısa Etkinlik"
    );
    expect(result).toBe(thin);
  });
});
