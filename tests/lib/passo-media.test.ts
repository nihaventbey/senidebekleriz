import { describe, expect, it } from "vitest";
import {
  buildPassoImageUrl,
  isOfficialTicketingSourceUrl,
  isPassoNonPosterFilename,
  parsePassoEventUrl,
} from "@/lib/events/sources/passo-media";
import {
  extractExternalMarkdownImageUrls,
  insertTextAtCursor,
  isStoredSupabaseWebpUrl,
  replaceMarkdownImageUrl,
} from "@/lib/media/markdown-images";

describe("passo-media helpers", () => {
  it("builds valid image.passo.com.tr CDN URLs for event and eventgroup posters", () => {
    expect(buildPassoImageUrl("event", "26112026142943-1920_1080.jpg?v=123")).toBe(
      "https://image.passo.com.tr/api/r/tr/p/event/26112026142943-1920_1080.jpg"
    );

    expect(
      buildPassoImageUrl(
        "eventgroup",
        "https://www.passo.com.tr/images/20042026143308-30itf-passo-ndt.jpg"
      )
    ).toBe(
      "https://image.passo.com.tr/api/r/tr/p/eventgroup/20042026143308-30itf-passo-ndt.jpg"
    );
  });

  it("rejects seating plans, venue templates, and sponsor filenames", () => {
    expect(isPassoNonPosterFilename("ulker_saha_ici_oturma_plani.png")).toBe(true);
    expect(isPassoNonPosterFilename("zorlu_venue_template.jpg")).toBe(true);
    expect(isPassoNonPosterFilename("12345-sps.jpg")).toBe(true);
    expect(buildPassoImageUrl("event", "ulker_oturma_duzeni.jpg")).toBeNull();
    expect(buildPassoImageUrl("event", "artist-poster-1920x1080.webp")).toBe(
      "https://image.passo.com.tr/api/r/tr/p/event/artist-poster-1920x1080.webp"
    );
  });

  it("parses Passo single-event and event-group URLs accurately", () => {
    expect(
      parsePassoEventUrl(
        "https://www.passo.com.tr/tr/etkinlik/hans-zimmer-the-immersive-symphony-ulker-arena-biletler-passo/14286323"
      )
    ).toEqual({
      kind: "event",
      seoUrl: "hans-zimmer-the-immersive-symphony-ulker-arena-biletler-passo",
      id: "14286323",
    });

    expect(
      parsePassoEventUrl(
        "https://www.passo.com.tr/tr/etkinlik-grubu/zorlu-psm-caz-festivali/987654"
      )
    ).toEqual({
      kind: "eventgroup",
      seoUrl: "zorlu-psm-caz-festivali",
      id: "987654",
    });

    expect(parsePassoEventUrl("https://www.biletix.com/etkinlik/12345/TURKIYE/tr")).toBeNull();
  });

  it("detects official ticketing hosts", () => {
    expect(isOfficialTicketingSourceUrl("https://www.passo.com.tr/tr/etkinlik/a/1")).toBe(true);
    expect(isOfficialTicketingSourceUrl("https://biletinial.com/tr-tr/tiyatro/abc")).toBe(true);
    expect(isOfficialTicketingSourceUrl("https://www.biletix.com/etkinlik/1/TR/tr")).toBe(true);
    expect(isOfficialTicketingSourceUrl("https://example.com/haber")).toBe(false);
  });
});

describe("markdown-images helpers", () => {
  it("extracts external markdown image URLs while ignoring stored Supabase WebP URLs", () => {
    const md = [
      "Giriş metni.",
      "![Harici Poster](https://cdn.example.com/afis.jpg)",
      "![Aynı Görsel](https://cdn.example.com/afis.jpg)",
      "![Kayıtlı](https://xoiqkiszarzmkncwxgjc.supabase.co/storage/v1/object/public/media/news/ornek.webp?v=123)",
      "![İkinci](https://other.site/foto.png)",
    ].join("\n\n");

    expect(
      isStoredSupabaseWebpUrl(
        "https://xoiqkiszarzmkncwxgjc.supabase.co/storage/v1/object/public/media/news/ornek.webp?v=123"
      )
    ).toBe(true);

    expect(extractExternalMarkdownImageUrls(md)).toEqual([
      { alt: "Harici Poster", url: "https://cdn.example.com/afis.jpg" },
      { alt: "İkinci", url: "https://other.site/foto.png" },
    ]);
  });

  it("replaces external image URLs in-place cleanly", () => {
    const md =
      "Metin\n\n![Afiş](https://cdn.example.com/a.jpg)\n\nSonrası\n\n![Kopya](https://cdn.example.com/a.jpg)";
    const replaced = replaceMarkdownImageUrl(
      md,
      "https://cdn.example.com/a.jpg",
      "https://proj.supabase.co/storage/v1/object/public/media/events/a.webp?v=1"
    );

    expect(replaced).toBe(
      "Metin\n\n![Afiş](https://proj.supabase.co/storage/v1/object/public/media/events/a.webp?v=1)\n\nSonrası\n\n![Kopya](https://proj.supabase.co/storage/v1/object/public/media/events/a.webp?v=1)"
    );
  });

  it("inserts markdown snippets cleanly at cursor or appends at end", () => {
    const resMid = insertTextAtCursor("Merhaba dünya", " ![ek](https://a.webp)", 7, 7);
    expect(resMid.value).toBe("Merhaba ![ek](https://a.webp) dünya");
    expect(resMid.nextCursor).toBe(7 + " ![ek](https://a.webp)".length);

    const resEnd = insertTextAtCursor("İlk paragraf.", "![ikinci](https://b.webp)");
    expect(resEnd.value).toBe("İlk paragraf.\n\n![ikinci](https://b.webp)\n");
  });
});
