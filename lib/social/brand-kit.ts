export type SocialPlatform = "instagram" | "x" | "youtube";

export type SocialFormat =
  | "ig_feed"
  | "ig_carousel"
  | "ig_story"
  | "ig_reel"
  | "x_post"
  | "x_thread"
  | "yt_short"
  | "yt_video";

export type SocialThemeVariant = "light" | "dark_seal" | "sepia";

export type SocialPostStatus =
  | "draft"
  | "ready"
  | "scheduled"
  | "published"
  | "failed";

export type SocialSourceType =
  | "news"
  | "event"
  | "article"
  | "column"
  | "custom";

export type SocialSlide = {
  badge?: string;
  title: string;
  body?: string;
};

export type SocialPostRecord = {
  id: string;
  source_type: SocialSourceType;
  source_id: string | null;
  source_slug: string | null;
  source_title: string;
  platform: SocialPlatform;
  format: SocialFormat;
  theme_variant: SocialThemeVariant;
  status: SocialPostStatus;
  headline: string;
  caption: string;
  hashtags: string[];
  slides_json: SocialSlide[];
  voiceover_script: string | null;
  voiceover_audio_url: string | null;
  cover_image_url: string | null;
  media_urls: string[];
  canva_design_url: string | null;
  scheduled_at: string | null;
  published_at: string | null;
  external_post_id: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
};

export type SocialSourceSummary = {
  id: string;
  sourceType: Exclude<SocialSourceType, "custom">;
  title: string;
  slug: string;
  summary: string | null;
  category: string | null;
  citySlug: string | null;
  coverImage: string | null;
  publishedAt: string | null;
  startsAt?: string | null;
  venueName?: string | null;
  isFree?: boolean | null;
};

export type BrandThemeTokens = {
  id: SocialThemeVariant;
  label: string;
  description: string;
  bg: string;
  bgAlt: string;
  card: string;
  primary: string;
  gold: string;
  border: string;
  text: string;
  muted: string;
  badgeBg: string;
  badgeText: string;
};

export const BRAND_THEMES: Record<SocialThemeVariant, BrandThemeTokens> = {
  light: {
    id: "light",
    label: "Açık Mod",
    description: "Güncel kültür haberleri ve gündüz ajandası",
    bg: "#FCFCFC",
    bgAlt: "#F4F8F7",
    card: "#F9F1E3",
    primary: "#009175",
    gold: "#A57710",
    border: "#E2E8E6",
    text: "#0A0A0A",
    muted: "#636363",
    badgeBg: "#009175",
    badgeText: "#FFFFFF",
  },
  dark_seal: {
    id: "dark_seal",
    label: "Koyu Mühür",
    description: "Konser, gece etkinlikleri, Reels/Shorts kapağı",
    bg: "#060606",
    bgAlt: "#0F172A",
    card: "#1E293B",
    primary: "#15A68A",
    gold: "#FBBF24",
    border: "#334155",
    text: "#FAFAFA",
    muted: "#CBD5E1",
    badgeBg: "#FBBF24",
    badgeText: "#0F172A",
  },
  sepia: {
    id: "sepia",
    label: "Sepya Dergi",
    description: "Tarih, arkeoloji, müze dosyaları ve köşe yazıları",
    bg: "#F7F1E3",
    bgAlt: "#EFE5CF",
    card: "#EFE5CF",
    primary: "#8C3F19",
    gold: "#A57710",
    border: "#D9C7A8",
    text: "#2B2118",
    muted: "#665442",
    badgeBg: "#8C3F19",
    badgeText: "#FFF9EE",
  },
};

export const FORMAT_DIMENSIONS: Record<
  SocialFormat,
  { width: number; height: number; ratio: string; label: string; platform: SocialPlatform }
> = {
  ig_feed: {
    width: 1080,
    height: 1350,
    ratio: "4:5",
    label: "IG Feed (4:5)",
    platform: "instagram",
  },
  ig_carousel: {
    width: 1080,
    height: 1350,
    ratio: "4:5",
    label: "IG Carousel (4:5)",
    platform: "instagram",
  },
  ig_story: {
    width: 1080,
    height: 1920,
    ratio: "9:16",
    label: "IG Story (9:16)",
    platform: "instagram",
  },
  ig_reel: {
    width: 1080,
    height: 1920,
    ratio: "9:16",
    label: "IG Reels (9:16)",
    platform: "instagram",
  },
  x_post: {
    width: 1200,
    height: 675,
    ratio: "16:9",
    label: "X Kart (16:9)",
    platform: "x",
  },
  x_thread: {
    width: 1200,
    height: 675,
    ratio: "16:9",
    label: "X Thread (16:9)",
    platform: "x",
  },
  yt_short: {
    width: 1080,
    height: 1920,
    ratio: "9:16",
    label: "YT Shorts (9:16)",
    platform: "youtube",
  },
  yt_video: {
    width: 1280,
    height: 720,
    ratio: "16:9",
    label: "YT Thumbnail (16:9)",
    platform: "youtube",
  },
};

