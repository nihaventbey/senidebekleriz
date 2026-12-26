"use client";

import { useEffect, useRef, useState } from "react";
import { Bookmark, BookmarkCheck, Share2 } from "lucide-react";
import { useSitePreferences } from "@/components/layout/site-preferences-provider";
import { useBookmarks } from "@/lib/hooks/use-bookmarks";
import { getBookmarkConfig } from "@/lib/bookmarks/bookmark-config";
import {
  ShareOptionsDialog,
  buildCanonicalShareUrl,
} from "@/components/shared/content-share-controls";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { SiteFontSize } from "@/lib/settings/appearance";

const FONT_SIZE_STEPS: SiteFontSize[] = ["sm", "md", "lg", "xl"];

type StickyReadingBarProps = {
  id: string;
  title: string;
  slug: string;
  path: string;
  type: "news" | "column" | "article";
  categoryLabel: string;
  categoryDotClass?: string;
  readingMinutes: number;
  coverImage?: string | null;
  cityName?: string | null;
  authorName?: string | null;
  authorRole?: string | null;
  authorAvatarUrl?: string | null;
  summary?: string | null;
  subtitle?: string | null;
  publishedAt?: string | null;
  startsAt?: string | null;
  venueName?: string | null;
  subtitleText?: string | null;
  entityLabel?: string;
  enableShareCard?: boolean;
};

