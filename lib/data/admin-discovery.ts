import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  getCategoryFilterAliases,
  getCategoryMeta,
  inferDiscoveryCategory,
  inferSourceDefaultCategory,
  normalizeDiscoveryCategory,
} from "@/lib/discovery/categories";
import {
  attachSiteDuplicateMatches,
  buildTargetUrls,
  type DuplicateTargetTable,
  type SiteDuplicateMatch,
} from "@/lib/discovery/duplicate-guard";
import type {
  ContentExpiryInfo,
  DiscoveryCategory,
  DiscoveryContentType,
  DiscoverySourceRow,
  DiscoveryStatus,
} from "@/lib/discovery/types";

export type DiscoverySortOption =
  | "gap_priority"
  | "discovered"
  | "published"
  | "confidence";

export type AdminDiscoveryListItem = {
  id: string;
  title: string;
  source_url: string;
  source_name: string | null;
  snippet: string | null;
  content_type: DiscoveryContentType;
  category: DiscoveryCategory | null;
  confidence: number | null;
  status: DiscoveryStatus;
  city_slug: string | null;
  cover_image: string | null;
  published_at_source: string | null;
  discovered_at: string;
  target_table: string | null;
  target_id: string | null;
  target_slug: string | null;
  target_is_published: boolean | null;
  target_edit_url: string | null;
  target_public_url: string | null;
  target_deleted: boolean;
  existingMatch: SiteDuplicateMatch | null;
  expiry_info: ContentExpiryInfo | null;
  category_published_7d: number | null;
};

export type PaginatedDiscoveryResult = {
  items: AdminDiscoveryListItem[];
  totalCount: number;
  totalPages: number;
  page: number;
  limit: number;
};

export type DiscoveryFacetCounts = {
  total: number;
  typeCounts: {
    all: number;
    news: number;
    event: number;
    article: number;
  };
  byCategory: Record<string, number>;
  cities: Array<{ slug: string; count: number }>;
  sources: Array<{ name: string; count: number }>;
};

export type CategoryGapStat = {
  category: DiscoveryCategory;
  label: string;
  shortLabel: string;
  emoji: string;
  publishedLast7Days: number;
  pendingInDiscovery: number;
  targetType: "news" | "event";
};

export type AdminDiscoverySourceItem = DiscoverySourceRow & {
  effectiveCategory: DiscoveryCategory | null;
};

let categoryColumnCache: { supported: boolean; checkedAt: number } | null =
  null;

export async function hasDiscoveryCategoryColumn(): Promise<boolean> {
  const now = Date.now();
  if (categoryColumnCache && now - categoryColumnCache.checkedAt < 30_000) {
    return categoryColumnCache.supported;
  }

  const { error } = await supabaseAdmin
    .from("discovered_content")
    .select("category")
    .limit(1);

  const supported = !error;
  categoryColumnCache = { supported, checkedAt: now };
  return supported;
}

export function resetDiscoveryColumnCache() {
  categoryColumnCache = null;
}

function resolveRowEffectiveType(row: {
  content_type: string;
  raw_payload?: Record<string, unknown> | null;
}): DiscoveryContentType {
  if (
    row.content_type === "article" &&
    row.raw_payload?.inferred_content_type === "news"
  ) {
    return "news";
  }
  return row.content_type as DiscoveryContentType;
}

function resolveRowEffectiveCategory(row: {
  title: string;
  snippet?: string | null;
  source_name?: string | null;
  content_type: DiscoveryContentType;
  category?: string | null;
  raw_payload?: Record<string, unknown> | null;
}): DiscoveryCategory | null {
  if (
    row.content_type === "article" ||
    row.content_type === "skip" ||
    row.content_type === "unknown"
  ) {
    return null;
  }
  const explicit =
    (typeof row.category === "string" && row.category.trim()) ||
    (typeof row.raw_payload?.category === "string" &&
      row.raw_payload.category.trim()) ||
    null;

  if (explicit && getCategoryMeta(explicit, row.content_type)) {
    return normalizeDiscoveryCategory(explicit, row.content_type);
  }

  return inferDiscoveryCategory({
    title: row.title,
    snippet: row.snippet,
    sourceName: row.source_name,
    contentType: row.content_type,
  });
}

function sanitizePostgrestSearchTerm(raw: string): string {
  return raw.replace(/[,()\\]/g, " ").replace(/%/g, "").trim();
}

