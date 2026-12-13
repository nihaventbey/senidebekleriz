"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Heart } from "lucide-react";
import { useState, useEffect } from "react";
import { Logo } from "@/components/layout/logo";
import { SearchBar } from "@/components/layout/search-bar";
import { useSearch } from "@/components/layout/search-provider";
import {
  AccessibilityMenu,
  QuickThemeToggle,
} from "@/components/layout/accessibility-menu";
import { useBookmarks } from "@/lib/hooks/use-bookmarks";
import { cn } from "@/lib/utils";
import type { BrandSettings } from "@/lib/settings/branding";

const navItems = [
  { href: "/haberler", label: "Haberler" },
  { href: "/etkinlikler", label: "Etkinlik Takvimi" },
  { href: "/etkinlikler?zaman=haftasonu", label: "Bu Hafta Sonu" },
  { href: "/kose", label: "Köşe" },
  { href: "/blog", label: "Gezi & Rehber" },
  { href: "/sehirler", label: "81 Şehir" },
];

type HeaderProps = {
  brand?: BrandSettings;
};

export function Header({ brand }: HeaderProps) {
  const pathname = usePathname();
  const { isOpen: searchOpen } = useSearch();
  const { bookmarks, isLoaded } = useBookmarks();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileMenuOpen(false);
    }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  // Passive rAF-throttled scroll listener with hysteresis so header gently shrinks without flicker
  useEffect(() => {
    let rafId: number | null = null;

    function syncScroll() {
      rafId = null;
      const y = window.scrollY;
      setScrolled((prev) => {
        if (!prev && y > 56) return true;
        if (prev && y < 24) return false;
        return prev;
      });
    }

    function onScroll() {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(syncScroll);
    }

    syncScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  if (pathname?.startsWith("/embed") || pathname?.startsWith("/yonetim")) {
    return null;
  }

  const bookmarkCount = isLoaded ? bookmarks.length : 0;
  const isReadingPage = /^\/(kose|blog|haber|etkinlik)\/[^/]+/.test(
    pathname || ""
  );
  const compact = scrolled && !mobileMenuOpen && !searchOpen;

  return (
    <header
      data-scrolled={compact ? "true" : "false"}
      className={cn(
        "sticky top-0 z-50 w-full border-b transition-[background-color,border-color,opacity] duration-200",
        searchOpen
          ? "border-border/60 bg-background"
          : compact
            ? cn(
                "border-border/35 bg-background/72 backdrop-blur-md hover:border-border/60 hover:bg-background/95 focus-within:bg-background/95",
                isReadingPage &&
                  "opacity-80 hover:opacity-100 focus-within:opacity-100"
              )
            : "border-border/60 bg-background/85 backdrop-blur-md"
      )}
    >
      <div
        className={cn(
          "container mx-auto flex items-center justify-between gap-2 px-4 transition-[height] duration-200",
          compact ? "h-12 md:h-11" : "h-16"
        )}
      >
        <Logo brand={brand} compact={compact} />

        <nav
          aria-label="Ana menü"
          className={cn(
            "hidden items-center md:flex transition-all duration-200",
            compact ? "gap-4 lg:gap-5" : "gap-5 lg:gap-7"
          )}
        >
          {navItems.map((item) => {
            const active =
              pathname === item.href ||
              (!item.href.includes("?") && pathname?.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "whitespace-nowrap font-medium transition-colors hover:text-foreground",
                  compact ? "text-[13px]" : "text-sm",
                  active
                    ? "text-primary font-semibold"
                    : compact
                      ? "text-muted-foreground/85"
                      : "text-muted-foreground"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-2 shrink-0">
          <SearchBar />
          <QuickThemeToggle compact={compact} />
          <AccessibilityMenu compact={compact} />

          <Link
            href="/kaydedilenler"
            className={cn(
              "relative flex items-center gap-1.5 rounded-lg border border-border/60 font-medium text-muted-foreground transition-all hover:bg-muted hover:text-foreground",
              compact ? "h-8 px-2.5 text-xs" : "h-9 px-3 text-sm"
            )}
            title="Kültür Ajandam & Kaydedilen Etkinlikler"
          >
            <Heart
              className={cn(
                "h-4 w-4",
                bookmarkCount > 0 ? "fill-rose-500 text-rose-500" : ""
              )}
            />
            <span className="hidden lg:inline">Ajandam</span>
            {bookmarkCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white">
                {bookmarkCount}
              </span>
            )}
          </Link>
        </div>

        {/* Mobile Actions */}
        <div className="flex items-center gap-1.5 md:hidden">
          <Link
            href="/kaydedilenler"
            className={cn(
              "relative flex items-center justify-center rounded-lg border border-border/60 text-muted-foreground",
              compact ? "h-8 w-8" : "h-9 w-9"
            )}
            aria-label="Kültür Ajandam"
          >
            <Heart
              className={cn(
                "h-4 w-4",
                bookmarkCount > 0 ? "fill-rose-500 text-rose-500" : ""
              )}
            />
            {bookmarkCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-0.5 text-[10px] font-bold text-white">
                {bookmarkCount}
              </span>
            )}
          </Link>
          <QuickThemeToggle compact={compact} />
          <AccessibilityMenu compact={compact} />
          <SearchBar />
          <button
            type="button"
            className={cn(
              "flex items-center justify-center rounded-lg hover:bg-muted",
              compact ? "h-9 w-9" : "h-10 w-10"
            )}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-expanded={mobileMenuOpen}
            aria-label="Menü"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <>
          <div
            className={cn(
              "fixed inset-0 z-40 bg-black/20 md:hidden",
              compact ? "top-12" : "top-16"
            )}
            onClick={() => setMobileMenuOpen(false)}
          />
          <div
            className={cn(
              "absolute left-0 right-0 z-50 border-b bg-background p-4 shadow-lg md:hidden",
              compact ? "top-12" : "top-16"
            )}
          >
            <nav className="space-y-1">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="block rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {item.label}
                </Link>
              ))}
              <Link
                href="/kaydedilenler"
                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                onClick={() => setMobileMenuOpen(false)}
              >
                <span className="flex items-center gap-2">
                  <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
                  Kültür Ajandam &amp; Kaydedilenler
                </span>
                {bookmarkCount > 0 && (
                  <span className="rounded-full bg-rose-600 px-2 py-0.5 text-xs text-white">
                    {bookmarkCount}
                  </span>
                )}
              </Link>
            </nav>
          </div>
        </>
      )}
    </header>
  );
}
