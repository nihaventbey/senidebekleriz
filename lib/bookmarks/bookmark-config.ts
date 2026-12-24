export const BOOKMARK_TYPES = [
  "event",
  "news",
  "column",
  "article",
  "place",
  "city",
] as const;

export type BookmarkType = (typeof BOOKMARK_TYPES)[number];
export type BookmarkGroup = "agenda" | "reading";
export type BookmarkStatus = "bucketlist" | "visited";

export type BookmarkTypeFilter =
  | "all"
  | "events"
  | "news"
  | "columns"
  | "articles";

export type BookmarkStatusFilter = "all" | "pending" | "done";

export type BookmarkItem = {
  id: string;
  title: string;
  slug: string;
  type: BookmarkType;
  coverImage?: string | null;
  cityName?: string | null;
  authorName?: string | null;
  categoryLabel?: string | null;
  startsAt?: string | null;
  venueName?: string | null;
  readingMinutes?: number | null;
  note?: string | null;
  status?: BookmarkStatus;
  savedAt?: string;
};

export type BookmarkTypeProfile = {
  type: BookmarkType;
  group: BookmarkGroup;
  badgeLabel: string;
  pendingLabel: string;
  doneLabel: string;
  addLabel: string;
  addedToast: string;
  removedToast: string;
  detailPath: (slug: string) => string;
};

export const MAX_BOOKMARK_NOTE_LENGTH = 140;

export const BOOKMARK_TYPE_CONFIG: Record<BookmarkType, BookmarkTypeProfile> = {
  event: {
    type: "event",
    group: "agenda",
    badgeLabel: "Etkinlik",
    pendingLabel: "Gideceğim",
    doneLabel: "Katıldım",
    addLabel: "Ajandama Ekle",
    addedToast: "Etkinlik kültür ajandanıza eklendi.",
    removedToast: "Etkinlik ajandanızdan çıkarıldı.",
    detailPath: (slug) => `/etkinlik/${slug}`,
  },
  news: {
    type: "news",
    group: "reading",
    badgeLabel: "Kültür Haberi",
    pendingLabel: "Okuyacağım",
    doneLabel: "Okudum",
    addLabel: "Okuma Listeme Ekle",
    addedToast: "Haber okuma listenize kaydedildi.",
    removedToast: "Haber okuma listenizden çıkarıldı.",
    detailPath: (slug) => `/haber/${slug}`,
  },
  column: {
    type: "column",
    group: "reading",
    badgeLabel: "Köşe Yazısı",
    pendingLabel: "Okuyacağım",
    doneLabel: "Okudum",
    addLabel: "Okuma Listeme Ekle",
    addedToast: "Köşe yazısı okuma listenize kaydedildi.",
    removedToast: "Köşe yazısı okuma listenizden çıkarıldı.",
    detailPath: (slug) => `/kose/${slug}`,
  },
  article: {
    type: "article",
    group: "reading",
    badgeLabel: "Gezi & Rehber",
    pendingLabel: "Okuyacağım",
    doneLabel: "Okudum",
    addLabel: "Okuma Listeme Ekle",
    addedToast: "Rehber okuma listenize kaydedildi.",
    removedToast: "Rehber okuma listenizden çıkarıldı.",
    detailPath: (slug) => `/blog/${slug}`,
  },
  place: {
    type: "place",
    group: "agenda",
    badgeLabel: "Kültür Durağı",
    pendingLabel: "Gezeceğim",
    doneLabel: "Gezdim",
    addLabel: "Ajandama Ekle",
    addedToast: "Mekân ajandanıza kaydedildi.",
    removedToast: "Mekân ajandanızdan çıkarıldı.",
    detailPath: (slug) => `/mekan/${slug}`,
  },
  city: {
    type: "city",
    group: "agenda",
    badgeLabel: "Şehir Ajandası",
    pendingLabel: "Planımda",
    doneLabel: "Gezdim",
    addLabel: "Ajandama Ekle",
    addedToast: "Şehir ajandanıza kaydedildi.",
    removedToast: "Şehir ajandanızdan çıkarıldı.",
    detailPath: (slug) => `/sehir/${slug}`,
  },
};

const VALID_TYPE_SET = new Set<string>(BOOKMARK_TYPES);

