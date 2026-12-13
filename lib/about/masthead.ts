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
 * Groups active authors into masthead sections (`owners`, `editors`, `contributors`)
 * with explicit editorial roles and profile links.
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