function isInvalidEnumStatusError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  return (
    error.code === "22P02" ||
    (typeof error.message === "string" &&
      error.message.includes("invalid input value for enum"))
  );
}

function parseSortTimestamp(
  publishedAtSource?: string | null,
  discoveredAt?: string
): number {
  if (publishedAtSource) {
    const ms = Date.parse(publishedAtSource);
    if (Number.isFinite(ms)) return ms;
  }
  if (discoveredAt) {
    const ms = Date.parse(discoveredAt);
    if (Number.isFinite(ms)) return ms;
  }
  return 0;
}

const UNPRIORITIZED_GAP_CATEGORIES = new Set(["", "genel", "kultur_sanat"]);

export function sortDiscoveryRowsByGapPriority<
  T extends {
    content_type: DiscoveryContentType;
    category?: DiscoveryCategory | null;
    published_at_source?: string | null;
    discovered_at: string;
  }
>(rows: T[], gapCountMap: Map<string, number>): T[] {
  const getGapRank = (row: T): number => {
    const category = row.category || "";
    if (UNPRIORITIZED_GAP_CATEGORIES.has(category)) {
      return Number.MAX_SAFE_INTEGER;
    }
    const gapKey = `${row.content_type}:${category}`;
    const count = gapCountMap.get(gapKey);
    if (typeof count === "number" && Number.isFinite(count)) {
      return count;
    }
    return Number.MAX_SAFE_INTEGER;
  };

  return [...rows].sort((a, b) => {
    const rankDiff = getGapRank(a) - getGapRank(b);
    if (rankDiff !== 0) return rankDiff;
    return (
      parseSortTimestamp(b.published_at_source, b.discovered_at) -
      parseSortTimestamp(a.published_at_source, a.discovered_at)
    );
  });
}

function buildGapCountMap(gapStats: CategoryGapStat[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const stat of gapStats) {
    map.set(`${stat.targetType}:${stat.category}`, stat.publishedLast7Days);
  }
  return map;
}

