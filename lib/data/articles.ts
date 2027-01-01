import { cache } from "react";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { excerptFromMarkdown } from "@/lib/markdown";
import {
  normalizeReactionKeys,
  type ReactionKey,
} from "@/lib/reading/reactions-config";

export type ArticleData = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage: string | null;
  cityCoverImage?: string | null;
  citySlug: string | null;
  metaTitle: string;
  metaDescription: string;
  reactionKeys: ReactionKey[];
  publishedAt: string | null;
  updatedAt: string;
};

const getCityCoverMap = cache(async (): Promise<Map<string, string>> => {
  try {
    const { data, error } = await supabaseAdmin
      .from("cities")
      .select("slug, cover_image")
      .not("cover_image", "is", null);

    if (error || !data) return new Map();
    const map = new Map<string, string>();
    for (const row of data) {
      if (row.slug && row.cover_image?.trim()) {
        map.set(row.slug, row.cover_image.trim());
      }
    }
    return map;
  } catch {
    return new Map();
  }
});

export type ArticleSitemapEntry = {
  slug: string;
  publishedAt: string | null;
  updatedAt: string;
};

function mapArticle(
  row: {
    id: string;
    title: string;
    slug: string;
    excerpt: string | null;
    content: string;
    cover_image: string | null;
    city_slug: string | null;
    meta_title: string | null;
    meta_description: string | null;
    reaction_keys?: string[] | null;
    published_at: string | null;
    updated_at: string;
  },
  cityCoverMap?: Map<string, string>,
  fallbackCoverToCity = false
): ArticleData {
  const cityCoverImage =
    row.city_slug && cityCoverMap ? cityCoverMap.get(row.city_slug) ?? null : null;
  const ownCover = row.cover_image?.trim() || null;

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt || excerptFromMarkdown(row.content),
    content: row.content,
    coverImage: fallbackCoverToCity ? ownCover || cityCoverImage : ownCover,
    cityCoverImage,
    citySlug: row.city_slug,
    metaTitle: row.meta_title || row.title,
    metaDescription: row.meta_description || excerptFromMarkdown(row.content),
    reactionKeys: normalizeReactionKeys(row.reaction_keys),
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
  };
}

export async function getPublishedArticles(limit = 12): Promise<ArticleData[]> {
  const [{ data, error }, cityCoverMap] = await Promise.all([
    supabaseAdmin
      .from("articles")
      .select(
        "id, title, slug, excerpt, cover_image, city_slug, meta_title, meta_description, published_at, updated_at"
      )
      .eq("is_published", true)
      .order("published_at", { ascending: false })
      .limit(limit),
    getCityCoverMap(),
  ]);

  if (error) {
    console.error("getPublishedArticles error:", error.message);
    return [];
  }

  return (data || []).map((row) => {
    const cityCoverImage = row.city_slug
      ? cityCoverMap.get(row.city_slug) ?? null
      : null;
    const ownCover = row.cover_image?.trim() || null;
    return {
      id: row.id,
      title: row.title,
      slug: row.slug,
      excerpt: row.excerpt || "",
      content: "",
      coverImage: ownCover || cityCoverImage,
      cityCoverImage,
      citySlug: row.city_slug,
      metaTitle: row.meta_title || row.title,
      metaDescription: row.meta_description || row.excerpt || "",
      reactionKeys: [],
      publishedAt: row.published_at,
      updatedAt: row.updated_at,
    };
  });
}

export const getArticleBySlug = cache(
  async (slug: string): Promise<ArticleData | undefined> => {
    const [{ data, error }, cityCoverMap] = await Promise.all([
      supabaseAdmin
        .from("articles")
        .select("*")
        .eq("slug", slug)
        .eq("is_published", true)
        .single(),
      getCityCoverMap(),
    ]);

    if (error || !data) return undefined;
    return mapArticle(data, cityCoverMap, false);
  }
);

export const getCityArticle = cache(
  async (citySlug: string): Promise<ArticleData | undefined> => {
    const [{ data, error }, cityCoverMap] = await Promise.all([
      supabaseAdmin
        .from("articles")
        .select("*")
        .eq("city_slug", citySlug)
        .eq("is_published", true)
        .order("published_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      getCityCoverMap(),
    ]);

    if (error || !data) return undefined;
    return mapArticle(data, cityCoverMap, true);
  }
);

export async function getPublishedArticleSitemapEntries(): Promise<ArticleSitemapEntry[]> {
  const { data, error } = await supabaseAdmin
    .from("articles")
    .select("slug, published_at, updated_at")
    .eq("is_published", true)
    .order("published_at", { ascending: false });

  if (error || !data) return [];
  return data.map((r) => ({
    slug: r.slug,
    publishedAt: r.published_at,
    updatedAt: r.updated_at,
  }));
}

export async function getAllArticleSlugs(): Promise<string[]> {
  const { data, error } = await supabaseAdmin
    .from("articles")
    .select("slug")
    .eq("is_published", true);

  if (error) return [];
  return (data || []).map((row) => row.slug);
}

export async function getPublishedCityGuideSlugs(): Promise<string[]> {
  const { data, error } = await supabaseAdmin
    .from("articles")
    .select("city_slug")
    .eq("is_published", true)
    .not("city_slug", "is", null);

  if (error) return [];
  return [
    ...new Set(
      (data || [])
        .map((row) => row.city_slug)
        .filter((slug): slug is string => Boolean(slug))
    ),
  ];
}

export async function countPublishedArticles(): Promise<number> {
  const { count, error } = await supabaseAdmin
    .from("articles")
    .select("*", { count: "exact", head: true })
    .eq("is_published", true);

  if (error) return 0;
  return count ?? 0;
}

export async function getPublishedArticlesPage(
  page = 1,
  pageSize = 24
): Promise<{ articles: ArticleData[]; total: number; page: number; pageSize: number }> {
  const safePage = Math.max(1, page);
  const from = (safePage - 1) * pageSize;
  const to = from + pageSize - 1;

  const [{ data, error }, total, cityCoverMap] = await Promise.all([
    supabaseAdmin
      .from("articles")
      .select("*")
      .eq("is_published", true)
      .order("published_at", { ascending: false })
      .range(from, to),
    countPublishedArticles(),
    getCityCoverMap(),
  ]);

  if (error) {
    console.error("getPublishedArticlesPage error:", error.message);
    return { articles: [], total: 0, page: safePage, pageSize };
  }

  return {
    articles: (data || []).map((row) => mapArticle(row, cityCoverMap, true)),
    total,
    page: safePage,
    pageSize,
  };
}
