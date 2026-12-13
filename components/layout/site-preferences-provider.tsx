"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  applySitePreferencesToDocument,
  buildDefaultSitePreferences,
  isDarkResolvedTheme,
  LEGACY_KOSE_PREFS_STORAGE_KEY,
  parseAndMigrateStoredPreferences,
  resolveSiteTheme,
  SITE_PREFS_STORAGE_KEY,
  type ResolvedSiteTheme,
  type SitePreferences,
} from "@/lib/accessibility/site-preferences";
import type { AppearanceSettings } from "@/lib/settings/appearance";

type SitePreferencesContextValue = {
  prefs: SitePreferences;
  defaults: SitePreferences;
  resolvedTheme: ResolvedSiteTheme;
  isDark: boolean;
  mounted: boolean;
  hasCustomPrefs: boolean;
  updatePref: <K extends keyof SitePreferences>(
    key: K,
    value: SitePreferences[K],
    announceText?: string
  ) => void;
  toggleLightDark: () => void;
  resetPrefs: () => void;
  announce: (text: string) => void;
};

const SitePreferencesContext =
  createContext<SitePreferencesContextValue | null>(null);

export function SitePreferencesProvider({
  children,
  serverDefaults,
}: {
  children: ReactNode;
  serverDefaults?: Partial<AppearanceSettings>;
}) {
  const defaults = useMemo(
    () => buildDefaultSitePreferences(serverDefaults),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      serverDefaults?.defaultTheme,
      serverDefaults?.defaultFontSize,
      serverDefaults?.defaultFontFamily,
    ]
  );

  const [prefs, setPrefs] = useState<SitePreferences>(defaults);
  const [systemPrefersDark, setSystemPrefersDark] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  // Load persisted prefs (including legacy /kose migration) & listen to OS + storage
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const sysDark = mq ? mq.matches : false;
    setSystemPrefersDark(sysDark);

    let initial = defaults;
    try {
      const rawNew = localStorage.getItem(SITE_PREFS_STORAGE_KEY);
      const rawLegacy = localStorage.getItem(LEGACY_KOSE_PREFS_STORAGE_KEY);
      const loaded = parseAndMigrateStoredPreferences(
        rawNew,
        rawLegacy,
        defaults
      );
      initial = loaded.prefs;
      if (loaded.migratedFromLegacy) {
        localStorage.setItem(
          SITE_PREFS_STORAGE_KEY,
          JSON.stringify(loaded.prefs)
        );
      }
    } catch {
      // Ignore storage access restrictions
    }

    setPrefs(initial);
    applySitePreferencesToDocument(initial, sysDark);
    setMounted(true);

    const onMediaChange = (event: MediaQueryListEvent) => {
      setSystemPrefersDark(event.matches);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== SITE_PREFS_STORAGE_KEY) return;
      const synced = parseAndMigrateStoredPreferences(
        event.newValue,
        null,
        defaults
      );
      setPrefs(synced.prefs);
    };

    mq?.addEventListener("change", onMediaChange);
    window.addEventListener("storage", onStorage);

    return () => {
      mq?.removeEventListener("change", onMediaChange);
      window.removeEventListener("storage", onStorage);
    };
  }, [defaults]);

  // Keep DOM attributes & color-scheme synchronized whenever prefs or OS changes
  useEffect(() => {
    if (!mounted) return;
    applySitePreferencesToDocument(prefs, systemPrefersDark);
  }, [prefs, systemPrefersDark, mounted]);

  const resolvedTheme = resolveSiteTheme(prefs.theme, systemPrefersDark);
  const isDark = isDarkResolvedTheme(resolvedTheme);

  const announce = useCallback((text: string) => {
    setAnnouncement(text);
  }, []);

  const updatePref = useCallback(
    <K extends keyof SitePreferences>(
      key: K,
      value: SitePreferences[K],
      announceText?: string
    ) => {
      setPrefs((prev) => {
        const next = { ...prev, [key]: value };
        try {
          localStorage.setItem(SITE_PREFS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
      if (announceText) {
        setAnnouncement(announceText);
      }
    },
    []
  );

  const toggleLightDark = useCallback(() => {
    const nextTheme = isDark ? "light" : "dark";
    updatePref(
      "theme",
      nextTheme,
      nextTheme === "dark"
        ? "Koyu tema etkinleştirildi."
        : "Açık tema etkinleştirildi."
    );
  }, [isDark, updatePref]);

  const resetPrefs = useCallback(() => {
    setPrefs(defaults);
    try {
      localStorage.removeItem(SITE_PREFS_STORAGE_KEY);
      localStorage.removeItem(LEGACY_KOSE_PREFS_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setAnnouncement("Tema ve erişilebilirlik ayarları varsayılana döndürüldü.");
  }, [defaults]);

  const hasCustomPrefs =
    prefs.theme !== defaults.theme ||
    prefs.fontSize !== defaults.fontSize ||
    prefs.lineHeight !== defaults.lineHeight ||
    prefs.measure !== defaults.measure ||
    prefs.fontFamily !== defaults.fontFamily ||
    prefs.reducedMotion !== defaults.reducedMotion;

  const value = useMemo<SitePreferencesContextValue>(
    () => ({
      prefs,
      defaults,
      resolvedTheme,
      isDark,
      mounted,
      hasCustomPrefs,
      updatePref,
      toggleLightDark,
      resetPrefs,
      announce,
    }),
    [
      prefs,
      defaults,
      resolvedTheme,
      isDark,
      mounted,
      hasCustomPrefs,
      updatePref,
      toggleLightDark,
      resetPrefs,
      announce,
    ]
  );

  return (
    <SitePreferencesContext.Provider value={value}>
      {children}
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
    </SitePreferencesContext.Provider>
  );
}

export function useSitePreferences(): SitePreferencesContextValue {
  const ctx = useContext(SitePreferencesContext);
  if (!ctx) {
    throw new Error(
      "useSitePreferences must be used within SitePreferencesProvider"
    );
  }
  return ctx;
}
