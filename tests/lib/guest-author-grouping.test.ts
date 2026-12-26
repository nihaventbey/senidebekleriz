import { describe, expect, it } from "vitest";
import {
  groupGuestAuthorColumns,
  normalizeGuestAuthorKey,
} from "@/lib/columns/guest-authors";

describe("guest author grouping helpers", () => {
  it("normalizes Turkish casing and extra spaces", () => {
    expect(normalizeGuestAuthorKey("  Nalan   ÇALIŞKAN ")).toBe("nalan çalışkan");
    expect(normalizeGuestAuthorKey("İsmail IŞIK")).toBe("ismail ışık");
    expect(normalizeGuestAuthorKey(null)).toBe("");
  });

  it("groups columns by normalized guest name and matches existing permanent authors", () => {
    const groups = groupGuestAuthorColumns(
      [
        {
          id: "c1",
          title: "Ayna",
          slug: "nalan-caliskan-ayna",
          is_published: true,
          published_at: "2026-12-26T10:00:00Z",
          updated_at: "2026-12-26T10:00:00Z",
          author_id: null,
          guest_author_name: "Nalan Çalışkan",
          guest_author_role: null,
          guest_author_bio: null,
        },
        {
          id: "c2",
          title: "Kış Notları",
          slug: "nalan-caliskan-kis-notlari",
          is_published: false,
          published_at: null,
          updated_at: "2026-12-25T09:00:00Z",
          author_id: null,
          guest_author_name: "nalan   çalışkan",
          guest_author_role: "Öykücü",
          guest_author_bio: "Kısa biyografi.",
        },
        {
          id: "c3",
          title: "Kayıtlı Yazarın Yazısı",
          slug: "resul-yazi",
          is_published: true,
          published_at: "2026-12-20T09:00:00Z",
          updated_at: "2026-12-20T09:00:00Z",
          author_id: "a-resul",
          guest_author_name: "Resul Yılmaz",
        },
        {
          id: "c4",
          title: "Başka Bir Deneme",
          slug: "resul-eslesme",
          is_published: true,
          published_at: "2026-12-24T09:00:00Z",
          updated_at: "2026-12-24T09:00:00Z",
          author_id: null,
          guest_author_name: "RESUL YILMAZ",
        },
      ],
      [{ id: "a-resul", name: "Resul Yılmaz", slug: "resul-yilmaz" }]
    );

    expect(groups).toHaveLength(2);
    expect(groups[0].displayName).toBe("Nalan Çalışkan");
    expect(groups[0].totalColumns).toBe(2);
    expect(groups[0].publishedColumns).toBe(1);
    expect(groups[0].sampleRole).toBe("Öykücü");
    expect(groups[0].sampleBio).toBe("Kısa biyografi.");
    expect(groups[0].matchedExistingAuthor).toBeNull();

    expect(groups[1].displayName).toBe("RESUL YILMAZ");
    expect(groups[1].matchedExistingAuthor).toEqual({
      id: "a-resul",
      name: "Resul Yılmaz",
      slug: "resul-yilmaz",
    });
  });
});
