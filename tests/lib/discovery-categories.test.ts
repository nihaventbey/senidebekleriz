import { describe, expect, it } from "vitest";
import {
  getCategoryFilterAliases,
  getCategoryOptionsForType,
  inferDiscoveryCategory,
  normalizeDiscoveryCategory,
} from "@/lib/discovery/categories";
import { heuristicClassify } from "@/lib/discovery/classify-content";
import { clusterDiscoveryItems } from "@/lib/discovery/clustering";
import { isNonEventTitle } from "@/lib/events/artist-matcher";

describe("discovery-categories", () => {
  it("classifies cinema, film festival, documentary and Altyazı items into sinema", () => {
    expect(
      inferDiscoveryCategory({
        title: "45. İstanbul Film Festivali programında Altın Lale yarışacak filmler açıklandı",
        contentType: "news",
      })
    ).toBe("sinema");

    expect(
      inferDiscoveryCategory({
        title: "Özgür Sinema Bülteni – Aralık 2026",
        sourceName: "Altyazı Sinema Dergisi",
        contentType: "news",
      })
    ).toBe("sinema");

    expect(
      inferDiscoveryCategory({
        title: "Yönetmen Nuri Bilge Ceylan'ın yeni belgeseli vizyona giriyor",
        contentType: "event",
      })
    ).toBe("sinema");
  });

  it("assigns distinct categories across archaeology, restoration, literature, exhibition, concerts and theatre", () => {
    expect(
      inferDiscoveryCategory({
        title: "Side Antik Kenti kazılarında 2 bin yıllık lahit gün yüzüne çıkarıldı",
        contentType: "news",
      })
    ).toBe("arkeoloji");

    expect(
      inferDiscoveryCategory({
        title: "Tarihi Haydarpaşa Garı restorasyon çalışmaları tamamlandı",
        contentType: "news",
      })
    ).toBe("restorasyon");

    expect(
      inferDiscoveryCategory({
        title: "Yazar Ahmet Ümit için Kadıköy'de imza günü ve söyleşi düzenleniyor",
        contentType: "event",
      })
    ).toBe("edebiyat");

    expect(
      inferDiscoveryCategory({
        title: "İstanbul Devlet Senfoni Orkestrası AKM Konseri",
        contentType: "event",
      })
    ).toBe("konser");

    expect(
      inferDiscoveryCategory({
        title: "Devlet Tiyatroları yeni sezonda 5 oyunla prömiyer yapacak",
        contentType: "event",
      })
    ).toBe("tiyatro");

    expect(
      inferDiscoveryCategory({
        title: "Efes Antik Kenti gezi rehberi: Görülmesi gereken yapılar",
        contentType: "article",
      })
    ).toBeNull();
  });

  it("classifies tiyatro and muzik news as well as sinema and atolye events cleanly", () => {
    expect(
      inferDiscoveryCategory({
        title: "Devlet Tiyatroları yeni sezonda 5 yeni oyun sahneleyecek",
        contentType: "news",
      })
    ).toBe("tiyatro");

    expect(
      inferDiscoveryCategory({
        title: "Cumhurbaşkanlığı Senfoni Orkestrası sezon açılış konserini verdi",
        contentType: "news",
      })
    ).toBe("muzik");

    expect(
      inferDiscoveryCategory({
        title: "Pera Müzesi'nde çocuklar ve yetişkinler için seramik atölyesi",
        contentType: "event",
      })
    ).toBe("atolye");

    const articleOpts = getCategoryOptionsForType("article");
    expect(articleOpts).toEqual([]);
  });

  it("keeps heuristicClassify accepting cinema news including international festival coverage", () => {
    const res1 = heuristicClassify({
      title: "Sinemalarda bu hafta 10 yeni film vizyonda",
      snippet: "Türk sinemasından yeni yapımlar izleyiciyle buluşuyor.",
      sourceName: "TRT Haber",
    });
    expect(res1.content_type).toBe("news");
    expect(res1.category).toBe("sinema");

    const res2 = heuristicClassify({
      title: "Cannes Film Festivali'nde Türk yönetmenin filmi ödül aldı",
      snippet: "Fransa'da düzenlenen festivalde sinemamız öne çıktı.",
      sourceName: "Altyazı Sinema Dergisi",
    });
    expect(res2.content_type).toBe("news");
    expect(res2.category).toBe("sinema");
  });

  it("normalizes cross-type categories and provides typed option lists", () => {
    expect(normalizeDiscoveryCategory("sergi", "news")).toBe("muze_sergi");
    expect(normalizeDiscoveryCategory("muze_sergi", "event")).toBe("sergi");
    expect(getCategoryFilterAliases("festival_haberleri")).toEqual([
      "festival_haberleri",
      "festival",
    ]);

    const newsOpts = getCategoryOptionsForType("news").map((c) => c.value);
    expect(newsOpts).toContain("sinema");
    expect(newsOpts).toContain("tiyatro");
    expect(newsOpts).toContain("muzik");
    expect(newsOpts).toContain("arkeoloji");
    expect(newsOpts).not.toContain("konser");

    const eventOpts = getCategoryOptionsForType("event").map((c) => c.value);
    expect(eventOpts).toContain("sinema");
    expect(eventOpts).toContain("atolye");
    expect(eventOpts).toContain("konser");
    expect(eventOpts).not.toContain("muzik");
  });

  it("rejects past-tense festival finales and concert recaps from events and classifies them as news", () => {
    const finaleTitle =
      "Antalya Piyano Festivali’ne Senfonik Final! Salon Doldu, Alkışlar Dakikalarca Sürdü";
    expect(isNonEventTitle(finaleTitle)).toBe(true);
    expect(
      isNonEventTitle("Ünlü piyanist İstanbullu sanatseverleri büyüledi, ayakta alkışlandı")
    ).toBe(true);
    expect(
      isNonEventTitle("Şehir Tiyatrosu seyircisini coşturdu, salon doldu")
    ).toBe(true);

    const classified = heuristicClassify({
      title: finaleTitle,
      snippet: "Festival senfonik final konseriyle sona erdi.",
      sourceName: "Akdeniz Gerçek",
    });
    expect(classified.content_type).toBe("news");
    expect(classified.category).toBe("festival_haberleri");
  });
});

describe("discovery clustering", () => {
  it("groups syndicate headlines on the same topic while keeping distinct topics separate", () => {
    const clustered = clusterDiscoveryItems([
      {
        id: "1",
        title: "Göbeklitepe kazılarında 12 bin yıllık yeni dikilitaş bulundu",
        source_name: "Google Haberler",
        confidence: 0.72,
        discovered_at: "2026-12-17T10:00:00Z",
      },
      {
        id: "2",
        title: "Şanlıurfa Göbeklitepe kazılarında 12 bin yıllık dikilitaş bulundu",
        source_name: "Arkeofili",
        confidence: 0.92,
        discovered_at: "2026-12-17T10:05:00Z",
      },
      {
        id: "3",
        title: "Filmekimi 2026 programı ve İstanbul biletleri açıklandı",
        source_name: "Altyazı",
        confidence: 0.9,
        discovered_at: "2026-12-17T09:00:00Z",
      },
    ]);

    expect(clustered).toHaveLength(2);
    expect(clustered[0].primary.id).toBe("2");
    expect(clustered[0].duplicates.map((d) => d.id)).toEqual(["1"]);
    expect(clustered[1].primary.id).toBe("3");
    expect(clustered[1].duplicates).toHaveLength(0);
  });
});