export const BRAND_FONTS = [
  { name: "Plus Jakarta Sans", role: "Başlık & UI", weight: "700 / 800" },
  { name: "Newsreader", role: "Edebi / Alıntı / Kültür Manşeti", weight: "600 / Italic" },
  { name: "IBM Plex Mono", role: "Tarih, Şehir & Kategori Rozeti", weight: "500 / 600" },
] as const;

export const PLATFORM_LABELS: Record<SocialPlatform, string> = {
  instagram: "Instagram",
  x: "X (Twitter)",
  youtube: "YouTube",
};

export const STATUS_LABELS: Record<SocialPostStatus, string> = {
  draft: "Taslak",
  ready: "Hazır",
  scheduled: "Zamanlandı",
  published: "Yayında",
  failed: "Hatalı",
};

export const SOURCE_TYPE_LABELS: Record<SocialSourceType, string> = {
  news: "Kültür Haberi",
  event: "Etkinlik",
  article: "Rehber & Dosya",
  column: "Köşe Yazısı",
  custom: "Özel İçerik",
};

export const ACCOUNT_HANDLE_CANDIDATES = [
  "@senidebekleriz",
  "@senidebekleriztr",
  "@senidebeklerizcom",
  "@senidebeklerizkultur",
] as const;

export const PLATFORM_LAUNCH_CHECKLIST = [
  {
    platform: "instagram" as const,
    name: "Instagram",
    accountType: "İşletme (Business) veya İçerik Üretici + Facebook Sayfası bağlantısı",
    profileSize: "320×320 (app/icon.svg PNG ihracı)",
    bannerSize: "Öne Çıkanlar: Haberler, Hafta Sonu, Ücretsiz, Sergiler, Tiyatro, Konser, Rehberler",
    bio: "Türkiye'nin güncel kültür, sanat & etkinlik ajandası\nTiyatro • Konser • Sergi • Arkeoloji\n81 ilde hafta sonu rotaları\nGüncel ajanda:",
  },
  {
    platform: "x" as const,
    name: "X (Twitter)",
    accountType: "Standart + X Developer Portal OAuth 1.0a (Read & Write)",
    profileSize: "400×400",
    bannerSize: "1500×500 (Koyu mühür + slogan + URL)",
    bio: "Türkiye'nin kültür & sanat haberleri, arkeolojik keşifler ve 81 ilde güncel konser, tiyatro, sergi takvimi. Ücretsiz etkinlik bülteni & gezi dosyaları.",
  },
  {
    platform: "youtube" as const,
    name: "YouTube",
    accountType: "Marka Kanalı + YouTube Data API v3 (OAuth 2.0)",
    profileSize: "800×800",
    bannerSize: "2560×1440 (Güvenli alan: 1546×423)",
    bio: "60 Saniyede Kültür Haberleri, Bu Hafta Sonu Ne Var? ve Antik Kentler & Müze Rehberi videoları. Canlı etkinlik takvimi: senidebekleriz.com",
  },
] as const;

export function pickRecommendedTheme(
  sourceType: SocialSourceType,
  category?: string | null
): SocialThemeVariant {
  const cat = (category || "").toLowerCase();

  if (
    sourceType === "column" ||
    sourceType === "article" ||
    /(tarih|arkeoloji|miras|muze|müze|restorasyon|antik|edebiyat|deneme|kitap|kültür dosyası)/.test(
      cat
    )
  ) {
    return "sepia";
  }

  if (
    /(konser|muzik|müzik|caz|rock|opera|bale|festival|gece|sahne|sinema|film|senfoni|resital)/.test(
      cat
    )
  ) {
    return "dark_seal";
  }

  return "light";
}

export function buildSourcePublicPath(
  sourceType: SocialSourceType,
  slug?: string | null
): string {
  if (!slug) return "/";
  switch (sourceType) {
    case "news":
      return `/haber/${slug}`;
    case "event":
      return `/etkinlik/${slug}`;
    case "article":
      return `/blog/${slug}`;
    case "column":
      return `/kose/${slug}`;
    default:
      return "/";
  }
}

export function isValidSocialFormat(value: string): value is SocialFormat {
  return value in FORMAT_DIMENSIONS;
}

export function isValidSocialTheme(value: string): value is SocialThemeVariant {
  return value in BRAND_THEMES;
}
