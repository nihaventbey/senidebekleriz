"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
} from "lucide-react";
import { AccessibilityPanel } from "@/components/layout/accessibility-menu";
import { useSitePreferences } from "@/components/layout/site-preferences-provider";
import { MarkdownContent } from "@/components/markdown/markdown-content";
import { getCookieConsent } from "@/components/layout/cookie-consent";
import { StickyReadingBar } from "@/components/reading/sticky-reading-bar";
import { SelectionQuoteToolbar } from "@/components/reading/selection-quote-toolbar";
import { ReadingHistoryTracker } from "@/components/reading/reading-history-tracker";
import { EditorialImageLightbox } from "@/components/reading/editorial-image-lightbox";
import {
  ContentShareSection,
  ContentShareToolbar,
  copyTextToClipboard,
  type ContentShareProps,
} from "@/components/shared/content-share-controls";
import { getSiteUrl } from "@/lib/agents/site";
import { SITE_MEASURE_OPTIONS } from "@/lib/accessibility/site-preferences";
import type { AdjacentColumn } from "@/lib/data/columns";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export type ColumnReaderShellProps = {
  column: {
    id: string;
    title: string;
    slug: string;
    subtitle?: string | null;
    summary?: string | null;
    coverImage: string | null;
    readingMinutes: number;
    publishedAt: string;
    authorName: string | null;
    authorRole?: string | null;
    authorAvatarUrl?: string | null;
    categoryLabel: string;
  };
  articleHtml: string;
  topBreadcrumbSlot?: ReactNode;
  headerSlot: ReactNode;
  coverSlot?: ReactNode;
  reactionsSlot?: ReactNode;
  footerSlot: ReactNode;
  relatedSlot?: ReactNode;
  adjacent: {
    prev: AdjacentColumn | null;
    next: AdjacentColumn | null;
  };
};

