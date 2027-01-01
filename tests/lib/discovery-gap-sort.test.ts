import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/admin", () => ({
  supabaseAdmin: {},
}));

import { sortDiscoveryRowsByGapPriority } from "@/lib/data/admin-discovery";
import type { DiscoveryCategory, DiscoveryContentType } from "@/lib/discovery/types";

type SortableRow = {
  id: string;
  content_type: DiscoveryContentType;
  category?: DiscoveryCategory | null;
  published_at_source?: string | null;
  discovered_at: string;
};

describe("sortDiscoveryRowsByGapPriority", () => {
  it("ranks 0-published categories ahead of categories with more published items even when older", () => {
    const gapCountMap = new Map<string, number>([
      ["news:sinema", 0],
      ["news:tiyatro", 1],
      ["news:arkeoloji", 2],
    ]);

    const rows: SortableRow[] = [
      {
        id: "arch-newest",
        content_type: "news",
        category: "arkeoloji",
        published_at_source: "2026-12-20T10:00:00Z",
        discovered_at: "2026-12-20T11:00:00Z",
      },
      {
        id: "theatre-mid",
        content_type: "news",
        category: "tiyatro",
        published_at_source: "2026-12-18T10:00:00Z",
        discovered_at: "2026-12-18T11:00:00Z",
      },
      {
        id: "cinema-oldest",
        content_type: "news",
        category: "sinema",
        published_at_source: "2026-12-10T10:00:00Z",
        discovered_at: "2026-12-10T11:00:00Z",
      },
    ];

    const sorted = sortDiscoveryRowsByGapPriority(rows, gapCountMap);
    expect(sorted.map((r) => r.id)).toEqual([
      "cinema-oldest",
      "theatre-mid",
      "arch-newest",
    ]);
  });

  it("sorts strictly newest-first within the same category using published_at_source with discovered_at fallback", () => {
    const gapCountMap = new Map<string, number>([["news:edebiyat", 0]]);

    const rows: SortableRow[] = [
      {
        id: "older-pub",
        content_type: "news",
        category: "edebiyat",
        published_at_source: "2026-12-12T08:00:00Z",
        discovered_at: "2026-12-22T09:00:00Z",
      },
      {
        id: "fallback-disc-newest",
        content_type: "news",
        category: "edebiyat",
        published_at_source: null,
        discovered_at: "2026-12-21T12:00:00Z",
      },
      {
        id: "invalid-pub-fallback",
        content_type: "news",
        category: "edebiyat",
        published_at_source: "not-a-date",
        discovered_at: "2026-12-19T12:00:00Z",
      },
      {
        id: "newer-pub",
        content_type: "news",
        category: "edebiyat",
        published_at_source: "2026-12-20T15:00:00Z",
        discovered_at: "2026-12-20T16:00:00Z",
      },
    ];

    const sorted = sortDiscoveryRowsByGapPriority(rows, gapCountMap);
    expect(sorted.map((r) => r.id)).toEqual([
      "fallback-disc-newest",
      "newer-pub",
      "invalid-pub-fallback",
      "older-pub",
    ]);
  });

  it("sorts strictly newest-first when different categories share the same gap count", () => {
    const gapCountMap = new Map<string, number>([
      ["news:sinema", 1],
      ["news:muzik", 1],
    ]);

    const rows: SortableRow[] = [
      {
        id: "sinema-older",
        content_type: "news",
        category: "sinema",
        published_at_source: "2026-12-15T10:00:00Z",
        discovered_at: "2026-12-15T11:00:00Z",
      },
      {
        id: "muzik-newer",
        content_type: "news",
        category: "muzik",
        published_at_source: "2026-12-19T10:00:00Z",
        discovered_at: "2026-12-19T11:00:00Z",
      },
    ];

    const sorted = sortDiscoveryRowsByGapPriority(rows, gapCountMap);
    expect(sorted.map((r) => r.id)).toEqual(["muzik-newer", "sinema-older"]);
  });

  it("places uncategorized, genel, kultur_sanat, and untracked keys after tracked categories", () => {
    const gapCountMap = new Map<string, number>([
      ["news:arkeoloji", 5],
      ["news:genel", 0],
      ["news:kultur_sanat", 0],
      ["event:konser", 2],
    ]);

    const rows: SortableRow[] = [
      {
        id: "genel-newest",
        content_type: "news",
        category: "genel",
        published_at_source: "2026-12-25T10:00:00Z",
        discovered_at: "2026-12-25T11:00:00Z",
      },
      {
        id: "kultur-sanat-mid",
        content_type: "news",
        category: "kultur_sanat",
        published_at_source: "2026-12-24T10:00:00Z",
        discovered_at: "2026-12-24T11:00:00Z",
      },
      {
        id: "null-cat",
        content_type: "news",
        category: null,
        published_at_source: "2026-12-23T10:00:00Z",
        discovered_at: "2026-12-23T11:00:00Z",
      },
      {
        id: "unknown-key",
        content_type: "event",
        category: "diger",
        published_at_source: "2026-12-22T10:00:00Z",
        discovered_at: "2026-12-22T11:00:00Z",
      },
      {
        id: "tracked-high-count",
        content_type: "news",
        category: "arkeoloji",
        published_at_source: "2026-12-01T10:00:00Z",
        discovered_at: "2026-12-01T11:00:00Z",
      },
      {
        id: "tracked-event-low",
        content_type: "event",
        category: "konser",
        published_at_source: "2026-12-02T10:00:00Z",
        discovered_at: "2026-12-02T11:00:00Z",
      },
    ];

    const sorted = sortDiscoveryRowsByGapPriority(rows, gapCountMap);
    expect(sorted.map((r) => r.id)).toEqual([
      "tracked-event-low",
      "tracked-high-count",
      "genel-newest",
      "kultur-sanat-mid",
      "null-cat",
      "unknown-key",
    ]);
  });

  it("does not mutate the input array", () => {
    const gapCountMap = new Map<string, number>([
      ["news:sinema", 0],
      ["news:arkeoloji", 3],
    ]);
    const rows: SortableRow[] = [
      {
        id: "b",
        content_type: "news",
        category: "arkeoloji",
        published_at_source: "2026-12-20T10:00:00Z",
        discovered_at: "2026-12-20T11:00:00Z",
      },
      {
        id: "a",
        content_type: "news",
        category: "sinema",
        published_at_source: "2026-12-10T10:00:00Z",
        discovered_at: "2026-12-10T11:00:00Z",
      },
    ];
    const sorted = sortDiscoveryRowsByGapPriority(rows, gapCountMap);
    expect(rows.map((r) => r.id)).toEqual(["b", "a"]);
    expect(sorted.map((r) => r.id)).toEqual(["a", "b"]);
  });
});
