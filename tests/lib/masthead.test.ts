import { describe, it, expect } from "vitest";
import { buildMastheadSections } from "@/lib/about/masthead";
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
});
