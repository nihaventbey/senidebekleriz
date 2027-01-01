import type { ContentExpiryInfo, ExtractedDateMatch } from "@/lib/discovery/types";

const TURKEY_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const TURKISH_MONTHS: Record<string, number> = {
  ocak: 1,
  oca: 1,
  subat: 2,
  sub: 2,
  mart: 3,
  mar: 3,
  nisan: 4,
  nis: 4,
  mayis: 5,
  may: 5,
  haziran: 6,
  haz: 6,
  temmuz: 7,
  tem: 7,
  agustos: 8,
  agu: 8,
  eylul: 9,
  eyl: 9,
  ekim: 10,
  eki: 10,
  kasim: 11,
  kas: 11,
  aralik: 12,
  ara: 12,
};

const TURKISH_MONTH_SHORT = [
  "",
  "Oca",
  "Şub",
  "Mar",
  "Nis",
  "May",
  "Haz",
  "Tem",
  "Ağu",
  "Eyl",
  "Eki",
  "Kas",
  "Ara",
];

const MONTH_PATTERN =
  "(?:Ocak|Şubat|Subat|Mart|Nisan|Mayıs|Mayis|Haziran|Temmuz|Ağustos|Agustos|Eylül|Eylul|Ekim|Kasım|Kasim|Aralık|Aralik)";

function foldTrMonth(raw: string): string {
  return raw
    .replace(/İ/g, "i")
    .replace(/I/g, "i")
    .replace(/ı/g, "i")
    .replace(/Ş/g, "s")
    .replace(/ş/g, "s")
    .replace(/Ğ/g, "g")
    .replace(/ğ/g, "g")
    .replace(/Ü/g, "u")
    .replace(/ü/g, "u")
    .replace(/Ö/g, "o")
    .replace(/ö/g, "o")
    .replace(/Ç/g, "c")
    .replace(/ç/g, "c")
    .toLowerCase()
    .trim();
}

function getTurkeyDateParts(date: Date): { year: number; month: number; day: number } {
  const tr = new Date(date.getTime() + TURKEY_OFFSET_MS);
  return {
    year: tr.getUTCFullYear(),
    month: tr.getUTCMonth() + 1,
    day: tr.getUTCDate(),
  };
}

/**
 * Returns the UTC epoch ms for 00:00:00 Turkey time (UTC+3) on the given Date's TR calendar day.
 */
export function getTurkeyDayStartMs(date: Date = new Date()): number {
  const { year, month, day } = getTurkeyDateParts(date);
  return Date.UTC(year, month - 1, day) - TURKEY_OFFSET_MS;
}

/**
 * Returns the UTC ISO string for 23:59:59.999 Turkey time on the given calendar day.
 */
function toTurkeyEndOfDayIso(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  const endMs = Date.UTC(year, month - 1, day, 23, 59, 59, 999) - TURKEY_OFFSET_MS;
  return new Date(endMs).toISOString();
}

function inferYearForMonthDay(
  month: number,
  day: number,
  refDate: Date
): number {
  const ref = getTurkeyDateParts(refDate);
  // If a yearless date is more than ~5 months behind the reference date,
  // it likely refers to next year (e.g. a December article mentioning "15 Ocak").
  const refSerial = ref.month * 31 + ref.day;
  const matchSerial = month * 31 + day;
  if (matchSerial < refSerial - 155) {
    return ref.year + 1;
  }
  // If a yearless date is more than ~7 months ahead of the reference date,
  // it likely refers to the previous year (e.g. a January reference mentioning "20 Aralık").
  if (matchSerial > refSerial + 215) {
    return ref.year - 1;
  }
  return ref.year;
}

