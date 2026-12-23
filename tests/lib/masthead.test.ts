import { describe, it, expect } from "vitest";
import {
  buildFallbackMastheadEntries,
  buildMastheadSections,
  groupMastheadEntries,
  type PublicMastheadEntry,
} from "@/lib/about/masthead";
import type { PublicAuthor } from "@/lib/data/authors";

function makeAuthor(overrides: Partial<PublicAuthor>): PublicAuthor {
  return {
    id: overrides.id || "id-1",
    name: overrides.name || "Yazar Adı",
    slug: overrides.slug || "yazar-adi",
    roleTitle: overrides.roleTitle || "Kültür & Sanat Yazarı",
    bio: overrides.bio ?? null,
    avatarUrl: overrides.avatarUrl ?? null,
    specialty: overrides.specialty ?? null,
    websiteUrl: overrides.websiteUrl ?? null,
    instagramHandle: overrides.instagramHandle ?? null,
    xHandle: overrides.xHandle ?? null,
    isActive: overrides.isActive ?? true,
    showInDirectory: overrides.showInDirectory ?? true,
    sortOrder: overrides.sortOrder ?? 0,
    columnCount: overrides.columnCount ?? 0,
    updatedAt: overrides.updatedAt || "2026-12-13T00:00:00Z",
  };
}

describe("buildMastheadSections", () => {
  it("places Resul Yılmaz as Site Sahibi and Melike Yılmaz + Gökçen Ateş as Haber ve Etkinlik Editörleri", () => {
    const authors = [
      makeAuthor({
        id: "1",
        name: "Gökçen Ateş",
        slug: "gokcen-ates",
        specialty: "Çağdaş Edebiyat",
        sortOrder: 0,
      }),
      makeAuthor({
        id: "2",
        name: "Melike Yılmaz",
        slug: "melike-yilmaz",
        specialty: "Felsefe, Arkeoloji, Sosyoloji",
        sortOrder: 0,
      }),
      makeAuthor({
        id: "3",
        name: "Resul Yılmaz",
        slug: "resul-yilmaz",
        specialty: "Edebiyat ve Sinema",
        sortOrder: 1,
        columnCount: 2,
      }),
    ];

    const sections = buildMastheadSections(authors);

    expect(sections.owners).toHaveLength(1);
    expect(sections.owners[0].author.slug).toBe("resul-yilmaz");
    expect(sections.owners[0].mastheadRole).toBe("Site Sahibi");
    expect(sections.owners[0].href).toBe("/kose/yazar/resul-yilmaz");

    expect(sections.editors).toHaveLength(2);
    expect(sections.editors.map((m) => m.author.slug)).toEqual([
      "melike-yilmaz",
      "gokcen-ates",
    ]);
    expect(sections.editors[0].mastheadRole).toBe("Haber ve Etkinlik Editörü");
    expect(sections.editors[0].href).toBe("/kose/yazar/melike-yilmaz");
    expect(sections.editors[1].mastheadRole).toBe("Haber ve Etkinlik Editörü");
    expect(sections.editors[1].href).toBe("/kose/yazar/gokcen-ates");

    expect(sections.contributors).toHaveLength(0);
  });

  it("places additional active authors into contributors sorted by sortOrder then Turkish alphabetical order", () => {
    const authors = [
      makeAuthor({
        id: "10",
        name: "Zeynep Kaya",
        slug: "zeynep-kaya",
        roleTitle: "Sinema Yazarı",
        sortOrder: 2,
      }),
      makeAuthor({
        id: "11",
        name: "Çetin Demir",
        slug: "cetin-demir",
        roleTitle: "Tiyatro Eleştirmeni",
        sortOrder: 1,
      }),
      makeAuthor({
        id: "12",
        name: "Ahmet Ak",
        slug: "ahmet-ak",
        roleTitle: "Kültür Muhabiri",
        sortOrder: 1,
      }),
    ];

    const sections = buildMastheadSections(authors);

    expect(sections.owners).toHaveLength(0);
    expect(sections.editors).toHaveLength(0);
    expect(sections.contributors.map((m) => m.author.slug)).toEqual([
      "ahmet-ak",
      "cetin-demir",
      "zeynep-kaya",
    ]);
    expect(sections.contributors[0].mastheadRole).toBe("Kültür Muhabiri");
    expect(sections.contributors[0].href).toBe("/kose/yazar/ahmet-ak");
  });

  it("handles an empty author list gracefully", () => {
    expect(buildMastheadSections([])).toEqual({
      owners: [],
      editors: [],
      contributors: [],
    });
  });

  it("groups free-text masthead entries and preserves ungrouped items without a heading", () => {
    const entries: PublicMastheadEntry[] = [
      {
        id: "m-3",
        displayName: "Gökçen Ateş",
        roleTitle: "Haber ve Etkinlik Editörü",
        groupTitle: "Haber ve Etkinlik Editörleri",
        bio: null,
        avatarUrl: null,
        href: "/kose/yazar/gokcen-ates",
        isExternal: false,
        authorSlug: "gokcen-ates",
        specialty: null,
        columnCount: 1,
        sortOrder: 2,
      },
      {
        id: "m-1",
        displayName: "Resul Yılmaz",
        roleTitle: "Site Sahibi",
        groupTitle: "Site Sahibi",
        bio: null,
        avatarUrl: null,
        href: "/kose/yazar/resul-yilmaz",
        isExternal: false,
        authorSlug: "resul-yilmaz",
        specialty: null,
        columnCount: 2,
        sortOrder: 0,
      },
      {
        id: "m-4",
        displayName: "Deniz Fotoğraf",
        roleTitle: "Görsel Danışman",
        groupTitle: null,
        bio: null,
        avatarUrl: null,
        href: null,
        isExternal: false,
        authorSlug: null,
        specialty: null,
        columnCount: 0,
        sortOrder: 5,
      },
      {
        id: "m-2",
        displayName: "Melike Yılmaz",
        roleTitle: "Haber ve Etkinlik Editörü",
        groupTitle: "haber ve etkinlik editörleri",
        bio: null,
        avatarUrl: null,
        href: "/kose/yazar/melike-yilmaz",
        isExternal: false,
        authorSlug: "melike-yilmaz",
        specialty: null,
        columnCount: 1,
        sortOrder: 1,
      },
    ];

    const groups = groupMastheadEntries(entries);
    expect(groups).toHaveLength(3);
    expect(groups[0].title).toBe("Site Sahibi");
    expect(groups[0].members.map((m) => m.displayName)).toEqual(["Resul Yılmaz"]);

    expect(groups[1].title).toBe("Haber ve Etkinlik Editörleri");
    expect(groups[1].members.map((m) => m.displayName)).toEqual([
      "Melike Yılmaz",
      "Gökçen Ateş",
    ]);

    expect(groups[2].title).toBeNull();
    expect(groups[2].members.map((m) => m.displayName)).toEqual(["Deniz Fotoğraf"]);
  });

  it("converts fallback active authors to unified PublicMastheadEntry list", () => {
    const fallback = buildFallbackMastheadEntries([
      makeAuthor({ id: "a-1", name: "Resul Yılmaz", slug: "resul-yilmaz" }),
    ]);
    expect(fallback).toHaveLength(1);
    expect(fallback[0].groupTitle).toBe("Site Sahibi");
    expect(fallback[0].roleTitle).toBe("Site Sahibi");
    expect(fallback[0].href).toBe("/kose/yazar/resul-yilmaz");
  });
});
