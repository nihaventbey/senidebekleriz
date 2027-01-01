import { describe, expect, it } from "vitest";
import {
  evaluateDiscoveryExpiration,
  evaluateNewsTextExpiration,
  extractTurkishDatesFromText,
  formatExpiredDatesSummary,
  getTurkeyDayStartMs,
} from "@/lib/dates/extract-turkish-dates";

describe("getTurkeyDayStartMs", () => {
  it("computes UTC epoch ms for Turkey midnight (UTC+3)", () => {
    // 2026-12-15T20:59:59Z is 2026-12-15 23:59:59 TR -> TR day start is 2026-12-14T21:00:00Z
    const beforeMidnightTr = new Date("2026-12-15T20:59:59.000Z");
    expect(getTurkeyDayStartMs(beforeMidnightTr)).toBe(
      Date.UTC(2026, 11, 14, 21, 0, 0, 0)
    );

    // 2026-12-15T21:00:00Z is 2026-12-16 00:00:00 TR -> TR day start is 2026-12-15T21:00:00Z
    const atMidnightTr = new Date("2026-12-15T21:00:00.000Z");
    expect(getTurkeyDayStartMs(atMidnightTr)).toBe(
      Date.UTC(2026, 11, 15, 21, 0, 0, 0)
    );
  });
});

describe("extractTurkishDatesFromText", () => {
  const now = new Date("2026-12-20T10:00:00.000Z");

  it("extracts full named Turkish date", () => {
    const matches = extractTurkishDatesFromText(
      "Sergi 15 Aralık 2026 tarihinde sanatseverlerle buluşuyor.",
      { now }
    );
    expect(matches).toHaveLength(1);
    expect(matches[0].rawText).toContain("15 Aralık 2026");
    expect(matches[0].isoDate).toBe("2026-12-15T20:59:59.999Z");
    expect(matches[0].isPast).toBe(true);
  });

  it("extracts numeric dotted and slashed dates", () => {
    const dotted = extractTurkishDatesFromText("Son gün 15.12.2026 olarak açıklandı.", { now });
    expect(dotted).toHaveLength(1);
    expect(dotted[0].isoDate).toBe("2026-12-15T20:59:59.999Z");
    expect(dotted[0].isPast).toBe(true);

    const slashed = extractTurkishDatesFromText("Başvuru 25/12/2026 tarihinde bitiyor.", { now });
    expect(slashed).toHaveLength(1);
    expect(slashed[0].isoDate).toBe("2026-12-25T20:59:59.999Z");
    expect(slashed[0].isPast).toBe(false);
  });

  it("extracts ISO dates", () => {
    const matches = extractTurkishDatesFromText("Etkinlik kodu 2026-12-15 için geçerlidir.", { now });
    expect(matches).toHaveLength(1);
    expect(matches[0].rawText).toBe("2026-12-15");
    expect(matches[0].isoDate).toBe("2026-12-15T20:59:59.999Z");
    expect(matches[0].isPast).toBe(true);
  });

  it("extracts same-month and cross-month ranges using the end date", () => {
    const sameMonth = extractTurkishDatesFromText(
      "Festival 12-18 Aralık 2026 tarihleri arasında düzenlenecek.",
      { now }
    );
    expect(sameMonth).toHaveLength(1);
    expect(sameMonth[0].rawText).toBe("12-18 Aralık 2026");
    expect(sameMonth[0].isoDate).toBe("2026-12-18T20:59:59.999Z");
    expect(sameMonth[0].isPast).toBe(true);

    const crossMonth = extractTurkishDatesFromText(
      "Bienal 15 Ekim - 30 Kasım 2026 arasında ziyaret edilebilecek.",
      { now }
    );
    expect(crossMonth).toHaveLength(1);
    expect(crossMonth[0].rawText).toBe("15 Ekim - 30 Kasım 2026");
    expect(crossMonth[0].isoDate).toBe("2026-11-30T20:59:59.999Z");
    expect(crossMonth[0].isPast).toBe(true);
  });

  it("extracts deadline phrases like \"30 Aralık'a kadar\"", () => {
    const matches = extractTurkishDatesFromText(
      "Ziyaretçiler sergiyi 30 Aralık'a kadar ücretsiz gezebilir.",
      { now }
    );
    expect(matches).toHaveLength(1);
    // Note: namedDateRe lists `a|e` before `a\s+kadar|e\s+kadar`, so rawText currently captures "30 Aralık'a"
    expect(matches[0].rawText).toBe("30 Aralık'a");
    expect(matches[0].isoDate).toBe("2026-12-30T20:59:59.999Z");
    expect(matches[0].isPast).toBe(false);
  });

  it("infers next year for yearless dates far behind a December referenceDate", () => {
    const matches = extractTurkishDatesFromText(
      "Yeni konser serisi 15 Ocak tarihinde başlayacak.",
      {
        referenceDate: "2026-12-10T09:00:00.000Z",
        now: new Date("2026-12-20T10:00:00.000Z"),
      }
    );
    expect(matches).toHaveLength(1);
    expect(matches[0].isoDate).toBe("2027-01-15T20:59:59.999Z");
    expect(matches[0].isPast).toBe(false);
  });

  it("ignores historical years and relative ancient references", () => {
    const matches = extractTurkishDatesFromText(
      "Cumhuriyet 1923 yılında kuruldu; antik kentte 1500 yıl önce yaşam izleri ve 15 Ekim 1968 tarihli belgeler bulundu.",
      { now }
    );
    expect(matches).toHaveLength(0);
  });

  it("treats the current Turkey calendar day as not yet expired", () => {
    const matches = extractTurkishDatesFromText("Gösterim 20 Aralık 2026 akşamı.", {
      now: new Date("2026-12-20T18:00:00.000Z"), // 21:00 TR on Dec 20
    });
    expect(matches).toHaveLength(1);
    expect(matches[0].isPast).toBe(false);
  });

  it("formats compact summaries of extracted dates", () => {
    const matches = extractTurkishDatesFromText(
      "Açılış 10 Aralık 2026, kapanış 15 Aralık 2026, söyleşi 12 Aralık 2026.",
      { now }
    );
    expect(formatExpiredDatesSummary(matches, 2)).toBe(
      "15 Aralık 2026, 12 Aralık 2026"
    );
    expect(formatExpiredDatesSummary([], 2)).toBe("");
  });
});

