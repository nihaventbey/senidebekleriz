import {
  DEFAULT_APPEARANCE_SETTINGS,
  normalizeAppearanceSettings,
  VALID_SITE_FONT_FAMILIES,
  VALID_SITE_FONT_SIZES,
  VALID_SITE_LINE_HEIGHTS,
  VALID_SITE_MEASURES,
  VALID_SITE_THEMES,
  type AppearanceSettings,
  type SiteFontFamily,
  type SiteFontSize,
  type SiteLineHeight,
  type SiteMeasure,
  type SiteTheme,
} from "@/lib/settings/appearance";

export const SITE_PREFS_STORAGE_KEY = "sdb_site_prefs_v1";
export const LEGACY_KOSE_PREFS_STORAGE_KEY = "sdb_kose_reader_prefs_v1";

export type ResolvedSiteTheme = "light" | "sepia" | "dark" | "contrast";

export type SitePreferences = {
  theme: SiteTheme;
  fontSize: SiteFontSize;
  lineHeight: SiteLineHeight;
  measure: SiteMeasure;
  fontFamily: SiteFontFamily;
  reducedMotion: boolean;
};

export const SITE_THEME_OPTIONS: Array<{
  key: SiteTheme;
  label: string;
  shortLabel: string;
  swatchClass: string;
}> = [
  {
    key: "system",
    label: "Sistem",
    shortLabel: "Sistem",
    swatchClass: "bg-gradient-to-br from-white via-zinc-200 to-zinc-900 border-border",
  },
  {
    key: "light",
    label: "Açık",
    shortLabel: "Açık",
    swatchClass: "bg-[#fcfcfc] text-[#171717] border-zinc-300",
  },
  {
    key: "sepia",
    label: "Sepya",
    shortLabel: "Sepya",
    swatchClass: "bg-[#f7f1e3] text-[#2b2118] border-[#c8b28e]",
  },
  {
    key: "dark",
    label: "Koyu",
    shortLabel: "Koyu",
    swatchClass: "bg-[#171717] text-[#fafafa] border-zinc-700",
  },
  {
    key: "contrast",
    label: "Yüksek Kontrast",
    shortLabel: "Kontrast",
    swatchClass: "bg-black text-[#ffe14d] border-[#ffe14d]",
  },
];

export const SITE_FONT_SIZE_OPTIONS: Array<{
  key: SiteFontSize;
  label: string;
}> = [
  { key: "sm", label: "A-" },
  { key: "md", label: "A" },
  { key: "lg", label: "A+" },
  { key: "xl", label: "A++" },
];

export const SITE_LINE_HEIGHT_OPTIONS: Array<{
  key: SiteLineHeight;
  label: string;
}> = [
  { key: "snug", label: "Sıkı" },
  { key: "relaxed", label: "Dengeli" },
  { key: "loose", label: "Ferah" },
];

export const SITE_MEASURE_OPTIONS: Array<{
  key: SiteMeasure;
  label: string;
  css: string;
}> = [
  { key: "narrow", label: "Dar", css: "36rem" },
  { key: "normal", label: "Normal", css: "48rem" },
  { key: "wide", label: "Geniş", css: "70rem" },
];

export const SITE_FONT_FAMILY_OPTIONS: Array<{
  key: SiteFontFamily;
  label: string;
}> = [
  { key: "default", label: "Varsayılan (Modern)" },
  { key: "serif", label: "Edebi (Serif)" },
  { key: "sans", label: "Daktilo (Mono)" },
  { key: "dyslexia", label: "Disleksi Dostu" },
];

export function buildDefaultSitePreferences(
  serverDefaults?: Partial<AppearanceSettings>
): SitePreferences {
  const normalized = normalizeAppearanceSettings({
    ...DEFAULT_APPEARANCE_SETTINGS,
    ...serverDefaults,
  });

  return {
    theme: normalized.defaultTheme,
    fontSize: normalized.defaultFontSize,
    lineHeight: "relaxed",
    measure: "normal",
    fontFamily: normalized.defaultFontFamily,
    reducedMotion: false,
  };
}

export function resolveSiteTheme(
  theme: SiteTheme,
  systemPrefersDark: boolean
): ResolvedSiteTheme {
  if (theme === "system") {
    return systemPrefersDark ? "dark" : "light";
  }
  return theme;
}

export function isDarkResolvedTheme(resolved: ResolvedSiteTheme): boolean {
  return resolved === "dark" || resolved === "contrast";
}

function sanitizePartialPreferences(
  raw: Record<string, unknown>,
  defaults: SitePreferences,
  isLegacyKose = false
): SitePreferences {
  let theme = defaults.theme;
  if (typeof raw.theme === "string") {
    if (isLegacyKose) {
      if (raw.theme === "night") theme = "dark";
      else if (raw.theme === "default") theme = "system";
      else if (raw.theme === "sepia" || raw.theme === "contrast") {
        theme = raw.theme;
      }
    } else if (VALID_SITE_THEMES.has(raw.theme as SiteTheme)) {
      theme = raw.theme as SiteTheme;
    }
  }

  const fontSize =
    typeof raw.fontSize === "string" &&
    VALID_SITE_FONT_SIZES.has(raw.fontSize as SiteFontSize)
      ? (raw.fontSize as SiteFontSize)
      : defaults.fontSize;

  const lineHeight =
    typeof raw.lineHeight === "string" &&
    VALID_SITE_LINE_HEIGHTS.has(raw.lineHeight as SiteLineHeight)
      ? (raw.lineHeight as SiteLineHeight)
      : defaults.lineHeight;

  const measure =
    typeof raw.measure === "string" &&
    VALID_SITE_MEASURES.has(raw.measure as SiteMeasure)
      ? (raw.measure as SiteMeasure)
      : defaults.measure;

  let fontFamily = defaults.fontFamily;
  if (typeof raw.fontFamily === "string") {
    if (isLegacyKose && raw.fontFamily === "serif") {
      fontFamily = "serif";
    } else if (VALID_SITE_FONT_FAMILIES.has(raw.fontFamily as SiteFontFamily)) {
      fontFamily = raw.fontFamily as SiteFontFamily;
    }
  }

  const reducedMotion =
    typeof raw.reducedMotion === "boolean"
      ? raw.reducedMotion
      : defaults.reducedMotion;

  return {
    theme,
    fontSize,
    lineHeight,
    measure,
    fontFamily,
    reducedMotion,
  };
}

