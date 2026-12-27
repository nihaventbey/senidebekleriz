import { cache } from "react";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getCityName } from "@/lib/cities/lookup";
import type { PublicNewsArticle, CulturalNewsRow, NewsCategory } from "@/lib/data/news";
import { normalizeReactionKeys } from "@/lib/reading/reactions-config";
import type { CulturalEventRow, EventType } from "@/lib/events/types";
import {
  TOPIC_INDEX_MIN_ITEMS,
  humanizeTopicSlug,
  resolveCitySlugFromTopic,
} from "@/lib/taxonomy/tags";

export type TopicRegistryEntry = {
  slug: string;
  label: string;
  count: number;
  latestUpdatedAt: string;
};

export type TopicEventItem = {
  id: string;
  title: string;
  slug: string;
  eventType: EventType;
  cityName: string | null;
  startsAt: string | null;
  coverImage: string | null;
};

export type TopicArticleItem = {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  cityName: string | null;
  coverImage: string | null;
};

export type TopicRelatedLink = {
  slug: string;
  label: string;
  count: number;
};

export type TopicHubData = {
  slug: string;
  label: string;
  news: PublicNewsArticle[];
  events: TopicEventItem[];
  articles: TopicArticleItem[];
  relatedTopics: TopicRelatedLink[];
  totalCount: number;
  isIndexable: boolean;
};

function isMissingTaxonomyColumn(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const msg = err.message || "";
  return (
    err.code === "42703" &&
    (msg.includes("tags") || msg.includes("tag_slugs") || msg.includes("key_points"))
  );
}

function mapTopicNewsRow(row: CulturalNewsRow): PublicNewsArticle {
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
    isFeatured: row.is_featured,
    publishedAt: row.published_at || row.created_at,
    updatedAt: row.updated_at,
  };
}

export const getPopularNewsTags = cache(
  async (limit = 60): Promise<TopicRegistryEntry[]> => {
    const { data, error } = await supabaseAdmin
      .from("cultural_news")
      .select("tags, tag_slugs, updated_at")
      .eq("is_published", true);

    if (error) {
      if (!isMissingTaxonomyColumn(error)) {
        console.error("getPopularNewsTags error:", error.message);
      }
      return [];
    }

    const agg = new Map<
      string,
      {
        count: number;
        latestUpdatedAt: string;
        labelCounts: Map<string, number>;
      }
    >();

    for (const row of data || []) {
      const tags = Array.isArray(row.tags) ? (row.tags as string[]) : [];
      const slugs = Array.isArray(row.tag_slugs) ? (row.tag_slugs as string[]) : [];
      const updatedAt = String(row.updated_at || "");

      for (let i = 0; i < slugs.length; i++) {
        const slug = (slugs[i] || "").trim();
        if (!slug) continue;
        const label = (tags[i] || "").trim() || humanizeTopicSlug(slug);

        let entry = agg.get(slug);
        if (!entry) {
          entry = { count: 0, latestUpdatedAt: updatedAt, labelCounts: new Map() };
          agg.set(slug, entry);
        }
        entry.count += 1;
        if (updatedAt > entry.latestUpdatedAt) {
          entry.latestUpdatedAt = updatedAt;
        }
        entry.labelCounts.set(label, (entry.labelCounts.get(label) || 0) + 1);
      }
    }

    const list: TopicRegistryEntry[] = [];
    for (const [slug, entry] of agg.entries()) {
      let bestLabel = humanizeTopicSlug(slug);
      let bestCount = -1;
      for (const [lbl, cnt] of entry.labelCounts.entries()) {
        if (cnt > bestCount) {
          bestCount = cnt;
          bestLabel = lbl;
        }
      }
      list.push({
        slug,
        label: bestLabel,
        count: entry.count,
        latestUpdatedAt: entry.latestUpdatedAt,
      });
    }

    list.sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.label.localeCompare(b.label, "tr");
    });

    return list.slice(0, limit);
  }
);

export async function getIndexableTopicSlugs(): Promise<
  Array<{ slug: string; updatedAt: string }>
> {
  const tags = await getPopularNewsTags(300);
  return tags
    .filter(
      (t) => t.count >= TOPIC_INDEX_MIN_ITEMS && !resolveCitySlugFromTopic(t.slug)
    )
    .map((t) => ({ slug: t.slug, updatedAt: t.latestUpdatedAt }));
}