export async function getDiscoveredContentPaginated({
  status,
  contentType,
  category,
  citySlug,
  sourceName,
  q,
  sort = "discovered",
  page = 1,
  limit = 25,
  gapStats,
}: {
  status?: DiscoveryStatus;
  contentType?: DiscoveryContentType;
  category?: string;
  citySlug?: string;
  sourceName?: string;
  q?: string;
  sort?: DiscoverySortOption;
  page?: number;
  limit?: number;
  gapStats?: CategoryGapStat[];
}): Promise<PaginatedDiscoveryResult> {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(100, Math.max(10, limit));
  const from = (safePage - 1) * safeLimit;
  const to = from + safeLimit - 1;

  const hasCatCol = await hasDiscoveryCategoryColumn();
  const selectCols = hasCatCol
    ? "id, title, source_url, source_name, snippet, content_type, category, status, city_slug, cover_image, published_at_source, discovered_at, target_table, target_id, raw_payload"
    : "id, title, source_url, source_name, snippet, content_type, status, city_slug, cover_image, published_at_source, discovered_at, target_table, target_id, raw_payload";

  const applyFilters = <TQuery extends any>(query: TQuery): TQuery => {
    let qBuilder = query as any;
    if (status) {
      qBuilder = qBuilder.eq("status", status);
    }

    if (contentType && contentType !== "unknown" && contentType !== "skip") {
      if (contentType === "news") {
        qBuilder = qBuilder.or(
          "content_type.eq.news,raw_payload->>inferred_content_type.eq.news"
        );
      } else if (contentType === "article") {
        qBuilder = qBuilder
          .eq("content_type", "article")
          .neq("raw_payload->>inferred_content_type", "news");
      } else {
        qBuilder = qBuilder.eq("content_type", contentType);
      }
    }

    if (category) {
      const aliases = contentType
        ? [category]
        : getCategoryFilterAliases(category);

      if (hasCatCol) {
        if (aliases.length === 1) {
          qBuilder = qBuilder.or(
            `category.eq.${aliases[0]},and(category.is.null,raw_payload->>category.eq.${aliases[0]})`
          );
        } else {
          const orClauses = aliases
            .flatMap((a) => [
              `category.eq.${a}`,
              `raw_payload->>category.eq.${a}`,
            ])
            .join(",");
          qBuilder = qBuilder.or(orClauses);
        }
      } else {
        if (aliases.length === 1) {
          qBuilder = qBuilder.eq("raw_payload->>category", aliases[0]);
        } else {
          qBuilder = qBuilder.or(
            aliases.map((a) => `raw_payload->>category.eq.${a}`).join(",")
          );
        }
      }
    }

    if (citySlug) {
      qBuilder = qBuilder.eq("city_slug", citySlug);
    }

    if (sourceName) {
      qBuilder = qBuilder.eq("source_name", sourceName);
    }

    const cleanSearch = q ? sanitizePostgrestSearchTerm(q) : "";
    if (cleanSearch) {
      qBuilder = qBuilder.or(
        `title.ilike.%${cleanSearch}%,snippet.ilike.%${cleanSearch}%`
      );
    }

    return qBuilder;
  };

  if (sort === "gap_priority") {
    const [dataRes, resolvedGapStats] = await Promise.all([
      applyFilters(
        supabaseAdmin
          .from("discovered_content")
          .select(selectCols)
          .order("published_at_source", { ascending: false, nullsFirst: false })
          .order("discovered_at", { ascending: false })
          .range(0, 999)
      ),
      gapStats ? Promise.resolve(gapStats) : getPublishedCategoryGapStats(7),
    ]);

    if (dataRes.error) {
      if (isInvalidEnumStatusError(dataRes.error)) {
        return {
          items: [],
          totalCount: 0,
          totalPages: 1,
          page: safePage,
          limit: safeLimit,
        };
      }
      console.error(
        "getDiscoveredContent gap_priority query error:",
        dataRes.error.message
      );
    }

    const gapCountMap = buildGapCountMap(resolvedGapStats);
    const mappedRows = ((dataRes.data || []) as any[]).map((row) => {
      const item = mapDiscoveryRow(row);
      const count = item.category
        ? gapCountMap.get(`${item.content_type}:${item.category}`)
        : undefined;
      item.category_published_7d =
        typeof count === "number" && Number.isFinite(count) ? count : null;
      return item;
    });

    const sorted = sortDiscoveryRowsByGapPriority(mappedRows, gapCountMap);
    const total = sorted.length;
    const totalPages = Math.ceil(total / safeLimit) || 1;
    const sliced = sorted.slice(from, to + 1);
    const enriched = await enrichDiscoveryItems(sliced);

    return {
      items: enriched,
      totalCount: total,
      totalPages,
      page: safePage,
      limit: safeLimit,
    };
  }

  if (sort === "confidence") {
    const dataQuery = applyFilters(
      supabaseAdmin
        .from("discovered_content")
        .select(selectCols)
        .order("discovered_at", { ascending: false })
        .range(0, 799)
    );
    const { data, error } = await dataQuery;
    if (error) {
      if (isInvalidEnumStatusError(error)) {
        return {
          items: [],
          totalCount: 0,
          totalPages: 1,
          page: safePage,
          limit: safeLimit,
        };
      }
      console.error("getDiscoveredContent confidence query error:", error.message);
    }

    const rows = (data || []) as any[];
    rows.sort((a, b) => {
      const confDiff =
        Number(b.raw_payload?.confidence ?? 0) -
        Number(a.raw_payload?.confidence ?? 0);
      if (confDiff !== 0) return confDiff;
      return Date.parse(b.discovered_at) - Date.parse(a.discovered_at);
    });

    const gapCountMap = gapStats ? buildGapCountMap(gapStats) : null;
    const total = rows.length;
    const totalPages = Math.ceil(total / safeLimit) || 1;
    const sliced = rows.slice(from, to + 1).map((row) => {
      const item = mapDiscoveryRow(row);
      if (gapCountMap && item.category) {
        const count = gapCountMap.get(`${item.content_type}:${item.category}`);
        item.category_published_7d =
          typeof count === "number" && Number.isFinite(count) ? count : null;
      }
      return item;
    });
    const enriched = await enrichDiscoveryItems(sliced);

    return {
      items: enriched,
      totalCount: total,
      totalPages,
      page: safePage,
      limit: safeLimit,
    };
  }

  const countQuery = applyFilters(
    supabaseAdmin
      .from("discovered_content")
      .select("id", { count: "exact", head: true })
  );

  let dataQuery = applyFilters(
    supabaseAdmin.from("discovered_content").select(selectCols)
  );

  if (sort === "published") {
    dataQuery = dataQuery
      .order("published_at_source", { ascending: false, nullsFirst: false })
      .order("discovered_at", { ascending: false });
  } else {
    dataQuery = dataQuery.order("discovered_at", { ascending: false });
  }

  dataQuery = dataQuery.range(from, to);

  const [{ count, error: countErr }, { data, error: dataErr }] =
    await Promise.all([countQuery, dataQuery]);

  if (isInvalidEnumStatusError(countErr) || isInvalidEnumStatusError(dataErr)) {
    return {
      items: [],
      totalCount: 0,
      totalPages: 1,
      page: safePage,
      limit: safeLimit,
    };
  }

  if (countErr) {
    console.error("getDiscoveredContent count error:", countErr.message);
  }
  if (dataErr) {
    console.error("getDiscoveredContent data error:", dataErr.message);
  }

  const gapCountMap = gapStats ? buildGapCountMap(gapStats) : null;
  const total = count || 0;
  const totalPages = Math.ceil(total / safeLimit) || 1;
  const mappedRows = (data || []).map((row) => {
    const item = mapDiscoveryRow(row);
    if (gapCountMap && item.category) {
      const count = gapCountMap.get(`${item.content_type}:${item.category}`);
      item.category_published_7d =
        typeof count === "number" && Number.isFinite(count) ? count : null;
    }
    return item;
  });
  const enriched = await enrichDiscoveryItems(mappedRows);

  return {
    items: enriched,
    totalCount: total,
    totalPages,
    page: safePage,
    limit: safeLimit,
  };
}

