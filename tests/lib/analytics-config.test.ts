import { describe, expect, it } from "vitest";
import { isAnalyticsExcludedPath } from "@/lib/analytics/config";

describe("isAnalyticsExcludedPath", () => {
  it("excludes all /yonetim and /embed routes from analytics tracking", () => {
    expect(isAnalyticsExcludedPath("/yonetim")).toBe(true);
    expect(isAnalyticsExcludedPath("/yonetim/kesif")).toBe(true);
    expect(
      isAnalyticsExcludedPath("/yonetim/etkinlikler/ornek-etkinlik/duzenle")
    ).toBe(true);
    expect(isAnalyticsExcludedPath("/embed/mekan/galata-kulesi")).toBe(true);
  });

  it("keeps public content routes tracked normally", () => {
    expect(isAnalyticsExcludedPath("/")).toBe(false);
    expect(isAnalyticsExcludedPath("/haberler")).toBe(false);
    expect(isAnalyticsExcludedPath("/blog")).toBe(false);
    expect(isAnalyticsExcludedPath("/kose")).toBe(false);
    expect(isAnalyticsExcludedPath("/etkinlikler")).toBe(false);
    expect(isAnalyticsExcludedPath("/yonetim-degil")).toBe(false);
    expect(isAnalyticsExcludedPath(null)).toBe(false);
  });
});
