import { describe, expect, it } from "vitest";
import {
  TOPIC_INDEX_MIN_ITEMS,
  getTopicHref,
  humanizeTopicSlug,
  normalizeKeyPoints,
  normalizeTags,
  resolveCitySlugFromTopic,
} from "@/lib/taxonomy/tags";
import {
  autoLinkTopicsInHtml,
  enhanceEditorialHtml,
} from "@/lib/markdown-editorial";

describe("taxonomy tags & key points normalization", () => {
  it("deduplicates Turkish tags, strips hashes, bans generic terms, and caps at 5", () => {
    const res = normalizeTags([
      "#Göbeklitepe",
      "göbeklitepe",
      "Haber",
      "Gündem",
      "Türkiye",
      "Kültür Sanat",
      "Devlet Tiyatroları",
      "İstanbul Film Festivali",
      "Kültür Yolu Festivali",
      "Müzekart",
      "Altın Portakal",
    ]);

    expect(res.tags).toEqual([
      "Göbeklitepe",
      "Devlet Tiyatroları",
      "İstanbul Film Festivali",
      "Kültür Yolu Festivali",
      "Müzekart",
    ]);
    expect(res.tagSlugs).toEqual([
      "gobeklitepe",
      "devlet-tiyatrolari",
      "istanbul-film-festivali",
      "kultur-yolu-festivali",
      "muzekart",
    ]);
    expect(TOPIC_INDEX_MIN_ITEMS).toBe(3);
  });

  it("cleans bullet markers, ensures sentence-ending punctuation, drops tiny lines, and caps at 4", () => {
    const points = normalizeKeyPoints([
      "- Kısa",
      "• Side Antik Kenti'nde 40'tan fazla noktada yeni kazı sezonu başlatıldı",
      "1. Restorasyon çalışmaları Kültür ve Turizm Bakanlığı desteğiyle sürüyor.",
      "Side Antik Kenti'nde 40'tan fazla noktada yeni kazı sezonu başlatıldı.",
      "* Ziyaretçiler yeni açılan agora bölümünü ücretsiz olarak gezebilecek",
      "2) Çalışmaların 2027 yaz sezonunda tamamlanması hedefleniyor!",
      "3) Beşinci madde sınır nedeniyle elenmelidir ve listede görünmemelidir.",
    ]);

    expect(points).toHaveLength(4);
    expect(points[0]).toBe(
      "Side Antik Kenti'nde 40'tan fazla noktada yeni kazı sezonu başlatıldı."
    );
    expect(points[3]).toBe("Çalışmaların 2027 yaz sezonunda tamamlanması hedefleniyor!");
  });

  it("humanizes slugs cleanly for Turkish fallback titles", () => {
    expect(humanizeTopicSlug("devlet-tiyatrolari")).toBe("Devlet Tiyatrolari");
  });

  it("maps city-matching topic slugs directly to /sehir/[slug] while keeping non-city topics on /konu/[slug]", () => {
    expect(resolveCitySlugFromTopic("ankara")).toBe("ankara");
    expect(resolveCitySlugFromTopic("canakkale")).toBe("canakkale");
    expect(resolveCitySlugFromTopic("iksv")).toBeNull();
    expect(getTopicHref("ankara")).toBe("/sehir/ankara");
    expect(getTopicHref("istanbul")).toBe("/sehir/istanbul");
    expect(getTopicHref("gobeklitepe")).toBe("/konu/gobeklitepe");
  });
});