describe("evaluateDiscoveryExpiration", () => {
  const now = new Date("2026-12-20T10:00:00.000Z");

  it("marks pending discovery as text_date_past when all explicit dates are past", () => {
    const res = evaluateDiscoveryExpiration(
      {
        title: "İstanbul'da özel sergi 12 Aralık 2026 tarihinde sona erdi",
        snippet: "Sergi 5-12 Aralık 2026 tarihleri arasında açık kaldı.",
        published_at_source: "2026-12-01T08:00:00.000Z",
      },
      { now }
    );
    expect(res).not.toBeNull();
    expect(res?.reason).toBe("text_date_past");
    expect(res?.latest_date_iso).toBe("2026-12-12T20:59:59.999Z");
    expect(res?.extracted_dates.length).toBeGreaterThan(0);
  });

  it("keeps discovery active when at least one future date is present (even if older than 14 days)", () => {
    const res = evaluateDiscoveryExpiration(
      {
        title: "Büyük Retrospektif 15 Ocak 2027'ye kadar açık",
        snippet: "Açılış 1 Kasım 2026 tarihinde yapıldı.",
        published_at_source: "2026-11-01T08:00:00.000Z",
      },
      { now, staleDays: 14 }
    );
    expect(res).toBeNull();
  });

  it("uses 14-day stale_age fallback when no explicit date is present", () => {
    const stale = evaluateDiscoveryExpiration(
      {
        title: "Yeni kültür merkezi projesi açıklandı",
        snippet: "Tarih bilgisi henüz paylaşılmadı.",
        published_at_source: "2026-12-01T08:00:00.000Z",
      },
      { now, staleDays: 14 }
    );
    expect(stale).not.toBeNull();
    expect(stale?.reason).toBe("stale_age");
    expect(stale?.latest_date_iso).toBeNull();
    expect(stale?.extracted_dates).toEqual([]);

    const fresh = evaluateDiscoveryExpiration(
      {
        title: "Yeni kültür merkezi projesi açıklandı",
        snippet: "Tarih bilgisi henüz paylaşılmadı.",
        published_at_source: "2026-12-12T08:00:00.000Z",
      },
      { now, staleDays: 14 }
    );
    expect(fresh).toBeNull();
  });
});

describe("evaluateNewsTextExpiration", () => {
  const now = new Date("2026-12-20T10:00:00.000Z");

  it("ignores articles with no dates or only historical years", () => {
    expect(
      evaluateNewsTextExpiration(
        {
          title: "Antik kentte yeni mozaik keşfi",
          summary: "Kazılarda 1500 yıl önce yapılan bir yapı gün yüzüne çıkarıldı.",
          content: "Uzmanlar 1923 yılında başlayan araştırmaları değerlendirdi.",
        },
        { now }
      )
    ).toBeNull();
  });

  it("ignores articles with at least one future date", () => {
    expect(
      evaluateNewsTextExpiration(
        {
          title: "Yeni sezon sergisi kapılarını açtı",
          summary: "10 Aralık 2026 tarihinde başlayan sergi 28 Aralık 2026'ya kadar sürecek.",
        },
        { now }
      )
    ).toBeNull();
  });

  it("flags articles when all current-window dates are in the past", () => {
    const res = evaluateNewsTextExpiration(
      {
        title: "Kış Kitap Fuarı tamamlandı",
        summary: "Fuar 1-8 Aralık 2026 tarihleri arasında gerçekleşti.",
        content: "Kapanış söyleşisi 08.12.2026 akşamı yapıldı.",
        published_at: "2026-11-28T09:00:00.000Z",
      },
      { now }
    );
    expect(res).not.toBeNull();
    expect(res?.latestDateIso).toBe("2026-12-08T20:59:59.999Z");
    expect(res?.dates.length).toBeGreaterThanOrEqual(1);
  });
});
