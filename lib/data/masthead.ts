import { supabaseAdmin } from "@/lib/supabase/admin";
import { sanitizeAuthorWebsite } from "@/lib/columns/categories";
import {
  buildFallbackMastheadEntries,
  type PublicMastheadEntry,
} from "@/lib/about/masthead";
import { getActiveAuthors, type PublicAuthor } from "@/lib/data/authors";

export type AdminMastheadItem = {
  id: string;
  author_id: string | null;
  author_name: string | null;
  author_slug: string | null;
  display_name: string;
  role_title: string;
  group_title: string | null;
  bio: string | null;
  avatar_url: string | null;
  external_url: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

type MastheadDbRow = {
  id: string;
  author_id: string | null;
  display_name: string;
  role_title: string;
  group_title: string | null;
  bio: string | null;
  avatar_url: string | null;
  external_url: string | null;
  sort_order: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

function isMissingMastheadTableError(
  err: { code?: string; message?: string } | null
): boolean {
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

/**
 * Fetches active masthead entries from `masthead_members` joined with active authors.
 * Falls back cleanly to active `authors` if the table is not migrated or empty.
 */
export async function getPublicMastheadEntries(): Promise<PublicMastheadEntry[]> {
  const [{ data, error }, activeAuthors] = await Promise.all([
    supabaseAdmin
      .from("masthead_members")
      .select(
        "id, author_id, display_name, role_title, group_title, bio, avatar_url, external_url, sort_order, is_active, created_at, updated_at"
      )
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    getActiveAuthors(),
  ]);

  if (error) {
    if (!isMissingMastheadTableError(error)) {
      console.error("getPublicMastheadEntries error:", error.message);
    }
    return buildFallbackMastheadEntries(activeAuthors);
  }

  const rows = (data || []) as MastheadDbRow[];
  if (rows.length === 0) {
    return buildFallbackMastheadEntries(activeAuthors);
  }

  const authorMap = new Map<string, PublicAuthor>(
    activeAuthors.map((a) => [a.id, a])
  );

  return rows.map((row) => {
    const linkedAuthor = row.author_id ? authorMap.get(row.author_id) : undefined;
    const safeExternal = !linkedAuthor
      ? sanitizeAuthorWebsite(row.external_url)
      : null;

    return {
      id: row.id,
      displayName: row.display_name,
      roleTitle: row.role_title,
      groupTitle: row.group_title?.trim() || null,
      bio: row.bio || linkedAuthor?.bio || null,
      avatarUrl: row.avatar_url || linkedAuthor?.avatarUrl || null,
      href: linkedAuthor ? `/kose/yazar/${linkedAuthor.slug}` : safeExternal,
      isExternal: !linkedAuthor && Boolean(safeExternal),
      authorSlug: linkedAuthor?.slug || null,
      specialty: linkedAuthor?.specialty || null,
      columnCount: linkedAuthor?.columnCount ?? 0,
      sortOrder: row.sort_order ?? 0,
    };
  });
}

export async function getAdminMastheadList(): Promise<{
  members: AdminMastheadItem[];
  missingTable: boolean;
}> {
  const { data, error } = await supabaseAdmin
    .from("masthead_members")
    .select(
      "id, author_id, display_name, role_title, group_title, bio, avatar_url, external_url, sort_order, is_active, created_at, updated_at"
    )
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    if (isMissingMastheadTableError(error)) {
      return { members: [], missingTable: true };
    }
    console.error("getAdminMastheadList error:", error.message);
    return { members: [], missingTable: false };
  }

  const rows = (data || []) as MastheadDbRow[];
  const authorIds = Array.from(
    new Set(rows.map((r) => r.author_id).filter((id): id is string => Boolean(id)))
  );

  const authorMap = new Map<string, { name: string; slug: string }>();
  if (authorIds.length > 0) {
    const { data: authorRows } = await supabaseAdmin
      .from("authors")
      .select("id, name, slug")
      .in("id", authorIds);
    for (const a of (authorRows || []) as Array<{
      id: string;
      name: string;
      slug: string;
    }>) {
      authorMap.set(a.id, { name: a.name, slug: a.slug });
    }
  }

  return {
    missingTable: false,
    members: rows.map((row) => {
      const linked = row.author_id ? authorMap.get(row.author_id) : undefined;
      return {
        id: row.id,
        author_id: row.author_id,
        author_name: linked?.name || null,
        author_slug: linked?.slug || null,
        display_name: row.display_name,
        role_title: row.role_title,
        group_title: row.group_title,
        bio: row.bio,
        avatar_url: row.avatar_url,
        external_url: row.external_url,
        sort_order: row.sort_order ?? 0,
        is_active: row.is_active,
        created_at: row.created_at,
        updated_at: row.updated_at,
      };
    }),
  };
}

export async function getAdminMastheadById(
  id: string
): Promise<AdminMastheadItem | null> {
  const { data, error } = await supabaseAdmin
    .from("masthead_members")
    .select(
      "id, author_id, display_name, role_title, group_title, bio, avatar_url, external_url, sort_order, is_active, created_at, updated_at"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  const row = data as MastheadDbRow;

  let authorInfo: { name: string; slug: string } | undefined;
  if (row.author_id) {
    const { data: authorRow } = await supabaseAdmin
      .from("authors")
      .select("name, slug")
      .eq("id", row.author_id)
      .maybeSingle();
    if (authorRow) {
      authorInfo = { name: authorRow.name, slug: authorRow.slug };
    }
  }

  return {
    id: row.id,
    author_id: row.author_id,
    author_name: authorInfo?.name || null,
    author_slug: authorInfo?.slug || null,
    display_name: row.display_name,
    role_title: row.role_title,
    group_title: row.group_title,
    bio: row.bio,
    avatar_url: row.avatar_url,
    external_url: row.external_url,
    sort_order: row.sort_order ?? 0,
    is_active: row.is_active,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}
