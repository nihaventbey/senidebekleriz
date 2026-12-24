import { supabaseAdmin } from "@/lib/supabase/admin";
import { headlineSimilarity, tokenizeHeadline } from "@/lib/discovery/clustering";

export type DuplicateTargetTable =
  | "cultural_news"
  | "cultural_events"
  | "articles";

export type DuplicateCandidateRow = {
  table: DuplicateTargetTable;
  id: string;
  slug: string;
  title: string;
  sourceUrl?: string | null;
  citySlug?: string | null;
  isPublished: boolean;
};

export type SiteDuplicateMatch = {
  table: DuplicateTargetTable;
  id: string;
  slug: string;
  title: string;
  isPublished: boolean;
  editUrl: string;
  publicUrl: string;
  matchReason: "exact_url" | "high_similarity";
  score: number;
};

export class DiscoveryDuplicateError extends Error {
  readonly code = "DUPLICATE_WARNING" as const;
  readonly duplicate: SiteDuplicateMatch;

  constructor(duplicate: SiteDuplicateMatch, message?: string) {
    super(
      message ||
        `Sitede buna benzer bir içerik zaten bulunuyor: "${duplicate.title}"`
    );
    this.name = "DiscoveryDuplicateError";
    this.duplicate = duplicate;
  }
}

const TRACKING_PARAM_REGEX =
  /^(utm_[a-z0-9_]+|fbclid|gclid|yclid|mc_cid|mc_eid|ref|ref_src|igshid|si)$/i;

export function normalizeComparableUrl(rawUrl: string | null | undefined): string {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const pathname = parsed.pathname.replace(/\/+$/, "") || "";
    const keptParams: Array<[string, string]> = [];
    for (const [key, val] of parsed.searchParams.entries()) {
      if (!TRACKING_PARAM_REGEX.test(key)) {
        keptParams.push([key.toLowerCase(), val]);
      }
    }
    keptParams.sort(([a], [b]) => a.localeCompare(b));
    const qs =
      keptParams.length > 0
        ? `?${keptParams.map(([k, v]) => `${k}=${v}`).join("&")}`
        : "";
    return `${host}${pathname.toLowerCase()}${qs}`;
  } catch {
    return trimmed
      .toLowerCase()
      .replace(/^https?:\/\/(www\.)?/, "")
      .replace(/#.*$/, "")
      .replace(/\/+$/, "");
  }
}

export function buildTargetUrls(
  table: DuplicateTargetTable,
  slug: string
): { editUrl: string; publicUrl: string } {
  if (table === "cultural_events") {
    return {
      editUrl: `/yonetim/etkinlikler/${slug}/duzenle`,
      publicUrl: `/etkinlik/${slug}`,
    };
  }
  if (table === "articles") {
    return {
      editUrl: `/yonetim/yazilar/${slug}/duzenle`,
      publicUrl: `/blog/${slug}`,
    };
  }
  return {
    editUrl: `/yonetim/haberler/${slug}/duzenle`,
    publicUrl: `/haber/${slug}`,
  };
}

function toSiteDuplicateMatch(
  candidate: DuplicateCandidateRow,
  matchReason: "exact_url" | "high_similarity",
  score: number
): SiteDuplicateMatch {
  const urls = buildTargetUrls(candidate.table, candidate.slug);
  return {
    table: candidate.table,
    id: candidate.id,
    slug: candidate.slug,
    title: candidate.title,
    isPublished: candidate.isPublished,
    editUrl: urls.editUrl,
    publicUrl: urls.publicUrl,
    matchReason,
    score: Math.round(score * 100) / 100,
  };
}

function countSharedTokens(a: string, b: string): number {
  const setA = tokenizeHeadline(a);
  const setB = tokenizeHeadline(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const t of setA) {
    if (setB.has(t)) shared += 1;
  }
  return shared;
}

/**
 * Pure 0-token matcher comparing a candidate headline + URL against existing site rows.
 */