export function ColumnReaderShell({
  column,
  articleHtml,
  topBreadcrumbSlot,
  headerSlot,
  coverSlot,
  reactionsSlot,
  footerSlot,
  relatedSlot,
  adjacent,
}: ColumnReaderShellProps) {
  const { prefs, announce: setAnnouncement } = useSitePreferences();
  const [focusMode, setFocusMode] = useState(false);
  const [zenPanelOpen, setZenPanelOpen] = useState(false);
  const [remainingMinutes, setRemainingMinutes] = useState(column.readingMinutes);
  const [cookieBannerVisible, setCookieBannerVisible] = useState(false);

  const zenPanelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const proseRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const zenPanelRef = useRef<HTMLDivElement>(null);
  const zenTriggerRef = useRef<HTMLButtonElement>(null);

  // Sync CookieConsent bar state
  useEffect(() => {
    const syncCookieBanner = () => {
      setCookieBannerVisible(!getCookieConsent());
    };
    syncCookieBanner();
    window.addEventListener("sdb-cookie-consent-changed", syncCookieBanner);
    window.addEventListener("storage", syncCookieBanner);

    return () => {
      window.removeEventListener("sdb-cookie-consent-changed", syncCookieBanner);
      window.removeEventListener("storage", syncCookieBanner);
    };
  }, []);

  // Manage Focus Mode attribute on <html>
  useEffect(() => {
    if (!focusMode) {
      delete document.documentElement.dataset.koseFocus;
      return;
    }

    document.documentElement.dataset.koseFocus = "true";
    return () => {
      delete document.documentElement.dataset.koseFocus;
    };
  }, [focusMode]);

  // Esc key & outside-click close handling
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (zenPanelOpen) {
        setZenPanelOpen(false);
        setAnnouncement("Görünüm ayarları paneli kapatıldı.");
        return;
      }
      if (focusMode) {
        setFocusMode(false);
        setAnnouncement("Odak modu kapatıldı.");
      }
    }

    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        zenPanelOpen &&
        !zenPanelRef.current?.contains(target) &&
        !zenTriggerRef.current?.contains(target)
      ) {
        setZenPanelOpen(false);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [zenPanelOpen, focusMode, setAnnouncement]);

  // Track reading progress & remaining reading minutes
  useEffect(() => {
    const supportsTimeline =
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("animation-timeline", "scroll()");

    let rafId: number | null = null;

    function updateProgress() {
      rafId = null;
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      const ratio =
        scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;

      if (!supportsTimeline && progressBarRef.current) {
        progressBarRef.current.style.setProperty(
          "--scroll-progress",
          ratio.toFixed(4)
        );
      }

      const nextMin =
        ratio >= 0.96
          ? 0
          : Math.max(1, Math.ceil(column.readingMinutes * (1 - ratio)));
      setRemainingMinutes(nextMin);
    }

    function onScroll() {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateProgress);
    }

    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [column.readingMinutes, setAnnouncement]);

  const copyFormattedQuote = useCallback(
    async (rawQuote: string) => {
      const cleaned = rawQuote.replace(/\s+/g, " ").trim();
      if (!cleaned) return;
      const authorPart = column.authorName || "Seni de Bekleriz";
      const currentUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}/kose/${column.slug}`
          : `${getSiteUrl()}/kose/${column.slug}`;
      const formatted = `«${cleaned}»\n— ${authorPart}, "${column.title}"\n${currentUrl}`;

      const ok = await copyTextToClipboard(formatted);
      if (ok) {
        toast.success("Alıntı kopyalandı", "Yazar ve kaynak bağlantısıyla birlikte panoya alındı.");
        setAnnouncement("Alıntı panoya kopyalandı.");
      } else {
        toast.error("Kopyalanamadı", "Tarayıcı pano erişimine izin vermedi.");
      }
    },
    [column.authorName, column.slug, column.title, setAnnouncement]
  );

  // Attach copy-quote controls to blockquotes after mount
  useEffect(() => {
    const container = proseRef.current;
    if (!container) return;

    const blockquotes = Array.from(container.querySelectorAll("blockquote"));
    const createdButtons: HTMLButtonElement[] = [];

    for (const bq of blockquotes) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className =
        "sdb-quote-copy-btn absolute bottom-2.5 right-3 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-sans font-semibold not-italic transition-colors";
      btn.style.borderColor = "var(--reader-border)";
      btn.style.backgroundColor = "var(--reader-bg)";
      btn.style.color = "var(--reader-fg)";
      btn.setAttribute("aria-label", "Bu alıntıyı yazar ve bağlantıyla kopyala");
      btn.textContent = "Alıntıyı kopyala";

      const handleClick = (e: MouseEvent) => {
        e.preventDefault();
        const clone = bq.cloneNode(true) as HTMLElement;
        clone
          .querySelectorAll(".sdb-quote-copy-btn")
          .forEach((node) => node.remove());
        copyFormattedQuote(clone.innerText || clone.textContent || "");
      };

      btn.addEventListener("click", handleClick);
      bq.appendChild(btn);
      createdButtons.push(btn);
    }

    return () => {
      for (const btn of createdButtons) {
        btn.remove();
      }
    };
  }, [articleHtml, copyFormattedQuote]);

  const measureCss =
    SITE_MEASURE_OPTIONS.find((m) => m.key === prefs.measure)?.css || "48rem";

  const sharePayload: ContentShareProps = {
    id: column.id,
    title: column.title,
    slug: column.slug,
    path: `/kose/${column.slug}`,
    type: "column",
    coverImage: column.coverImage,
    authorName: column.authorName,
    authorRole: column.authorRole,
    authorAvatarUrl: column.authorAvatarUrl,
    categoryLabel: column.categoryLabel,
    summary: column.summary,
    subtitle: column.subtitle,
    publishedAt: column.publishedAt,
    readingMinutes: column.readingMinutes,
    subtitleText: column.authorName || column.categoryLabel,
    entityLabel: "Yazıyı",
    enableShareCard: true,
  };

  return (
    <div
      ref={rootRef}
      className={cn(
        "literary-reader-root relative min-h-screen transition-colors duration-200",
        focusMode ? "py-6 md:py-10" : "py-8 md:py-12"
      )}
    >
      {/* Unified Sticky Reading Bar (hidden automatically in Zen mode) + Quote Card Toolbar + Lightbox */}
      <StickyReadingBar
        id={column.id}
        title={column.title}
        slug={column.slug}
        path={`/kose/${column.slug}`}
        type="column"
        categoryLabel={column.categoryLabel}
        readingMinutes={column.readingMinutes}
        coverImage={column.coverImage}
        cityName={column.authorName || column.categoryLabel}
        authorName={column.authorName}
        authorRole={column.authorRole}
        authorAvatarUrl={column.authorAvatarUrl}
        summary={column.summary}
        subtitle={column.subtitle}
        publishedAt={column.publishedAt}
        subtitleText={column.authorName || column.categoryLabel}
        entityLabel="Yazıyı"
        enableShareCard
      />
      <ReadingHistoryTracker
        id={column.id}
        slug={column.slug}
        path={`/kose/${column.slug}`}
        title={column.title}
        type="column"
        categoryLabel={column.categoryLabel}
        coverImage={column.coverImage}
        readingMinutes={column.readingMinutes}
      />
      <SelectionQuoteToolbar
        title={column.title}
        path={`/kose/${column.slug}`}
        authorName={column.authorName}
        subtitle={column.categoryLabel}
      />
      <EditorialImageLightbox />
      {/* Keep ref attached cleanly for legacy Zen-mode progress compatibility */}
      <div ref={progressBarRef} className="sr-only" aria-hidden="true" />

      <div className="mx-auto w-full max-w-[78rem] px-4 sm:px-6 lg:px-8">
        {/* Aligned Top Utility Row: Back link on left, grouped Save / Share / Zen bar on right */}
        <div
          className="mx-auto mb-6 flex w-full flex-wrap items-center justify-between gap-2.5 transition-[max-width] duration-200"
          style={{ maxWidth: measureCss }}
        >
          <div className="min-w-0">
            {focusMode ? (
              <button
                type="button"
                onClick={() => {
                  setFocusMode(false);
                  setZenPanelOpen(false);
                  setAnnouncement("Odak modu kapatıldı.");
                }}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors hover:opacity-85"
                style={{
                  borderColor: "var(--reader-border)",
                  backgroundColor: "var(--reader-surface)",
                  color: "var(--reader-fg)",
                }}
              >
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                Odak Modundan Çık (Esc)
              </button>
            ) : topBreadcrumbSlot ? (
              <div className="contents">{topBreadcrumbSlot}</div>
            ) : null}
          </div>

          <ContentShareToolbar
            {...sharePayload}
            variant="reader"
            extraSlot={
              <button
                type="button"
                aria-pressed={focusMode}
                onClick={() => {
                  const next = !focusMode;
                  setFocusMode(next);
                  if (!next) setZenPanelOpen(false);
                  setAnnouncement(
                    next
                      ? "Odak modu açıldı. Çıkmak için Esc tuşuna basabilirsiniz."
                      : "Odak modu kapatıldı."
                  );
                }}
                className="inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors hover:opacity-85 sm:min-h-8 sm:min-w-0"
                style={{
                  backgroundColor: focusMode ? "var(--reader-bg)" : "transparent",
                  color: focusMode ? "var(--reader-accent)" : "var(--reader-fg)",
                }}
                aria-label={focusMode ? "Odak modundan çık" : "Odak Modu (Zen)"}
                title={focusMode ? "Odak Modundan Çık (Esc)" : "Odak Modu (Zen)"}
              >
                {focusMode ? (
                  <Minimize2 className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {focusMode ? "Odaktan Çık" : "Odak"}
                </span>
              </button>
            }
          />
        </div>

        {/* Zen Mode Floating Corner Controls (only shown in Zen mode since global Header is hidden) */}
        {focusMode && !zenPanelOpen && (
          <div
            className={cn(
              "fixed right-4 z-[65] flex items-center gap-2 sm:right-6",
              cookieBannerVisible ? "bottom-24 sm:bottom-24" : "bottom-4 sm:bottom-6"
            )}
          >
            <button
              type="button"
              onClick={() => {
                setFocusMode(false);
                setZenPanelOpen(false);
                setAnnouncement("Odak modu kapatıldı.");
              }}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold shadow-lg backdrop-blur-md transition-transform hover:scale-[1.02]"
              style={{
                borderColor: "var(--reader-border)",
                backgroundColor: "var(--reader-surface)",
                color: "var(--reader-fg)",
              }}
              title="Odak Modundan Çık (Esc)"
            >
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Odaktan Çık</span>
            </button>
            <button
              ref={zenTriggerRef}
              type="button"
              aria-expanded={false}
              onClick={() => setZenPanelOpen(true)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold shadow-lg backdrop-blur-md transition-transform hover:scale-[1.02]"
              style={{
                borderColor: "var(--reader-border)",
                backgroundColor: "var(--reader-surface)",
                color: "var(--reader-fg)",
              }}
              aria-label="Görünüm ve erişilebilirlik ayarları"
              title="Görünüm & Erişilebilirlik"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Görünüm</span>
            </button>
          </div>
        )}

        {focusMode && zenPanelOpen && (
          <div
            ref={zenPanelRef}
            id={zenPanelId}
            role="region"
            aria-label="Zen modu görünüm ve erişilebilirlik ayarları"
            className={cn(
              "fixed inset-x-3 z-[70] overflow-y-auto overflow-x-hidden overscroll-contain rounded-2xl border p-4 shadow-2xl backdrop-blur-md sm:inset-x-auto sm:right-6 sm:w-[25rem]",
              cookieBannerVisible
                ? "bottom-24 max-h-[72dvh] sm:bottom-24"
                : "bottom-[max(1rem,env(safe-area-inset-bottom))] max-h-[min(82dvh,calc(100dvh-2rem))] sm:bottom-6"
            )}
            style={{
              borderColor: "var(--reader-border)",
              backgroundColor: "var(--reader-surface)",
              color: "var(--reader-fg)",
            }}
          >
            <AccessibilityPanel
              compact
              showMeasure
              title="Görünüm & Erişilebilirlik"
              subtitle={
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>
                    {remainingMinutes === 0
                      ? "Yazı sonuna ulaşıldı"
                      : `~${remainingMinutes} dk kaldı`}
                  </span>
                </span>
              }
              onClose={() => {
                setZenPanelOpen(false);
                setAnnouncement("Görünüm ayarları paneli kapatıldı.");
              }}
            />
          </div>
        )}

        {/* Main Literary Essay Surface */}
        <article
          data-reading-article
          data-lightbox-scope
          className="editorial-prose mx-auto w-full space-y-8 transition-[max-width] duration-200"
          style={{ maxWidth: measureCss }}
        >
          {headerSlot}

          {coverSlot || null}

          <div
            ref={proseRef}
            data-reading-prose
            data-dropcap={prefs.fontFamily === "dyslexia" ? "false" : "true"}
            className="literary-prose"
          >
            <MarkdownContent html={articleHtml} />
          </div>

          {reactionsSlot || null}

          {/* Literary End-of-Essay Colophon Divider & Rich Share Section */}
          <div className="space-y-6 pt-4">
            <div
              className="flex items-center justify-center gap-4 text-sm select-none"
              style={{ color: "var(--reader-accent)" }}
              aria-hidden="true"
            >
              <span
                className="h-px flex-1"
                style={{ backgroundColor: "var(--reader-border)" }}
              />
              <span className="tracking-[0.35em]">✦ ❦ ✦</span>
              <span
                className="h-px flex-1"
                style={{ backgroundColor: "var(--reader-border)" }}
              />
            </div>

            <ContentShareSection
              sectionId="yazi-paylas"
              variant="reader"
              {...sharePayload}
            />
          </div>

          {/* Compact Author Teaser Card */}
          <div className="contents">{footerSlot}</div>

          {/* Prev / Next Essay Navigation */}
          {(adjacent.prev || adjacent.next) && (
            <nav
              aria-label="Önceki ve sonraki köşe yazıları"
              className="grid gap-3 pt-2 sm:grid-cols-2"
            >
              {adjacent.prev ? (
                <Link
                  href={`/kose/${adjacent.prev.slug}`}
                  className="group flex flex-col justify-between gap-1.5 rounded-2xl border p-4 transition-colors hover:opacity-90"
                  style={{
                    borderColor: "var(--reader-border)",
                    backgroundColor: "var(--reader-surface)",
                  }}
                >
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: "var(--reader-muted)" }}
                  >
                    <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                    Önceki Yazı
                  </span>
                  <span className="font-serif text-base font-bold leading-snug group-hover:underline">
                    {adjacent.prev.title}
                  </span>
                  {adjacent.prev.authorName && (
                    <span
                      className="text-xs"
                      style={{ color: "var(--reader-muted)" }}
                    >
                      {adjacent.prev.authorName}
                    </span>
                  )}
                </Link>
              ) : (
                <div className="hidden sm:block" />
              )}

              {adjacent.next && (
                <Link
                  href={`/kose/${adjacent.next.slug}`}
                  className="group flex flex-col justify-between gap-1.5 rounded-2xl border p-4 text-right transition-colors hover:opacity-90"
                  style={{
                    borderColor: "var(--reader-border)",
                    backgroundColor: "var(--reader-surface)",
                  }}
                >
                  <span
                    className="inline-flex items-center justify-end gap-1 text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: "var(--reader-muted)" }}
                  >
                    Sonraki Yazı
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <span className="font-serif text-base font-bold leading-snug group-hover:underline">
                    {adjacent.next.title}
                  </span>
                  {adjacent.next.authorName && (
                    <span
                      className="text-xs"
                      style={{ color: "var(--reader-muted)" }}
                    >
                      {adjacent.next.authorName}
                    </span>
                  )}
                </Link>
              )}
            </nav>
          )}
        </article>

        {/* Related Essays */}
        {!focusMode && relatedSlot ? (
          <div className="contents">{relatedSlot}</div>
        ) : null}
      </div>
    </div>
  );
}
