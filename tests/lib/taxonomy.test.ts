import { describe, expect, it } from "vitest";
import {
  NEWS_CATEGORIES,
  getNewsCategoryMeta,
  isValidNewsCategory,
} from "@/lib/taxonomy/news-categories";
import {
  EVENT_TYPES,
  CANONICAL_EVENT_HUB_SLUGS,
  getEventTypeMeta,
  isValidEventType,
} from "@/lib/taxonomy/event-types";
import { getCategoryOptionsForType } from "@/lib/discovery/categories";

describe("unified cultural taxonomy", () => {
  it("keeps 1:1 parity between public news categories and discovery news options", () => {
    const publicValues = NEWS_CATEGORIES.map((c) => c.value);
    const discoveryValues = getCategoryOptionsForType("news").map((c) => c.value);
    expect(discoveryValues).toEqual(publicValues);
    expect(publicValues).toContain("tiyatro");
    expect(publicValues).toContain("muzik");
    expect(isValidNewsCategory("tiyatro")).toBe(true);
    expect(isValidNewsCategory("muzik")).toBe(true);
    expect(getNewsCategoryMeta("tiyatro")?.label).toBe("Tiyatro & Sahne Sanatları");
  });

  it("keeps 1:1 parity between public event types and discovery event options", () => {
    const publicValues = EVENT_TYPES.map((t) => t.value);
    const discoveryValues = getCategoryOptionsForType("event").map((c) => c.value);
    expect(discoveryValues).toEqual(publicValues);
    expect(publicValues).toContain("sinema");
    expect(publicValues).toContain("atolye");
    expect(CANONICAL_EVENT_HUB_SLUGS).toContain("sinema");
    expect(CANONICAL_EVENT_HUB_SLUGS).toContain("atolye");
    expect(isValidEventType("sinema")).toBe(true);
    expect(isValidEventType("atolye")).toBe(true);
    expect(getEventTypeMeta("atolye")?.label).toContain("Atölye");
  });

  it("returns no artificial categories for articles (city guide & blog)", () => {
    expect(getCategoryOptionsForType("article")).toEqual([]);
  });
});