describe("editorial HTML enhancement & in-text topic auto-linking", () => {
  it("links first occurrence of topic terms including Turkish apostrophe suffixes and skips forbidden tags", () => {
    const html = [
      "<h2>Göbeklitepe Kazıları</h2>",
      "<p>Şanlıurfa'daki Göbeklitepe'de yeni buluntular ortaya çıktı. Göbeklitepe tekrar anılıyor.</p>",
      '<p>Bkz: <a href="/haber/test">İstanbul Film Festivali</a> ve <code>Müzekart</code>.</p>',
      "<aside><p>Devlet Tiyatroları kutu içinde linklenmemeli.</p></aside>",
      "<p>İstanbul Film Festivali ve Devlet Tiyatroları ile Müzekart ve Kültür Yolu Festivali ve Side Antik Kenti ve Stratonikeia aynı paragrafta geçiyor.</p>",
    ].join("\n");

    const linked = autoLinkTopicsInHtml(
      html,
      [
        { label: "Göbeklitepe", slug: "gobeklitepe" },
        { label: "İstanbul Film Festivali", slug: "istanbul-film-festivali" },
        { label: "Devlet Tiyatroları", slug: "devlet-tiyatrolari" },
        { label: "Müzekart", slug: "muzekart" },
        { label: "Kültür Yolu Festivali", slug: "kultur-yolu-festivali" },
        { label: "Side Antik Kenti", slug: "side-antik-kenti" },
        { label: "Stratonikeia", slug: "stratonikeia" },
      ],
      5
    );

    // Heading untouched
    expect(linked).toContain("<h2>Göbeklitepe Kazıları</h2>");
    // Apostrophe suffix handled on first body occurrence
    expect(linked).toContain(
      '<a href="/konu/gobeklitepe" class="editorial-topic-link" data-topic-slug="gobeklitepe">Göbeklitepe</a>\'de'
    );
    // Second occurrence not linked
    expect(linked).toContain("Göbeklitepe tekrar anılıyor.");
    // Existing link and code and aside untouched
    expect(linked).toContain('<a href="/haber/test">İstanbul Film Festivali</a>');
    expect(linked).toContain("<code>Müzekart</code>");
    expect(linked).toContain("<aside><p>Devlet Tiyatroları kutu içinde linklenmemeli.</p></aside>");
    // Max 5 auto-links total
    const matches = linked.match(/class="editorial-topic-link"/g) || [];
    expect(matches).toHaveLength(5);
  });

  it("matches Turkish İ/i and I/ı case-folding and common Turkish suffixes inside body text", () => {
    const html =
      "<p>istanbul film festivalinde ödüller sahiplerini buldu. ışık ve gölge sergisi büyük ilgi gördü.</p>";
    const linked = autoLinkTopicsInHtml(html, [
      { label: "İstanbul Film Festivali", slug: "istanbul-film-festivali" },
      { label: "Işık ve Gölge", slug: "isik-ve-golge" },
    ]);

    expect(linked).toContain(
      '<a href="/konu/istanbul-film-festivali" class="editorial-topic-link" data-topic-slug="istanbul-film-festivali">istanbul film festivali</a>nde'
    );
    expect(linked).toContain(
      '<a href="/konu/isik-ve-golge" class="editorial-topic-link" data-topic-slug="isik-ve-golge">ışık ve gölge</a>'
    );
  });

  it("extracts H2 TOC sections with deterministic IDs and injects inline related box before 2nd H2", () => {
    const rawHtml =
      "<p>Giriş paragrafı.</p><h2>Kazı Çalışmaları</h2><p>Detaylar burada.</p><h2>Tarihsel Önem</h2><p>Arka plan ve bağlam.</p>";

    const enhanced = enhanceEditorialHtml(rawHtml, {
      inlineRelated: [
        {
          title: "Efes'te Yeni Mozaik Keşfi",
          href: "/haber/efes-mozaik",
          badge: "İlgili Haber",
        },
      ],
      topicLinks: [{ label: "Detaylar", slug: "detaylar" }],
    });

    expect(enhanced.sections).toEqual([
      { id: "bolum-kazi-calismalari", title: "Kazı Çalışmaları" },
      { id: "bolum-tarihsel-onem", title: "Tarihsel Önem" },
    ]);
    expect(enhanced.usedInlineHrefs).toEqual(["/haber/efes-mozaik"]);
    expect(enhanced.html).toContain('id="bolum-kazi-calismalari"');
    expect(enhanced.html).toContain('class="editorial-inline-related not-prose"');
    expect(enhanced.html).toContain("Ayrıca Bakınız");
    expect(enhanced.html.indexOf("editorial-inline-related")).toBeLessThan(
      enhanced.html.indexOf("bolum-tarihsel-onem")
    );
  });

  it("renders lazy thumbnail images inside inline related cards for safe URLs and blocks unsafe schemes", () => {
    const rawHtml =
      "<p>Giriş.</p><h2>Birinci Bölüm</h2><p>Metin.</p><h2>İkinci Bölüm</h2><p>Devam.</p>";

    const enhanced = enhanceEditorialHtml(rawHtml, {
      inlineRelated: [
        {
          title: "Efes'te Yeni Mozaik Keşfi",
          href: "/haber/efes-mozaik",
          badge: "İlgili Haber",
          imageUrl: "https://example.com/efes.webp",
          imagePosition: "50% 25%",
        },
        {
          title: "Güvenli Olmayan Görsel Testi",
          href: "/haber/guvenlik",
          badge: "Haber",
          imageUrl: "javascript:alert(1)",
        },
      ],
    });

    expect(enhanced.html).toContain(
      '<span class="editorial-inline-related-thumb"><img src="https://example.com/efes.webp" alt="" loading="lazy" decoding="async" style="object-position:50% 25%" /></span>'
    );
    expect(enhanced.html).toContain('class="editorial-inline-related-body"');
    expect(enhanced.html).not.toContain("javascript:alert(1)");
    const thumbCount = (enhanced.html.match(/class="editorial-inline-related-thumb"/g) || []).length;
    expect(thumbCount).toBe(1);
  });

  it("auto-links city-matching topic terms directly to /sehir/[slug] instead of /konu/[slug]", () => {
    const html = "<p>Ankara'da ve Göbeklitepe'de yeni kültür etkinlikleri başlıyor.</p>";
    const linked = autoLinkTopicsInHtml(html, [
      { label: "Ankara", slug: "ankara" },
      { label: "Göbeklitepe", slug: "gobeklitepe" },
    ]);

    expect(linked).toContain(
      '<a href="/sehir/ankara" class="editorial-topic-link" data-topic-slug="ankara">Ankara</a>\'da'
    );
    expect(linked).toContain(
      '<a href="/konu/gobeklitepe" class="editorial-topic-link" data-topic-slug="gobeklitepe">Göbeklitepe</a>\'de'
    );
  });
});
