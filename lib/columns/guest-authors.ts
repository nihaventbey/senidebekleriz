export type GuestAuthorColumnRow = {
  id: string;
  title: string;
  slug: string;
  is_published: boolean;
  published_at: string | null;
  updated_at: string;
  author_id: string | null;
  guest_author_name: string | null;
  guest_author_role?: string | null;
  guest_author_bio?: string | null;
};

export type ExistingAuthorMatchCandidate = {
  id: string;
  name: string;
  slug: string;
};

export type AdminGuestAuthorColumnRef = {
  id: string;
  title: string;
  slug: string;
  is_published: boolean;
  published_at: string | null;
};

export type AdminGuestAuthorGroup = {
  key: string;
  displayName: string;
  sampleRole: string | null;
  sampleBio: string | null;
  totalColumns: number;
  publishedColumns: number;
  latestUpdatedAt: string;
  columns: AdminGuestAuthorColumnRef[];
  matchedExistingAuthor: ExistingAuthorMatchCandidate | null;
};

/**
 * Normalizes a guest or author display name for Turkish-aware case-insensitive
 * matching and grouping (e.g. "  Nalan   ÇALIŞKAN " -> "nalan çalışkan").
 */
export function normalizeGuestAuthorKey(name: string | null | undefined): string {
  if (!name) return "";
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("tr-TR");
}

/**
 * Groups profileless (`author_id IS NULL && guest_author_name IS NOT NULL`) column rows
 * by normalized Turkish author name and detects any existing permanent author match.
 */
export function groupGuestAuthorColumns(
  rows: GuestAuthorColumnRow[],
  existingAuthors: ExistingAuthorMatchCandidate[] = []
): AdminGuestAuthorGroup[] {
  const existingByKey = new Map<string, ExistingAuthorMatchCandidate>();
  for (const author of existingAuthors) {
    const key = normalizeGuestAuthorKey(author.name);
    if (key && !existingByKey.has(key)) {
      existingByKey.set(key, {
        id: author.id,
        name: author.name,
        slug: author.slug,
      });
    }
  }

  const groups = new Map<string, AdminGuestAuthorGroup>();

  for (const row of rows) {
    if (row.author_id) continue;
    const rawName = (row.guest_author_name || "").trim().replace(/\s+/g, " ");
    if (!rawName) continue;

    const key = normalizeGuestAuthorKey(rawName);
    if (!key) continue;

    const role = row.guest_author_role?.trim() || null;
    const bio = row.guest_author_bio?.trim() || null;
    const updatedAt = row.updated_at || row.published_at || "";

    const colRef: AdminGuestAuthorColumnRef = {
      id: row.id,
      title: row.title,
      slug: row.slug,
      is_published: Boolean(row.is_published),
      published_at: row.published_at ?? null,
    };

    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, {
        key,
        displayName: rawName,
        sampleRole: role,
        sampleBio: bio,
        totalColumns: 1,
        publishedColumns: row.is_published ? 1 : 0,
        latestUpdatedAt: updatedAt,
        columns: [colRef],
        matchedExistingAuthor: existingByKey.get(key) ?? null,
      });
    } else {
      existing.totalColumns += 1;
      if (row.is_published) existing.publishedColumns += 1;
      if (!existing.sampleRole && role) existing.sampleRole = role;
      if (!existing.sampleBio && bio) existing.sampleBio = bio;
      if (updatedAt && (!existing.latestUpdatedAt || updatedAt > existing.latestUpdatedAt)) {
        existing.latestUpdatedAt = updatedAt;
      }
      existing.columns.push(colRef);
    }
  }

  return Array.from(groups.values()).sort((a, b) => {
    if (a.latestUpdatedAt !== b.latestUpdatedAt) {
      return b.latestUpdatedAt.localeCompare(a.latestUpdatedAt);
    }
    return a.displayName.localeCompare(b.displayName, "tr-TR");
  });
}
