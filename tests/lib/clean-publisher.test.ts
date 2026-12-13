import { describe, it, expect } from "vitest";
import {
  cleanPublisherText,
  cleanAgencySlug,
  cleanNewsSlug,
  stripDatelineFromParagraph,
  stripTrailingSourceAttribution,
  normalizeAllCapsWords,
} from "@/lib/ai/clean-publisher";
import { polishMarkdown } from "@/lib/ai/editorial";

describe("cleanPublisherText", () => {
  it("removes agency datelines at the beginning", () => {
    expect(
      cleanPublisherText("İSTANBUL (AA) - Ayasofya Restorasyonunda Yeni Aşama")
    ).toBe("Ayasofya Restorasyonunda Yeni Aşama");

    expect(
      cleanPublisherText("ANKARA (İHA) -- Gordion Antik Kenti Ziyaretçi Rekoru Kırdı")
    ).toBe("Gordion Antik Kenti Ziyaretçi Rekoru Kırdı");

    expect(
      cleanPublisherText("İZMİR (DHA): Efes Antik Kenti'nde Heyecan Verici Keşif")
    ).toBe("Efes Antik Kenti'nde Heyecan Verici Keşif");
  });

  it("removes bracketed agency prefixes", () => {
    expect(
      cleanPublisherText("[AA] Topkapı Sarayı Mukaddes Emanetler Dairesi Yenilendi")
    ).toBe("Topkapı Sarayı Mukaddes Emanetler Dairesi Yenilendi");

    expect(
      cleanPublisherText("(İHA) Konya'da Selçuklu Dönemine Ait Kümbet Bulundu")
    ).toBe("Konya'da Selçuklu Dönemine Ait Kümbet Bulundu");

    expect(
      cleanPublisherText("[ÖZEL HABER] Sümela Manastırı'nda Restorasyon")
    ).toBe("Sümela Manastırı'nda Restorasyon");
  });

  it("removes standalone agency prefixes with punctuation", () => {
    expect(
      cleanPublisherText("DHA - Antalya Altın Portakal Film Festivali Başladı")
    ).toBe("Antalya Altın Portakal Film Festivali Başladı");

    expect(
      cleanPublisherText("AA: Tarihi Camide Yangın Paniği")
    ).toBe("Tarihi Camide Yangın Paniği");

    expect(
      cleanPublisherText("İHA / Bodrum Kalesi Ziyarete Açıldı")
    ).toBe("Bodrum Kalesi Ziyarete Açıldı");
  });

  it("does NOT remove authentic words starting with agency letters", () => {
    expect(
      cleanPublisherText("Anka Kuşu Efsanesi Sahnede")
    ).toBe("Anka Kuşu Efsanesi Sahnede");

    expect(
      cleanPublisherText("Ankara Kalesi'nde Kazı Çalışmaları")
    ).toBe("Ankara Kalesi'nde Kazı Çalışmaları");

    expect(
      cleanPublisherText("Saat Kulesi Yenilendi")
    ).toBe("Saat Kulesi Yenilendi");
  });

  it("removes trailing agency suffixes and publisher brands", () => {
    expect(
      cleanPublisherText("Mardin Taş Konakları Koruma Altına Alındı - Anadolu Ajansı")
    ).toBe("Mardin Taş Konakları Koruma Altına Alındı");

    expect(
      cleanPublisherText("Efes Kazılarında 2 Bin Yıllık Heykel Bulundu | İHA")
    ).toBe("Efes Kazılarında 2 Bin Yıllık Heykel Bulundu");

    expect(
      cleanPublisherText("Bodrum Sualtı Arkeoloji Müzesi Ziyarete Açıldı (DHA)")
    ).toBe("Bodrum Sualtı Arkeoloji Müzesi Ziyarete Açıldı");

    expect(
      cleanPublisherText("Sümela Manastırı Restorasyonu Tamamlandı - TRT Haber")
    ).toBe("Sümela Manastırı Restorasyonu Tamamlandı");

    expect(
      cleanPublisherText("Troya Müzesi'ne Avrupa Ödülü - T.C. Kültür ve Turizm Bakanlığı")
    ).toBe("Troya Müzesi'ne Avrupa Ödülü");

    expect(
      cleanPublisherText("Trabzon Sümela'da Ayin İzni - Taka Gazetesi")
    ).toBe("Trabzon Sümela'da Ayin İzni");

    expect(
      cleanPublisherText("Kültür Yolu Festivali Başlıyor | Kültür Portalı")
    ).toBe("Kültür Yolu Festivali Başlıyor");

    expect(
      cleanPublisherText("İzmir Kültürpark'ta Yeni Heykel [AA]")
    ).toBe("İzmir Kültürpark'ta Yeni Heykel");
  });

  it("strips HTML tags and decodes entities in titles and summaries", () => {
    expect(
      cleanPublisherText("<p>Topkapı &amp; Ayasofya&nbsp;<strong>Sergisi</strong>&#39;nde Açılış</p>")
    ).toBe("Topkapı & Ayasofya Sergisi'nde Açılış");

    expect(
      cleanPublisherText("&lt;div&gt;Efes&amp;nbsp;Kazıları&lt;/div&gt;")
    ).toBe("Efes Kazıları");
  });

  it("normalizes ALL-CAPS words anywhere in titles while preserving acronyms and Roman numerals", () => {
    expect(
      cleanPublisherText("İSTANBUL'DA MÜZE VE SANAT HAFTASI")
    ).toBe("İstanbul'da Müze ve Sanat Haftası");

    expect(
      cleanPublisherText("AKM'DE DEV KONSER: II. MEHMED")
    ).toBe("AKM'de Dev Konser: II. Mehmed");

    expect(
      cleanPublisherText("UNESCO Dünya Mirası Listesinde YENİ ADAYLAR")
    ).toBe("UNESCO Dünya Mirası Listesinde Yeni Adaylar");
  });
});

