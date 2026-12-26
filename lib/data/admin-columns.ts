import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  groupGuestAuthorColumns,
  type AdminGuestAuthorGroup,
  type GuestAuthorColumnRow,
} from "@/lib/columns/guest-authors";

export type { AdminGuestAuthorGroup } from "@/lib/columns/guest-authors";

export type AdminAuthorItem = {
  id: string;
  name: string;
  slug: string;
  role_title: string;
  bio: string | null;
  avatar_url: string | null;
  specialty: string | null;
  website_url: string | null;
  instagram_handle: string | null;
  x_handle: string | null;
  is_active: boolean;
  show_in_directory: boolean;
  sort_order: number;
  total_columns: number;
  published_columns: number;
  created_at: string;
  updated_at: string;
};

export type AdminColumnListItem = {
  id: string;
  title: string;
  slug: string;
  subtitle: string | null;
  summary: string | null;
  content: string;
  category: string;
  author_id: string | null;
  guest_author_name: string | null;
  guest_author_role: string | null;
  guest_author_bio: string | null;
  author_name: string | null;
  author_slug: string | null;
  author_avatar_url: string | null;
  cover_image: string | null;
  reaction_keys?: string[] | null;
  meta_title: string | null;
  meta_description: string | null;
  is_published: boolean;
  is_featured: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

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

export async function getAdminAuthorsList(): Promise<{
  authors: AdminAuthorItem[];
  missingTable: boolean;
}> {
  const { data, error } = await supabaseAdmin
    .from("authors")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    if (isMissingRelationError(error)) {
      return { authors: [], missingTable: true };
    }
    console.error("getAdminAuthorsList error:", error.message);
    return { authors: [], missingTable: false };
  }

  const authors = (data || []) as Array<Record<string, unknown>>;
  if (authors.length === 0) {
    return { authors: [], missingTable: false };
  }

  const { data: colRows } = await supabaseAdmin
    .from("editorial_columns")
    .select("author_id, is_published");

  const stats = new Map<string, { total: number; published: number }>();
  for (const row of (colRows || []) as Array<{
    author_id: string | null;
    is_published: boolean;
  }>) {
    if (!row.author_id) continue;
    const prev = stats.get(row.author_id) || { total: 0, published: 0 };
    prev.total += 1;
    if (row.is_published) prev.published += 1;
    stats.set(row.author_id, prev);
  }

  return {
    missingTable: false,
    authors: authors.map((row) => {
      const id = String(row.id);
      const count = stats.get(id) || { total: 0, published: 0 };
      return {
        id,
        name: String(row.name || ""),
        slug: String(row.slug || ""),
        role_title: String(row.role_title || "Kültür & Sanat Yazarı"),
        bio: (row.bio as string | null) ?? null,
        avatar_url: (row.avatar_url as string | null) ?? null,
        specialty: (row.specialty as string | null) ?? null,
        website_url: (row.website_url as string | null) ?? null,
        instagram_handle: (row.instagram_handle as string | null) ?? null,
        x_handle: (row.x_handle as string | null) ?? null,
        is_active: Boolean(row.is_active),
        show_in_directory: row.show_in_directory !== false,
        sort_order: Number(row.sort_order ?? 0),
        total_columns: count.total,
        published_columns: count.published,
        created_at: String(row.created_at || ""),
        updated_at: String(row.updated_at || ""),
      };
    }),
  };
}

export async function getAdminAuthorById(
  id: string
): Promise<AdminAuthorItem | null> {
  const { data, error } = await supabaseAdmin
    .from("authors")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;

  return {
    id: String(data.id),
    name: String(data.name || ""),
    slug: String(data.slug || ""),
    role_title: String(data.role_title || "Kültür & Sanat Yazarı"),
    bio: data.bio ?? null,
    avatar_url: data.avatar_url ?? null,
    specialty: data.specialty ?? null,
    website_url: data.website_url ?? null,
    instagram_handle: data.instagram_handle ?? null,
    x_handle: data.x_handle ?? null,
    is_active: Boolean(data.is_active),
    show_in_directory: data.show_in_directory !== false,
    sort_order: Number(data.sort_order ?? 0),
    total_columns: 0,
    published_columns: 0,
    created_at: String(data.created_at || ""),
    updated_at: String(data.updated_at || ""),
  };
}