async function enrichDiscoveryItems(
  items: AdminDiscoveryListItem[]
): Promise<AdminDiscoveryListItem[]> {
  if (items.length === 0) return items;

  const newsIds: string[] = [];
  const eventIds: string[] = [];
  const articleIds: string[] = [];

  for (const item of items) {
    if (!item.target_id) continue;
    if (item.target_table === "cultural_events") eventIds.push(item.target_id);
    else if (item.target_table === "articles") articleIds.push(item.target_id);
    else newsIds.push(item.target_id);
  }

  const [newsRes, eventsRes, articlesRes, duplicateMatches] = await Promise.all([
    newsIds.length > 0
      ? supabaseAdmin
          .from("cultural_news")
          .select("id, slug, is_published")
          .in("id", newsIds)
      : Promise.resolve({ data: [] as any[] }),
    eventIds.length > 0
      ? supabaseAdmin
          .from("cultural_events")
          .select("id, slug, status")
          .in("id", eventIds)
      : Promise.resolve({ data: [] as any[] }),
    articleIds.length > 0
      ? supabaseAdmin
          .from("articles")
          .select("id, slug, is_published")
          .in("id", articleIds)
      : Promise.resolve({ data: [] as any[] }),
    attachSiteDuplicateMatches(items),
  ]);

  const targetMeta = new Map<
    string,
    { slug: string; isPublished: boolean; table: DuplicateTargetTable }
  >();

  for (const r of newsRes.data || []) {
    targetMeta.set(String(r.id), {
      slug: String(r.slug),
      isPublished: Boolean(r.is_published),
      table: "cultural_news",
    });
  }
  for (const r of eventsRes.data || []) {
    targetMeta.set(String(r.id), {
      slug: String(r.slug),
      isPublished: r.status === "published",
      table: "cultural_events",
    });
  }
  for (const r of articlesRes.data || []) {
    targetMeta.set(String(r.id), {
      slug: String(r.slug),
      isPublished: Boolean(r.is_published),
      table: "articles",
    });
  }

  return items.map((item) => {
    const existingMatch = duplicateMatches.get(item.id) || null;
    if (!item.target_id) {
      return { ...item, existingMatch };
    }
    const resolved = targetMeta.get(item.target_id);
    if (!resolved) {
      return {
        ...item,
        target_deleted: true,
        existingMatch,
      };
    }
    const urls = buildTargetUrls(resolved.table, resolved.slug);
    return {
      ...item,
      target_slug: resolved.slug,
      target_is_published: resolved.isPublished,
      target_edit_url: urls.editUrl,
      target_public_url: urls.publicUrl,
      target_deleted: false,
      existingMatch,
    };
  });
}