describe("cleanAgencySlug", () => {
  it("removes isolated agency tokens from anywhere in the slug", () => {
    expect(
      cleanAgencySlug("istanbul-aa-ayasofya-restorasyonu")
    ).toBe("istanbul-ayasofya-restorasyonu");

    expect(
      cleanAgencySlug("aa-troya-kazisi")
    ).toBe("troya-kazisi");

    expect(
      cleanAgencySlug("troya-kazisi-aa")
    ).toBe("troya-kazisi");

    expect(
      cleanAgencySlug("troya-aa-kazisi")
    ).toBe("troya-kazisi");

    expect(
      cleanAgencySlug("iha-medrese-acildi-iha")
    ).toBe("medrese-acildi");

    expect(
      cleanAgencySlug("dha-festival-basladi-dha")
    ).toBe("festival-basladi");

    expect(
      cleanAgencySlug("haber-anadolu-ajansi")
    ).toBe("haber");

    expect(
      cleanAgencySlug("anadolu-ajansi-haber")
    ).toBe("haber");
  });

  it("does NOT break Turkish words containing agency substrings", () => {
    expect(cleanAgencySlug("saat-kulesi-onarildi")).toBe("saat-kulesi-onarildi");
    expect(cleanAgencySlug("maas-artisi")).toBe("maas-artisi");
    expect(cleanAgencySlug("ihale-sureci")).toBe("ihale-sureci");
  });
});

describe("cleanNewsSlug", () => {
  it("converts a dirty news title with agencies into a clean slug", () => {
    expect(
      cleanNewsSlug("İSTANBUL (AA) - Ayasofya Restorasyonunda Yeni Aşama - Anadolu Ajansı")
    ).toBe("ayasofya-restorasyonunda-yeni-asama");

    expect(
      cleanNewsSlug("[İHA] Efes Antik Kenti'nde 2 Bin Yıllık Heykel | İHA")
    ).toBe("efes-antik-kentinde-2-bin-yillik-heykel");
  });

  it("returns fallback if empty", () => {
    expect(cleanNewsSlug("Anadolu Ajansı")).toBe("kultur-haberi");
    expect(cleanNewsSlug("AA", "varsayilan-haber")).toBe("varsayilan-haber");
  });
});

