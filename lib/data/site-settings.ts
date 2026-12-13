import { unstable_cache } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  DEFAULT_HERO_SETTINGS,
  normalizeHeroSettings,
  type HeroSettings,
} from "@/lib/settings/hero";
import {
  DEFAULT_BRAND_SETTINGS,
  normalizeBrandSettings,
  type BrandSettings,
} from "@/lib/settings/branding";
import {
  DEFAULT_ARTIST_CARD_SETTINGS,
  normalizeArtistCardSettings,
  type ArtistCardSettings,
} from "@/lib/settings/artist-cards";
import {
  DEFAULT_APPEARANCE_SETTINGS,
  normalizeAppearanceSettings,
  type AppearanceSettings,
} from "@/lib/settings/appearance";

export {
  DEFAULT_HERO_SETTINGS,
  normalizeHeroSettings,
  type HeroEffect,
  type HeroOverlayTone,
  type HeroSettings,
} from "@/lib/settings/hero";

export {
  DEFAULT_BRAND_SETTINGS,
  normalizeBrandSettings,
  type BrandSettings,
} from "@/lib/settings/branding";

export {
  DEFAULT_ARTIST_CARD_SETTINGS,
  normalizeArtistCardSettings,
  type ArtistCardSettings,
} from "@/lib/settings/artist-cards";

export {
  DEFAULT_APPEARANCE_SETTINGS,
  normalizeAppearanceSettings,
  type AppearanceSettings,
} from "@/lib/settings/appearance";

const SETTINGS_BUCKET = "site-settings";
const HERO_SETTINGS_PATH = "settings/hero.json";
const BRAND_SETTINGS_PATH = "settings/branding.json";
const ARTIST_CARD_SETTINGS_PATH = "settings/artist-cards.json";
const APPEARANCE_SETTINGS_PATH = "settings/appearance.json";

async function ensureSettingsBucket(): Promise<void> {
  const { data } = await supabaseAdmin.storage.getBucket(SETTINGS_BUCKET);
  if (data) return;

  await supabaseAdmin.storage.createBucket(SETTINGS_BUCKET, {
    public: false,
    fileSizeLimit: 1024 * 64,
    allowedMimeTypes: ["application/json"],
  });
}

export const getHeroSettings = unstable_cache(
  async (): Promise<HeroSettings> => {
    try {
      const { data, error } = await supabaseAdmin.storage
        .from(SETTINGS_BUCKET)
        .download(HERO_SETTINGS_PATH);

      if (error || !data) return DEFAULT_HERO_SETTINGS;

      const text = await data.text();
      return normalizeHeroSettings(JSON.parse(text));
    } catch {
      return DEFAULT_HERO_SETTINGS;
    }
  },
  ["site-settings-hero"],
  { revalidate: 3600, tags: ["site-settings"] }
);

export async function saveHeroSettings(
  settings: HeroSettings
): Promise<{ error?: string }> {
  const payload = JSON.stringify(normalizeHeroSettings(settings), null, 2);

  await ensureSettingsBucket();

  const { error } = await supabaseAdmin.storage
    .from(SETTINGS_BUCKET)
    .upload(HERO_SETTINGS_PATH, Buffer.from(payload), {
      contentType: "application/json",
      cacheControl: "0",
      upsert: true,
    });

  if (error) return { error: error.message };
  return {};
}

export const getBrandSettings = unstable_cache(
  async (): Promise<BrandSettings> => {
    try {
      const { data, error } = await supabaseAdmin.storage
        .from(SETTINGS_BUCKET)
        .download(BRAND_SETTINGS_PATH);

      if (error || !data) return DEFAULT_BRAND_SETTINGS;

      const text = await data.text();
      return normalizeBrandSettings(JSON.parse(text));
    } catch {
      return DEFAULT_BRAND_SETTINGS;
    }
  },
  ["site-settings-branding"],
  { revalidate: 3600, tags: ["site-settings"] }
);

export async function saveBrandSettings(
  settings: BrandSettings
): Promise<{ error?: string }> {
  const payload = JSON.stringify(normalizeBrandSettings(settings), null, 2);

  await ensureSettingsBucket();

  const { error } = await supabaseAdmin.storage
    .from(SETTINGS_BUCKET)
    .upload(BRAND_SETTINGS_PATH, Buffer.from(payload), {
      contentType: "application/json",
      cacheControl: "0",
      upsert: true,
    });

  if (error) return { error: error.message };
  return {};
}

export const getArtistCardSettings = unstable_cache(
  async (): Promise<ArtistCardSettings> => {
    try {
      const { data, error } = await supabaseAdmin.storage
        .from(SETTINGS_BUCKET)
        .download(ARTIST_CARD_SETTINGS_PATH);

      if (error || !data) return DEFAULT_ARTIST_CARD_SETTINGS;

      const text = await data.text();
      return normalizeArtistCardSettings(JSON.parse(text));
    } catch {
      return DEFAULT_ARTIST_CARD_SETTINGS;
    }
  },
  ["site-settings-artist-cards"],
  { revalidate: 3600, tags: ["site-settings"] }
);

export async function saveArtistCardSettings(
  settings: ArtistCardSettings
): Promise<{ error?: string }> {
  const payload = JSON.stringify(
    normalizeArtistCardSettings(settings),
    null,
    2
  );

  await ensureSettingsBucket();

  const { error } = await supabaseAdmin.storage
    .from(SETTINGS_BUCKET)
    .upload(ARTIST_CARD_SETTINGS_PATH, Buffer.from(payload), {
      contentType: "application/json",
      cacheControl: "0",
      upsert: true,
    });

  if (error) return { error: error.message };
  return {};
}

export const getAppearanceSettings = unstable_cache(
  async (): Promise<AppearanceSettings> => {
    try {
      const { data, error } = await supabaseAdmin.storage
        .from(SETTINGS_BUCKET)
        .download(APPEARANCE_SETTINGS_PATH);

      if (error || !data) return DEFAULT_APPEARANCE_SETTINGS;

      const text = await data.text();
      return normalizeAppearanceSettings(JSON.parse(text));
    } catch {
      return DEFAULT_APPEARANCE_SETTINGS;
    }
  },
  ["site-settings-appearance"],
  { revalidate: 3600, tags: ["site-settings"] }
);

export async function saveAppearanceSettings(
  settings: AppearanceSettings
): Promise<{ error?: string }> {
  const payload = JSON.stringify(normalizeAppearanceSettings(settings), null, 2);

  await ensureSettingsBucket();

  const { error } = await supabaseAdmin.storage
    .from(SETTINGS_BUCKET)
    .upload(APPEARANCE_SETTINGS_PATH, Buffer.from(payload), {
      contentType: "application/json",
      cacheControl: "0",
      upsert: true,
    });

  if (error) return { error: error.message };
  return {};
}
