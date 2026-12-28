import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import {
  BRAND_THEMES,
  FORMAT_DIMENSIONS,
  pickRecommendedTheme,
  buildSourcePublicPath,
} from "@/lib/social/brand-kit";
import { generateSocialPackFallback } from "@/lib/social/generate-social-pack";
import { getPublishingCapabilities } from "@/lib/social/publishers";

describe("social-studio brand kit", () => {
  it("picks sepia for archaeology/history/columns, dark_seal for concerts, light for general news", () => {
    expect(pickRecommendedTheme("news", "arkeoloji")).toBe("sepia");
    expect(pickRecommendedTheme("column", "deneme")).toBe("sepia");
    expect(pickRecommendedTheme("article", "genel")).toBe("sepia");
    expect(pickRecommendedTheme("event", "konser")).toBe("dark_seal");
    expect(pickRecommendedTheme("news", "muzik")).toBe("dark_seal");
    expect(pickRecommendedTheme("news", "gundem")).toBe("light");
  });

  it("defines complete HEX tokens for all 3 brand themes", () => {
    for (const key of ["light", "dark_seal", "sepia"] as const) {
      const theme = BRAND_THEMES[key];
      expect(theme.bg).toMatch(/^#[0-9A-F]{6}$/i);
      expect(theme.primary).toMatch(/^#[0-9A-F]{6}$/i);
      expect(theme.gold).toMatch(/^#[0-9A-F]{6}$/i);
      expect(theme.text).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });

  it("defines valid positive dimensions for Instagram, X and YouTube formats", () => {
    expect(FORMAT_DIMENSIONS.ig_carousel.width).toBe(1080);
    expect(FORMAT_DIMENSIONS.ig_carousel.height).toBe(1350);
    expect(FORMAT_DIMENSIONS.ig_story.width).toBe(1080);
    expect(FORMAT_DIMENSIONS.ig_story.height).toBe(1920);
    expect(FORMAT_DIMENSIONS.x_post.width).toBe(1200);
    expect(FORMAT_DIMENSIONS.x_post.height).toBe(675);
    expect(FORMAT_DIMENSIONS.yt_short.width).toBe(1080);
    expect(FORMAT_DIMENSIONS.yt_short.height).toBe(1920);
    expect(FORMAT_DIMENSIONS.yt_video.width).toBe(1280);
    expect(FORMAT_DIMENSIONS.yt_video.height).toBe(720);
  });

  it("builds accurate public paths per source type", () => {
    expect(buildSourcePublicPath("news", "test-haber")).toBe("/haber/test-haber");
    expect(buildSourcePublicPath("event", "test-konser")).toBe("/etkinlik/test-konser");
    expect(buildSourcePublicPath("article", "troya")).toBe("/blog/troya");
    expect(buildSourcePublicPath("column", "deneme-1")).toBe("/kose/deneme-1");
  });
});

describe("generateSocialPackFallback", () => {
  it("produces 5 IG carousel slides, tweets <= 280 chars, and a non-empty Turkish voiceover script", () => {
    const pack = generateSocialPackFallback({
      sourceType: "news",
      title: "Efes Antik Kenti'nde yeni mozaik salonu ziyarete açıldı",
      summary:
        "İzmir'deki Efes Antik Kenti kazılarında ortaya çıkarılan Roma dönemi mozaik salonu restorasyon çalışmalarının ardından ziyaretçilere açıldı. Müze Kart sahipleri alanı ücretsiz gezebiliyor.",
      category: "arkeoloji",
      cityName: "İzmir",
      url: "https://www.senidebekleriz.com/haber/efes-mozaik-salonu",
      dateLabel: "26 Aralık 2026",
      isFree: true,
    });

    expect(pack.recommendedTheme).toBe("sepia");
    expect(pack.usedAi).toBe(false);
    expect(pack.instagram.carouselSlides).toHaveLength(5);
    expect(pack.x.singleTweet.length).toBeLessThanOrEqual(280);
    for (const tweet of pack.x.threadTweets) {
      expect(tweet.length).toBeLessThanOrEqual(280);
    }
    expect(pack.youtube.voiceoverScript.length).toBeGreaterThan(40);
    expect(pack.youtube.shortsTitle.length).toBeLessThanOrEqual(100);
    expect(pack.instagram.hashtags).toContain("#SeniDeBekleriz");
  });
});

describe("getPublishingCapabilities", () => {
  it("reports false when no publisher env vars are configured", () => {
    const prevPostiz = process.env.POSTIZ_API_KEY;
    const prevMeta = process.env.META_PAGE_ACCESS_TOKEN;
    delete process.env.POSTIZ_API_KEY;
    delete process.env.META_PAGE_ACCESS_TOKEN;

    const caps = getPublishingCapabilities();
    expect(caps.postizConfigured).toBe(false);
    expect(caps.metaInstagramConfigured).toBe(false);
    expect(caps.anyConfigured).toBe(false);

    if (prevPostiz !== undefined) process.env.POSTIZ_API_KEY = prevPostiz;
    if (prevMeta !== undefined) process.env.META_PAGE_ACCESS_TOKEN = prevMeta;
  });
});
