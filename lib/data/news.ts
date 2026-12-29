import { cache } from "react";
import { getCityName } from "@/lib/cities/lookup";
import {
  getAuthorSummaryById,
  type PublicAuthorSummary,
} from "@/lib/data/authors";
import { supabaseAdmin } from "@/lib/supabase/admin";

import type { NewsCategory } from "@/lib/taxonomy/news-categories";
import {
  normalizeReactionKeys,
  type ReactionKey,
} from "@/lib/reading/reactions-config";

export type { NewsCategory };

const NEWS_CARD_FIELDS =
  "id, title, slug, summary, cover_image, city_slug, category, source_name, source_url, is_published, is_featured, published_at, created_at, updated_at";
const NEWS_CARD_FIELDS_WITH_VITRIN = `${NEWS_CARD_FIELDS}, vitrin_order`;

export type PublicNewsArticle = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  content: string;
  coverImage: string | null;
  citySlug: string | null;
  cityName: string | null;
  category: NewsCategory;
  tags: string[];
  tagSlugs: string[];
  keyPoints: string[];
  reactionKeys: ReactionKey[];
  sourceName: string | null;
  sourceUrl: string | null;
  authorId?: string | null;
  author?: PublicAuthorSummary | null;
  viewCount?: number;
  isFeatured: boolean;
  vitrinOrder?: number | null;
  publishedAt: string;
  updatedAt: string;
};

export type CulturalNewsRow = {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  content: string;
  cover_image: string | null;
  city_slug: string | null;
  category: string;
  tags?: string[] | null;
  tag_slugs?: string[] | null;
  key_points?: string[] | null;
  reaction_keys?: string[] | null;
  source_name: string | null;
  source_url: string | null;
  author_id?: string | null;
  view_count?: number | null;
  is_published: boolean;
  is_featured: boolean;
  vitrin_order?: number | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

function isMissingAuthorIdColumnError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  const msg = err.message || "";
  return err.code === "42703" && msg.includes("author_id");
}

function isMissingTaxonomyColumnError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  const msg = err.message || "";
  return (
    err.code === "42703" &&
    (msg.includes("tags") || msg.includes("tag_slugs") || msg.includes("key_points"))
  );
}

function isMissingViewCountColumnError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  return err.code === "42703" && (err.message || "").includes("view_count");
}

function isMissingVitrinOrderColumnError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  return err.code === "42703" && (err.message || "").includes("vitrin_order");
}

