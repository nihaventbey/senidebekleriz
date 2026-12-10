import { slugify } from "@/lib/slugify";

/**
 * Formats a date in Europe/Istanbul timezone as DD-MM-YYYY (e.g. 10-12-2026)
 * for human-readable literary column URLs.
 */
export function formatColumnSlugDate(date?: Date | string | null): string {
  let target = new Date();
  if (date instanceof Date) {
    if (!Number.isNaN(date.getTime())) {
      target = date;
    }
  } else if (typeof date === "string" && date.trim()) {
    const parsed = new Date(date);
    if (!Number.isNaN(parsed.getTime())) {
      target = parsed;
    }
  }

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Istanbul",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(target);

  const day = parts.find((p) => p.type === "day")?.value || "01";
  const month = parts.find((p) => p.type === "month")?.value || "01";
  const year = parts.find((p) => p.type === "year")?.value || "2026";
  return `${day}-${month}-${year}`;
}

function truncateAtWordBoundary(value: string, maxLength: number): string {
  const cleaned = value.replace(/^-+|-+$/g, "");
  if (cleaned.length <= maxLength) {
    return cleaned;
  }

  const sliced = cleaned.slice(0, maxLength).replace(/-+$/g, "");
  if (cleaned[maxLength] !== "-" && sliced.includes("-")) {
    const lastHyphen = sliced.lastIndexOf("-");
    if (lastHyphen > 6) {
      return sliced.slice(0, lastHyphen).replace(/-+$/g, "");
    }
  }

  return sliced;
}

/**
 * Builds a rich ASCII slug base combining author name, Turkish date (DD-MM-YYYY),
 * and title: `yazar-adi-10-12-2026-yazi-basligi` (or `10-12-2026-yazi-basligi` when authorless).
 */
export function buildColumnSlugBase(input: {
  title: string;
  authorName?: string | null;
  date?: Date | string | null;
  maxLength?: number;
}): string {
  const maxLength = Math.max(40, input.maxLength ?? 120);
  const dateStr = formatColumnSlugDate(input.date);
  const authorSlug = input.authorName ? slugify(input.authorName) : "";
  const titleSlug = slugify(input.title || "") || "kose-yazisi";

  const prefix = authorSlug ? `${authorSlug}-${dateStr}` : dateStr;
  const maxTitleLength = Math.max(12, maxLength - prefix.length - 1);
  const finalTitle =
    truncateAtWordBoundary(titleSlug, maxTitleLength) || "kose-yazisi";

  return `${prefix}-${finalTitle}`.slice(0, maxLength).replace(/-+$/g, "");
}
