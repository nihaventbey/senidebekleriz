import { cache } from "react";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  estimateColumnReadingMinutes,
  isValidColumnCategory,
  type ColumnCategory,
} from "@/lib/columns/categories";
import {
  normalizeReactionKeys,
  type ReactionKey,
} from "@/lib/reading/reactions-config";

export type PublicAuthorSummary = {
  id: string;
  name: string;
  slug: string;
  roleTitle: string;
  bio: string | null;
  avatarUrl: string | null;
  specialty: string | null;
  websiteUrl: string | null;
  instagramHandle: string | null;
  xHandle: string | null;
  isActive: boolean;
};

export type PublicColumn = {
  id: string;
  title: string;
  slug: string;
  subtitle: string | null;
  summary: string;
  content: string;
  category: ColumnCategory;
  coverImage: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  isFeatured: boolean;
  reactionKeys: ReactionKey[];
  publishedAt: string;
  updatedAt: string;
  readingMinutes: number;
  author: PublicAuthorSummary | null;
};

type JoinedAuthorRow = {
  id: string;
  name: string;
  slug: string;
  role_title: string | null;
  bio: string | null;
  avatar_url: string | null;
  specialty: string | null;
  website_url: string | null;
  instagram_handle: string | null;
  x_handle: string | null;
  is_active?: boolean;
};

type ColumnDbRow = {
  id: string;
  title: string;
  slug: string;
  subtitle: string | null;
  summary: string | null;
  content: string;
  category: string;
  cover_image: string | null;
  meta_title: string | null;
  meta_description: string | null;
  is_published: boolean;
  is_featured: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  guest_author_name?: string | null;
  guest_author_role?: string | null;
  guest_author_bio?: string | null;
  reaction_keys?: string[] | null;
  authors?: JoinedAuthorRow | JoinedAuthorRow[] | null;
};

const COLUMN_SELECT_BASE =
  "id, title, slug, subtitle, summary, content, category, cover_image, meta_title, meta_description, is_published, is_featured, published_at, created_at, updated_at, authors(id, name, slug, role_title, bio, avatar_url, specialty, website_url, instagram_handle, x_handle, is_active)";

const COLUMN_SELECT =
  "id, title, slug, subtitle, summary, content, category, cover_image, meta_title, meta_description, is_published, is_featured, published_at, created_at, updated_at, guest_author_name, guest_author_role, guest_author_bio, authors(id, name, slug, role_title, bio, avatar_url, specialty, website_url, instagram_handle, x_handle, is_active)";

const COLUMN_SELECT_WITH_REACTIONS =
  "id, title, slug, subtitle, summary, content, category, cover_image, meta_title, meta_description, is_published, is_featured, published_at, created_at, updated_at, reaction_keys, guest_author_name, guest_author_role, guest_author_bio, authors(id, name, slug, role_title, bio, avatar_url, specialty, website_url, instagram_handle, x_handle, is_active)";

function isMissingReactionKeysColumnError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return err.code === "42703" && (err.message || "").includes("reaction_keys");
}

function isMissingGuestColumnError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const msg = err.message || "";
  return err.code === "42703" && msg.includes("guest_author_");
}

function isMissingRelationError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const msg = err.message || "";
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("schema cache") ||
    msg.includes("Could not find the table")
  );
}

function mapColumn(row: ColumnDbRow, includeContent = false): PublicColumn {
  const rawAuthor = Array.isArray(row.authors) ? row.authors[0] : row.authors;
  const category: ColumnCategory = isValidColumnCategory(row.category)
    ? row.category
    : "edebiyat";

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    subtitle: row.subtitle,
    summary: row.summary || row.subtitle || row.title,
    content: includeContent ? row.content || "" : "",
    category,
    coverImage: row.cover_image,
    metaTitle: row.meta_title,
    metaDescription: row.meta_description,
    isFeatured: row.is_featured,
    reactionKeys: normalizeReactionKeys(row.reaction_keys),
    publishedAt: row.published_at || row.created_at,
    updatedAt: row.updated_at,
    readingMinutes: estimateColumnReadingMinutes(row.content || ""),
    author: rawAuthor
      ? {
          id: rawAuthor.id,
          name: rawAuthor.name,
          slug: rawAuthor.slug,
          roleTitle: rawAuthor.role_title || "Kültür & Sanat Yazarı",
          bio: rawAuthor.bio,
          avatarUrl: rawAuthor.avatar_url,
          specialty: rawAuthor.specialty,
          websiteUrl: rawAuthor.website_url,
          instagramHandle: rawAuthor.instagram_handle,
          xHandle: rawAuthor.x_handle,
          isActive: rawAuthor.is_active !== false,
        }
      : row.guest_author_name?.trim()
        ? {
            id: `guest:${row.id}`,
            name: row.guest_author_name.trim(),
            slug: "",
            roleTitle: row.guest_author_role?.trim() || "",
            bio: row.guest_author_bio?.trim() || null,
            avatarUrl: null,
            specialty: null,
            websiteUrl: null,
            instagramHandle: null,
            xHandle: null,
            isActive: false,
          }
        : null,
  };
}