describe("stripDatelineFromParagraph", () => {
  it("strips opening agency datelines from paragraphs", () => {
    expect(
      stripDatelineFromParagraph(
        "İSTANBUL (AA) - Kültür ve Turizm Bakanlığı koordinasyonunda çalışmalar başladı."
      )
    ).toBe("Kültür ve Turizm Bakanlığı koordinasyonunda çalışmalar başladı.");

    expect(
      stripDatelineFromParagraph(
        "ANKARA (İHA) -- Devlet Tiyatroları yeni sezona hazır."
      )
    ).toBe("Devlet Tiyatroları yeni sezona hazır.");

    expect(
      stripDatelineFromParagraph(
        "ANTALYA, (DHA) - KÜLTÜR ve Turizm Bakanlığı tarafından düzenlenen festival sona erdi."
      )
    ).toBe("Kültür ve Turizm Bakanlığı tarafından düzenlenen festival sona erdi.");

    expect(
      stripDatelineFromParagraph(
        "İSTANBUL, (DHA) - AKM'de düzenlenen konser yoğun ilgi gördü."
      )
    ).toBe("AKM'de düzenlenen konser yoğun ilgi gördü.");
  });
});

describe("normalizeAllCapsWords & stripTrailingSourceAttribution", () => {
  it("normalizes uppercase Turkish suffixes on acronyms and words", () => {
    expect(normalizeAllCapsWords("COP31'DE BM'DEN KHAN’A TEŞEKKÜR")).toBe(
      "COP31'de BM'den Khan’a Teşekkür"
    );
    expect(normalizeAllCapsWords("BİR YARIŞMADAN FAZLASI")).toBe(
      "Bir Yarışmadan Fazlası"
    );
  });

  it("strips trailing publisher echo, website/instagram footers, and markdown source blocks", () => {
    const sample = [
      "Murat Boz, Adana Merkez Park'ta kapanış konserini verdi.",
      "Festival programı ve etkinliklere ilişkin detaylı bilgilere, Türkiye Kültür Yolu Festivali resmi internet sitesi ( https://kulturyolufestivali.com/ ) ve Instagram hesabı @turkiye_kulturyolu üzerinden ulaşabilirsiniz.",
      "Türkiye Kültür Yolu Festivali'nin 2026 yolculuğu Adana'da Murat Boz konseriyle sona erdi Küçük Saat | Adana Haberleri",
      "**Kaynak:** Küçük Saat",
    ].join("\n\n");

    const cleaned = stripTrailingSourceAttribution(
      sample,
      "Türkiye Kültür Yolu Festivali'nin 2026 yolculuğu Adana'da Murat Boz konseriyle sona erdi",
      "Küçük Saat | Adana Haberleri"
    );

    expect(cleaned).toBe("Murat Boz, Adana Merkez Park'ta kapanış konserini verdi.");
  });

  it("preserves trailing multi-line YouTube links and editorial references", () => {
    const youtubeBlock = [
      "Hacı Murat - https://www.youtube.com/watch?v=Qm3yWCk_pX4 ve https://www.youtube.com/watch?v=SBuxLDIfiW8",
      "Hacı Murat Geliyor - https://www.youtube.com/watch?v=YG4mHFYP6nI",
      "Hacı Murat'ın İntikamı - https://www.youtube.com/watch?v=JxdyaVJb93I",
    ].join("\n");

    const article = [
      "Tolstoy'un Hacı Murat eseri yalnızca bir roman değil, beyazperdeye de taşınan güçlü bir anlatıdır.",
      youtubeBlock,
    ].join("\n\n");

    const cleaned = stripTrailingSourceAttribution(article, "Hacı Murat");
    expect(cleaned).toContain("https://www.youtube.com/watch?v=Qm3yWCk_pX4");
    expect(cleaned).toContain("https://www.youtube.com/watch?v=SBuxLDIfiW8");
    expect(cleaned).toContain("https://www.youtube.com/watch?v=YG4mHFYP6nI");
    expect(cleaned).toContain("https://www.youtube.com/watch?v=JxdyaVJb93I");

    const polished = polishMarkdown(article, "Hacı Murat");
    expect(polished).toContain(youtubeBlock);
  });
});