export const getTopicHubBySlug = cache(
  async (slug: string): Promise<TopicHubData | null> => {
    const cleanSlug = slug.trim().toLowerCase();
    if (!cleanSlug) return null;

    const { data: newsRows, error: newsErr } = await supabaseAdmin
      .from("cultural_news")
      .select("*")
      .eq("is_published", true)
      .contains("tag_slugs", [cleanSlug])
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(36);

    if (newsErr && !isMissingTaxonomyColumn(newsErr)) {
      console.error("getTopicHubBySlug news error:", newsErr.message);
    }

    const safeNewsRows = (newsErr ? [] : newsRows || []) as CulturalNewsRow[];
    const news = safeNewsRows.map(mapTopicNewsRow);

    // Resolve canonical display label from news tags matching slug
    const labelCounts = new Map<string, number>();
    for (const item of news) {
      const idx = item.tagSlugs.indexOf(cleanSlug);
      if (idx >= 0 && item.tags[idx]) {
        const lbl = item.tags[idx].trim();
        labelCounts.set(lbl, (labelCounts.get(lbl) || 0) + 1);
      }
    }
    let label = humanizeTopicSlug(cleanSlug);
    let maxLblCount = -1;
    for (const [lbl, cnt] of labelCounts.entries()) {
      if (cnt > maxLblCount) {
        maxLblCount = cnt;
        label = lbl;
      }
    }

    // Cross-match upcoming events and published guides by topic label (safe ILIKE escaping)
    const likePattern = `%${label.replace(/[%_\\]/g, "")}%`;
    const nowIso = new Date().toISOString();

    const [eventsRes, articlesRes] = await Promise.all([
      label.length >= 3
        ? supabaseAdmin
            .from("cultural_events")
            .select("id, title, slug, event_type, city_slug, starts_at, cover_image")
            .eq("status", "published")
            .gte("starts_at", nowIso)
            .ilike("title", likePattern)
            .order("starts_at", { ascending: true })
            .limit(6)
        : Promise.resolve({ data: [] as Partial<CulturalEventRow>[] }),
      label.length >= 3
        ? supabaseAdmin
            .from("articles")
            .select("id, title, slug, summary, city_slug, cover_image")
            .eq("is_published", true)
            .or(`title.ilike.${likePattern},summary.ilike.${likePattern}`)
            .order("published_at", { ascending: false, nullsFirst: false })
            .limit(4)
        : Promise.resolve({ data: [] }),
    ]);

    const events: TopicEventItem[] = ((eventsRes.data || []) as Partial<CulturalEventRow>[]).map(
      (ev) => ({
        id: String(ev.id || ""),
        title: String(ev.title || ""),
        slug: String(ev.slug || ""),
        eventType: (ev.event_type as EventType) || "diger",
        cityName: getCityName(ev.city_slug ?? null),
        startsAt: ev.starts_at ?? null,
        coverImage: ev.cover_image ?? null,
      })
    );

    const articles: TopicArticleItem[] = (articlesRes.data || []).map((art: any) => ({
      id: String(art.id || ""),
      title: String(art.title || ""),
      slug: String(art.slug || ""),
      summary: art.summary ?? null,
      cityName: getCityName(art.city_slug ?? null),
      coverImage: art.cover_image ?? null,
    }));

    const totalCount = news.length + events.length + articles.length;
    if (totalCount === 0) {
      return null;
    }

    // Aggregate co-occurring topics across matched news articles
    const relatedAgg = new Map<string, { label: string; count: number }>();
    for (const item of news) {
      for (let i = 0; i < item.tagSlugs.length; i++) {
        const s = item.tagSlugs[i];
        if (!s || s === cleanSlug) continue;
        const lbl = item.tags[i]?.trim() || humanizeTopicSlug(s);
        const existing = relatedAgg.get(s);
        if (existing) {
          existing.count += 1;
        } else {
          relatedAgg.set(s, { label: lbl, count: 1 });
        }
      }
    }
    const relatedTopics: TopicRelatedLink[] = Array.from(relatedAgg.entries())
      .map(([s, val]) => ({ slug: s, label: val.label, count: val.count }))
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return a.label.localeCompare(b.label, "tr");
      })
      .slice(0, 10);

    return {
      slug: cleanSlug,
      label,
      news,
      events,
      articles,
      relatedTopics,
      totalCount,
      isIndexable: totalCount >= TOPIC_INDEX_MIN_ITEMS,
    };
  }
);