export async function getPublishedColumns(options?: {
  category?: string;
  authorId?: string;
  limit?: number;
}): Promise<PublicColumn[]> {
  const runQuery = (selectFields: string) => {
    let query = supabaseAdmin
      .from("editorial_columns")
      .select(selectFields)
      .eq("is_published", true)
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });

    if (options?.category && options.category !== "all") {
      query = query.eq("category", options.category);
    }
    if (options?.authorId) {
      query = query.eq("author_id", options.authorId);
    }
    if (options?.limit) {
      query = query.limit(options.limit);
    }
    return query;
  };

  let res = await runQuery(COLUMN_SELECT);
  if (res.error && isMissingGuestColumnError(res.error)) {
    res = await runQuery(COLUMN_SELECT_BASE);
  }

  const { data, error } = res;

  if (error) {
    if (!isMissingRelationError(error)) {
      console.error("getPublishedColumns error:", error.message);
    }
    return [];
  }

  return ((data || []) as unknown as ColumnDbRow[]).map((r) => mapColumn(r, false));
}

export async function getFeaturedColumns(limit = 3): Promise<PublicColumn[]> {
  const fetchFeatured = (fields: string) =>
    supabaseAdmin
      .from("editorial_columns")
      .select(fields)
      .eq("is_published", true)
      .eq("is_featured", true)
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(limit);

  let featRes = await fetchFeatured(COLUMN_SELECT);
  const useBase = Boolean(featRes.error && isMissingGuestColumnError(featRes.error));
  if (useBase) {
    featRes = await fetchFeatured(COLUMN_SELECT_BASE);
  }
  const { data: featuredRows, error: featuredErr } = featRes;

  if (featuredErr) {
    if (!isMissingRelationError(featuredErr)) {
      console.error("getFeaturedColumns error:", featuredErr.message);
    }
    return [];
  }

  const featured = ((featuredRows || []) as unknown as ColumnDbRow[]).map((r) =>
    mapColumn(r, false)
  );
  if (featured.length >= limit) {
    return featured.slice(0, limit);
  }

  const existingIds = new Set(featured.map((f) => f.id));
  const { data: latestRows } = await supabaseAdmin
    .from("editorial_columns")
    .select(useBase ? COLUMN_SELECT_BASE : COLUMN_SELECT)
    .eq("is_published", true)
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(limit * 2);

  const fillers = ((latestRows || []) as unknown as ColumnDbRow[])
    .filter((r) => !existingIds.has(r.id))
    .slice(0, limit - featured.length)
    .map((r) => mapColumn(r, false));

  return [...featured, ...fillers];
}

export const getColumnBySlug = cache(
  async (slug: string): Promise<PublicColumn | undefined> => {
    let res = await supabaseAdmin
      .from("editorial_columns")
      .select(COLUMN_SELECT_WITH_REACTIONS)
      .eq("slug", slug)
      .eq("is_published", true)
      .maybeSingle();

    if (res.error && isMissingReactionKeysColumnError(res.error)) {
      res = await supabaseAdmin
        .from("editorial_columns")
        .select(COLUMN_SELECT)
        .eq("slug", slug)
        .eq("is_published", true)
        .maybeSingle();
    }

    if (res.error && isMissingGuestColumnError(res.error)) {
      res = await supabaseAdmin
        .from("editorial_columns")
        .select(COLUMN_SELECT_BASE)
        .eq("slug", slug)
        .eq("is_published", true)
        .maybeSingle();
    }

    const { data, error } = res;

    if (error) {
      if (!isMissingRelationError(error)) {
        console.error("getColumnBySlug error:", error.message);
      }
      return undefined;
    }

    if (!data) return undefined;
    return mapColumn(data as unknown as ColumnDbRow, true);
  }
);

