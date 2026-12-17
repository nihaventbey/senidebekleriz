"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Moon, RotateCcw, SlidersHorizontal, Sun, X } from "lucide-react";
import { useSitePreferences } from "@/components/layout/site-preferences-provider";
import {
  SITE_FONT_FAMILY_OPTIONS,
  SITE_FONT_SIZE_OPTIONS,
  SITE_LINE_HEIGHT_OPTIONS,
  SITE_MEASURE_OPTIONS,
  SITE_THEME_OPTIONS,
} from "@/lib/accessibility/site-preferences";
import { cn } from "@/lib/utils";

export function QuickThemeToggle({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { isDark, mounted, toggleLightDark } = useSitePreferences();

  return (
    <button
      type="button"
      onClick={toggleLightDark}
      aria-label={
        mounted
          ? isDark
            ? "Açık temaya geç"
            : "Koyu temaya geç"
          : "Temayı değiştir"
      }
      title={
        mounted
          ? isDark
            ? "Açık temaya geç"
            : "Koyu temaya geç"
          : "Tema"
      }
      className={cn(
        "relative inline-flex items-center justify-center rounded-lg border border-border/60 bg-background/80 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        compact ? "h-8 w-8" : "h-9 w-9",
        className
      )}
    >
      {!mounted ? (
        <Sun className="h-4 w-4 opacity-70" aria-hidden="true" />
      ) : isDark ? (
        <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}

export function AccessibilityPanel({
  showMeasure = true,
  compact = false,
  title = "Görünüm & Erişilebilirlik",
  subtitle,
  extraFooterAction,
  onClose,
}: {
  showMeasure?: boolean;
  compact?: boolean;
  title?: string;
  subtitle?: ReactNode;
  extraFooterAction?: ReactNode;
  onClose?: () => void;
}) {
  const { prefs, updatePref, resetPrefs, hasCustomPrefs, mounted } =
    useSitePreferences();

  const activeThemeLabel =
    SITE_THEME_OPTIONS.find((t) => t.key === prefs.theme)?.shortLabel ||
    "Sistem";
  const activeSizeLabel =
    SITE_FONT_SIZE_OPTIONS.find((s) => s.key === prefs.fontSize)?.label || "A";
  const activeFontLabel =
    SITE_FONT_FAMILY_OPTIONS.find((f) => f.key === prefs.fontFamily)?.label ||
    "Varsayılan (Modern)";

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2 border-b border-border/70 pb-2.5">
        <div className="min-w-0">
          <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">
            {title}
          </h2>
          {subtitle ? (
            <div className="mt-0.5 text-[11px] text-muted-foreground">
              {subtitle}
            </div>
          ) : (
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
              {mounted
                ? `${activeThemeLabel} · ${activeSizeLabel} · ${activeFontLabel}`
                : "Tema ve okuma konforu ayarları"}
            </p>
          )}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/70 text-foreground transition-colors hover:bg-muted"
            aria-label="Görünüm ve erişilebilirlik panelini kapat"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Theme */}
      <div className="space-y-1.5">
        <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Tema
        </span>
        <div
          className={cn(
            "grid gap-1.5",
            compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-5"
          )}
          role="group"
          aria-label="Site teması"
        >
          {SITE_THEME_OPTIONS.map((opt) => {
            const active = prefs.theme === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  updatePref(
                    "theme",
                    opt.key,
                    `${opt.label} teması etkinleştirildi.`
                  )
                }
                className={cn(
                  "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all active:scale-[0.98]",
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : "border-border/80 bg-background/60 text-foreground hover:bg-muted/80"
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-3 w-3 shrink-0 rounded-full border",
                    opt.swatchClass
                  )}
                />
                <span className="truncate">{opt.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={cn("grid gap-3", compact ? "grid-cols-1" : "sm:grid-cols-2")}>
        {/* Font Size */}
        <div className="space-y-1.5">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Yazı Boyutu
          </span>
          <div
            className="grid grid-cols-4 gap-1.5"
            role="group"
            aria-label="Yazı boyutu"
          >
            {SITE_FONT_SIZE_OPTIONS.map((opt) => {
              const active = prefs.fontSize === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    updatePref(
                      "fontSize",
                      opt.key,
                      `Yazı boyutu ${opt.label} seçildi.`
                    )
                  }
                  className={cn(
                    "min-h-9 cursor-pointer rounded-xl border px-2 py-1 text-xs font-semibold transition-all active:scale-[0.98]",
                    active
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : "border-border/80 bg-background/60 text-foreground hover:bg-muted/80"
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Line Height */}
        <div className="space-y-1.5">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Satır Aralığı
          </span>
          <div
            className="grid grid-cols-3 gap-1.5"
            role="group"
            aria-label="Satır aralığı"
          >
            {SITE_LINE_HEIGHT_OPTIONS.map((opt) => {
              const active = prefs.lineHeight === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    updatePref(
                      "lineHeight",
                      opt.key,
                      `Satır aralığı ${opt.label} ayarlandı.`
                    )
                  }
                  className={cn(
                    "min-h-9 cursor-pointer rounded-xl border px-2 py-1 text-xs font-semibold transition-all active:scale-[0.98]",
                    active
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : "border-border/80 bg-background/60 text-foreground hover:bg-muted/80"
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Font Family */}
        <div className="space-y-1.5">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Yazı Tipi
          </span>
          <div
            className="grid grid-cols-2 gap-1.5"
            role="group"
            aria-label="Yazı tipi"
          >
            {SITE_FONT_FAMILY_OPTIONS.map((opt) => {
              const active = prefs.fontFamily === opt.key;
              const previewStyle =
                opt.key === "serif"
                  ? { fontFamily: 'var(--font-newsreader), Georgia, "Times New Roman", serif' }
                  : opt.key === "sans"
                    ? { fontFamily: "var(--font-jakarta), system-ui, sans-serif" }
                    : opt.key === "dyslexia"
                      ? {
                          fontFamily: "Verdana, var(--font-jakarta), sans-serif",
                          letterSpacing: "0.04em",
                        }
                      : undefined;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    updatePref(
                      "fontFamily",
                      opt.key,
                      `${opt.label} yazı tipi seçildi.`
                    )
                  }
                  style={previewStyle}
                  className={cn(
                    "min-h-9 cursor-pointer rounded-xl border px-2.5 py-1 text-xs font-semibold transition-all active:scale-[0.98]",
                    active
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : "border-border/80 bg-background/60 text-foreground hover:bg-muted/80"
                  )}
                >
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Reading Measure */}
        {showMeasure && (
          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Metin Genişliği
            </span>
            <div
              className="grid grid-cols-3 gap-1.5"
              role="group"
              aria-label="Metin genişliği"
            >
              {SITE_MEASURE_OPTIONS.map((opt) => {
                const active = prefs.measure === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      updatePref(
                        "measure",
                        opt.key,
                        `Metin genişliği ${opt.label} yapıldı.`
                      )
                    }
                    className={cn(
                      "min-h-9 cursor-pointer rounded-xl border px-2 py-1 text-xs font-semibold transition-all active:scale-[0.98]",
                      active
                        ? "border-primary bg-primary text-primary-foreground shadow-xs"
                        : "border-border/80 bg-background/60 text-foreground hover:bg-muted/80"
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Reduced motion + footer actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={prefs.reducedMotion}
            onClick={() =>
              updatePref(
                "reducedMotion",
                !prefs.reducedMotion,
                !prefs.reducedMotion
                  ? "Hareketleri azaltma etkinleştirildi."
                  : "Hareketleri azaltma kapatıldı."
              )
            }
            className={cn(
              "inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors",
              prefs.reducedMotion
                ? "border-primary bg-primary/12 text-primary"
                : "border-border/80 bg-background/60 text-foreground hover:bg-muted/80"
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "inline-block h-2.5 w-2.5 rounded-full border",
                prefs.reducedMotion
                  ? "border-primary bg-primary"
                  : "border-muted-foreground/50 bg-transparent"
              )}
            />
            Hareketleri Azalt
          </button>

          {extraFooterAction}
        </div>

        <button
          type="button"
          onClick={resetPrefs}
          disabled={mounted && !hasCustomPrefs}
          className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-border/80 px-2.5 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted/80 hover:text-foreground disabled:opacity-50"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          Sıfırla
        </button>
      </div>
    </div>
  );
}

export function AccessibilityMenu({
  compact = false,
  showMeasure = true,
  align = "right",
  label,
  className,
}: {
  compact?: boolean;
  showMeasure?: boolean;
  align?: "right" | "left";
  label?: string;
  className?: string;
}) {
  const { hasCustomPrefs, mounted } = useSitePreferences();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (target && containerRef.current?.contains(target)) return;
      setOpen(false);
    }

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Görünüm ve erişilebilirlik ayarları"
        title="Görünüm ve Erişilebilirlik (Tema, Yazı Boyutu, Font)"
        className={cn(
          "relative inline-flex items-center justify-center gap-1.5 rounded-lg border border-border/60 bg-background/80 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
          label
            ? "h-9 px-2.5 text-xs font-medium"
            : compact
              ? "h-8 w-8"
              : "h-9 w-9",
          open && "border-primary/60 bg-muted text-foreground"
        )}
      >
        <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
        {label && <span>{label}</span>}
        {mounted && hasCustomPrefs && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-primary"
          />
        )}
      </button>

      {open && (
        <div
          id={panelId}
          role="region"
          aria-label="Görünüm ve erişilebilirlik ayarları"
          className={cn(
            "absolute top-full z-50 mt-2 w-[min(23rem,calc(100vw-1.5rem))] max-h-[80vh] overflow-y-auto rounded-2xl border border-border/80 bg-popover p-4 text-popover-foreground shadow-xl",
            align === "right" ? "right-0" : "left-0"
          )}
        >
          <AccessibilityPanel
            compact
            showMeasure={showMeasure}
            onClose={() => setOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