function mapNews(row: CulturalNewsRow, author?: PublicAuthorSummary | null): PublicNewsArticle {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    summary: row.summary || row.title,
    content: row.content || "",
    coverImage: row.cover_image,
    citySlug: row.city_slug,
    cityName: getCityName(row.city_slug),
    category: (row.category as NewsCategory) || "genel",
    tags: Array.isArray(row.tags) ? row.tags.filter(Boolean) : [],
    tagSlugs: Array.isArray(row.tag_slugs) ? row.tag_slugs.filter(Boolean) : [],
    keyPoints: Array.isArray(row.key_points) ? row.key_points.filter(Boolean) : [],
    reactionKeys: normalizeReactionKeys(row.reaction_keys),
    sourceName: row.source_name,
    sourceUrl: row.source_url,
    authorId: row.author_id ?? null,
    author: author ?? null,
    viewCount: Number(row.view_count) || 0,
    isFeatured: row.is_featured,
    vitrinOrder:
      typeof row.vitrin_order === "number" ? row.vitrin_order : null,
    publishedAt: row.published_at || row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getFeaturedNews(limit = 4): Promise<PublicNewsArticle[]> {
  // 1. Fetch news explicitly marked as featured (Manşet) and published
  let featuredRows: CulturalNewsRow[] | null = null;
  let featuredErr: { code?: string; message?: string } | null = null;

  const withVitrinRes = await supabaseAdmin
    .from("cultural_news")
    .select(NEWS_CARD_FIELDS_WITH_VITRIN)
    .eq("is_published", true)
    .eq("is_featured", true)
    .order("vitrin_order", { ascending: true, nullsFirst: false })
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (withVitrinRes.error && isMissingVitrinOrderColumnError(withVitrinRes.error)) {
    const fallbackRes = await supabaseAdmin
      .from("cultural_news")
      .select(NEWS_CARD_FIELDS)
      .eq("is_published", true)
      .eq("is_featured", true)
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(limit);
    featuredRows = (fallbackRes.data || []) as CulturalNewsRow[];
    featuredErr = fallbackRes.error;
  } else {
    featuredRows = (withVitrinRes.data || []) as CulturalNewsRow[];
    featuredErr = withVitrinRes.error;
  }

  if (featuredErr) {
    console.error("getFeaturedNews featured error:", featuredErr.message);
  }

  const featured = (featuredRows || []).map((r) => mapNews(r as CulturalNewsRow));

  // If we have enough featured news to fill the hero slots, return them directly
  if (featured.length >= limit) {
    return featured.slice(0, limit);
  }

  // 2. Otherwise, fill the remaining slots with the freshest published news
  const remainingSlots = limit - featured.length;
  const existingIds = new Set(featured.map((f) => f.id));

  const { data: latestRows, error: latestErr } = await supabaseAdmin
    .from("cultural_news")
    .select(NEWS_CARD_FIELDS)
    .eq("is_published", true)
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(limit * 3);

  if (latestErr) {
    console.error("getFeaturedNews latest fill error:", latestErr.message);
  }

  const filler = (latestRows || [])
    .filter((r) => !existingIds.has(r.id))
    .slice(0, remainingSlots)
    .map((r) => mapNews(r as CulturalNewsRow));

  return [...featured, ...filler];
}

export async function getPublishedNews(options?: {
  category?: string;
  citySlug?: string;
  citySlugs?: string[];
  limit?: number;
}): Promise<PublicNewsArticle[]> {
  let query = supabaseAdmin
    .from("cultural_news")
    .select(NEWS_CARD_FIELDS)
    .eq("is_published", true)
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (options?.category && options.category !== "all") {
    query = query.eq("category", options.category);
  }

  if (options?.citySlugs && options.citySlugs.length > 0) {
    query = query.in("city_slug", options.citySlugs);
  } else if (options?.citySlug && options.citySlug !== "all") {
    query = query.eq("city_slug", options.citySlug);
  }

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;

  if (error) {
    console.error("getPublishedNews error:", error.message);
    return [];
  }

  return (data || []).map((r) => mapNews(r as CulturalNewsRow));
}

export const getNewsBySlug = cache(
  async (slug: string): Promise<PublicNewsArticle | undefined> => {
    const { data, error } = await supabaseAdmin
      .from("cultural_news")
      .select("*")
      .eq("slug", slug)
      .eq("is_published", true)
      .maybeSingle();

    if (error || !data) return undefined;
    const row = data as CulturalNewsRow;
    const author = row.author_id
      ? await getAuthorSummaryById(row.author_id)
      : null;
    return mapNews(row, author);
  }
);

export async function getPublishedNewsByAuthor(
  authorId: string,
  limit = 18
): Promise<PublicNewsArticle[]> {
  if (!authorId) return [];
  const { data, error } = await supabaseAdmin
    .from("cultural_news")
    .select(NEWS_CARD_FIELDS)
    .eq("is_published", true)
    .eq("author_id", authorId)
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    if (!isMissingAuthorIdColumnError(error)) {
      console.error("getPublishedNewsByAuthor error:", error.message);
    }
    return [];
  }

  return (data || []).map((r) => mapNews(r as CulturalNewsRow));
}

export type RelatedNewsOptions = {
  category?: string;
  citySlug?: string | null;
  tagSlugs?: string[];
  excludeSlugs?: string[];
  limit?: number;
};

export async function getRelatedNews(
  currentSlug: string,
  categoryOrOptions?: string | RelatedNewsOptions,
  legacyLimit = 4
): Promise<PublicNewsArticle[]> {
  const opts: RelatedNewsOptions =
    typeof categoryOrOptions === "string"
      ? { category: categoryOrOptions, limit: legacyLimit }
      : categoryOrOptions || { limit: legacyLimit };

  const limit = opts.limit ?? legacyLimit;
  const excludeSet = new Set([currentSlug, ...(opts.excludeSlugs || [])]);
  const targetTags = new Set(opts.tagSlugs || []);

  const poolLimit = Math.max(40, limit * 8);
  let rows: CulturalNewsRow[] = [];

  const withTagsRes = await supabaseAdmin
    .from("cultural_news")
    .select(`${NEWS_CARD_FIELDS}, tags, tag_slugs`)
    .eq("is_published", true)
    .neq("slug", currentSlug)
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(poolLimit);

  if (withTagsRes.error && isMissingTaxonomyColumnError(withTagsRes.error)) {
    const basicRes = await supabaseAdmin
      .from("cultural_news")
      .select(NEWS_CARD_FIELDS)
      .eq("is_published", true)
      .neq("slug", currentSlug)
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(poolLimit);
    if (basicRes.error) return [];
    rows = (basicRes.data || []) as CulturalNewsRow[];
  } else if (withTagsRes.error) {
    return [];
  } else {
    rows = (withTagsRes.data || []) as CulturalNewsRow[];
  }

  const scored = rows
    .filter((row) => !excludeSet.has(row.slug))
    .map((row) => {
      let score = 0;
      if (targetTags.size > 0 && Array.isArray(row.tag_slugs)) {
        for (const t of row.tag_slugs) {
          if (targetTags.has(t)) score += 3;
        }
      }
      if (opts.citySlug && row.city_slug === opts.citySlug) {
        score += 2;
      }
      if (opts.category && row.category === opts.category) {
        score += 1;
      }
      const pubTime = new Date(row.published_at || row.created_at).getTime() || 0;
      return { row, score, pubTime };
    });

  // Sort by relevance score desc, then newest first
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.pubTime - a.pubTime;
  });

  // Prefer articles with score > 0 first; fall back to newest if pool is sparse
  const matched = scored.filter((s) => s.score > 0);
  const chosen = matched.length >= limit ? matched : scored;

  return chosen.slice(0, limit).map((s) => mapNews(s.row));
}

