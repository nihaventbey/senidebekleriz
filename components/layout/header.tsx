"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Menu, X, Heart } from "lucide-react";
import { Suspense, useState, useEffect } from "react";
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

function isNavItemActive(
  href: string,
  pathname: string | null,
  zaman: string | null
): boolean {
  if (!pathname) return false;
  if (href === "/etkinlikler?zaman=haftasonu") {
    return pathname === "/etkinlikler" && zaman === "haftasonu";
  }
  if (href === "/etkinlikler") {
    if (pathname === "/etkinlikler") return zaman !== "haftasonu";
    return (
      pathname.startsWith("/etkinlikler/") || pathname.startsWith("/etkinlik/")
    );
  }
  if (href === "/haberler") {
    return (
      pathname === "/haberler" ||
      pathname.startsWith("/haberler/") ||
      pathname.startsWith("/haber/")
    );
  }
  if (href === "/sehirler") {
    return (
      pathname === "/sehirler" ||
      pathname.startsWith("/sehirler/") ||
      pathname.startsWith("/sehir/")
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function DesktopNavLinks({
  pathname,
  zaman,
  compact,
}: {
  pathname: string | null;
  zaman: string | null;
  compact: boolean;
}) {
  return (
    <nav
      aria-label="Ana menü"
      className={cn(
        "hidden items-center lg:flex transition-all duration-200",
        compact ? "gap-3 xl:gap-5" : "gap-3.5 xl:gap-6"
      )}
    >
      {navItems.map((item) => {
        const active = isNavItemActive(item.href, pathname, zaman);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "whitespace-nowrap text-[13px] xl:text-sm font-medium transition-colors hover:text-foreground",
              active ? "text-primary font-semibold" : "text-muted-foreground"
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function DesktopNav({
  pathname,
  compact,
}: {
  pathname: string | null;
  compact: boolean;
}) {
  const searchParams = useSearchParams();
  const zaman = searchParams?.get("zaman") ?? null;
  return <DesktopNavLinks pathname={pathname} zaman={zaman} compact={compact} />;
}

function MobileNavLinks({
  pathname,
  zaman,
  onNavigate,
}: {
  pathname: string | null;
  zaman: string | null;
  onNavigate: () => void;
}) {
  return (
    <>
      {navItems.map((item) => {
        const active = isNavItemActive(item.href, pathname, zaman);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "block rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-muted hover:text-foreground",
              active
                ? "bg-primary/10 text-primary font-semibold"
                : "text-muted-foreground"
            )}
            onClick={onNavigate}
          >
            {item.label}
          </Link>
        );
      })}
    </>
  );
}

function MobileNav({
  pathname,
  onNavigate,
}: {
  pathname: string | null;
  onNavigate: () => void;
}) {
  const searchParams = useSearchParams();
  const zaman = searchParams?.get("zaman") ?? null;
  return (
    <MobileNavLinks
      pathname={pathname}
      zaman={zaman}
      onNavigate={onNavigate}
    />
  );
}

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
  const compact = scrolled && !mobileMenuOpen && !searchOpen;

  return (
    <header
      data-scrolled={compact ? "true" : "false"}
      className={cn(
        "sticky top-0 z-50 w-full border-b transition-[background-color,border-color,box-shadow] duration-200",
        searchOpen || mobileMenuOpen
          ? "border-border/70 bg-background shadow-xs"
          : compact
            ? "border-border/75 bg-background/95 shadow-xs backdrop-blur-md"
            : "border-border/40 bg-background/70 backdrop-blur-md"
      )}
    >
      <div className="container mx-auto flex h-14 items-center justify-between gap-2 px-3 sm:px-4">
        <Logo brand={brand} compact className="min-w-0 shrink lg:shrink-0" />

        <Suspense
          fallback={
            <DesktopNavLinks
              pathname={pathname}
              zaman={null}
              compact={compact}
            />
          }
        >
          <DesktopNav pathname={pathname} compact={compact} />
        </Suspense>

        {/* Desktop Actions */}
        <div className="hidden lg:flex items-center gap-1.5 xl:gap-2 shrink-0">
          <SearchBar compact />
          <QuickThemeToggle compact />
          <AccessibilityMenu compact />

          <Link
            href="/kaydedilenler"
            className="relative flex h-8 items-center gap-1.5 rounded-lg border border-border/60 px-2.5 text-xs font-medium text-muted-foreground transition-all hover:bg-muted hover:text-foreground"
            title="Kültür Ajandam & Kaydedilen Etkinlikler"
          >
            <Heart
              className={cn(
                "h-4 w-4",
                bookmarkCount > 0 ? "fill-rose-500 text-rose-500" : ""
              )}
            />
            <span className="hidden xl:inline">Ajandam</span>
            {bookmarkCount > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                {bookmarkCount}
              </span>
            )}
          </Link>
        </div>

        {/* Mobile & Tablet Actions */}
        <div className="flex shrink-0 items-center gap-1 lg:hidden">
          <Link
            href="/kaydedilenler"
            className="relative hidden min-[430px]:flex h-8 w-8 items-center justify-center rounded-lg border border-border/60 text-muted-foreground"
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
          <QuickThemeToggle compact />
          <AccessibilityMenu compact />
          <SearchBar compact />
          <button
            type="button"
            className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-muted"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-expanded={mobileMenuOpen}
            aria-label="Menü"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
            {bookmarkCount > 0 && !mobileMenuOpen && (
              <span
                aria-hidden="true"
                className="min-[430px]:hidden absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500"
              />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 top-14 z-40 bg-black/20 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="absolute top-14 left-0 right-0 z-50 border-b bg-background p-4 shadow-lg lg:hidden">
            <nav className="space-y-1">
              <Suspense
                fallback={
                  <MobileNavLinks
                    pathname={pathname}
                    zaman={null}
                    onNavigate={() => setMobileMenuOpen(false)}
                  />
                }
              >
                <MobileNav
                  pathname={pathname}
                  onNavigate={() => setMobileMenuOpen(false)}
                />
              </Suspense>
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
