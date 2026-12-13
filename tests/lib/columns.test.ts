import { describe, expect, it } from "vitest";
import {
  COLUMN_CATEGORY_LABELS,
  estimateColumnReadingMinutes,
  getAuthorInitials,
  isValidColumnCategory,
  normalizeSocialHandle,
  sanitizeAuthorWebsite,
} from "@/lib/columns/categories";
import {
  buildColumnSlugBase,
  formatColumnSlugDate,
} from "@/lib/columns/slug";

describe("editorial columns & authors helpers", () => {
  it("validates column categories cleanly", () => {
    expect(isValidColumnCategory("siir")).toBe(true);
    expect(isValidColumnCategory("oyku")).toBe(true);
    expect(isValidColumnCategory("deneme")).toBe(true);
    expect(isValidColumnCategory("makale")).toBe(true);
    expect(isValidColumnCategory("elestiri")).toBe(true);
    expect(isValidColumnCategory("dusunceler")).toBe(true);
    expect(isValidColumnCategory("gezi")).toBe(true);
    expect(isValidColumnCategory("edebiyat")).toBe(true);
    expect(isValidColumnCategory("sinema")).toBe(true);
    expect(isValidColumnCategory("tiyatro")).toBe(true);
    expect(isValidColumnCategory("sanat")).toBe(true);
    expect(isValidColumnCategory("muzik")).toBe(true);
    expect(COLUMN_CATEGORY_LABELS.siir).toBe("Şiir");
    expect(COLUMN_CATEGORY_LABELS.oyku).toBe("Öykü");
    expect(COLUMN_CATEGORY_LABELS.makale).toBe("Makale");
    expect(COLUMN_CATEGORY_LABELS.elestiri).toBe("Eleştiri");
    expect(COLUMN_CATEGORY_LABELS.dusunceler).toBe("Düşünceler");
    expect(COLUMN_CATEGORY_LABELS.gezi).toBe("Gezi Yazısı");
    expect(isValidColumnCategory("arkeoloji")).toBe(false);
    expect(isValidColumnCategory("")).toBe(false);
    expect(isValidColumnCategory(null)).toBe(false);
  });

  it("estimates reading time with minimum 1 minute", () => {
    expect(estimateColumnReadingMinutes("")).toBe(1);
    expect(estimateColumnReadingMinutes("Kısa bir deneme.")).toBe(1);
    expect(
      estimateColumnReadingMinutes(Array(450).fill("kelime").join(" "))
    ).toBe(3);
  });

  it("computes Turkish uppercase initials safely", () => {
    expect(getAuthorInitials("Selin Karahan")).toBe("SK");
    expect(getAuthorInitials("İrem Çelik")).toBe("İÇ");
    expect(getAuthorInitials("Şebnem Öztürk Aksoy")).toBe("ŞA");
    expect(getAuthorInitials("Çağatay")).toBe("ÇA");
    expect(getAuthorInitials("")).toBe("Y");
  });

  it("normalizes Instagram and X social handles and blocks unsafe protocols", () => {
    expect(normalizeSocialHandle("@selinkarahan", "instagram")).toEqual({
      handle: "@selinkarahan",
      url: "https://www.instagram.com/selinkarahan",
    });
    expect(
      normalizeSocialHandle("https://instagram.com/selin.karahan/", "instagram")
    ).toEqual({
      handle: "@selin.karahan",
      url: "https://www.instagram.com/selin.karahan",
    });
    expect(normalizeSocialHandle("https://x.com/culturewriter", "x")).toEqual({
      handle: "@culturewriter",
      url: "https://x.com/culturewriter",
    });
    expect(normalizeSocialHandle("javascript:alert(1)", "instagram")).toBeNull();
    expect(normalizeSocialHandle("https://evil.example/foo", "instagram")).toBeNull();
    expect(normalizeSocialHandle("", "x")).toBeNull();
  });

  it("sanitizes personal websites safely", () => {
    expect(sanitizeAuthorWebsite("https://selinkarahan.com/yazilar")).toBe(
      "https://selinkarahan.com/yazilar"
    );
    expect(sanitizeAuthorWebsite("selinkarahan.com")).toBe(
      "https://selinkarahan.com/"
    );
    expect(sanitizeAuthorWebsite("javascript:alert(1)")).toBeNull();
    expect(sanitizeAuthorWebsite("data:text/html,xss")).toBeNull();
    expect(sanitizeAuthorWebsite("")).toBeNull();
  });

  it("formats Turkish Istanbul column slug dates as DD-MM-YYYY", () => {
    // 2026-12-10T22:15:00Z -> 2026-12-11 01:15 TRT (+03:00)
    expect(formatColumnSlugDate("2026-12-10T22:15:00Z")).toBe("11-12-2026");
    expect(formatColumnSlugDate(new Date("2026-12-10T12:00:00+03:00"))).toBe(
      "10-12-2026"
    );
  });

  it("builds rich column slugs with author, DD-MM-YYYY date, and title", () => {
    expect(
      buildColumnSlugBase({
        title: "Zamana Direnen Taşra Sineması",
        authorName: "Resul Yılmaz",
        date: "2026-12-10T14:00:00+03:00",
      })
    ).toBe("resul-yilmaz-10-12-2026-zamana-direnen-tasra-sinemasi");

    expect(
      buildColumnSlugBase({
        title: "İstanbul'un Işığı ve Sabahın Sessizliği",
        authorName: "Şebnem Öztürk",
        date: "2026-04-05T10:00:00+03:00",
      })
    ).toBe("sebnem-ozturk-05-04-2026-istanbulun-isigi-ve-sabahin-sessizligi");

    expect(
      buildColumnSlugBase({
        title: "İsimsiz Editör Denemesi",
        authorName: null,
        date: "2026-12-10T10:00:00+03:00",
      })
    ).toBe("10-12-2026-isimsiz-editor-denemesi");

    const longSlug = buildColumnSlugBase({
      title:
        "Cumhuriyet Dönemi Anadolu Romanında Mekân Hafızası Taşra Kasabaları Ve Melankolik Karakterlerin Uzun Çözümlemesi",
      authorName: "Gökçen Ateş",
      date: "2026-12-10T10:00:00+03:00",
      maxLength: 85,
    });
    expect(longSlug.startsWith("gokcen-ates-10-12-2026-")).toBe(true);
    expect(longSlug.length).toBeLessThanOrEqual(85);
  });
});
