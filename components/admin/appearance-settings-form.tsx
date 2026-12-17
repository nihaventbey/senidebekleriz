"use client";

import { useState, useTransition } from "react";
import { Loader2, Palette, Type, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { updateAppearanceSettings } from "@/lib/actions/site-settings";
import type {
  AppearanceSettings,
  SiteFontFamily,
  SiteFontSize,
  SiteTheme,
} from "@/lib/settings/appearance";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const THEME_OPTIONS: Array<{
  value: SiteTheme;
  label: string;
  description: string;
  swatch: string;
}> = [
  {
    value: "system",
    label: "Sistem (Cihaz Tercihi)",
    description: "Ziyaretçinin cihaz/tarayıcı açık-koyu ayarını otomatik izler.",
    swatch: "bg-gradient-to-br from-white via-zinc-200 to-zinc-900 border-border",
  },
  {
    value: "light",
    label: "Açık",
    description: "Klasik aydınlık dergi ve portal zemini.",
    swatch: "bg-[#fcfcfc] border-zinc-300",
  },
  {
    value: "sepia",
    label: "Sepya (Sıcak Kağıt)",
    description: "Uzun okumalarda göz yormayan edebi kâğıt tonu.",
    swatch: "bg-[#f7f1e3] border-[#c8b28e]",
  },
  {
    value: "dark",
    label: "Koyu",
    description: "Gece okumaları ve modern koyu arayüz deneyimi.",
    swatch: "bg-[#171717] border-zinc-700",
  },
  {
    value: "contrast",
    label: "Yüksek Kontrast",
    description: "WCAG AAA uyumlu maksimum okunabilirlik modu.",
    swatch: "bg-black border-[#ffe14d]",
  },
];

const SIZE_OPTIONS: Array<{ value: SiteFontSize; label: string; sample: string }> = [
  { value: "sm", label: "Küçük (A-)", sample: "15.5px" },
  { value: "md", label: "Normal (A)", sample: "18px" },
  { value: "lg", label: "Büyük (A+)", sample: "20.5px" },
  { value: "xl", label: "Çok Büyük (A++)", sample: "23px" },
];

const FONT_OPTIONS: Array<{
  value: SiteFontFamily;
  label: string;
  description: string;
}> = [
  {
    value: "default",
    label: "Varsayılan (Modern)",
    description: "Arayüz ve içeriklerde modern Plus Jakarta Sans yazı tipi.",
  },
  {
    value: "serif",
    label: "Edebi (Serif)",
    description: "Tüm makale ve haber içeriklerinde edebi tırnaklı yazı tipi.",
  },
  {
    value: "sans",
    label: "Daktilo (Mono)",
    description: "Tüm metinlerde editoryal daktilo (IBM Plex Mono) yazı tipi.",
  },
  {
    value: "dyslexia",
    label: "Disleksi Dostu",
    description: "Geniş harf ve kelime aralığıyla kolay ayrışan karakterler.",
  },
];

export function AppearanceSettingsForm({
  settings,
}: {
  settings: AppearanceSettings;
}) {
  const [pending, startTransition] = useTransition();
  const [defaultTheme, setDefaultTheme] = useState<SiteTheme>(
    settings.defaultTheme
  );
  const [defaultFontSize, setDefaultFontSize] = useState<SiteFontSize>(
    settings.defaultFontSize
  );
  const [defaultFontFamily, setDefaultFontFamily] = useState<SiteFontFamily>(
    settings.defaultFontFamily
  );

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData();
    formData.set("defaultTheme", defaultTheme);
    formData.set("defaultFontSize", defaultFontSize);
    formData.set("defaultFontFamily", defaultFontFamily);

    startTransition(async () => {
      const result = await updateAppearanceSettings(formData);
      if (result.error) {
        toast.error("Kaydedilemedi", result.error);
        return;
      }
      toast.success("Kaydedildi", result.success);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-muted/40 p-3.5 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>
          Bu ayarlar siteyi ilk kez ziyaret eden veya özel erişilebilirlik tercihi seçmemiş kullanıcılar için varsayılan başlangıç görünümünü belirler. Ziyaretçi üst menüden farklı bir tema ya da yazı boyutu seçerse kendi tarayıcı tercihi öncelikli kalır.
        </p>
      </div>

      {/* Default Site Theme */}
      <div className="space-y-3 rounded-xl border border-border/70 bg-card p-5">
        <div className="flex items-center gap-2">
          <Palette className="h-4 w-4 text-primary" />
          <Label className="text-sm font-semibold">Varsayılan Site Teması</Label>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {THEME_OPTIONS.map((option) => {
            const active = defaultTheme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setDefaultTheme(option.value)}
                aria-pressed={active}
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                  active
                    ? "border-primary bg-primary/8 ring-1 ring-primary/30"
                    : "border-border/70 hover:bg-muted/50"
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "mt-0.5 h-5 w-5 shrink-0 rounded-full border-2",
                    option.swatch
                  )}
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-foreground">
                    {option.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {option.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Default Reading Size & Font */}
      <div className="space-y-4 rounded-xl border border-border/70 bg-card p-5">
        <div className="flex items-center gap-2">
          <Type className="h-4 w-4 text-primary" />
          <Label className="text-sm font-semibold">
            Varsayılan Okuma Tipografisi
          </Label>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Varsayılan Metin Boyutu
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SIZE_OPTIONS.map((opt) => {
              const active = defaultFontSize === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDefaultFontSize(opt.value)}
                  aria-pressed={active}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-center transition-colors",
                    active
                      ? "border-primary bg-primary/10 font-semibold text-primary"
                      : "border-border/70 text-foreground hover:bg-muted/50"
                  )}
                >
                  <span className="block text-xs">{opt.label}</span>
                  <span className="block text-[10px] text-muted-foreground">
                    {opt.sample}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Varsayılan Yazı Tipi
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {FONT_OPTIONS.map((opt) => {
              const active = defaultFontFamily === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDefaultFontFamily(opt.value)}
                  aria-pressed={active}
                  className={cn(
                    "rounded-xl border p-3 text-left transition-colors",
                    active
                      ? "border-primary bg-primary/8 ring-1 ring-primary/30"
                      : "border-border/70 hover:bg-muted/50"
                  )}
                >
                  <span className="block text-sm font-semibold text-foreground">
                    {opt.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {opt.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <Button type="submit" disabled={pending} size="lg">
        {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Varsayılan Görünümü Kaydet
      </Button>
    </form>
  );
}