export function StickyReadingBar(props: StickyReadingBarProps) {
  const { prefs, updatePref } = useSitePreferences();
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const [visible, setVisible] = useState(false);
  const [shareSheetOpen, setShareSheetOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const progressFillRef = useRef<HTMLDivElement>(null);

  const isSaved = isBookmarked(props.id);
  const showRemainingBadge = props.readingMinutes >= 4;

  useEffect(() => {
    const titleEl = document.querySelector<HTMLElement>("[data-reading-title]");
    let observer: IntersectionObserver | null = null;

    if (titleEl && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        ([entry]) => {
          setVisible(!entry.isIntersecting && entry.boundingClientRect.top < 72);
        },
        {
          rootMargin: "-64px 0px 0px 0px",
          threshold: 0,
        }
      );
      observer.observe(titleEl);
    }

    let rafId: number | null = null;

    function updateScroll() {
      rafId = null;
      if (!titleEl) {
        setVisible(window.scrollY > 240);
      }

      const articleEl = document.querySelector<HTMLElement>(
        "[data-reading-article]"
      );
      let ratio = 0;

      if (articleEl) {
        const rect = articleEl.getBoundingClientRect();
        const total = Math.max(
          1,
          articleEl.offsetHeight - window.innerHeight * 0.65
        );
        ratio = Math.min(1, Math.max(0, -rect.top / total));
      } else {
        const scrollable =
          document.documentElement.scrollHeight - window.innerHeight;
        ratio =
          scrollable > 0
            ? Math.min(1, Math.max(0, window.scrollY / scrollable))
            : 0;
      }

      if (progressFillRef.current) {
        progressFillRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }
      if (showRemainingBadge) {
        setProgress(ratio);
      }
    }

    function onScroll() {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateScroll);
    }

    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [showRemainingBadge]);

  function handleBookmark() {
    const config = getBookmarkConfig(props.type);
    toggleBookmark({
      id: props.id,
      title: props.title,
      slug: props.slug,
      type: props.type,
      coverImage: props.coverImage,
      cityName: props.type === "column" ? null : props.cityName,
      authorName: props.authorName,
      categoryLabel: props.categoryLabel,
      startsAt: props.startsAt,
      venueName: props.venueName,
      readingMinutes: props.readingMinutes,
    });
    toast.success(isSaved ? config.removedToast : config.addedToast);
  }

  async function handleShare() {
    if (props.enableShareCard) {
      setShareSheetOpen(true);
      return;
    }

    const shareUrl = buildCanonicalShareUrl(props.path);

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: props.title,
          text: props.subtitleText || props.title,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }

    setShareSheetOpen(true);
  }

  function stepFontSize(delta: -1 | 1) {
    const idx = FONT_SIZE_STEPS.indexOf(prefs.fontSize);
    const safeIdx = idx === -1 ? 1 : idx;
    const nextIdx = Math.max(0, Math.min(FONT_SIZE_STEPS.length - 1, safeIdx + delta));
    if (nextIdx === safeIdx) return;
    updatePref("fontSize", FONT_SIZE_STEPS[nextIdx]);
  }

  const remainingMinutes =
    progress >= 0.96
      ? 0
      : Math.max(1, Math.ceil(props.readingMinutes * (1 - progress)));

  return (
    <div
      data-sticky-reading-bar="true"
      aria-hidden={!visible}
      className={cn(
        "fixed inset-x-0 top-14 z-40 border-b border-border/70 bg-background/95 backdrop-blur-md transition-all duration-200",
        visible
          ? "translate-y-0 opacity-100 pointer-events-auto shadow-xs"
          : "-translate-y-2 opacity-0 pointer-events-none"
      )}
    >
      <div className="container mx-auto flex h-[40px] items-center justify-between gap-2 px-3 sm:px-4">
        {/* Left: category dot + single-line title (+ remaining time ONLY on long reads >= 4 min) */}
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              "h-2 w-2 shrink-0 rounded-full",
              props.categoryDotClass || "bg-primary"
            )}
          />
          <p className="truncate text-xs font-bold text-foreground sm:text-[13px]">
            {props.title}
          </p>
          {showRemainingBadge && remainingMinutes > 0 && (
            <span className="hidden shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground tabular-nums sm:inline-flex">
              ~{remainingMinutes} dk kaldı
            </span>
          )}
        </div>

        {/* Right: desktop A-/A+, mobile+desktop Save & Share */}
        <div className="flex shrink-0 items-center gap-1">
          <div className="mr-1 hidden items-center rounded-full border border-border/70 bg-muted/40 p-0.5 md:inline-flex">
            <button
              type="button"
              onClick={() => stepFontSize(-1)}
              disabled={prefs.fontSize === "sm"}
              tabIndex={visible ? 0 : -1}
              aria-label="Yazı boyutunu küçült"
              className="inline-flex h-6 items-center justify-center rounded-full px-2 text-[11px] font-bold text-foreground transition-colors hover:bg-background disabled:opacity-35"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => stepFontSize(1)}
              disabled={prefs.fontSize === "xl"}
              tabIndex={visible ? 0 : -1}
              aria-label="Yazı boyutunu büyüt"
              className="inline-flex h-6 items-center justify-center rounded-full px-2 text-[11px] font-bold text-foreground transition-colors hover:bg-background disabled:opacity-35"
            >
              A+
            </button>
          </div>

          <button
            type="button"
            onClick={handleBookmark}
            tabIndex={visible ? 0 : -1}
            aria-label={isSaved ? "Kaydı kaldır" : "Kaydet"}
            aria-pressed={isSaved}
            className={cn(
              "inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 sm:h-8 sm:w-8",
              isSaved
                ? "bg-primary/12 text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            {isSaved ? (
              <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Bookmark className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={handleShare}
            tabIndex={visible ? 0 : -1}
            aria-label="Paylaş"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 sm:h-8 sm:w-8"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Progress Track along bottom border */}
      <div
        className="h-[2.5px] w-full bg-border/40"
        aria-hidden="true"
      >
        <div
          ref={progressFillRef}
          style={{ transform: "scaleX(0)" }}
          className="h-full w-full origin-left bg-gradient-to-r from-primary via-emerald-500 to-amber-500"
        />
      </div>

      <ShareOptionsDialog
        open={shareSheetOpen}
        onClose={() => setShareSheetOpen(false)}
        forceSheet
        variant={props.type === "column" ? "reader" : "default"}
        props={{
          id: props.id,
          title: props.title,
          slug: props.slug,
          path: props.path,
          type: props.type,
          coverImage: props.coverImage,
          cityName: props.cityName,
          authorName: props.authorName,
          authorRole: props.authorRole,
          authorAvatarUrl: props.authorAvatarUrl,
          categoryLabel: props.categoryLabel,
          summary: props.summary,
          subtitle: props.subtitle,
          publishedAt: props.publishedAt,
          startsAt: props.startsAt,
          venueName: props.venueName,
          readingMinutes: props.readingMinutes,
          subtitleText: props.subtitleText,
          entityLabel: props.entityLabel,
          enableShareCard: props.enableShareCard,
        }}
      />
    </div>
  );
}
