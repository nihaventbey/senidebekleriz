export type SiteTheme = "system" | "light" | "sepia" | "dark" | "contrast";
export type SiteFontSize = "sm" | "md" | "lg" | "xl";
export type SiteLineHeight = "snug" | "relaxed" | "loose";
export type SiteMeasure = "narrow" | "normal" | "wide";
export type SiteFontFamily = "default" | "serif" | "sans" | "dyslexia";

export type AppearanceSettings = {
  defaultTheme: SiteTheme;
  defaultFontSize: SiteFontSize;
  defaultFontFamily: SiteFontFamily;
};

export const VALID_SITE_THEMES = new Set<SiteTheme>([
  "system",
  "light",
  "sepia",
  "dark",
  "contrast",
]);

export const VALID_SITE_FONT_SIZES = new Set<SiteFontSize>([
  "sm",
  "md",
  "lg",
  "xl",
]);

export const VALID_SITE_LINE_HEIGHTS = new Set<SiteLineHeight>([
  "snug",
  "relaxed",
  "loose",
]);

export const VALID_SITE_MEASURES = new Set<SiteMeasure>([
  "narrow",
  "normal",
  "wide",
]);

export const VALID_SITE_FONT_FAMILIES = new Set<SiteFontFamily>([
  "default",
  "serif",
  "sans",
  "dyslexia",
]);

export const DEFAULT_APPEARANCE_SETTINGS: AppearanceSettings = {
  defaultTheme: "system",
  defaultFontSize: "md",
  defaultFontFamily: "default",
};

export function normalizeAppearanceSettings(raw: unknown): AppearanceSettings {
  if (!raw || typeof raw !== "object") {
    return DEFAULT_APPEARANCE_SETTINGS;
  }

  const obj = raw as Record<string, unknown>;

  const defaultTheme =
    typeof obj.defaultTheme === "string" &&
    VALID_SITE_THEMES.has(obj.defaultTheme as SiteTheme)
      ? (obj.defaultTheme as SiteTheme)
      : DEFAULT_APPEARANCE_SETTINGS.defaultTheme;

  const defaultFontSize =
    typeof obj.defaultFontSize === "string" &&
    VALID_SITE_FONT_SIZES.has(obj.defaultFontSize as SiteFontSize)
      ? (obj.defaultFontSize as SiteFontSize)
      : DEFAULT_APPEARANCE_SETTINGS.defaultFontSize;

  const defaultFontFamily =
    typeof obj.defaultFontFamily === "string" &&
    VALID_SITE_FONT_FAMILIES.has(obj.defaultFontFamily as SiteFontFamily)
      ? (obj.defaultFontFamily as SiteFontFamily)
      : DEFAULT_APPEARANCE_SETTINGS.defaultFontFamily;

  return {
    defaultTheme,
    defaultFontSize,
    defaultFontFamily,
  };
}
