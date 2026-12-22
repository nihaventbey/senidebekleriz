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
  Bookmark,
  BookmarkCheck,
  Check,
  Clock,
  Copy,
  Mail,
  Maximize2,
  MessageCircle,
  Minimize2,
  Quote,
  Share2,
  SlidersHorizontal,
} from "lucide-react";
import { AccessibilityPanel } from "@/components/layout/accessibility-menu";
import { useSitePreferences } from "@/components/layout/site-preferences-provider";
import { MarkdownContent } from "@/components/markdown/markdown-content";
import { getCookieConsent } from "@/components/layout/cookie-consent";
import { SITE_MEASURE_OPTIONS } from "@/lib/accessibility/site-preferences";
import { useBookmarks } from "@/lib/hooks/use-bookmarks";
import type { AdjacentColumn } from "@/lib/data/columns";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type SelectionQuoteState = {
  text: string;
  top: number;
  left: number;
};

/**
 * Copies text reliably across HTTPS, localhost, and non-HTTPS LAN origins.
 */
async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export type ColumnReaderShellProps = {
  column: {
    id: string;
    title: string;
    slug: string;
    coverImage: string | null;
    readingMinutes: number;
    publishedAt: string;
    authorName: string | null;
    categoryLabel: string;
  };
  articleHtml: string;
  topBreadcrumbSlot?: ReactNode;
  headerSlot: ReactNode;
  coverSlot?: ReactNode;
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
  footerSlot,
  relatedSlot,
  adjacent,
}: ColumnReaderShellProps) {
  const { prefs, announce: setAnnouncement } = useSitePreferences();
  const [focusMode, setFocusMode] = useState(false);
  const [zenPanelOpen, setZenPanelOpen] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [remainingMinutes, setRemainingMinutes] = useState(column.readingMinutes);
  const [selectionQuote, setSelectionQuote] =
    useState<SelectionQuoteState | null>(null);
  const [shareUrl, setShareUrl] = useState(
    `https://www.senidebekleriz.com/kose/${column.slug}`
  );
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [cookieBannerVisible, setCookieBannerVisible] = useState(false);

  const zenPanelId = useId();
  const shareMenuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const proseRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const zenPanelRef = useRef<HTMLDivElement>(null);
  const zenTriggerRef = useRef<HTMLButtonElement>(null);
  const shareContainerRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { isLoaded: bookmarksLoaded, isBookmarked, toggleBookmark } =
    useBookmarks();
  const isSaved = bookmarksLoaded && isBookmarked(column.id);

  // Sync client runtime share URL, native share availability & CookieConsent bar state
  useEffect(() => {
    setShareUrl(window.location.href);
    setCanNativeShare(typeof navigator.share === "function");

    const syncCookieBanner = () => {
      setCookieBannerVisible(!getCookieConsent());
    };
    syncCookieBanner();
    window.addEventListener("sdb-cookie-consent-changed", syncCookieBanner);
    window.addEventListener("storage", syncCookieBanner);

    return () => {
      window.removeEventListener("sdb-cookie-consent-changed", syncCookieBanner);
      window.removeEventListener("storage", syncCookieBanner);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, [column.slug]);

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
      if (shareMenuOpen) {
        setShareMenuOpen(false);
        return;
      }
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
      if (shareMenuOpen && !shareContainerRef.current?.contains(target)) {
        setShareMenuOpen(false);
      }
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
  }, [shareMenuOpen, zenPanelOpen, focusMode, setAnnouncement]);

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
        typeof window !== "undefined" ? window.location.href : shareUrl;
      const formatted = `«${cleaned}»\n— ${authorPart}, "${column.title}"\n${currentUrl}`;

      const ok = await copyTextToClipboard(formatted);
      if (ok) {
        toast.success("Alıntı kopyalandı", "Yazar ve kaynak bağlantısıyla birlikte panoya alındı.");
        setAnnouncement("Alıntı panoya kopyalandı.");
      } else {
        toast.error("Kopyalanamadı", "Tarayıcı pano erişimine izin vermedi.");
      }
    },
    [column.authorName, column.title, shareUrl]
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

  // Selection-based floating quote copy button inside prose
  useEffect(() => {
    const container = proseRef.current;
    if (!container) return;

    function updateSelectionPopup() {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        setSelectionQuote(null);
        return;
      }

      const range = sel.getRangeAt(0);
      if (!container?.contains(range.commonAncestorContainer)) {
        setSelectionQuote(null);
        return;
      }

      const text = sel.toString().replace(/\s+/g, " ").trim();
      if (text.length < 20 || text.length > 400) {
        setSelectionQuote(null);
        return;
      }

      const rect = range.getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) {
        setSelectionQuote(null);
        return;
      }

      setSelectionQuote({
        text,
        top: Math.max(12, rect.top - 44),
        left: Math.min(
          window.innerWidth - 150,
          Math.max(16, rect.left + rect.width / 2 - 70)
        ),
      });
    }

    function handleClear() {
      setSelectionQuote(null);
    }

    container.addEventListener("mouseup", updateSelectionPopup);
    container.addEventListener("keyup", updateSelectionPopup);
    window.addEventListener("scroll", handleClear, { passive: true });
    return () => {
      container.removeEventListener("mouseup", updateSelectionPopup);
      container.removeEventListener("keyup", updateSelectionPopup);
      window.removeEventListener("scroll", handleClear);
    };
  }, []);

  function handleBookmarkToggle() {
    toggleBookmark({
      id: column.id,
      title: column.title,
      slug: column.slug,
      type: "column",
      coverImage: column.coverImage,
      cityName: column.authorName || column.categoryLabel,
    });
    const nextMsg = isSaved
      ? "Yazı okuma listenizden kaldırıldı."
      : "Yazı okuma listenize kaydedildi.";
    setAnnouncement(nextMsg);
    toast.success(isSaved ? "Kayıt kaldırıldı" : "Okuma listesine eklendi");
  }

  async function handleCopyLink() {
    const urlToCopy =
      typeof window !== "undefined" ? window.location.href : shareUrl;
    const ok = await copyTextToClipboard(urlToCopy);
    if (ok) {
      setLinkCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setLinkCopied(false), 2500);
      toast.success("Bağlantı kopyalandı", "Yazının bağlantısı panoya alındı.");
      setAnnouncement("Yazı bağlantısı panoya kopyalandı.");
    } else {
      toast.error("Kopyalanamadı", "Tarayıcı pano erişimine izin vermedi.");
    }
  }

  async function handleNativeShare() {
    const currentUrl =
      typeof window !== "undefined" ? window.location.href : shareUrl;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: column.title,
          text: column.authorName
            ? `${column.authorName} — ${column.title}`
            : column.title,
          url: currentUrl,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
      }
    }
    await handleCopyLink();
  }

  const measureCss =
    SITE_MEASURE_OPTIONS.find((m) => m.key === prefs.measure)?.css || "48rem";

  const shareText = column.authorName
    ? `${column.title} — ${column.authorName}`
    : column.title;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `${shareText}\n${shareUrl}`
  )}`;
  const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    shareText
  )}&url=${encodeURIComponent(shareUrl)}`;
  const linkedinHref = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
    shareUrl
  )}`;
  const mailHref = `mailto:?subject=${encodeURIComponent(
    column.title
  )}&body=${encodeURIComponent(`${shareText}\n\n${shareUrl}`)}`;

  return (
    <div
      ref={rootRef}
      className={cn(
        "literary-reader-root relative min-h-screen transition-colors duration-200",
        focusMode ? "py-6 md:py-10" : "py-8 md:py-12"
      )}
    >
      {/* Top Scroll Progress Bar */}
      <div
        ref={progressBarRef}
        className="literary-scroll-progress"
        aria-hidden="true"
      />

      {/* Selection Floating Quote Copy Pill */}
      {selectionQuote && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            copyFormattedQuote(selectionQuote.text);
            setSelectionQuote(null);
            window.getSelection()?.removeAllRanges();
          }}
          style={{
            top: `${selectionQuote.top}px`,
            left: `${selectionQuote.left}px`,
            backgroundColor: "var(--reader-fg)",
            color: "var(--reader-bg)",
          }}
          className="fixed z-50 inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-lg transition-transform hover:scale-105"
        >
          <Quote className="h-3.5 w-3.5" aria-hidden="true" />
          Alıntıyı Kopyala
        </button>
      )}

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

          <div
            className="inline-flex items-center rounded-xl border p-0.5 shadow-2xs"
            style={{
              borderColor: "var(--reader-border)",
              backgroundColor: "var(--reader-surface)",
            }}
          >
            <button
              type="button"
              aria-pressed={isSaved}
              onClick={handleBookmarkToggle}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors hover:opacity-85"
              style={{
                backgroundColor: isSaved ? "var(--reader-bg)" : "transparent",
                color: isSaved ? "var(--reader-accent)" : "var(--reader-fg)",
              }}
              aria-label={
                isSaved
                  ? "Okuma listesinden kaldır"
                  : "Okuma listesine kaydet"
              }
              title={
                isSaved
                  ? "Okuma listesinden kaldır"
                  : "Okuma listesine kaydet"
              }
            >
              {isSaved ? (
                <BookmarkCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Bookmark className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {isSaved ? "Kaydedildi" : "Kaydet"}
              </span>
            </button>

            <span
              className="mx-0.5 h-4 w-px"
              style={{ backgroundColor: "var(--reader-border)" }}
              aria-hidden="true"
            />

            <div ref={shareContainerRef} className="relative">
              <button
                type="button"
                aria-expanded={shareMenuOpen}
                aria-controls={shareMenuOpen ? shareMenuId : undefined}
                onClick={() => setShareMenuOpen((prev) => !prev)}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors hover:opacity-85"
                style={{
                  backgroundColor: shareMenuOpen
                    ? "var(--reader-bg)"
                    : "transparent",
                  color: "var(--reader-fg)",
                }}
                aria-label="Yazıyı paylaş"
                title="Yazıyı Paylaş"
              >
                <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Paylaş</span>
              </button>

              {shareMenuOpen && (
                <div
                  id={shareMenuId}
                  role="region"
                  aria-label="Paylaşım seçenekleri"
                  className="absolute right-0 top-full z-40 mt-2 w-52 rounded-2xl border p-1.5 shadow-xl"
                  style={{
                    borderColor: "var(--reader-border)",
                    backgroundColor: "var(--reader-surface)",
                    color: "var(--reader-fg)",
                  }}
                >
                  <button
                    type="button"
                    onClick={async () => {
                      await handleCopyLink();
                      setShareMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition-colors hover:opacity-80"
                  >
                    {linkCopied ? (
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{linkCopied ? "Bağlantı Kopyalandı" : "Bağlantıyı Kopyala"}</span>
                  </button>
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setShareMenuOpen(false)}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors hover:opacity-80"
                  >
                    <MessageCircle className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span>WhatsApp</span>
                  </a>
                  <a
                    href={xHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setShareMenuOpen(false)}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors hover:opacity-80"
                  >
                    <span className="inline-flex w-3.5 justify-center font-bold" aria-hidden="true">𝕏</span>
                    <span>X&apos;te Paylaş</span>
                  </a>
                  <a
                    href={linkedinHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setShareMenuOpen(false)}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors hover:opacity-80"
                  >
                    <span className="inline-flex w-3.5 justify-center font-extrabold text-sky-600 dark:text-sky-400" aria-hidden="true">
                      in
                    </span>
                    <span>LinkedIn</span>
                  </a>
                  <a
                    href={mailHref}
                    onClick={() => setShareMenuOpen(false)}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors hover:opacity-80"
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>E-posta</span>
                  </a>
                  {canNativeShare && (
                    <button
                      type="button"
                      onClick={async () => {
                        await handleNativeShare();
                        setShareMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition-colors hover:opacity-80"
                    >
                      <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Diğer…</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <span
              className="mx-0.5 h-4 w-px"
              style={{ backgroundColor: "var(--reader-border)" }}
              aria-hidden="true"
            />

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
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors hover:opacity-85"
              style={{
                backgroundColor: focusMode ? "var(--reader-bg)" : "transparent",
                color: focusMode ? "var(--reader-accent)" : "var(--reader-fg)",
              }}
              aria-label={focusMode ? "Odak modundan çık" : "Odak Modu (Zen)"}
              title={focusMode ? "Odak Modundan Çık (Esc)" : "Odak Modu (Zen)"}
            >
              {focusMode ? (
                <Minimize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {focusMode ? "Odaktan Çık" : "Odak"}
              </span>
            </button>
          </div>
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
          className="editorial-prose mx-auto w-full space-y-8 transition-[max-width] duration-200"
          style={{ maxWidth: measureCss }}
        >
          {headerSlot}

          {coverSlot || null}

          <div
            ref={proseRef}
            data-dropcap={prefs.fontFamily === "dyslexia" ? "false" : "true"}
            className="literary-prose"
          >
            <MarkdownContent html={articleHtml} />
          </div>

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

            <section
              id="yazi-paylas"
              aria-label="Yazıyı paylaş ve kaydet"
              className="rounded-2xl border px-4 py-3.5 sm:px-5 sm:py-4"
              style={{
                borderColor: "var(--reader-border)",
                backgroundColor: "var(--reader-surface)",
              }}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h2 className="font-serif text-base font-bold tracking-tight">
                    Yazıyı Kaydet &amp; Paylaş
                  </h2>
                  <p
                    className="text-xs"
                    style={{ color: "var(--reader-muted)" }}
                  >
                    Okuma listenize ekleyin veya bağlantıyı paylaşın.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    aria-pressed={isSaved}
                    onClick={handleBookmarkToggle}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors hover:opacity-85"
                    style={{
                      borderColor: isSaved
                        ? "var(--reader-accent)"
                        : "var(--reader-border)",
                      backgroundColor: "var(--reader-bg)",
                      color: isSaved ? "var(--reader-accent)" : "var(--reader-fg)",
                    }}
                  >
                    {isSaved ? (
                      <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {isSaved ? "Kaydedildi" : "Kaydet"}
                  </button>

                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors hover:opacity-85"
                    style={{
                      borderColor: "var(--reader-border)",
                      backgroundColor: "var(--reader-bg)",
                      color: "var(--reader-fg)",
                    }}
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    WhatsApp
                  </a>

                  <a
                    href={xHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors hover:opacity-85"
                    style={{
                      borderColor: "var(--reader-border)",
                      backgroundColor: "var(--reader-bg)",
                      color: "var(--reader-fg)",
                    }}
                  >
                    <span className="font-bold" aria-hidden="true">𝕏</span>
                    <span className="sr-only sm:not-sr-only">X</span>
                  </a>

                  <a
                    href={linkedinHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors hover:opacity-85"
                    style={{
                      borderColor: "var(--reader-border)",
                      backgroundColor: "var(--reader-bg)",
                      color: "var(--reader-fg)",
                    }}
                  >
                    <span className="font-extrabold text-sky-600 dark:text-sky-400" aria-hidden="true">
                      in
                    </span>
                    <span className="sr-only sm:not-sr-only">LinkedIn</span>
                  </a>

                  <a
                    href={mailHref}
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors hover:opacity-85"
                    style={{
                      borderColor: "var(--reader-border)",
                      backgroundColor: "var(--reader-bg)",
                      color: "var(--reader-fg)",
                    }}
                  >
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="sr-only sm:not-sr-only">E-posta</span>
                  </a>

                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors hover:opacity-85"
                    style={{
                      borderColor: linkCopied
                        ? "var(--reader-accent)"
                        : "var(--reader-border)",
                      backgroundColor: "var(--reader-bg)",
                      color: linkCopied
                        ? "var(--reader-accent)"
                        : "var(--reader-fg)",
                    }}
                  >
                    {linkCopied ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {linkCopied ? "Kopyalandı" : "Kopyala"}
                  </button>

                  {canNativeShare && (
                    <button
                      type="button"
                      onClick={handleNativeShare}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors hover:opacity-85"
                      style={{
                        borderColor: "var(--reader-border)",
                        backgroundColor: "var(--reader-bg)",
                        color: "var(--reader-fg)",
                      }}
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Diğer
                    </button>
                  )}
                </div>
              </div>
            </section>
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