export async function getRelatedColumns(
  currentSlug: string,
  category: ColumnCategory,
  limit = 3
): Promise<PublicColumn[]> {
  let res = await supabaseAdmin
    .from("editorial_columns")
    .select(COLUMN_SELECT)
    .eq("is_published", true)
    .neq("slug", currentSlug)
    .eq("category", category)
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(limit);

  const useBase = Boolean(res.error && isMissingGuestColumnError(res.error));
  if (useBase) {
    res = (await supabaseAdmin
      .from("editorial_columns")
      .select(COLUMN_SELECT_BASE)
      .eq("is_published", true)
      .neq("slug", currentSlug)
      .eq("category", category)
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(limit)) as unknown as typeof res;
  }
  const { data, error } = res;

  if (error) {
    if (!isMissingRelationError(error)) {
      console.error("getRelatedColumns error:", error.message);
    }
    return [];
  }

  const sameCategory = ((data || []) as unknown as ColumnDbRow[]).map((r) =>
    mapColumn(r, false)
  );
  if (sameCategory.length >= limit) {
    return sameCategory.slice(0, limit);
  }

  const seen = new Set([currentSlug, ...sameCategory.map((c) => c.slug)]);
  const { data: extraRows } = await supabaseAdmin
    .from("editorial_columns")
    .select(useBase ? COLUMN_SELECT_BASE : COLUMN_SELECT)
    .eq("is_published", true)
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(limit + 3);

  const extra = ((extraRows || []) as unknown as ColumnDbRow[])
    .filter((r) => !seen.has(r.slug))
    .slice(0, limit - sameCategory.length)
    .map((r) => mapColumn(r, false));

  return [...sameCategory, ...extra];
}

export async function getColumnSlugs(): Promise<
  Array<{ slug: string; updatedAt: string }>
> {
  const { data, error } = await supabaseAdmin
    .from("editorial_columns")
    .select("slug, updated_at")
    .eq("is_published", true);

  if (error) {
    if (!isMissingRelationError(error)) {
      console.error("getColumnSlugs error:", error.message);
    }
    return [];
  }

  return (data || []).map((row) => ({
    slug: row.slug,
    updatedAt: row.updated_at,
  }));
}

export type AdjacentColumn = {
  title: string;
  slug: string;
  publishedAt: string;
  authorName: string | null;
};

type AdjacentRow = {
  title: string;
  slug: string;
  published_at: string | null;
  created_at: string;
  guest_author_name?: string | null;
  authors?: { name: string } | Array<{ name: string }> | null;
};

export async function getAdjacentColumns(
  publishedAt: string,
  currentSlug: string
): Promise<{ prev: AdjacentColumn | null; next: AdjacentColumn | null }> {
  const baseFields = "title, slug, published_at, created_at, authors(name)";
  const selectFields = "title, slug, published_at, created_at, guest_author_name, authors(name)";

  const fetchPair = (fields: string) =>
    Promise.all([
      supabaseAdmin
        .from("editorial_columns")
        .select(fields)
        .eq("is_published", true)
        .neq("slug", currentSlug)
        .lt("published_at", publishedAt)
        .order("published_at", { ascending: false, nullsFirst: false })
        .limit(1)
        .maybeSingle(),
      supabaseAdmin
        .from("editorial_columns")
        .select(fields)
        .eq("is_published", true)
        .neq("slug", currentSlug)
        .gt("published_at", publishedAt)
        .order("published_at", { ascending: true, nullsFirst: false })
        .limit(1)
        .maybeSingle(),
    ]);

  let [prevRes, nextRes] = await fetchPair(selectFields);
  if (
    (prevRes.error && isMissingGuestColumnError(prevRes.error)) ||
    (nextRes.error && isMissingGuestColumnError(nextRes.error))
  ) {
    [prevRes, nextRes] = await fetchPair(baseFields);
  }

  const { data: prevRow, error: prevErr } = prevRes;
  const { data: nextRow, error: nextErr } = nextRes;

  if (prevErr && !isMissingRelationError(prevErr)) {
    console.error("getAdjacentColumns prev error:", prevErr.message);
  }
  if (nextErr && !isMissingRelationError(nextErr)) {
    console.error("getAdjacentColumns next error:", nextErr.message);
  }

  function mapAdj(row: AdjacentRow | null): AdjacentColumn | null {
    if (!row) return null;
    const rawAuthor = Array.isArray(row.authors) ? row.authors[0] : row.authors;
    return {
      title: row.title,
      slug: row.slug,
      publishedAt: row.published_at || row.created_at,
      authorName: rawAuthor?.name || row.guest_author_name?.trim() || null,
    };
  }

  return {
    prev: mapAdj((prevRow as unknown as AdjacentRow) || null),
    next: mapAdj((nextRow as unknown as AdjacentRow) || null),
  };
}