function stripHtmlForDateScan(input: string): string {
  return (input || "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildContextSnippet(text: string, start: number, end: number): string {
  const pad = 42;
  const from = Math.max(0, start - pad);
  const to = Math.min(text.length, end + pad);
  const prefix = from > 0 ? "…" : "";
  const suffix = to < text.length ? "…" : "";
  return `${prefix}${text.slice(from, to).trim()}${suffix}`;
}

function isHistoricalYear(year: number, nowDate: Date): boolean {
  const currentYear = getTurkeyDateParts(nowDate).year;
  // Historical years outside [currentYear - 1, currentYear + 3] are ignored
  // so archaeology/history articles ("1923 yılında", "1500 yıl önce", "1968'de") never trigger expiry.
  return year < currentYear - 1 || year > currentYear + 3;
}

function isDatePastInTurkey(isoEndOfDay: string, nowDate: Date): boolean {
  return new Date(isoEndOfDay).getTime() < getTurkeyDayStartMs(nowDate);
}

/**
 * Extracts explicit calendar dates and ranges from Turkish prose (0 AI tokens).
 * Protects against historical-year false positives (e.g. "1500 yıl önce", "1923 yılında").
 */
export function extractTurkishDatesFromText(
  text: string,
  options?: { referenceDate?: Date | string | null; now?: Date }
): ExtractedDateMatch[] {
  const clean = stripHtmlForDateScan(text);
  if (!clean) return [];

  const nowDate = options?.now ? new Date(options.now) : new Date();
  let refDate = nowDate;
  if (options?.referenceDate) {
    const parsedRef = new Date(options.referenceDate);
    if (!Number.isNaN(parsedRef.getTime())) {
      refDate = parsedRef;
    }
  }

  type RawSpan = {
    start: number;
    end: number;
    rawText: string;
    isoDate: string;
    priority: number;
  };

  const candidates: RawSpan[] = [];

  const overlapsExisting = (start: number, end: number) =>
    candidates.some((c) => start < c.end && end > c.start);

  const pushCandidate = (
    start: number,
    end: number,
    rawText: string,
    year: number,
    month: number,
    day: number,
    priority: number
  ) => {
    if (isHistoricalYear(year, nowDate)) return;
    const isoDate = toTurkeyEndOfDayIso(year, month, day);
    if (!isoDate) return;
    if (overlapsExisting(start, end)) return;
    candidates.push({
      start,
      end,
      rawText: rawText.trim(),
      isoDate,
      priority,
    });
  };

  // 1. Cross-month range: "15 Ekim - 30 Kasım 2026", "15 Ekim – 30 Kasım"
  const crossMonthRangeRe = new RegExp(
    `\\b(\\d{1,2})\\s+(${MONTH_PATTERN})(?:\\s+(\\d{4}))?\\s*[-–—]\\s*(\\d{1,2})\\s+(${MONTH_PATTERN})(?:\\s+(\\d{4}))?`,
    "gi"
  );
  for (const m of clean.matchAll(crossMonthRangeRe)) {
    const endDay = parseInt(m[4], 10);
    const endMonth = TURKISH_MONTHS[foldTrMonth(m[5])];
    if (!endMonth) continue;
    const explicitYear = m[6] || m[3];
    const year = explicitYear
      ? parseInt(explicitYear, 10)
      : inferYearForMonthDay(endMonth, endDay, refDate);
    pushCandidate(m.index ?? 0, (m.index ?? 0) + m[0].length, m[0], year, endMonth, endDay, 5);
  }

  // 2. Same-month range: "12-18 Aralık 2026", "12 - 18 Aralık"
  const sameMonthRangeRe = new RegExp(
    `\\b(\\d{1,2})\\s*[-–—]\\s*(\\d{1,2})\\s+(${MONTH_PATTERN})(?:\\s+(\\d{4}))?`,
    "gi"
  );
  for (const m of clean.matchAll(sameMonthRangeRe)) {
    const endDay = parseInt(m[2], 10);
    const month = TURKISH_MONTHS[foldTrMonth(m[3])];
    if (!month) continue;
    const year = m[4]
      ? parseInt(m[4], 10)
      : inferYearForMonthDay(month, endDay, refDate);
    pushCandidate(m.index ?? 0, (m.index ?? 0) + m[0].length, m[0], year, month, endDay, 4);
  }

  // 3. ISO date: "2026-12-15"
  const isoRe = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
  for (const m of clean.matchAll(isoRe)) {
    const year = parseInt(m[1], 10);
    const month = parseInt(m[2], 10);
    const day = parseInt(m[3], 10);
    pushCandidate(m.index ?? 0, (m.index ?? 0) + m[0].length, m[0], year, month, day, 3);
  }

  // 4. Dotted/slashed numeric date: "15.12.2026", "15/12/2026"
  const numericRe = /\b(\d{1,2})[./](\d{1,2})[./](\d{4})\b/g;
  for (const m of clean.matchAll(numericRe)) {
    const day = parseInt(m[1], 10);
    const month = parseInt(m[2], 10);
    const year = parseInt(m[3], 10);
    pushCandidate(m.index ?? 0, (m.index ?? 0) + m[0].length, m[0], year, month, day, 3);
  }

  // 5. Named Turkish date with optional year & suffix: "15 Aralık 2026", "30 Aralık'a kadar", "25 Aralık'ta"
  // Order longer deadline alternatives ("a kadar", "e kadar", "tarihine kadar") before short suffixes ("a", "e").
  const namedDateRe = new RegExp(
    `\\b(\\d{1,2})\\s+(${MONTH_PATTERN})(?:\\s+(\\d{4}))?(?:['’]?(?:a\\s+kadar|e\\s+kadar|tarihine\\s+kadar|kadar|dan|den|tan|ten|ya|ye|da|de|ta|te|a|e))?`,
    "gi"
  );
  for (const m of clean.matchAll(namedDateRe)) {
    const day = parseInt(m[1], 10);
    const month = TURKISH_MONTHS[foldTrMonth(m[2])];
    if (!month) continue;
    const year = m[3]
      ? parseInt(m[3], 10)
      : inferYearForMonthDay(month, day, refDate);
    pushCandidate(m.index ?? 0, (m.index ?? 0) + m[0].length, m[0], year, month, day, 2);
  }

  // Deduplicate identical (rawText, isoDate) keeping first occurrence in text order
  const seen = new Set<string>();
  const matches: ExtractedDateMatch[] = [];

  candidates
    .sort((a, b) => a.start - b.start)
    .forEach((c) => {
      const key = `${c.isoDate}::${c.rawText.toLowerCase()}`;
      if (seen.has(key)) return;
      seen.add(key);
      matches.push({
        rawText: c.rawText,
        isoDate: c.isoDate,
        contextSnippet: buildContextSnippet(clean, c.start, c.end),
        isPast: isDatePastInTurkey(c.isoDate, nowDate),
      });
    });

  return matches;
}

/**
 * Formats extracted dates into a compact single-line Turkish summary for quiet table rows.
 */
export function formatExpiredDatesSummary(
  dates: ExtractedDateMatch[] | null | undefined,
  maxItems = 2
): string {
  if (!dates || dates.length === 0) return "";
  const sorted = [...dates].sort((a, b) => b.isoDate.localeCompare(a.isoDate));
  const labels: string[] = [];
  const seen = new Set<string>();

  for (const d of sorted) {
    const cleanRaw = d.rawText
      .replace(/['’]?(?:a|e|ya|ye|da|de|ta|te|dan|den|tan|ten)$/i, "")
      .trim();
    const label = cleanRaw || formatIsoShortTr(d.isoDate);
    if (!label || seen.has(label.toLowerCase())) continue;
    seen.add(label.toLowerCase());
    labels.push(label);
    if (labels.length >= maxItems) break;
  }

  return labels.join(", ");
}

function formatIsoShortTr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const { year, month, day } = getTurkeyDateParts(d);
  return `${day} ${TURKISH_MONTH_SHORT[month] || month} ${year}`;
}

function getLatestIsoDate(dates: ExtractedDateMatch[]): string | null {
  if (dates.length === 0) return null;
  return dates.reduce((latest, cur) =>
    cur.isoDate > latest ? cur.isoDate : latest
  , dates[0].isoDate);
}

/**
 * Evaluates whether a pending discovery row (news or event) has expired.
 * - If explicit current-window calendar dates appear in title/snippet and ALL of them are past -> expired (`text_date_past`).
 * - Otherwise, if no future date is mentioned and the item is older than `staleDays` (default 14) -> expired (`stale_age`).
 */
export function evaluateDiscoveryExpiration(
  item: {
    title: string;
    snippet?: string | null;
    content_type?: string | null;
    published_at_source?: string | null;
    discovered_at?: string | null;
  },
  options?: { now?: Date; staleDays?: number }
): ContentExpiryInfo | null {
  const nowDate = options?.now ? new Date(options.now) : new Date();
  const staleDays = options?.staleDays ?? 14;
  const referenceDate = item.published_at_source || item.discovered_at || nowDate;
  const combined = `${item.title || ""} ${item.snippet || ""}`.trim();

  const dates = extractTurkishDatesFromText(combined, {
    referenceDate,
    now: nowDate,
  });

  if (dates.length > 0) {
    const hasFutureOrToday = dates.some((d) => !d.isPast);
    if (hasFutureOrToday) return null;
    return {
      expired_at: nowDate.toISOString(),
      reason: "text_date_past",
      latest_date_iso: getLatestIsoDate(dates),
      extracted_dates: dates.slice(0, 6),
    };
  }

  // Fallback age check for pending items with no explicit date
  const refMs = new Date(referenceDate).getTime();
  if (!Number.isNaN(refMs) && nowDate.getTime() - refMs > staleDays * DAY_MS) {
    return {
      expired_at: nowDate.toISOString(),
      reason: "stale_age",
      latest_date_iso: null,
      extracted_dates: [],
    };
  }

  return null;
}

/**
 * Strictly evaluates whether a published cultural news article contains
 * current-calendar-window explicit dates that have all passed.
 * Never flags articles with zero dates or only historical years.
 */
export function evaluateNewsTextExpiration(
  news: {
    title: string;
    summary?: string | null;
    content?: string | null;
    published_at?: string | null;
    created_at?: string | null;
  },
  options?: { now?: Date }
): { latestDateIso: string; dates: ExtractedDateMatch[] } | null {
  const nowDate = options?.now ? new Date(options.now) : new Date();
  const referenceDate = news.published_at || news.created_at || nowDate;
  const combined = `${news.title || ""}\n${news.summary || ""}\n${news.content || ""}`;

  const dates = extractTurkishDatesFromText(combined, {
    referenceDate,
    now: nowDate,
  });

  if (dates.length === 0) return null;
  const hasFutureOrToday = dates.some((d) => !d.isPast);
  if (hasFutureOrToday) return null;

  const latestDateIso = getLatestIsoDate(dates);
  if (!latestDateIso) return null;

  return {
    latestDateIso,
    dates: dates.slice(0, 8),
  };
}
