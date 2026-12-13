import { describe, it, expect } from "vitest";
import {
  buildDefaultSitePreferences,
  getSitePreferencesInitScript,
  parseAndMigrateStoredPreferences,
  resolveSiteTheme,
} from "@/lib/accessibility/site-preferences";
import { normalizeAppearanceSettings } from "@/lib/settings/appearance";

describe("site-preferences & appearance settings", () => {
  it("normalizes appearance settings safely on invalid input", () => {
    expect(normalizeAppearanceSettings(null)).toEqual({
      defaultTheme: "system",
      defaultFontSize: "md",
      defaultFontFamily: "default",
    });

    expect(
      normalizeAppearanceSettings({
        defaultTheme: "sepia",
        defaultFontSize: "lg",
        defaultFontFamily: "dyslexia",
      })
    ).toEqual({
      defaultTheme: "sepia",
      defaultFontSize: "lg",
      defaultFontFamily: "dyslexia",
    });

    expect(
      normalizeAppearanceSettings({
        defaultTheme: "invalid-theme",
        defaultFontSize: "huge",
      })
    ).toEqual({
      defaultTheme: "system",
      defaultFontSize: "md",
      defaultFontFamily: "default",
    });
  });

  it("migrates legacy /kose reader prefs losslessly into unified site prefs", () => {
    const defaults = buildDefaultSitePreferences({
      defaultTheme: "light",
      defaultFontSize: "md",
      defaultFontFamily: "default",
    });

    const migratedNight = parseAndMigrateStoredPreferences(
      null,
      JSON.stringify({
        theme: "night",
        fontSize: "xl",
        lineHeight: "loose",
        measure: "wide",
        fontFamily: "dyslexia",
      }),
      defaults
    );

    expect(migratedNight.hasStored).toBe(true);
    expect(migratedNight.migratedFromLegacy).toBe(true);
    expect(migratedNight.prefs).toEqual({
      theme: "dark",
      fontSize: "xl",
      lineHeight: "loose",
      measure: "wide",
      fontFamily: "dyslexia",
      reducedMotion: false,
    });

    const migratedDefault = parseAndMigrateStoredPreferences(
      null,
      JSON.stringify({ theme: "default", fontFamily: "serif" }),
      defaults
    );
    expect(migratedDefault.prefs.theme).toBe("system");
    expect(migratedDefault.prefs.fontFamily).toBe("serif");
  });

  it("prefers user stored preferences over server defaults", () => {
    const defaults = buildDefaultSitePreferences({
      defaultTheme: "sepia",
      defaultFontSize: "lg",
      defaultFontFamily: "serif",
    });

    const loaded = parseAndMigrateStoredPreferences(
      JSON.stringify({
        theme: "dark",
        fontSize: "sm",
        reducedMotion: true,
      }),
      null,
      defaults
    );

    expect(loaded.hasStored).toBe(true);
    expect(loaded.migratedFromLegacy).toBe(false);
    expect(loaded.prefs.theme).toBe("dark");
    expect(loaded.prefs.fontSize).toBe("sm");
    expect(loaded.prefs.reducedMotion).toBe(true);
    // Unspecified keys inherit server defaults
    expect(loaded.prefs.fontFamily).toBe("serif");
  });

  it("resolves system theme dynamically based on OS dark preference", () => {
    expect(resolveSiteTheme("system", false)).toBe("light");
    expect(resolveSiteTheme("system", true)).toBe("dark");
    expect(resolveSiteTheme("sepia", true)).toBe("sepia");
    expect(resolveSiteTheme("contrast", false)).toBe("contrast");
  });

  it("generates an inline FOUC-prevention script without unsafe interpolation", () => {
    const script = getSitePreferencesInitScript({
      defaultTheme: "sepia",
      defaultFontSize: "lg",
      defaultFontFamily: "serif",
    });
    expect(script).toContain("sdb_site_prefs_v1");
    expect(script).toContain("sdb_kose_reader_prefs_v1");
    expect(script).toContain('"theme":"sepia"');
  });
});