export async function getNewsCityCrossLinks(
  citySlug: string | null | undefined
): Promise<{
  upcomingEventCount: number;
  guide: { title: string; slug: string; coverImage: string | null } | null;
}> {
  if (!citySlug) {
    return { upcomingEventCount: 0, guide: null };
  }

  const nowIso = new Date().toISOString();
  const [eventsRes, guideRes] = await Promise.all([
    supabaseAdmin
      .from("cultural_events")
      .select("id", { count: "exact", head: true })
      .eq("status", "published")
      .eq("city_slug", citySlug)
      .gte("starts_at", nowIso),
    supabaseAdmin
      .from("articles")
      .select("title, slug, cover_image")
      .eq("is_published", true)
      .eq("city_slug", citySlug)
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return {
    upcomingEventCount: eventsRes.count ?? 0,
    guide: guideRes.data
      ? {
          title: guideRes.data.title,
          slug: guideRes.data.slug,
          coverImage: guideRes.data.cover_image ?? null,
        }
      : null,
  };
}

export async function getNewsSlugs(): Promise<
  Array<{ slug: string; updatedAt: string }>
> {
  const { data, error } = await supabaseAdmin
    .from("cultural_news")
    .select("slug, updated_at")
    .eq("is_published", true);

  if (error) return [];
  return (data || []).map((row) => ({
    slug: row.slug,
    updatedAt: row.updated_at,
  }));
}

export async function getNewsGroupedByCategory(
  limitPerCategory = 10
): Promise<Record<NewsCategory, PublicNewsArticle[]>> {
  // 1. Try high-performance RPC function from migration 018
  const { data: rpcData, error: rpcErr } = await supabaseAdmin.rpc(
    "get_news_rails",
    { limit_per_cat: limitPerCategory }
  );

  let rows = rpcData;

  // 2. Fallback: select only card fields with a safe limit if RPC is not yet applied
  if (rpcErr || !rows || rows.length === 0) {
    const { data } = await supabaseAdmin
      .from("cultural_news")
      .select(NEWS_CARD_FIELDS)
      .eq("is_published", true)
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(limitPerCategory * 12);
    rows = data;
  }

  if (!rows) return {} as Record<NewsCategory, PublicNewsArticle[]>;

  const grouped: Partial<Record<NewsCategory, PublicNewsArticle[]>> = {};

  for (const row of rows) {
    const item = mapNews(row as CulturalNewsRow);
    const cat = item.category || "genel";
    if (!grouped[cat]) {
      grouped[cat] = [];
    }
    if ((grouped[cat]?.length || 0) < limitPerCategory) {
      grouped[cat]!.push(item);
    }
  }

  return grouped as Record<NewsCategory, PublicNewsArticle[]>;
}

/**
 * Fetches most-read published news articles ordered by view_count DESC.
 * Gracefully falls back to featured + latest news before migration 029 is applied.
 */
export async function getMostReadNews(
  limit = 5,
  excludeSlug?: string
): Promise<PublicNewsArticle[]> {
  let query = supabaseAdmin
    .from("cultural_news")
    .select(`${NEWS_CARD_FIELDS}, view_count`)
    .eq("is_published", true);

  if (excludeSlug) {
    query = query.neq("slug", excludeSlug);
  }

  const res = await query
    .order("view_count", { ascending: false, nullsFirst: false })
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(limit);

  if (res.error) {
    if (!isMissingViewCountColumnError(res.error)) {
      console.error("getMostReadNews error:", res.error.message);
      return [];
    }

    let fallbackQuery = supabaseAdmin
      .from("cultural_news")
      .select(NEWS_CARD_FIELDS)
      .eq("is_published", true);

    if (excludeSlug) {
      fallbackQuery = fallbackQuery.neq("slug", excludeSlug);
    }

    const fallbackRes = await fallbackQuery
      .order("is_featured", { ascending: false })
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(limit);

    if (fallbackRes.error) return [];
    return (fallbackRes.data || []).map((r) => mapNews(r as CulturalNewsRow));
  }

  return (res.data || []).map((r) => mapNews(r as CulturalNewsRow));
}
