"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Clock,
  Copy,
  Maximize2,
  Minimize2,
  Quote,
  RotateCcw,
  Share2,
  SlidersHorizontal,
} from "lucide-react";
import { MarkdownContent } from "@/components/markdown/markdown-content";
import { useBookmarks } from "@/lib/hooks/use-bookmarks";
import type { AdjacentColumn } from "@/lib/data/columns";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type ReaderFontSize = "sm" | "md" | "lg" | "xl";
type ReaderLineHeight = "snug" | "relaxed" | "loose";
type ReaderMeasure = "narrow" | "normal" | "wide";
type ReaderFontFamily = "serif" | "sans" | "dyslexia";
type ReaderTheme = "default" | "sepia" | "night" | "contrast";

type ReaderPrefs = {
  fontSize: ReaderFontSize;
  lineHeight: ReaderLineHeight;
  measure: ReaderMeasure;
  fontFamily: ReaderFontFamily;
  theme: ReaderTheme;
};

const PREFS_STORAGE_KEY = "sdb_kose_reader_prefs_v1";

const DEFAULT_PREFS: ReaderPrefs = {
  fontSize: "md",
  lineHeight: "relaxed",
  measure: "normal",
  fontFamily: "serif",
  theme: "default",
};

const FONT_SIZE_MAP: Record<ReaderFontSize, { css: string; label: string }> = {
  sm: { css: "0.98rem", label: "A-" },
  md: { css: "1.125rem", label: "A" },
  lg: { css: "1.28rem", label: "A+" },
  xl: { css: "1.45rem", label: "A++" },
};

const LINE_HEIGHT_MAP: Record<ReaderLineHeight, { css: string; label: string }> = {
  snug: { css: "1.65", label: "Sıkı" },
  relaxed: { css: "1.88", label: "Dengeli" },
  loose: { css: "2.15", label: "Ferah" },
};

const MEASURE_MAP: Record<ReaderMeasure, { css: string; label: string }> = {
  narrow: { css: "56ch", label: "Dar" },
  normal: { css: "66ch", label: "Normal" },
  wide: { css: "78ch", label: "Geniş" },
};

const FONT_FAMILY_MAP: Record<
  ReaderFontFamily,
  { font: string; letter: string; word: string; label: string }
> = {
  serif: {
    font: 'var(--font-serif), Georgia, "Times New Roman", serif',
    letter: "0em",
    word: "0em",
    label: "Edebi (Serif)",
  },
  sans: {
    font: "var(--font-sans), system-ui, sans-serif",
    letter: "0em",
    word: "0em",
    label: "Modern (Sans)",
  },
  dyslexia: {
    font: "var(--font-sans), system-ui, sans-serif",
    letter: "0.04em",
    word: "0.14em",
    label: "Disleksi Dostu",
  },
};

const THEME_OPTIONS: Array<{
  key: ReaderTheme;
  label: string;
  swatchClass: string;
}> = [
  { key: "default", label: "Açık", swatchClass: "bg-background text-foreground border-border" },
  { key: "sepia", label: "Sepya", swatchClass: "bg-[#f7f1e3] text-[#2b2118] border-[#c8b28e]" },
  { key: "night", label: "Gece", swatchClass: "bg-[#111317] text-[#e8e5df] border-[#384050]" },
  { key: "contrast", label: "Yüksek Kontrast", swatchClass: "bg-black text-[#ffe14d] border-white" },
];