export async function getAdminColumnsList(statusFilter?: string): Promise<{
  columns: AdminColumnListItem[];
  missingTable: boolean;
}> {
  let query = supabaseAdmin
    .from("editorial_columns")
    .select("*, authors(id, name, slug, avatar_url)")
    .order("updated_at", { ascending: false });

  if (statusFilter === "published") {
    query = query.eq("is_published", true);
  } else if (statusFilter === "draft") {
    query = query.eq("is_published", false);
  } else if (statusFilter === "featured") {
    query = query.eq("is_featured", true);
  }

  const { data, error } = await query;
  if (error) {
    if (isMissingRelationError(error)) {
      return { columns: [], missingTable: true };
    }
    console.error("getAdminColumnsList error:", error.message);
    return { columns: [], missingTable: false };
  }

  return {
    missingTable: false,
    columns: ((data || []) as Array<Record<string, unknown>>).map((row) => {
      const rawAuthor = Array.isArray(row.authors) ? row.authors[0] : row.authors;
      const author = rawAuthor as
        | { id?: string; name?: string; slug?: string; avatar_url?: string | null }
        | null
        | undefined;
      return {
        id: String(row.id),
        title: String(row.title || ""),
        slug: String(row.slug || ""),
        subtitle: (row.subtitle as string | null) ?? null,
        summary: (row.summary as string | null) ?? null,
        content: String(row.content || ""),
        category: String(row.category || "edebiyat"),
        author_id: (row.author_id as string | null) ?? null,
        guest_author_name: (row.guest_author_name as string | null) ?? null,
        guest_author_role: (row.guest_author_role as string | null) ?? null,
        guest_author_bio: (row.guest_author_bio as string | null) ?? null,
        author_name: author?.name ?? ((row.guest_author_name as string | null) || null),
        author_slug: author?.slug ?? null,
        author_avatar_url: author?.avatar_url ?? null,
        cover_image: (row.cover_image as string | null) ?? null,
        meta_title: (row.meta_title as string | null) ?? null,
        meta_description: (row.meta_description as string | null) ?? null,
        is_published: Boolean(row.is_published),
        is_featured: Boolean(row.is_featured),
        published_at: (row.published_at as string | null) ?? null,
        created_at: String(row.created_at || ""),
        updated_at: String(row.updated_at || ""),
      };
    }),
  };
}

export async function getAdminColumnBySlug(
  slug: string
): Promise<AdminColumnListItem | null> {
  const { data, error } = await supabaseAdmin
    .from("editorial_columns")
    .select("*, authors(id, name, slug, avatar_url)")
    .eq("slug", slug)
    .maybeSingle();

  if (error || !data) return null;

  const rawAuthor = Array.isArray(data.authors) ? data.authors[0] : data.authors;
  const author = rawAuthor as
    | { id?: string; name?: string; slug?: string; avatar_url?: string | null }
    | null
    | undefined;

  return {
    id: String(data.id),
    title: String(data.title || ""),
    slug: String(data.slug || ""),
    subtitle: data.subtitle ?? null,
    summary: data.summary ?? null,
    content: String(data.content || ""),
    category: String(data.category || "edebiyat"),
    author_id: data.author_id ?? null,
    guest_author_name: (data.guest_author_name as string | null) ?? null,
    guest_author_role: (data.guest_author_role as string | null) ?? null,
    guest_author_bio: (data.guest_author_bio as string | null) ?? null,
    author_name: author?.name ?? ((data.guest_author_name as string | null) || null),
    author_slug: author?.slug ?? null,
    author_avatar_url: author?.avatar_url ?? null,
    cover_image: data.cover_image ?? null,
    reaction_keys: Array.isArray(data.reaction_keys)
      ? (data.reaction_keys as string[])
      : [],
    meta_title: data.meta_title ?? null,
    meta_description: data.meta_description ?? null,
    is_published: Boolean(data.is_published),
    is_featured: Boolean(data.is_featured),
    published_at: data.published_at ?? null,
    created_at: String(data.created_at || ""),
    updated_at: String(data.updated_at || ""),
  };
}

function isMissingGuestColumnError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  return err.code === "42703" && (err.message || "").includes("guest_author_");
}

export async function getAdminGuestAuthorsList(
  existingAuthors?: Array<{ id: string; name: string; slug: string }>
): Promise<AdminGuestAuthorGroup[]> {
  const { data, error } = await supabaseAdmin
    .from("editorial_columns")
    .select(
      "id, title, slug, is_published, published_at, updated_at, author_id, guest_author_name, guest_author_role, guest_author_bio"
    )
    .is("author_id", null)
    .not("guest_author_name", "is", null)
    .order("updated_at", { ascending: false });

  if (error) {
    if (!isMissingRelationError(error) && !isMissingGuestColumnError(error)) {
      console.error("getAdminGuestAuthorsList error:", error.message);
    }
    return [];
  }

  let authorsToMatch = existingAuthors;
  if (!authorsToMatch) {
    const { data: authorRows } = await supabaseAdmin
      .from("authors")
      .select("id, name, slug");
    authorsToMatch = (authorRows || []) as Array<{
      id: string;
      name: string;
      slug: string;
    }>;
  }

  return groupGuestAuthorColumns(
    (data || []) as unknown as GuestAuthorColumnRow[],
    authorsToMatch
  );
}