export function findBestDuplicateInPool(
  input: {
    title: string;
    sourceUrl?: string | null;
    citySlug?: string | null;
  },
  pool: DuplicateCandidateRow[],
  threshold = 0.56
): SiteDuplicateMatch | null {
  if (!pool.length) return null;

  const normInputUrl = normalizeComparableUrl(input.sourceUrl);
  if (normInputUrl) {
    for (const candidate of pool) {
      if (normalizeComparableUrl(candidate.sourceUrl) === normInputUrl) {
        return toSiteDuplicateMatch(candidate, "exact_url", 1);
      }
    }
  }

  const inputTitle = (input.title || "").trim();
  if (inputTitle.length < 12) return null;

  let bestCandidate: DuplicateCandidateRow | null = null;
  let bestScore = 0;

  for (const candidate of pool) {
    if (!candidate.title || candidate.title.length < 10) continue;
    const shared = countSharedTokens(inputTitle, candidate.title);
    if (shared < 2) continue;

    const sim = headlineSimilarity(inputTitle, candidate.title);
    const sameCity =
      Boolean(input.citySlug) &&
      Boolean(candidate.citySlug) &&
      input.citySlug === candidate.citySlug;
    const effectiveThreshold = sameCity ? Math.max(0.48, threshold - 0.05) : threshold;

    if (sim >= effectiveThreshold && sim > bestScore) {
      bestScore = sim;
      bestCandidate = candidate;
    }
  }

  if (!bestCandidate) return null;
  return toSiteDuplicateMatch(bestCandidate, "high_similarity", bestScore);
}

/**
 * Loads compact metadata for published & draft news, events, and guides in parallel.
 */
export async function loadSiteDuplicatePool(): Promise<DuplicateCandidateRow[]> {
  const [newsRes, eventsRes, articlesRes] = await Promise.all([
    supabaseAdmin
      .from("cultural_news")
      .select("id, slug, title, source_url, city_slug, is_published")
      .order("created_at", { ascending: false })
      .limit(450),
    supabaseAdmin
      .from("cultural_events")
      .select("id, slug, title, source_url, city_slug, status")
      .order("created_at", { ascending: false })
      .limit(450),
    supabaseAdmin
      .from("articles")
      .select("id, slug, title, city_slug, is_published")
      .order("created_at", { ascending: false })
      .limit(180),
  ]);

  const pool: DuplicateCandidateRow[] = [];

  for (const row of newsRes.data || []) {
    pool.push({
      table: "cultural_news",
      id: String(row.id),
      slug: String(row.slug),
      title: String(row.title || ""),
      sourceUrl: row.source_url ?? null,
      citySlug: row.city_slug ?? null,
      isPublished: Boolean(row.is_published),
    });
  }

  for (const row of eventsRes.data || []) {
    pool.push({
      table: "cultural_events",
      id: String(row.id),
      slug: String(row.slug),
      title: String(row.title || ""),
      sourceUrl: row.source_url ?? null,
      citySlug: row.city_slug ?? null,
      isPublished: row.status === "published",
    });
  }

  for (const row of articlesRes.data || []) {
    pool.push({
      table: "articles",
      id: String(row.id),
      slug: String(row.slug),
      title: String(row.title || ""),
      sourceUrl: null,
      citySlug: row.city_slug ?? null,
      isPublished: Boolean(row.is_published),
    });
  }

  return pool;
}

export async function findExistingSiteMatch(input: {
  title: string;
  sourceUrl?: string | null;
  citySlug?: string | null;
}): Promise<SiteDuplicateMatch | null> {
  const pool = await loadSiteDuplicatePool();
  return findBestDuplicateInPool(input, pool);
}

/**
 * Loads the site pool ONCE and computes 0-token duplicate matches for all pending items on a page.
 */
export async function attachSiteDuplicateMatches<
  T extends {
    id: string;
    title: string;
    source_url: string;
    city_slug: string | null;
    status: string;
  },
>(items: T[]): Promise<Map<string, SiteDuplicateMatch>> {
  const matches = new Map<string, SiteDuplicateMatch>();
  const pending = items.filter((item) => item.status === "pending_review");
  if (pending.length === 0) return matches;

  const pool = await loadSiteDuplicatePool();
  if (pool.length === 0) return matches;

  for (const item of pending) {
    const match = findBestDuplicateInPool(
      {
        title: item.title,
        sourceUrl: item.source_url,
        citySlug: item.city_slug,
      },
      pool
    );
    if (match) {
      matches.set(item.id, match);
    }
  }
  return matches;
}