type SelectionQuoteState = {
  text: string;
  top: number;
  left: number;
};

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
  const [prefs, setPrefs] = useState<ReaderPrefs>(DEFAULT_PREFS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [remainingMinutes, setRemainingMinutes] = useState(column.readingMinutes);
  const [announcement, setAnnouncement] = useState("");
  const [selectionQuote, setSelectionQuote] =
    useState<SelectionQuoteState | null>(null);

  const settingsPanelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const proseRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  const { isLoaded: bookmarksLoaded, isBookmarked, toggleBookmark } =
    useBookmarks();
  const isSaved = bookmarksLoaded && isBookmarked(column.id);

  // Load persisted reader preferences on client mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<ReaderPrefs>;
      setPrefs({
        fontSize:
          parsed.fontSize && parsed.fontSize in FONT_SIZE_MAP
            ? parsed.fontSize
            : DEFAULT_PREFS.fontSize,
        lineHeight:
          parsed.lineHeight && parsed.lineHeight in LINE_HEIGHT_MAP
            ? parsed.lineHeight
            : DEFAULT_PREFS.lineHeight,
        measure:
          parsed.measure && parsed.measure in MEASURE_MAP
            ? parsed.measure
            : DEFAULT_PREFS.measure,
        fontFamily:
          parsed.fontFamily && parsed.fontFamily in FONT_FAMILY_MAP
            ? parsed.fontFamily
            : DEFAULT_PREFS.fontFamily,
        theme:
          parsed.theme && THEME_OPTIONS.some((t) => t.key === parsed.theme)
            ? parsed.theme
            : DEFAULT_PREFS.theme,
      });
    } catch {
      // Ignore invalid stored preferences
    }
  }, []);

  const updatePref = useCallback(
    <K extends keyof ReaderPrefs>(
      key: K,
      value: ReaderPrefs[K],
      announceText?: string
    ) => {
      setPrefs((prev) => {
        const next = { ...prev, [key]: value };
        try {
          localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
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

  const resetPrefs = useCallback(() => {
    setPrefs(DEFAULT_PREFS);
    try {
      localStorage.removeItem(PREFS_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setAnnouncement("Okuma ayarları varsayılana döndürüldü.");
  }, []);

  // Manage Focus Mode attribute on <html> + Esc exit
  useEffect(() => {
    if (!focusMode) {
      delete document.documentElement.dataset.koseFocus;
      return;
    }

    document.documentElement.dataset.koseFocus = "true";
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setFocusMode(false);
        setAnnouncement("Odak modu kapatıldı.");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      delete document.documentElement.dataset.koseFocus;
    };
  }, [focusMode]);

  // Track reading progress for remaining minutes + fallback progress bar scale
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
  }, [column.readingMinutes]);

  const copyFormattedQuote = useCallback(
    async (rawQuote: string) => {
      const cleaned = rawQuote.replace(/\s+/g, " ").trim();
      if (!cleaned) return;
      const authorPart = column.authorName || "Seni de Bekleriz";
      const pageUrl =
        typeof window !== "undefined"
          ? window.location.href
          : `https://www.senidebekleriz.com/kose/${column.slug}`;
      const formatted = `«${cleaned}»\n— ${authorPart}, "${column.title}"\n${pageUrl}`;

      try {
        await navigator.clipboard.writeText(formatted);
        toast.success("Alıntı kopyalandı", "Yazar ve kaynak bağlantısıyla birlikte panoya alındı.");
        setAnnouncement("Alıntı panoya kopyalandı.");
      } catch {
        toast.error("Kopyalanamadı", "Tarayıcı pano erişimine izin vermedi.");
      }
    },
    [column.authorName, column.slug, column.title]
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

  async function handleShare() {
    const shareUrl =
      typeof window !== "undefined"
        ? window.location.href
        : `https://www.senidebekleriz.com/kose/${column.slug}`;
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: column.title,
          text: column.authorName
            ? `${column.authorName} — ${column.title}`
            : column.title,
          url: shareUrl,
        });
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Bağlantı kopyalandı", "Köşe yazısının bağlantısı panoya alındı.");
      setAnnouncement("Yazı bağlantısı panoya kopyalandı.");
    } catch {
      toast.error("Kopyalanamadı", "Lütfen adres çubuğundan bağlantıyı kopyalayın.");
    }
  }

  const fontCfg = FONT_FAMILY_MAP[prefs.fontFamily];
  const measureCss = MEASURE_MAP[prefs.measure].css;

  const readerVars = {
    "--reader-font": fontCfg.font,
    "--reader-size": FONT_SIZE_MAP[prefs.fontSize].css,
    "--reader-lh": LINE_HEIGHT_MAP[prefs.lineHeight].css,
    "--reader-letter": fontCfg.letter,
    "--reader-word": fontCfg.word,
    "--reader-measure": measureCss,
  } as CSSProperties;

  return (
    <div
      ref={rootRef}
      data-reader-theme={prefs.theme}
      className={cn(
        "literary-reader-root relative min-h-screen transition-colors duration-200",
        focusMode ? "py-6 md:py-10" : "py-8 md:py-12"
      )}
      style={readerVars}
    >
      {/* Top Scroll Progress Bar */}
      <div
        ref={progressBarRef}
        className="literary-scroll-progress"
        aria-hidden="true"
      />

      {/* Screen reader live announcer */}
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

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

      <div className="container mx-auto px-4">
        {/* Back Breadcrumb (hidden in Zen Focus Mode for minimal chrome) */}
        {!focusMode && topBreadcrumbSlot && (
          <div
            className="mx-auto mb-5"
            style={{ maxWidth: measureCss }}
          >
            {topBreadcrumbSlot}
          </div>
        )}

        {/* Sticky Reading & Accessibility Toolbar */}
        <nav
          aria-label="Okuma ve erişilebilirlik araçları"
          className="sticky top-2 z-40 mx-auto mb-8 rounded-2xl border px-3 py-2 shadow-sm backdrop-blur-md transition-colors"
          style={{
            maxWidth: measureCss,
            borderColor: "var(--reader-border)",
            backgroundColor: "var(--reader-surface)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Left: Remaining reading time & quick theme switch */}
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 text-xs font-medium tabular-nums"
                style={{ color: "var(--reader-muted)" }}
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {remainingMinutes === 0
                  ? "Yazı sonuna ulaşıldı"
                  : `~${remainingMinutes} dk kaldı`}
              </span>

              <span
                className="hidden h-4 w-px sm:inline-block"
                style={{ backgroundColor: "var(--reader-border)" }}
                aria-hidden="true"
              />

              <div
                className="flex items-center gap-1"
                role="group"
                aria-label="Okuma teması"
              >
                {THEME_OPTIONS.map((opt) => {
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
                          `${opt.label} okuma teması etkinleştirildi.`
                        )
                      }
                      className={cn(
                        "inline-flex min-h-8 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-all",
                        active
                          ? "ring-2 ring-offset-1 ring-current"
                          : "opacity-80 hover:opacity-100"
                      )}
                      style={{
                        borderColor: "var(--reader-border)",
                        backgroundColor: active
                          ? "var(--reader-bg)"
                          : "transparent",
                        color: "var(--reader-fg)",
                      }}
                      title={`${opt.label} teması`}
                    >
                      <span
                        className={cn(
                          "h-2.5 w-2.5 rounded-full border",
                          opt.swatchClass
                        )}
                        aria-hidden="true"
                      />
                      <span className="hidden md:inline">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Accessibility controls, Focus mode, Bookmark, Share */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-expanded={settingsOpen}
                aria-controls={settingsPanelId}
                onClick={() => setSettingsOpen((v) => !v)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors"
                style={{
                  borderColor: settingsOpen
                    ? "var(--reader-accent)"
                    : "var(--reader-border)",
                  backgroundColor: settingsOpen
                    ? "var(--reader-bg)"
                    : "transparent",
                  color: "var(--reader-fg)",
                }}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Okuma Ayarları</span>
                <span className="sm:hidden">Ayar</span>
              </button>

              <button
                type="button"
                aria-pressed={focusMode}
                onClick={() => {
                  const next = !focusMode;
                  setFocusMode(next);
                  setAnnouncement(
                    next
                      ? "Odak modu açıldı. Çıkmak için Esc tuşuna basabilirsiniz."
                      : "Odak modu kapatıldı."
                  );
                }}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors"
                style={{
                  borderColor: focusMode
                    ? "var(--reader-accent)"
                    : "var(--reader-border)",
                  backgroundColor: focusMode ? "var(--reader-bg)" : "transparent",
                  color: "var(--reader-fg)",
                }}
                title={focusMode ? "Odak Modundan Çık (Esc)" : "Odak Modu (Zen)"}
              >
                {focusMode ? (
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span className="hidden md:inline">
                  {focusMode ? "Çık (Esc)" : "Odak"}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={isSaved}
                onClick={handleBookmarkToggle}
                className="inline-flex min-h-9 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors"
                style={{
                  borderColor: isSaved
                    ? "var(--reader-accent)"
                    : "var(--reader-border)",
                  color: isSaved ? "var(--reader-accent)" : "var(--reader-fg)",
                }}
                aria-label={
                  isSaved
                    ? "Okuma listesinden kaldır"
                    : "Okuma listesine kaydet"
                }
              >
                {isSaved ? (
                  <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span className="hidden lg:inline">
                  {isSaved ? "Kayıtlı" : "Kaydet"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex min-h-9 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors"
                style={{
                  borderColor: "var(--reader-border)",
                  color: "var(--reader-fg)",
                }}
                aria-label="Köşe yazısını paylaş"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden lg:inline">Paylaş</span>
              </button>
            </div>
          </div>

          {/* Expandable Accessibility & Typography Panel */}
          {settingsOpen && (
            <div
              id={settingsPanelId}
              className="mt-3 grid gap-3 border-t pt-3 sm:grid-cols-2"
              style={{ borderColor: "var(--reader-border)" }}
            >
              {/* Font Size */}
              <div className="space-y-1.5">
                <span
                  className="block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: "var(--reader-muted)" }}
                >
                  Yazı Boyutu
                </span>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Yazı boyutu">
                  {(Object.keys(FONT_SIZE_MAP) as ReaderFontSize[]).map((sizeKey) => {
                    const active = prefs.fontSize === sizeKey;
                    return (
                      <button
                        key={sizeKey}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          updatePref(
                            "fontSize",
                            sizeKey,
                            `Yazı boyutu ${FONT_SIZE_MAP[sizeKey].label} seçildi.`
                          )
                        }
                        className="min-h-8 min-w-10 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors"
                        style={{
                          borderColor: active
                            ? "var(--reader-accent)"
                            : "var(--reader-border)",
                          backgroundColor: active
                            ? "var(--reader-bg)"
                            : "transparent",
                          color: active
                            ? "var(--reader-accent)"
                            : "var(--reader-fg)",
                        }}
                      >
                        {FONT_SIZE_MAP[sizeKey].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Line Height */}
              <div className="space-y-1.5">
                <span
                  className="block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: "var(--reader-muted)" }}
                >
                  Satır Aralığı
                </span>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Satır aralığı">
                  {(Object.keys(LINE_HEIGHT_MAP) as ReaderLineHeight[]).map((lhKey) => {
                    const active = prefs.lineHeight === lhKey;
                    return (
                      <button
                        key={lhKey}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          updatePref(
                            "lineHeight",
                            lhKey,
                            `Satır aralığı ${LINE_HEIGHT_MAP[lhKey].label} ayarlandı.`
                          )
                        }
                        className="min-h-8 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors"
                        style={{
                          borderColor: active
                            ? "var(--reader-accent)"
                            : "var(--reader-border)",
                          backgroundColor: active
                            ? "var(--reader-bg)"
                            : "transparent",
                          color: active
                            ? "var(--reader-accent)"
                            : "var(--reader-fg)",
                        }}
                      >
                        {LINE_HEIGHT_MAP[lhKey].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Font Family */}
              <div className="space-y-1.5">
                <span
                  className="block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: "var(--reader-muted)" }}
                >
                  Yazı Tipi
                </span>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Yazı tipi">
                  {(Object.keys(FONT_FAMILY_MAP) as ReaderFontFamily[]).map((ffKey) => {
                    const active = prefs.fontFamily === ffKey;
                    return (
                      <button
                        key={ffKey}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          updatePref(
                            "fontFamily",
                            ffKey,
                            `${FONT_FAMILY_MAP[ffKey].label} yazı tipi seçildi.`
                          )
                        }
                        className="min-h-8 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors"
                        style={{
                          borderColor: active
                            ? "var(--reader-accent)"
                            : "var(--reader-border)",
                          backgroundColor: active
                            ? "var(--reader-bg)"
                            : "transparent",
                          color: active
                            ? "var(--reader-accent)"
                            : "var(--reader-fg)",
                        }}
                      >
                        {FONT_FAMILY_MAP[ffKey].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Column Measure & Reset */}
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div className="space-y-1.5">
                  <span
                    className="block text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: "var(--reader-muted)" }}
                  >
                    Metin Genişliği
                  </span>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Metin genişliği">
                    {(Object.keys(MEASURE_MAP) as ReaderMeasure[]).map((mKey) => {
                      const active = prefs.measure === mKey;
                      return (
                        <button
                          key={mKey}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            updatePref(
                              "measure",
                              mKey,
                              `Metin genişliği ${MEASURE_MAP[mKey].label} yapıldı.`
                            )
                          }
                          className="min-h-8 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors"
                          style={{
                            borderColor: active
                              ? "var(--reader-accent)"
                              : "var(--reader-border)",
                            backgroundColor: active
                              ? "var(--reader-bg)"
                              : "transparent",
                            color: active
                              ? "var(--reader-accent)"
                              : "var(--reader-fg)",
                          }}
                        >
                          {MEASURE_MAP[mKey].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={resetPrefs}
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors hover:opacity-80"
                  style={{
                    borderColor: "var(--reader-border)",
                    color: "var(--reader-muted)",
                  }}
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Sıfırla
                </button>
              </div>
            </div>
          )}
        </nav>

        {/* Main Literary Essay Surface */}
        <article
          className="editorial-prose mx-auto space-y-8"
          style={{ maxWidth: measureCss }}
        >
          {headerSlot}

          {coverSlot}

          <div
            ref={proseRef}
            data-dropcap={prefs.fontFamily === "dyslexia" ? "false" : "true"}
            className="literary-prose"
          >
            <MarkdownContent html={articleHtml} />
          </div>

          {/* Literary End-of-Essay Colophon Divider & Reader Actions */}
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

            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs"
              style={{
                borderColor: "var(--reader-border)",
                backgroundColor: "var(--reader-surface)",
              }}
            >
              <p className="font-serif italic" style={{ color: "var(--reader-muted)" }}>
                Bu yazıyı beğendiyseniz okuma listenize ekleyebilir veya paylaşabilirsiniz.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleBookmarkToggle}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-3 py-1 font-semibold transition-colors"
                  style={{
                    borderColor: isSaved
                      ? "var(--reader-accent)"
                      : "var(--reader-border)",
                    color: isSaved ? "var(--reader-accent)" : "var(--reader-fg)",
                  }}
                >
                  {isSaved ? (
                    <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {isSaved ? "Kayıtlı" : "Okuma Listesine Ekle"}
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-3 py-1 font-semibold transition-colors"
                  style={{
                    borderColor: "var(--reader-border)",
                    color: "var(--reader-fg)",
                  }}
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Bağlantıyı Kopyala
                </button>
              </div>
            </div>
          </div>

          {/* Author Bio Card */}
          {footerSlot}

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
        {!focusMode && relatedSlot}
      </div>
    </div>
  );
}