function mapDiscoveryRow(row: any): AdminDiscoveryListItem {
  const effectiveType = resolveRowEffectiveType(row);
  const effectiveCategory = resolveRowEffectiveCategory({
    title: row.title,
    snippet: row.snippet,
    source_name: row.source_name,
    content_type: effectiveType,
    category: row.category,
    raw_payload: row.raw_payload,
  });
  const rawConf = row.raw_payload?.confidence;
  const confidence =
    typeof rawConf === "number" && Number.isFinite(rawConf) ? rawConf : null;
  const rawExpiry = row.raw_payload?.expiry_info;
  const expiryInfo: ContentExpiryInfo | null =
    rawExpiry && typeof rawExpiry === "object"
      ? (rawExpiry as ContentExpiryInfo)
      : null;

  return {
    id: row.id,
    title: row.title,
    source_url: row.source_url,
    source_name: row.source_name,
    snippet: row.snippet,
    content_type: effectiveType,
    category: effectiveCategory,
    confidence,
    status: row.status,
    city_slug: row.city_slug,
    cover_image:
      row.cover_image ||
      (typeof row.raw_payload?.image_url === "string"
        ? row.raw_payload.image_url
        : null),
    published_at_source: row.published_at_source || null,
    discovered_at: row.discovered_at,
    target_table: row.target_table || null,
    target_id: row.target_id || null,
    target_slug: null,
    target_is_published: null,
    target_edit_url: null,
    target_public_url: null,
    target_deleted: false,
    existingMatch: null,
    expiry_info: expiryInfo,
    category_published_7d: null,
  };
}

async function fetchAllDiscoveryFacetRows(status: DiscoveryStatus) {
  const hasCatCol = await hasDiscoveryCategoryColumn();
  const cols = hasCatCol
    ? "title, source_name, content_type, category, city_slug, raw_payload"
    : "title, source_name, content_type, city_slug, raw_payload";

  const rows: any[] = [];
  const batchSize = 1000;
  for (let offset = 0; offset < 5000; offset += batchSize) {
    const { data, error } = await supabaseAdmin
      .from("discovered_content")
      .select(cols)
      .eq("status", status)
      .order("discovered_at", { ascending: false })
      .range(offset, offset + batchSize - 1);

    if (error || !data || data.length === 0) break;
    rows.push(...data);
    if (data.length < batchSize) break;
  }
  return rows;
}

export async function getDiscoveryFacetCounts({
  status = "pending_review",
  contentType,
}: {
  status?: DiscoveryStatus;
  contentType?: DiscoveryContentType;
}): Promise<DiscoveryFacetCounts> {
  const allRows = await fetchAllDiscoveryFacetRows(status);

  const typeCounts = { all: 0, news: 0, event: 0, article: 0 };
  const byCategory: Record<string, number> = {};
  const cityMap = new Map<string, number>();
  const sourceMap = new Map<string, number>();
  let filteredTotal = 0;

  for (const row of allRows) {
    const effectiveType = resolveRowEffectiveType(row);
    typeCounts.all += 1;
    if (effectiveType === "news") typeCounts.news += 1;
    else if (effectiveType === "event") typeCounts.event += 1;
    else if (effectiveType === "article") typeCounts.article += 1;

    if (
      contentType &&
      contentType !== "unknown" &&
      contentType !== "skip" &&
      effectiveType !== contentType
    ) {
      continue;
    }

    filteredTotal += 1;

    const cat = resolveRowEffectiveCategory({
      title: row.title || "",
      source_name: row.source_name,
      content_type: effectiveType,
      category: row.category,
      raw_payload: row.raw_payload,
    });
    if (cat) {
      byCategory[cat] = (byCategory[cat] || 0) + 1;
    }

    if (typeof row.city_slug === "string" && row.city_slug) {
      cityMap.set(row.city_slug, (cityMap.get(row.city_slug) || 0) + 1);
    }
    if (typeof row.source_name === "string" && row.source_name.trim()) {
      const name = row.source_name.trim();
      sourceMap.set(name, (sourceMap.get(name) || 0) + 1);
    }
  }

  const cities = Array.from(cityMap.entries())
    .map(([slug, count]) => ({ slug, count }))
    .sort((a, b) => b.count - a.count);

  const sources = Array.from(sourceMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 40);

  return {
    total: filteredTotal,
    typeCounts,
    byCategory,
    cities,
    sources,
  };
}

const GAP_RADAR_CATEGORIES: Array<{
  category: DiscoveryCategory;
  targetType: "news" | "event";
}> = [
  { category: "sinema", targetType: "news" },
  { category: "tiyatro", targetType: "news" },
  { category: "muzik", targetType: "news" },
  { category: "edebiyat", targetType: "news" },
  { category: "arkeoloji", targetType: "news" },
  { category: "restorasyon", targetType: "news" },
  { category: "muze_sergi", targetType: "news" },
  { category: "festival_haberleri", targetType: "news" },
  { category: "konser", targetType: "event" },
  { category: "atolye", targetType: "event" },
  { category: "tiyatro", targetType: "event" },
  { category: "sergi", targetType: "event" },
  { category: "festival", targetType: "event" },
  { category: "sinema", targetType: "event" },
  { category: "edebiyat", targetType: "event" },
];

