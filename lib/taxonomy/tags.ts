import { slugify } from "@/lib/slugify";

export const TOPIC_INDEX_MIN_ITEMS = 3;
export const MAX_NEWS_TAGS = 5;
export const MAX_NEWS_KEY_POINTS = 4;

export const BANNED_GENERIC_TAG_SLUGS = new Set([
  "haber",
  "haberler",
  "son-dakika",
  "gundem",
  "turkiye",
  "kultur",
  "sanat",
  "kultur-sanat",
  "genel",
  "etkinlik",
  "etkinlikler",
  "yeni",
  "duyuru",
  "diger",
  "ozel-haber",
  "basin-bulteni",
]);

function splitRawList(raw: string[] | string | null | undefined, splitPattern: RegExp): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item ?? ""));
  }
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item ?? ""));
      }
    } catch {
      // Fall through to delimiter splitting
    }
  }
  return trimmed.split(splitPattern);
}

export function normalizeTags(
  raw: string[] | string | null | undefined,
  max = MAX_NEWS_TAGS
): { tags: string[]; tagSlugs: string[] } {
  const candidates = splitRawList(raw, /[,\n]+/);
  const tags: string[] = [];
  const tagSlugs: string[] = [];
  const seenSlugs = new Set<string>();

  for (const item of candidates) {
    const cleaned = item
      .replace(/^#+/, "")
      .replace(/\s+/g, " ")
      .trim();

    if (cleaned.length < 2 || cleaned.length > 48) continue;

    const slug = slugify(cleaned);
    if (!slug || slug.length < 2) continue;
    if (BANNED_GENERIC_TAG_SLUGS.has(slug)) continue;
    if (seenSlugs.has(slug)) continue;

    seenSlugs.add(slug);
    tags.push(cleaned);
    tagSlugs.push(slug);

    if (tags.length >= max) break;
  }

  return { tags, tagSlugs };
}

export function normalizeKeyPoints(
  raw: string[] | string | null | undefined,
  max = MAX_NEWS_KEY_POINTS
): string[] {
  const candidates = splitRawList(raw, /\n+/);
  const points: string[] = [];
  const seen = new Set<string>();

  for (const item of candidates) {
    let cleaned = item
      .replace(/^\s*(?:[-*•–—]+|\d+[.)])\s*/, "")
      .replace(/\s+/g, " ")
      .trim();

    if (cleaned.length < 18) continue;

    if (cleaned.length > 200) {
      const slice = cleaned.slice(0, 197);
      const lastSpace = slice.lastIndexOf(" ");
      cleaned = (lastSpace > 120 ? slice.slice(0, lastSpace) : slice)
        .replace(/[…,;:\-–—\s]+$/, "")
        .trim();
    }

    if (!/[.!?]$/.test(cleaned)) {
      cleaned = `${cleaned.replace(/[…,;:\-–—\s]+$/, "")}.`;
    }

    const norm = cleaned.toLocaleLowerCase("tr-TR");
    if (seen.has(norm)) continue;
    seen.add(norm);

    points.push(cleaned);
    if (points.length >= max) break;
  }

  return points;
}

export function humanizeTopicSlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => {
      const first = part.charAt(0).toLocaleUpperCase("tr-TR");
      return `${first}${part.slice(1)}`;
    })
    .join(" ");
}
