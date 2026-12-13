import type { PublicAuthor } from "@/lib/data/authors";

export type MastheadGroup = "owner" | "editor" | "contributor";

export type MastheadMember = {
  author: PublicAuthor;
  mastheadRole: string;
  group: MastheadGroup;
  href: string;
};

export type MastheadSections = {
  owners: MastheadMember[];
  editors: MastheadMember[];
  contributors: MastheadMember[];
};

export type PublicMastheadEntry = {
  id: string;
  displayName: string;
  roleTitle: string;
  groupTitle: string | null;
  bio: string | null;
  avatarUrl: string | null;
  href: string | null;
  isExternal: boolean;
  authorSlug: string | null;
  specialty: string | null;
  columnCount: number;
  sortOrder: number;
};

export type MastheadDynamicGroup = {
  title: string | null;
  members: PublicMastheadEntry[];
};

export const MASTHEAD_GROUP_SUGGESTIONS = [
  "Site Sahibi",
  "Yönetim",
  "Haber ve Etkinlik Editörleri",
  "Yazar Kadrosu",
  "Katkıda Bulunanlar",
] as const;

type MastheadRoleDefinition = {
  role: string;
  group: Exclude<MastheadGroup, "contributor">;
  order: number;
};

const MASTHEAD_ROLES: Record<string, MastheadRoleDefinition> = {
  "resul-yilmaz": {
    role: "Site Sahibi",
    group: "owner",
    order: 0,
  },
  "melike-yilmaz": {
    role: "Haber ve Etkinlik Editörü",
    group: "editor",
    order: 1,
  },
  "gokcen-ates": {
    role: "Haber ve Etkinlik Editörü",
    group: "editor",
    order: 2,
  },
};

/**
 * Groups active authors into fallback masthead sections (`owners`, `editors`, `contributors`)
 * when the `masthead_members` table has not been migrated or populated yet.
 */
export function buildMastheadSections(
  authors: PublicAuthor[]
): MastheadSections {
  const ownersWithOrder: Array<{ member: MastheadMember; order: number }> = [];
  const editorsWithOrder: Array<{ member: MastheadMember; order: number }> = [];
  const contributors: MastheadMember[] = [];

  for (const author of authors) {
    const roleDef = MASTHEAD_ROLES[author.slug];
    const href = `/kose/yazar/${author.slug}`;

    if (roleDef) {
      const member: MastheadMember = {
        author,
        mastheadRole: roleDef.role,
        group: roleDef.group,
        href,
      };
      if (roleDef.group === "owner") {
        ownersWithOrder.push({ member, order: roleDef.order });
      } else {
        editorsWithOrder.push({ member, order: roleDef.order });
      }
      continue;
    }

    contributors.push({
      author,
      mastheadRole: author.roleTitle || "Kültür & Sanat Yazarı",
      group: "contributor",
      href,
    });
  }

  ownersWithOrder.sort((a, b) => a.order - b.order);
  editorsWithOrder.sort((a, b) => a.order - b.order);
  contributors.sort((a, b) => {
    const orderDiff = a.author.sortOrder - b.author.sortOrder;
    if (orderDiff !== 0) return orderDiff;
    return a.author.name.localeCompare(b.author.name, "tr");
  });

  return {
    owners: ownersWithOrder.map((entry) => entry.member),
    editors: editorsWithOrder.map((entry) => entry.member),
    contributors,
  };
}

/**
 * Converts fallback author-derived sections into unified `PublicMastheadEntry[]` items.
 */
export function buildFallbackMastheadEntries(
  authors: PublicAuthor[]
): PublicMastheadEntry[] {
  const sections = buildMastheadSections(authors);
  const entries: PublicMastheadEntry[] = [];
  let sortCounter = 0;

  const pushMembers = (members: MastheadMember[], groupTitle: string) => {
    for (const m of members) {
      entries.push({
        id: m.author.id,
        displayName: m.author.name,
        roleTitle: m.mastheadRole,
        groupTitle,
        bio: m.author.bio,
        avatarUrl: m.author.avatarUrl,
        href: m.href,
        isExternal: false,
        authorSlug: m.author.slug,
        specialty: m.author.specialty,
        columnCount: m.author.columnCount,
        sortOrder: sortCounter++,
      });
    }
  };

  pushMembers(sections.owners, "Site Sahibi");
  pushMembers(sections.editors, "Haber ve Etkinlik Editörleri");
  pushMembers(sections.contributors, "Yazar Kadrosu");

  return entries;
}

/**
 * Groups masthead entries by free-text `groupTitle` while preserving `sortOrder`.
 * Entries without a group (`null` or blank) share an untitled group (`title: null`)
 * in order of first appearance.
 */
export function groupMastheadEntries(
  entries: PublicMastheadEntry[]
): MastheadDynamicGroup[] {
  if (entries.length === 0) return [];

  const sorted = [...entries].sort((a, b) => a.sortOrder - b.sortOrder);
  const groups: MastheadDynamicGroup[] = [];
  const keyToIndex = new Map<string, number>();

  for (const entry of sorted) {
    const cleanTitle = entry.groupTitle?.trim() || null;
    const key = cleanTitle ? cleanTitle.toLocaleLowerCase("tr-TR") : "__ungrouped__";
    const existingIndex = keyToIndex.get(key);

    if (existingIndex === undefined) {
      keyToIndex.set(key, groups.length);
      groups.push({ title: cleanTitle, members: [entry] });
    } else {
      const existingGroup = groups[existingIndex];
      if (
        cleanTitle &&
        existingGroup.title &&
        existingGroup.title === existingGroup.title.toLocaleLowerCase("tr-TR") &&
        cleanTitle !== cleanTitle.toLocaleLowerCase("tr-TR")
      ) {
        existingGroup.title = cleanTitle;
      }
      existingGroup.members.push(entry);
    }
  }

  return groups;
}