export function isValidBookmarkType(value: unknown): value is BookmarkType {
  return typeof value === "string" && VALID_TYPE_SET.has(value);
}

export function getBookmarkConfig(type: string): BookmarkTypeProfile {
  if (isValidBookmarkType(type)) {
    return BOOKMARK_TYPE_CONFIG[type];
  }
  return BOOKMARK_TYPE_CONFIG.news;
}

export function getBookmarkDetailUrl(
  item: Pick<BookmarkItem, "type" | "slug">
): string {
  return getBookmarkConfig(item.type).detailPath(item.slug);
}

export function isBookmarkDone(item: Pick<BookmarkItem, "status">): boolean {
  return item.status === "visited";
}

function cleanOptionalString(value: unknown, maxLen?: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return maxLen ? trimmed.slice(0, maxLen) : trimmed;
}

function cleanReadingMinutes(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  return rounded > 0 ? rounded : null;
}

/**
 * Validates and migrates raw localStorage bookmark objects.
 * Critically fixes legacy column bookmarks where author names were stored in `cityName`.
 */
export function normalizeBookmarkItem(raw: unknown): BookmarkItem | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;

  const id = cleanOptionalString(record.id);
  const title = cleanOptionalString(record.title);
  const slug = cleanOptionalString(record.slug);
  if (!id || !title || !slug) return null;

  const type: BookmarkType = isValidBookmarkType(record.type)
    ? record.type
    : "news";

  const rawCityName = cleanOptionalString(record.cityName);
  const rawAuthorName = cleanOptionalString(record.authorName);

  // Legacy migration: columns previously wrote authorName || categoryLabel into cityName.
  const authorName =
    type === "column" ? rawAuthorName || rawCityName : rawAuthorName;
  const cityName = type === "column" ? null : rawCityName;

  const status: BookmarkStatus =
    record.status === "visited" ? "visited" : "bucketlist";

  return {
    id,
    title,
    slug,
    type,
    coverImage: cleanOptionalString(record.coverImage),
    cityName,
    authorName,
    categoryLabel: cleanOptionalString(record.categoryLabel),
    startsAt: cleanOptionalString(record.startsAt),
    venueName: cleanOptionalString(record.venueName),
    readingMinutes: cleanReadingMinutes(record.readingMinutes),
    note: cleanOptionalString(record.note, MAX_BOOKMARK_NOTE_LENGTH),
    status,
    savedAt: cleanOptionalString(record.savedAt) || undefined,
  };
}

export type BookmarkStats = {
  total: number;
  readingTotal: number;
  readingPendingCount: number;
  readingDoneCount: number;
  agendaTotal: number;
  agendaPendingCount: number;
  agendaDoneCount: number;
  doneCount: number;
  pendingCount: number;
  countsByType: {
    event: number;
    news: number;
    column: number;
    article: number;
    other: number;
  };
  uniqueCities: string[];
};

export function computeBookmarkStats(bookmarks: BookmarkItem[]): BookmarkStats {
  let readingTotal = 0;
  let readingPendingCount = 0;
  let readingDoneCount = 0;
  let agendaTotal = 0;
  let agendaPendingCount = 0;
  let agendaDoneCount = 0;
  const countsByType = {
    event: 0,
    news: 0,
    column: 0,
    article: 0,
    other: 0,
  };
  const citySet = new Set<string>();

  for (const item of bookmarks) {
    const config = getBookmarkConfig(item.type);
    const done = isBookmarkDone(item);

    if (config.group === "reading") {
      readingTotal += 1;
      if (done) readingDoneCount += 1;
      else readingPendingCount += 1;
    } else {
      agendaTotal += 1;
      if (done) agendaDoneCount += 1;
      else agendaPendingCount += 1;
    }

    if (item.type === "event") countsByType.event += 1;
    else if (item.type === "news") countsByType.news += 1;
    else if (item.type === "column") countsByType.column += 1;
    else if (item.type === "article") countsByType.article += 1;
    else countsByType.other += 1;

    if (item.type !== "column" && item.cityName?.trim()) {
      citySet.add(item.cityName.trim());
    }
  }

  return {
    total: bookmarks.length,
    readingTotal,
    readingPendingCount,
    readingDoneCount,
    agendaTotal,
    agendaPendingCount,
    agendaDoneCount,
    doneCount: readingDoneCount + agendaDoneCount,
    pendingCount: readingPendingCount + agendaPendingCount,
    countsByType,
    uniqueCities: Array.from(citySet).sort((a, b) => a.localeCompare(b, "tr")),
  };
}

