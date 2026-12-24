import { describe, expect, it } from "vitest";
import {
  BOOKMARK_TYPE_CONFIG,
  BOOKMARK_TYPES,
  buildAgendaShareText,
  buildEventIcsContent,
  computeBookmarkStats,
  getBookmarkDetailUrl,
  getStatusFilterLabels,
  isBookmarkDone,
  matchesBookmarkTypeFilter,
  normalizeBookmarkItem,
  type BookmarkItem,
} from "@/lib/bookmarks/bookmark-config";

describe("bookmark-config", () => {
  it("defines distinct profiles and correct detail URLs for all 6 bookmark types", () => {
    expect(BOOKMARK_TYPES).toHaveLength(6);
    expect(getBookmarkDetailUrl({ type: "event", slug: "konser-1" })).toBe(
      "/etkinlik/konser-1"
    );
    expect(getBookmarkDetailUrl({ type: "news", slug: "haber-1" })).toBe(
      "/haber/haber-1"
    );
    expect(getBookmarkDetailUrl({ type: "column", slug: "yazi-1" })).toBe(
      "/kose/yazi-1"
    );
    // Fixes legacy bug where article pointed to /haber/ (404)
    expect(getBookmarkDetailUrl({ type: "article", slug: "tokat-rehberi" })).toBe(
      "/blog/tokat-rehberi"
    );
    expect(getBookmarkDetailUrl({ type: "place", slug: "muze-1" })).toBe(
      "/mekan/muze-1"
    );
    expect(getBookmarkDetailUrl({ type: "city", slug: "istanbul" })).toBe(
      "/sehir/istanbul"
    );

    expect(BOOKMARK_TYPE_CONFIG.event.group).toBe("agenda");
    expect(BOOKMARK_TYPE_CONFIG.event.pendingLabel).toBe("Gideceğim");
    expect(BOOKMARK_TYPE_CONFIG.event.doneLabel).toBe("Katıldım");

    expect(BOOKMARK_TYPE_CONFIG.column.group).toBe("reading");
    expect(BOOKMARK_TYPE_CONFIG.column.pendingLabel).toBe("Okuyacağım");
    expect(BOOKMARK_TYPE_CONFIG.column.doneLabel).toBe("Okudum");
  });

  it("migrates legacy column bookmarks where author names were stored in cityName", () => {
    const legacy = normalizeBookmarkItem({
      id: "col-1",
      title: "İnsanlar, bir şey söylediğinde her şeyi söylediğini sanıyor.",
      slug: "melike-yilmaz-yazi",
      type: "column",
      cityName: "Melike Yılmaz",
      status: "bucketlist",
    });

    expect(legacy).not.toBeNull();
    expect(legacy?.authorName).toBe("Melike Yılmaz");
    expect(legacy?.cityName).toBeNull();
    expect(isBookmarkDone(legacy!)).toBe(false);

    // Invalid entries return null
    expect(normalizeBookmarkItem(null)).toBeNull();
    expect(normalizeBookmarkItem({ id: "x", title: "", slug: "s" })).toBeNull();
  });

  it("computes separated reading/agenda stats and excludes column authors from uniqueCities", () => {
    const items: BookmarkItem[] = [
      normalizeBookmarkItem({
        id: "col-1",
        title: "Köşe Yazısı",
        slug: "kose-1",
        type: "column",
        cityName: "Melike Yılmaz",
        status: "bucketlist",
      })!,
      normalizeBookmarkItem({
        id: "news-1",
        title: "Ödül Haberi",
        slug: "odul-haberi",
        type: "news",
        cityName: "İstanbul",
        status: "visited",
      })!,
      normalizeBookmarkItem({
        id: "art-1",
        title: "Tokat Gezi Rehberi",
        slug: "tokat-rehberi",
        type: "article",
        cityName: "Tokat",
        status: "bucketlist",
      })!,
      normalizeBookmarkItem({
        id: "ev-1",
        title: "Devlet Tiyatrosu Prömiyeri",
        slug: "tiyatro-1",
        type: "event",
        cityName: "Ankara",
        status: "bucketlist",
      })!,
    ];

    const stats = computeBookmarkStats(items);
    expect(stats.total).toBe(4);
    expect(stats.readingTotal).toBe(3);
    expect(stats.readingPendingCount).toBe(2);
    expect(stats.readingDoneCount).toBe(1);
    expect(stats.agendaTotal).toBe(1);
    expect(stats.agendaPendingCount).toBe(1);
    expect(stats.agendaDoneCount).toBe(0);
    expect(stats.doneCount).toBe(1);
    expect(stats.uniqueCities).toEqual(["Ankara", "İstanbul", "Tokat"]);
    expect(stats.uniqueCities).not.toContain("Melike Yılmaz");

    expect(getStatusFilterLabels("events")).toEqual({
      all: "Hepsi",
      pending: "Gideceğim",
      done: "Katıldım",
    });
    expect(getStatusFilterLabels("columns")).toEqual({
      all: "Hepsi",
      pending: "Okuyacağım",
      done: "Okudum",
    });
    expect(matchesBookmarkTypeFilter(items[2], "articles")).toBe(true);
    expect(matchesBookmarkTypeFilter(items[2], "news")).toBe(false);
  });

  it("builds truthful share copy without calling reading-only saves events", () => {
    const readingOnly: BookmarkItem[] = [
      normalizeBookmarkItem({
        id: "col-1",
        title: "Deneme",
        slug: "deneme",
        type: "column",
        cityName: "Melike Yılmaz",
      })!,
    ];
    const stats = computeBookmarkStats(readingOnly);
    const shareText = buildAgendaShareText(
      readingOnly,
      stats,
      "Kültür Meraklısı"
    );

    expect(shareText).toContain("Okuma Listesi: 1 yazı");
    expect(shareText).not.toContain("Etkinlik & Ajanda:");
    expect(shareText).not.toContain("Takip Edilen Şehir:");
  });

  it("generates valid RFC 5545 .ics content for events with startsAt and null otherwise", () => {
    const eventItem: BookmarkItem = {
      id: "ev-123",
      title: "CSO Konseri, Özel Akşam",
      slug: "cso-konseri",
      type: "event",
      cityName: "Ankara",
      venueName: "CSO Ada Ankara",
      startsAt: "2026-12-30T17:00:00.000Z",
      categoryLabel: "Konser",
      note: "Bilet al",
    };

    const ics = buildEventIcsContent(eventItem);
    expect(ics).not.toBeNull();
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("SUMMARY:CSO Konseri\\, Özel Akşam");
    expect(ics).toContain("DTSTART:20261230T170000Z");
    expect(ics).toContain("DTEND:20261230T190000Z");
    expect(ics).toContain("LOCATION:CSO Ada Ankara\\, Ankara");
    expect(ics).toContain("URL:https://www.senidebekleriz.com/etkinlik/cso-konseri");
    expect(ics).toContain("END:VCALENDAR");

    expect(
      buildEventIcsContent({ ...eventItem, type: "news" })
    ).toBeNull();
    expect(
      buildEventIcsContent({ ...eventItem, startsAt: null })
    ).toBeNull();
    expect(
      buildEventIcsContent({ ...eventItem, startsAt: "invalid-date" })
    ).toBeNull();
  });
});