export async function getPublishedCategoryGapStats(
  days = 7,
  precomputedPending?: DiscoveryFacetCounts
): Promise<CategoryGapStat[]> {
  const sinceIso = new Date(Date.now() - days * 86400_000).toISOString();

  const [newsRes, eventsRes, pendingRows] = await Promise.all([
    supabaseAdmin
      .from("cultural_news")
      .select("category")
      .eq("is_published", true)
      .gte("published_at", sinceIso),
    supabaseAdmin
      .from("cultural_events")
      .select("event_type")
      .eq("status", "published")
      .gte("published_at", sinceIso),
    precomputedPending
      ? Promise.resolve(null)
      : fetchAllDiscoveryFacetRows("pending_review"),
  ]);

  const pubCounts = new Map<string, number>();
  for (const row of newsRes.data || []) {
    const c = (row as any).category as string | undefined;
    if (c) pubCounts.set(`news:${c}`, (pubCounts.get(`news:${c}`) || 0) + 1);
  }
  for (const row of eventsRes.data || []) {
    const t = (row as any).event_type as string | undefined;
    if (t) pubCounts.set(`event:${t}`, (pubCounts.get(`event:${t}`) || 0) + 1);
  }

  const pendingByTypeAndCat = new Map<string, number>();
  if (pendingRows) {
    for (const row of pendingRows) {
      const effType = resolveRowEffectiveType(row);
      if (effType !== "news" && effType !== "event") continue;
      const cat = resolveRowEffectiveCategory({
        title: row.title || "",
        source_name: row.source_name,
        content_type: effType,
        category: row.category,
        raw_payload: row.raw_payload,
      });
      if (cat) {
        const key = `${effType}:${cat}`;
        pendingByTypeAndCat.set(key, (pendingByTypeAndCat.get(key) || 0) + 1);
      }
    }
  }

  return GAP_RADAR_CATEGORIES.map((item) => {
    const meta = getCategoryMeta(item.category, item.targetType);
    const key = `${item.targetType}:${item.category}`;
    const publishedLast7Days = pubCounts.get(key) || 0;
    const pendingInDiscovery = precomputedPending
      ? precomputedPending.byCategory[item.category] || 0
      : pendingByTypeAndCat.get(key) || 0;

    return {
      category: item.category,
      label: meta?.label || item.category,
      shortLabel: meta?.shortLabel || item.category,
      emoji: meta?.emoji || "",
      publishedLast7Days,
      pendingInDiscovery,
      targetType: item.targetType,
    };
  }).sort((a, b) => {
    if (a.publishedLast7Days !== b.publishedLast7Days) {
      return a.publishedLast7Days - b.publishedLast7Days;
    }
    return b.pendingInDiscovery - a.pendingInDiscovery;
  });
}

export async function getDiscoverySourcesWithDetails(): Promise<
  AdminDiscoverySourceItem[]
> {
  const { data, error } = await supabaseAdmin
    .from("discovery_sources")
    .select("*")
    .order("is_active", { ascending: false })
    .order("name", { ascending: true });

  if (error || !data) {
    console.error("getDiscoverySourcesWithDetails error:", error?.message);
    return [];
  }

  return (data as DiscoverySourceRow[]).map((row) => ({
    ...row,
    effectiveCategory: inferSourceDefaultCategory(row),
  }));
}

export async function getDiscoveredContent(
  status?: DiscoveryStatus,
  contentType?: DiscoveryContentType
): Promise<AdminDiscoveryListItem[]> {
  const res = await getDiscoveredContentPaginated({
    status,
    contentType,
    page: 1,
    limit: 100,
  });
  return res.items;
}

export async function countPendingDiscoveries(): Promise<number> {
  const { count, error } = await supabaseAdmin
    .from("discovered_content")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending_review");

  if (error) return 0;
  return count || 0;
}

export async function getDiscoveredContentById(id: string) {
  const { data, error } = await supabaseAdmin
    .from("discovered_content")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  const row = data as any;
  if (
    row.content_type === "article" &&
    row.raw_payload?.inferred_content_type === "news"
  ) {
    row.content_type = "news";
  }
  return row;
}