export function getStatusFilterLabels(typeFilter: BookmarkTypeFilter): {
  all: string;
  pending: string;
  done: string;
} {
  if (typeFilter === "events") {
    return { all: "Hepsi", pending: "Gideceğim", done: "Katıldım" };
  }
  if (
    typeFilter === "news" ||
    typeFilter === "columns" ||
    typeFilter === "articles"
  ) {
    return { all: "Hepsi", pending: "Okuyacağım", done: "Okudum" };
  }
  return { all: "Hepsi", pending: "Bekleyenler", done: "Tamamlananlar" };
}

export function matchesBookmarkTypeFilter(
  item: BookmarkItem,
  filter: BookmarkTypeFilter
): boolean {
  if (filter === "all") return true;
  if (filter === "events") {
    return item.type === "event" || item.type === "place" || item.type === "city";
  }
  if (filter === "news") return item.type === "news";
  if (filter === "columns") return item.type === "column";
  if (filter === "articles") return item.type === "article";
  return true;
}

export function buildAgendaShareText(
  bookmarks: BookmarkItem[],
  stats: BookmarkStats,
  badgeTitle: string,
  siteUrl = "https://www.senidebekleriz.com"
): string {
  const lines: string[] = ["Seni de Bekleriz Kültür Ajandam & Okuma Listem"];

  if (bookmarks.length === 0) {
    lines.push("Henüz kayıt eklemedim.");
  } else {
    if (stats.agendaTotal > 0) {
      lines.push(
        `Etkinlik & Ajanda: ${stats.agendaTotal} kayıt (${stats.agendaDoneCount} tamamlandı)`
      );
    }
    if (stats.readingTotal > 0) {
      lines.push(
        `Okuma Listesi: ${stats.readingTotal} yazı (${stats.readingDoneCount} okundu)`
      );
    }
    if (stats.uniqueCities.length > 0) {
      lines.push(`Takip Edilen Şehir: ${stats.uniqueCities.length}`);
    }
  }

  lines.push(`Seviye: ${badgeTitle}`);
  lines.push(`Keşfet: ${siteUrl}`);
  return lines.join("\n");
}

function formatIcsUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/**
 * Generates an RFC 5545 .ics calendar file string for a saved event with a valid `startsAt`.
 */
export function buildEventIcsContent(
  item: BookmarkItem,
  siteUrl = "https://www.senidebekleriz.com"
): string | null {
  if (item.type !== "event" || !item.startsAt) return null;

  const startDate = new Date(item.startsAt);
  if (Number.isNaN(startDate.getTime())) return null;

  const endDate = new Date(startDate.getTime() + 2 * 60 * 60 * 1000);
  const now = new Date();
  const locationParts = [item.venueName, item.cityName].filter(Boolean);
  const url = `${siteUrl.replace(/\/+$/, "")}${getBookmarkDetailUrl(item)}`;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Seni de Bekleriz//Kultur Ajandasi//TR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${escapeIcsText(item.id)}@senidebekleriz.com`,
    `DTSTAMP:${formatIcsUtc(now)}`,
    `DTSTART:${formatIcsUtc(startDate)}`,
    `DTEND:${formatIcsUtc(endDate)}`,
    `SUMMARY:${escapeIcsText(item.title)}`,
  ];

  if (locationParts.length > 0) {
    lines.push(`LOCATION:${escapeIcsText(locationParts.join(", "))}`);
  }

  const descParts = [
    item.categoryLabel ? `Kategori: ${item.categoryLabel}` : null,
    item.note ? `Not: ${item.note}` : null,
    `Detay: ${url}`,
  ].filter(Boolean) as string[];

  lines.push(`DESCRIPTION:${escapeIcsText(descParts.join("\n"))}`);
  lines.push(`URL:${url}`);
  lines.push("END:VEVENT", "END:VCALENDAR");

  return `${lines.join("\r\n")}\r\n`;
}
