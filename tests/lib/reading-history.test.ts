import { describe, expect, it } from "vitest";
import {
  getContinueReadingCandidate,
  rankPersonalizedNews,
  upsertReadingHistoryList,
  type ReadingHistoryItem,
} from "@/lib/hooks/use-reading-history";

function makeItem(overrides: Partial<ReadingHistoryItem> = {}): ReadingHistoryItem {
  return {
    id: overrides.id || "id-1",
    slug: overrides.slug || "haber-1",
    path: overrides.path || `/haber/${overrides.slug || "haber-1"}`,
    title: overrides.title || "Örnek Haber",
    type: overrides.type || "news",
    category: overrides.category ?? "sinema",
    categoryLabel: overrides.categoryLabel ?? "Sinema",
    citySlug: overrides.citySlug ?? "istanbul",
    cityName: overrides.cityName ?? "İstanbul",
    coverImage: overrides.coverImage ?? null,
    progress: overrides.progress ?? 0,
    readingMinutes: overrides.readingMinutes ?? 3,
    updatedAt: overrides.updatedAt ?? 1000,
  };
}

describe("reading history pure helpers", () => {
  it("merges duplicate paths keeping max progress and caps list at 20 items", () => {
    const initial = [makeItem({ slug: "a", progress: 45, updatedAt: 10 })];
    const updated = upsertReadingHistoryList(
      initial,
      makeItem({ slug: "a", progress: 20, updatedAt: 20 })
    );
    expect(updated).toHaveLength(1);
    expect(updated[0].progress).toBe(45);
    expect(updated[0].updatedAt).toBe(20);

    let big: ReadingHistoryItem[] = [];
    for (let i = 0; i < 25; i += 1) {
      big = upsertReadingHistoryList(
        big,
        makeItem({ slug: `s-${i}`, updatedAt: i })
      );
    }
    expect(big).toHaveLength(20);
    expect(big[0].slug).toBe("s-24");
  });

  it("picks the most recent unfinished item (15%-82%) and respects dismissed paths", () => {
    const list = [
      makeItem({ slug: "done", progress: 95, updatedAt: 300 }),
      makeItem({ slug: "mid", progress: 42, updatedAt: 200 }),
      makeItem({ slug: "early", progress: 8, updatedAt: 150 }),
      makeItem({ slug: "older-mid", progress: 55, updatedAt: 100 }),
    ];

    expect(getContinueReadingCandidate(list)?.slug).toBe("mid");
    expect(
      getContinueReadingCandidate(list, new Set(["/haber/mid"]))?.slug
    ).toBe("older-mid");
    expect(
      getContinueReadingCandidate(list, new Set(["/haber/mid", "/haber/older-mid"]))
    ).toBeNull();
  });

  it("ranks personalized news by matching recent category/city and excludes finished items", () => {
    const history = [
      makeItem({ slug: "seen-done", category: "sinema", citySlug: "istanbul", progress: 90, updatedAt: 200 }),
      makeItem({ slug: "seen-mid", category: "sinema", citySlug: "ankara", progress: 50, updatedAt: 100 }),
    ];
    const pool = [
      { slug: "seen-done", category: "sinema", citySlug: "istanbul", cityName: "İstanbul" },
      { slug: "other-city-cat", category: "arkeoloji", citySlug: "mugla", cityName: "Muğla" },
      { slug: "match-both", category: "sinema", citySlug: "istanbul", cityName: "İstanbul" },
      { slug: "match-cat", category: "sinema", citySlug: "izmir", cityName: "İzmir" },
    ];

    const res = rankPersonalizedNews(pool, history, 3);
    expect(res.items.map((i) => i.slug)).toEqual(["match-both", "match-cat"]);
    expect(res.topLabels).toContain("Sinema");
  });
});
