import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/admin", () => ({
  supabaseAdmin: {},
}));

import {
  findBestDuplicateInPool,
  normalizeComparableUrl,
  type DuplicateCandidateRow,
} from "@/lib/discovery/duplicate-guard";

const SAMPLE_POOL: DuplicateCandidateRow[] = [
  {
    table: "cultural_news",
    id: "n-1",
    slug: "perge-antik-kentinde-kadin-heykeli",
    title: "Perge Antik Kenti'nde 1800 Yıllık Kadın Heykeli Bulundu",
    sourceUrl: "https://www.ornekhaber.com/kultur/perge-heykeli/?utm_source=rss",
    citySlug: "antalya",
    isPublished: true,
  },
  {
    table: "cultural_events",
    id: "e-1",
    slug: "deep-purple-istanbul-konseri",
    title: "Deep Purple İstanbul Konseri",
    sourceUrl: "https://www.bilet.com/etkinlik/deep-purple",
    citySlug: "istanbul",
    isPublished: true,
  },
];

describe("discovery duplicate guard (0-token pre-AI check)", () => {
  it("normalizes tracking params, www prefix, protocol, and trailing slash", () => {
    expect(
      normalizeComparableUrl(
        "http://www.ornekhaber.com/kultur/perge-heykeli/?utm_source=google&fbclid=abc123#top"
      )
    ).toBe("ornekhaber.com/kultur/perge-heykeli");
    expect(
      normalizeComparableUrl(
        "https://ornekhaber.com/kultur/perge-heykeli/"
      )
    ).toBe("ornekhaber.com/kultur/perge-heykeli");
  });

  it("matches exact normalized URLs with score 1.0", () => {
    const match = findBestDuplicateInPool(
      {
        title: "Tamamen Farklı Başlık",
        sourceUrl: "https://ornekhaber.com/kultur/perge-heykeli",
      },
      SAMPLE_POOL
    );
    expect(match).not.toBeNull();
    expect(match?.matchReason).toBe("exact_url");
    expect(match?.score).toBe(1);
    expect(match?.editUrl).toBe("/yonetim/haberler/perge-antik-kentinde-kadin-heykeli/duzenle");
  });

  it("catches cross-agency Turkish headline duplicates and ignores unrelated items", () => {
    const dup = findBestDuplicateInPool(
      {
        title: "Perge Antik Kenti’nde 1800 yıllık mermer kadın heykeli ortaya çıktı",
        sourceUrl: "https://baskagazete.com/perge",
        citySlug: "antalya",
      },
      SAMPLE_POOL
    );
    expect(dup).not.toBeNull();
    expect(dup?.matchReason).toBe("high_similarity");
    expect(dup?.id).toBe("n-1");

    const unrelated = findBestDuplicateInPool(
      {
        title: "İzmir Resim Heykel Müzesi'nde Çağdaş Fotoğraf Sergisi Açıldı",
        sourceUrl: "https://baskagazete.com/izmir-sergi",
        citySlug: "izmir",
      },
      SAMPLE_POOL
    );
    expect(unrelated).toBeNull();
  });
});
