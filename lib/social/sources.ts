import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { parseCoverImage } from "@/lib/media/cover-position";
import type {
  SocialPostRecord,
  SocialSourceSummary,
  SocialSourceType,
} from "@/lib/social/brand-kit";

export type FullSocialSource = SocialSourceSummary & {
  content: string | null;
};

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /does not exist|schema cache/i.test(error.message || "")
  );
}

export async function listSocialPostsSafe(filters?: {
  platform?: string | null;
  status?: string | null;
  limit?: number;
}): Promise<{ posts: SocialPostRecord[]; migrationPending: boolean }> {
  let query = supabaseAdmin
    .from("social_posts")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(filters?.limit ?? 80);

  if (filters?.platform && filters.platform !== "all") {
    query = query.eq("platform", filters.platform);
  }
  if (filters?.status && filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  const { data, error } = await query;

  if (error) {
    if (isMissingTableError(error)) {
      return { posts: [], migrationPending: true };
    }
    console.error("listSocialPostsSafe error:", error.message);
    return { posts: [], migrationPending: false };
  }

  return { posts: (data || []) as SocialPostRecord[], migrationPending: false };
}

export async function listRecentSocialSources(
  limitPerType = 20
): Promise<Record<Exclude<SocialSourceType, "custom">, SocialSourceSummary[]>> {
  const [newsRes, eventsRes, articlesRes, columnsRes] = await Promise.all([
    supabaseAdmin
      .from("cultural_news")
      .select("id, title, slug, summary, category, city_slug, cover_image, published_at")
      .eq("is_published", true)
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(limitPerType),
    supabaseAdmin
      .from("cultural_events")
      .select(
        "id, title, slug, summary, event_type, city_slug, venue_name, starts_at, is_free, cover_image, published_at"
      )
      .eq("status", "published")
      .order("starts_at", { ascending: false, nullsFirst: false })
      .limit(limitPerType),
    supabaseAdmin
      .from("articles")
      .select("id, title, slug, excerpt, city_slug, cover_image, published_at")
      .eq("is_published", true)
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(limitPerType),
    supabaseAdmin
      .from("editorial_columns")
      .select("id, title, slug, summary, category, cover_image, published_at")
      .eq("is_published", true)
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(limitPerType),
  ]);

  return {
    news: (newsRes.data || []).map((n) => ({
      id: n.id,
      sourceType: "news",
      title: n.title,
      slug: n.slug,
      summary: n.summary,
      category: n.category,
      citySlug: n.city_slug,
      coverImage: n.cover_image ? parseCoverImage(n.cover_image).src : null,
      publishedAt: n.published_at,
    })),
    event: (eventsRes.data || []).map((e) => ({
      id: e.id,
      sourceType: "event",
      title: e.title,
      slug: e.slug,
      summary: e.summary,
      category: e.event_type,
      citySlug: e.city_slug,
      coverImage: e.cover_image ? parseCoverImage(e.cover_image).src : null,
      publishedAt: e.published_at,
      startsAt: e.starts_at,
      venueName: e.venue_name,
      isFree: e.is_free,
    })),
    article: (articlesRes.data || []).map((a) => ({
      id: a.id,
      sourceType: "article",
      title: a.title,
      slug: a.slug,
      summary: a.excerpt,
      category: "rehber",
      citySlug: a.city_slug,
      coverImage: a.cover_image ? parseCoverImage(a.cover_image).src : null,
      publishedAt: a.published_at,
    })),
    column: (columnsRes.data || []).map((c) => ({
      id: c.id,
      sourceType: "column",
      title: c.title,
      slug: c.slug,
      summary: c.summary,
      category: c.category,
      citySlug: null,
      coverImage: c.cover_image ? parseCoverImage(c.cover_image).src : null,
      publishedAt: c.published_at,
    })),
  };
}

export async function getSocialSourceById(
  sourceType: Exclude<SocialSourceType, "custom">,
  sourceId: string
): Promise<FullSocialSource | null> {
  if (sourceType === "news") {
    const { data } = await supabaseAdmin
      .from("cultural_news")
      .select("id, title, slug, summary, content, category, city_slug, cover_image, published_at")
      .eq("id", sourceId)
      .maybeSingle();
    if (!data) return null;
    return {
      id: data.id,
      sourceType: "news",
      title: data.title,
      slug: data.slug,
      summary: data.summary,
      content: data.content,
      category: data.category,
      citySlug: data.city_slug,
      coverImage: data.cover_image ? parseCoverImage(data.cover_image).src : null,
      publishedAt: data.published_at,
    };
  }

  if (sourceType === "event") {
    const { data } = await supabaseAdmin
      .from("cultural_events")
      .select(
        "id, title, slug, summary, description, event_type, city_slug, venue_name, starts_at, is_free, cover_image, published_at"
      )
      .eq("id", sourceId)
      .maybeSingle();
    if (!data) return null;
    return {
      id: data.id,
      sourceType: "event",
      title: data.title,
      slug: data.slug,
      summary: data.summary,
      content: data.description,
      category: data.event_type,
      citySlug: data.city_slug,
      coverImage: data.cover_image ? parseCoverImage(data.cover_image).src : null,
      publishedAt: data.published_at,
      startsAt: data.starts_at,
      venueName: data.venue_name,
      isFree: data.is_free,
    };
  }

  if (sourceType === "article") {
    const { data } = await supabaseAdmin
      .from("articles")
      .select("id, title, slug, excerpt, content, city_slug, cover_image, published_at")
      .eq("id", sourceId)
      .maybeSingle();
    if (!data) return null;
    return {
      id: data.id,
      sourceType: "article",
      title: data.title,
      slug: data.slug,
      summary: data.excerpt,
      content: data.content,
      category: "rehber",
      citySlug: data.city_slug,
      coverImage: data.cover_image ? parseCoverImage(data.cover_image).src : null,
      publishedAt: data.published_at,
    };
  }

  const { data } = await supabaseAdmin
    .from("editorial_columns")
    .select("id, title, slug, summary, content, category, cover_image, published_at")
    .eq("id", sourceId)
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    sourceType: "column",
    title: data.title,
    slug: data.slug,
    summary: data.summary,
    content: data.content,
    category: data.category,
    citySlug: null,
    coverImage: data.cover_image ? parseCoverImage(data.cover_image).src : null,
    publishedAt: data.published_at,
  };
}
