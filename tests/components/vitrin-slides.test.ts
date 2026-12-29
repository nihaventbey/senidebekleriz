import { describe, it, expect } from "vitest";
import { buildVitrinSlides } from "@/components/home/editorial-hero";
import type { PublicNewsArticle } from "@/lib/data/news";
import type { PublicEvent } from "@/lib/data/events";

const sampleNews: PublicNewsArticle[] = [
  {
    id: "n1",
    title: "Göbeklitepe'de Yeni Keşif",
    slug: "gobeklitepe-yeni-kesif",
    summary: "Şanlıurfa'da arkeolojik kazılarda yeni buluntular ortaya çıkarıldı.",
    content: "Detaylı haber metni",
    category: "arkeoloji",
    tags: [],
    tagSlugs: [],
    keyPoints: [],
    reactionKeys: [],
    citySlug: "sanliurfa",
    cityName: "Şanlıurfa",
    coverImage: "https://example.com/news1.webp",
    sourceName: "AA",
    sourceUrl: null,
    isFeatured: true,
    vitrinOrder: null,
    publishedAt: "2026-11-10T10:00:00Z",
    updatedAt: "2026-11-10T10:00:00Z",
  },
  {
    id: "n2",
    title: "İstanbul Modern'de Yeni Sergi",
    slug: "istanbul-modern-sergi",
    summary: "Çağdaş sanat seçkisi ziyaretçilerle buluşuyor.",
    content: "Detaylı haber metni 2",
    category: "muze_sergi",
    tags: [],
    tagSlugs: [],
    keyPoints: [],
    reactionKeys: [],
    citySlug: "istanbul",
    cityName: "İstanbul",
    coverImage: "https://example.com/news2.webp",
    sourceName: "Kültür Servisi",
    sourceUrl: null,
    isFeatured: true,
    vitrinOrder: null,
    publishedAt: "2026-11-12T10:00:00Z",
    updatedAt: "2026-11-12T10:00:00Z",
  },
];

const sampleFeaturedEvents: PublicEvent[] = [
  {
    id: "e1",
    title: "Fazıl Say Piyano Resitali",
    slug: "fazil-say-piyano-resitali",
    summary: "AKM Türk Telekom Opera Salonu'nda özel konser.",
    description: null,
    eventType: "konser",
    citySlug: "istanbul",
    cityName: "İstanbul",
    venueName: "AKM",
    startsAt: "2026-11-20T20:00:00Z",
    endsAt: null,
    coverImage: "https://example.com/event1.webp",
    ticketUrl: "https://example.com/ticket",
    sourceUrl: null,
    sourceName: "AKM",
    metaTitle: null,
    metaDescription: null,
    isFeatured: true,
    vitrinOrder: null,
    isFree: false,
    publishedAt: "2026-11-11T10:00:00Z",
  },
];

describe("buildVitrinSlides", () => {
  const refNow = new Date("2026-11-15T12:00:00Z");

  it("orders unpinned featured news and events chronologically by publishedAt DESC", () => {
    const slides = buildVitrinSlides(
      sampleNews,
      sampleFeaturedEvents,
      [],
      refNow
    );
    expect(slides.length).toBe(3);
    expect(slides[0].href).toBe("/haber/istanbul-modern-sergi"); // Nov 12
    expect(slides[1].href).toBe("/etkinlik/fazil-say-piyano-resitali"); // Nov 11
    expect(slides[2].href).toBe("/haber/gobeklitepe-yeni-kesif"); // Nov 10
  });

  it("places pinned items (vitrinOrder != null) first ordered by vitrinOrder ASC, tie-breaking by sortTime DESC", () => {
    const newsWithPins: PublicNewsArticle[] = [
      { ...sampleNews[0], vitrinOrder: 2 }, // Nov 10, pin 2
      { ...sampleNews[1], vitrinOrder: null }, // Nov 12, unpinned
    ];
    const eventsWithPins: PublicEvent[] = [
      { ...sampleFeaturedEvents[0], vitrinOrder: 1 }, // Nov 11, pin 1
      {
        ...sampleFeaturedEvents[0],
        id: "e2",
        slug: "pinned-tie-newer",
        title: "Daha Yeni Sabit Etkinlik",
        vitrinOrder: 2,
        publishedAt: "2026-11-14T10:00:00Z",
      },
    ];

    const slides = buildVitrinSlides(
      newsWithPins,
      eventsWithPins,
      [],
      refNow
    );
    expect(slides.map((s) => s.href)).toEqual([
      "/etkinlik/fazil-say-piyano-resitali", // pin 1
      "/etkinlik/pinned-tie-newer", // pin 2, newer publishedAt
      "/haber/gobeklitepe-yeni-kesif", // pin 2, older publishedAt
      "/haber/istanbul-modern-sergi", // unpinned
    ]);
  });

  it("formats ongoing events as 'Devam Ediyor · <endDate>' or 'Devam Ediyor' when endsAt is far", () => {
    const ongoingSoon: PublicEvent = {
      ...sampleFeaturedEvents[0],
      id: "e-ongoing-soon",
      slug: "devam-eden-sergi",
      eventType: "sergi",
      startsAt: "2026-10-01T09:00:00Z",
      endsAt: "2026-11-30T19:00:00Z",
      publishedAt: "2026-11-13T10:00:00Z",
    };
    const ongoingFar: PublicEvent = {
      ...sampleFeaturedEvents[0],
      id: "e-ongoing-far",
      slug: "kalici-sergi",
      eventType: "sergi",
      startsAt: "2026-09-01T09:00:00Z",
      endsAt: "2027-06-30T19:00:00Z",
      publishedAt: "2026-11-12T10:00:00Z",
    };

    const slides = buildVitrinSlides(
      [],
      [ongoingSoon, ongoingFar],
      [],
      refNow
    );

    expect(slides[0].isOngoing).toBe(true);
    expect(slides[0].dateLabel).toMatch(/^Devam Ediyor · 30 Kasım$/);
    expect(slides[1].isOngoing).toBe(true);
    expect(slides[1].dateLabel).toBe("Devam Ediyor");
  });

  it("falls back to latest events with cover images when no featuredEvents are explicitly set", () => {
    const slides = buildVitrinSlides(
      sampleNews,
      [],
      sampleFeaturedEvents,
      refNow
    );
    expect(slides.some((s) => s.kind === "event")).toBe(true);
    const eventSlide = slides.find((s) => s.kind === "event");
    expect(eventSlide?.href).toBe("/etkinlik/fazil-say-piyano-resitali");
  });

  it("excludes non-featured events from mixing ahead when featuredEvents has real featured items", () => {
    const nonFeatured: PublicEvent = {
      ...sampleFeaturedEvents[0],
      id: "e-non-featured",
      slug: "normal-etkinlik",
      isFeatured: false,
      publishedAt: "2026-11-15T10:00:00Z",
    };
    const slides = buildVitrinSlides(
      sampleNews,
      [sampleFeaturedEvents[0], nonFeatured],
      [],
      refNow
    );
    expect(slides.some((s) => s.href === "/etkinlik/normal-etkinlik")).toBe(
      false
    );
    expect(
      slides.some((s) => s.href === "/etkinlik/fazil-say-piyano-resitali")
    ).toBe(true);
  });
});