export function parseAndMigrateStoredPreferences(
  rawNew: string | null,
  rawLegacy: string | null,
  defaults: SitePreferences
): {
  prefs: SitePreferences;
  hasStored: boolean;
  migratedFromLegacy: boolean;
} {
  if (rawNew) {
    try {
      const parsed = JSON.parse(rawNew) as Record<string, unknown>;
      if (parsed && typeof parsed === "object") {
        return {
          prefs: sanitizePartialPreferences(parsed, defaults, false),
          hasStored: true,
          migratedFromLegacy: false,
        };
      }
    } catch {
      // Ignore malformed JSON
    }
  }

  if (rawLegacy) {
    try {
      const parsed = JSON.parse(rawLegacy) as Record<string, unknown>;
      if (parsed && typeof parsed === "object") {
        return {
          prefs: sanitizePartialPreferences(parsed, defaults, true),
          hasStored: true,
          migratedFromLegacy: true,
        };
      }
    } catch {
      // Ignore malformed legacy JSON
    }
  }

  return {
    prefs: defaults,
    hasStored: false,
    migratedFromLegacy: false,
  };
}

export function applySitePreferencesToDocument(
  prefs: SitePreferences,
  systemPrefersDark: boolean
): ResolvedSiteTheme {
  const resolved = resolveSiteTheme(prefs.theme, systemPrefersDark);
  if (typeof document === "undefined") return resolved;

  const root = document.documentElement;
  const dark = isDarkResolvedTheme(resolved);

  root.classList.toggle("dark", dark);
  root.dataset.siteTheme = resolved;
  root.dataset.siteSize = prefs.fontSize;
  root.dataset.siteLh = prefs.lineHeight;
  root.dataset.siteMeasure = prefs.measure;
  root.dataset.siteFont = prefs.fontFamily;
  root.dataset.siteMotion = prefs.reducedMotion ? "reduce" : "normal";
  root.style.colorScheme = dark ? "dark" : "light";

  return resolved;
}

/**
 * Generates an inline synchronous <head> script that applies persisted (or server-default)
 * theme & accessibility attributes before first paint so there is zero FOUC.
 */
export function getSitePreferencesInitScript(
  serverDefaults?: Partial<AppearanceSettings>
): string {
  const defaults = buildDefaultSitePreferences(serverDefaults);
  const safeDefaultsJson = JSON.stringify({
    theme: defaults.theme,
    fontSize: defaults.fontSize,
    lineHeight: defaults.lineHeight,
    measure: defaults.measure,
    fontFamily: defaults.fontFamily,
    reducedMotion: defaults.reducedMotion,
  });

  return `(function(){try{var d=${safeDefaultsJson};var p=Object.assign({},d);var raw=localStorage.getItem("${SITE_PREFS_STORAGE_KEY}");if(raw){var s=JSON.parse(raw);if(s&&typeof s==="object"){if(["system","light","sepia","dark","contrast"].indexOf(s.theme)!==-1)p.theme=s.theme;if(["sm","md","lg","xl"].indexOf(s.fontSize)!==-1)p.fontSize=s.fontSize;if(["snug","relaxed","loose"].indexOf(s.lineHeight)!==-1)p.lineHeight=s.lineHeight;if(["narrow","normal","wide"].indexOf(s.measure)!==-1)p.measure=s.measure;if(["default","serif","sans","dyslexia"].indexOf(s.fontFamily)!==-1)p.fontFamily=s.fontFamily;if(typeof s.reducedMotion==="boolean")p.reducedMotion=s.reducedMotion;}}else{var leg=localStorage.getItem("${LEGACY_KOSE_PREFS_STORAGE_KEY}");if(leg){var l=JSON.parse(leg);if(l&&typeof l==="object"){if(l.theme==="night")p.theme="dark";else if(l.theme==="sepia"||l.theme==="contrast")p.theme=l.theme;else if(l.theme==="default")p.theme="system";if(["sm","md","lg","xl"].indexOf(l.fontSize)!==-1)p.fontSize=l.fontSize;if(["snug","relaxed","loose"].indexOf(l.lineHeight)!==-1)p.lineHeight=l.lineHeight;if(["narrow","normal","wide"].indexOf(l.measure)!==-1)p.measure=l.measure;if(["serif","sans","dyslexia"].indexOf(l.fontFamily)!==-1)p.fontFamily=l.fontFamily;}}}var sysDark=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches;var r=p.theme==="system"?(sysDark?"dark":"light"):p.theme;var dark=r==="dark"||r==="contrast";var el=document.documentElement;el.classList.toggle("dark",dark);el.dataset.siteTheme=r;el.dataset.siteSize=p.fontSize;el.dataset.siteLh=p.lineHeight;el.dataset.siteMeasure=p.measure;el.dataset.siteFont=p.fontFamily;el.dataset.siteMotion=p.reducedMotion?"reduce":"normal";el.style.colorScheme=dark?"dark":"light";}catch(e){}})();`;
}
