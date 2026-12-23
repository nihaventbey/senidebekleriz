import { cache } from "react";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type PublicAuthorSummary = {
  id: string;
  name: string;
  slug: string;
  roleTitle: string;
  avatarUrl: string | null;
};

export type PublicAuthor = {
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
  showInDirectory: boolean;
  sortOrder: number;
  columnCount: number;
  updatedAt: string;
};

type AuthorDbRow = {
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
  is_active: boolean;
  show_in_directory?: boolean | null;
  sort_order: number | null;
  updated_at: string;
};

function isMissingDirectoryColumnError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  const msg = err.message || "";
  return err.code === "42703" && msg.includes("show_in_directory");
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

function mapAuthor(row: AuthorDbRow, columnCount = 0): PublicAuthor {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    roleTitle: row.role_title || "Kültür & Sanat Yazarı",
    bio: row.bio,
    avatarUrl: row.avatar_url,
    specialty: row.specialty,
    websiteUrl: row.website_url,
    instagramHandle: row.instagram_handle,
    xHandle: row.x_handle,
    isActive: row.is_active,
    showInDirectory: row.show_in_directory !== false,
    sortOrder: row.sort_order ?? 0,
    columnCount,
    updatedAt: row.updated_at,
  };
}

export async function getActiveAuthors(options?: {
  includeHidden?: boolean;
}): Promise<PublicAuthor[]> {
  const includeHidden = options?.includeHidden === true;
  const baseFields =
    "id, name, slug, role_title, bio, avatar_url, specialty, website_url, instagram_handle, x_handle, is_active, sort_order, updated_at";

  let res = await supabaseAdmin
    .from("authors")
    .select(`${baseFields}, show_in_directory`)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (res.error && isMissingDirectoryColumnError(res.error)) {
    res = (await supabaseAdmin
      .from("authors")
      .select(baseFields)
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true })) as unknown as typeof res;
  }

  const { data, error } = res;

  if (error) {
    if (!isMissingRelationError(error)) {
      console.error("getActiveAuthors error:", error.message);
    }
    return [];
  }

  let authors = (data || []) as unknown as AuthorDbRow[];
  if (!includeHidden) {
    authors = authors.filter((a) => a.show_in_directory !== false);
  }
  if (authors.length === 0) return [];

  const { data: colRows, error: colErr } = await supabaseAdmin
    .from("editorial_columns")
    .select("author_id")
    .eq("is_published", true)
    .not("author_id", "is", null);

  const countMap = new Map<string, number>();
  if (!colErr && colRows) {
    for (const r of colRows as Array<{ author_id: string | null }>) {
      if (r.author_id) {
        countMap.set(r.author_id, (countMap.get(r.author_id) || 0) + 1);
      }
    }
  }

  return authors.map((a) => mapAuthor(a, countMap.get(a.id) || 0));
}

export const getAuthorBySlug = cache(
  async (slug: string): Promise<PublicAuthor | undefined> => {
    const { data, error } = await supabaseAdmin
      .from("authors")
      .select(
        "id, name, slug, role_title, bio, avatar_url, specialty, website_url, instagram_handle, x_handle, is_active, sort_order, updated_at"
      )
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle();

    if (error) {
      if (!isMissingRelationError(error)) {
        console.error("getAuthorBySlug error:", error.message);
      }
      return undefined;
    }

    if (!data) return undefined;

    const { count } = await supabaseAdmin
      .from("editorial_columns")
      .select("*", { count: "exact", head: true })
      .eq("author_id", data.id)
      .eq("is_published", true);

    return mapAuthor(data as AuthorDbRow, count ?? 0);
  }
);

export const getAuthorSummaryById = cache(
  async (authorId: string | null | undefined): Promise<PublicAuthorSummary | null> => {
    if (!authorId) return null;
    const { data, error } = await supabaseAdmin
      .from("authors")
      .select("id, name, slug, role_title, avatar_url")
      .eq("id", authorId)
      .eq("is_active", true)
      .maybeSingle();

    if (error || !data) return null;
    return {
      id: data.id,
      name: data.name,
      slug: data.slug,
      roleTitle: data.role_title || "Kültür & Sanat Yazarı",
      avatarUrl: data.avatar_url,
    };
  }
);

export async function getActiveAuthorSlugs(): Promise<
  Array<{ slug: string; updatedAt: string }>
> {
  const { data, error } = await supabaseAdmin
    .from("authors")
    .select("slug, updated_at")
    .eq("is_active", true);

  if (error) {
    if (!isMissingRelationError(error)) {
      console.error("getActiveAuthorSlugs error:", error.message);
    }
    return [];
  }

  return (data || []).map((row) => ({
    slug: row.slug,
    updatedAt: row.updated_at,
  }));
}
