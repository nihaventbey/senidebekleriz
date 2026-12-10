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
  Check,
  Clock,
  Copy,
  Mail,
  Maximize2,
  MessageCircle,
  Minimize2,
  Quote,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { MarkdownContent } from "@/components/markdown/markdown-content";
import { getCookieConsent } from "@/components/layout/cookie-consent";
import { useBookmarks } from "@/lib/hooks/use-bookmarks";
import type { AdjacentColumn } from "@/lib/data/columns";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type ReaderFontSize = "sm" | "md" | "lg" | "xl";
type ReaderLineHeight = "snug" | "relaxed" | "loose";
type ReaderMeasure = "narrow" | "normal" | "wide";
type ReaderFontFamily = "serif" | "sans" | "dyslexia";
type ReaderTheme = "default" | "sepia" | "night" | "contrast";
type PanelAnchor = "top" | "corner" | null;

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

const LINE_HEIGHT_MAP: Record<
  ReaderLineHeight,
  { css: string; paraGap: string; label: string }
> = {
  snug: { css: "1.45", paraGap: "0.85em", label: "Sıkı" },
  relaxed: { css: "1.85", paraGap: "1.35em", label: "Dengeli" },
  loose: { css: "2.35", paraGap: "1.85em", label: "Ferah" },
};

const MEASURE_MAP: Record<ReaderMeasure, { css: string; label: string }> = {
  narrow: { css: "36rem", label: "Dar" },
  normal: { css: "48rem", label: "Normal" },
  wide: { css: "70rem", label: "Geniş" },
};

const FONT_FAMILY_MAP: Record<
  ReaderFontFamily,
  { font: string; letter: string; word: string; label: string }
> = {
  serif: {
    font: 'var(--font-newsreader), Georgia, "Times New Roman", serif',
    letter: "0em",
    word: "0em",
    label: "Edebi (Serif)",
  },
  sans: {
    font: "var(--font-jakarta), system-ui, -apple-system, sans-serif",
    letter: "0em",
    word: "0em",
    label: "Modern (Sans)",
  },
  dyslexia: {
    font: "Verdana, var(--font-jakarta), Arial, sans-serif",
    letter: "0.08em",
    word: "0.24em",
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
  const [prefs, setPrefs] = useState<ReaderPrefs>(DEFAULT_PREFS);
  const [panelAnchor, setPanelAnchor] = useState<PanelAnchor>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [isScrolledPastHeader, setIsScrolledPastHeader] = useState(false);
  const [remainingMinutes, setRemainingMinutes] = useState(column.readingMinutes);
  const [announcement, setAnnouncement] = useState("");
  const [selectionQuote, setSelectionQuote] =
    useState<SelectionQuoteState | null>(null);
  const [shareUrl, setShareUrl] = useState(
    `https://www.senidebekleriz.com/kose/${column.slug}`
  );
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [cookieBannerVisible, setCookieBannerVisible] = useState(false);

  const settingsPanelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const proseRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const cornerPanelRef = useRef<HTMLDivElement>(null);
  const cornerTriggerRef = useRef<HTMLButtonElement>(null);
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
      if (panelAnchor !== null) {
        setPanelAnchor(null);
        setAnnouncement("Okuma ayarları paneli kapatıldı.");
        return;
      }
      if (focusMode) {
        setFocusMode(false);
        setAnnouncement("Odak modu kapatıldı.");
      }
    }

    function onPointerDown(e: PointerEvent) {
      if (panelAnchor !== "corner") return;
      const target = e.target as Node | null;
      if (!target) return;
      if (
        cornerPanelRef.current?.contains(target) ||
        cornerTriggerRef.current?.contains(target)
      ) {
        return;
      }
      setPanelAnchor(null);
    }

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [panelAnchor, focusMode]);

  // Track reading progress & corner toggle visibility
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

      setIsScrolledPastHeader(window.scrollY > 240);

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

  function getOptionButtonStyle(active: boolean): CSSProperties {
    return {
      borderColor: active ? "var(--reader-accent)" : "var(--reader-border)",
      backgroundColor: active ? "var(--reader-accent)" : "transparent",
      color: active ? "var(--reader-accent-fg)" : "var(--reader-fg)",
      fontWeight: active ? 700 : 600,
    };
  }

  function renderSettingsControls(compact: boolean) {
    const activeThemeLabel =
      THEME_OPTIONS.find((t) => t.key === prefs.theme)?.label || "Açık";
    const summaryText = `${activeThemeLabel} · ${FONT_SIZE_MAP[prefs.fontSize].label} · ${LINE_HEIGHT_MAP[prefs.lineHeight].label} · ${FONT_FAMILY_MAP[prefs.fontFamily].label} · ${MEASURE_MAP[prefs.measure].label}`;

    return (
      <div>
        <div
          className="mb-3.5 flex items-start justify-between gap-2 border-b pb-2.5"
          style={{ borderColor: "var(--reader-border)" }}
        >
          <div className="min-w-0">
            <h2 className="text-xs font-bold uppercase tracking-wider">
              Okuma &amp; Erişilebilirlik
            </h2>
            <p
              className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums"
              style={{ color: "var(--reader-muted)" }}
            >
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                {remainingMinutes === 0
                  ? "Yazı sonuna ulaşıldı"
                  : `~${remainingMinutes} dk kaldı`}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate font-medium">{summaryText}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setPanelAnchor(null);
              setAnnouncement("Okuma ayarları paneli kapatıldı.");
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors hover:opacity-80"
            style={{
              borderColor: "var(--reader-border)",
              color: "var(--reader-fg)",
            }}
            aria-label="Ayar panelini kapat"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Theme */}
          <div className="space-y-1.5">
            <span
              className="block text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "var(--reader-muted)" }}
            >
              Okuma Teması
            </span>
            <div
              className={
                compact
                  ? "grid grid-cols-2 gap-1.5"
                  : "grid grid-cols-2 gap-1.5 sm:grid-cols-4"
              }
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
                      "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs transition-all active:scale-[0.98]",
                      active ? "shadow-xs" : "opacity-85 hover:opacity-100"
                    )}
                    style={getOptionButtonStyle(active)}
                  >
                    <span
                      className={cn(
                        "h-3 w-3 shrink-0 rounded-full border",
                        opt.swatchClass
                      )}
                      aria-hidden="true"
                    />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={compact ? "grid gap-3" : "grid gap-3 sm:grid-cols-2"}>
            {/* Font Size */}
            <div className="space-y-1.5">
              <span
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "var(--reader-muted)" }}
              >
                Yazı Boyutu
              </span>
              <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Yazı boyutu">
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
                      className="min-h-9 cursor-pointer rounded-xl border px-2 py-1 text-xs transition-all active:scale-[0.98]"
                      style={getOptionButtonStyle(active)}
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
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Satır aralığı">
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
                      className="min-h-9 cursor-pointer rounded-xl border px-2 py-1 text-xs transition-all active:scale-[0.98]"
                      style={getOptionButtonStyle(active)}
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
                      className="min-h-9 cursor-pointer rounded-xl border px-2.5 py-1 text-xs transition-all active:scale-[0.98]"
                      style={getOptionButtonStyle(active)}
                    >
                      {FONT_FAMILY_MAP[ffKey].label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Column Measure */}
            <div className="space-y-1.5">
              <span
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "var(--reader-muted)" }}
              >
                Metin Genişliği
              </span>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Metin genişliği">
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
                      className="min-h-9 cursor-pointer rounded-xl border px-2 py-1 text-xs transition-all active:scale-[0.98]"
                      style={getOptionButtonStyle(active)}
                    >
                      {MEASURE_MAP[mKey].label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Focus Mode & Reset Footer */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
            style={{ borderColor: "var(--reader-border)" }}
          >
            <button
              type="button"
              aria-pressed={focusMode}
              onClick={() => {
                const next = !focusMode;
                setFocusMode(next);
                if (next) setPanelAnchor(null);
                setAnnouncement(
                  next
                    ? "Odak modu açıldı. Çıkmak için Esc tuşuna basabilirsiniz."
                    : "Odak modu kapatıldı."
                );
              }}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors"
              style={{
                borderColor: focusMode
                  ? "var(--reader-accent)"
                  : "var(--reader-border)",
                backgroundColor: focusMode
                  ? "var(--reader-bg)"
                  : "transparent",
                color: focusMode
                  ? "var(--reader-accent)"
                  : "var(--reader-fg)",
              }}
            >
              {focusMode ? (
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {focusMode ? "Odak Modundan Çık" : "Odak Modu (Zen)"}
            </button>

            <button
              type="button"
              onClick={resetPrefs}
              className="inline-flex min-h-9 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors hover:opacity-80"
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
      </div>
    );
  }

  const fontCfg = FONT_FAMILY_MAP[prefs.fontFamily];
  const lineCfg = LINE_HEIGHT_MAP[prefs.lineHeight];
  const measureCss = MEASURE_MAP[prefs.measure].css;

  const readerVars = {
    "--reader-font": fontCfg.font,
    "--reader-size": FONT_SIZE_MAP[prefs.fontSize].css,
    "--reader-lh": lineCfg.css,
    "--reader-para-gap": lineCfg.paraGap,
    "--reader-letter": fontCfg.letter,
    "--reader-word": fontCfg.word,
    "--reader-measure": measureCss,
  } as CSSProperties;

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
      data-reader-theme={prefs.theme}
      data-reader-font={prefs.fontFamily}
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

      <div className="mx-auto w-full max-w-[78rem] px-4 sm:px-6 lg:px-8">
        {/* Quiet inline top utility row (stable 48rem width so controls never jump under cursor) */}
        <div
          className="mx-auto mb-5 flex w-full flex-wrap items-center justify-between gap-2.5"
          style={{ maxWidth: "48rem" }}
        >
          <div className="min-w-0">
            {focusMode ? (
              <button
                type="button"
                onClick={() => {
                  setFocusMode(false);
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

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-expanded={panelAnchor === "top"}
              aria-controls={panelAnchor === "top" ? settingsPanelId : undefined}
              onClick={() =>
                setPanelAnchor((prev) => (prev === "top" ? null : "top"))
              }
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors hover:opacity-90"
              style={{
                borderColor:
                  panelAnchor === "top"
                    ? "var(--reader-accent)"
                    : "var(--reader-border)",
                backgroundColor:
                  panelAnchor === "top" ? "var(--reader-surface)" : "transparent",
                color: "var(--reader-fg)",
              }}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Okuma &amp; Erişilebilirlik</span>
            </button>

            <button
              type="button"
              aria-pressed={isSaved}
              onClick={handleBookmarkToggle}
              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors hover:opacity-90"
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
              title={
                isSaved
                  ? "Okuma listesinden kaldır"
                  : "Okuma listesine kaydet"
              }
            >
              {isSaved ? (
                <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Bookmark className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <a
              href="#yazi-paylas"
              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors hover:opacity-90"
              style={{
                borderColor: "var(--reader-border)",
                color: "var(--reader-fg)",
              }}
              aria-label="Paylaşım bölümüne git"
              title="Yazıyı Paylaş"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Inline Top Accessibility Panel (stable width so option buttons never shift during rapid clicks) */}
        {panelAnchor === "top" && (
          <div
            id={settingsPanelId}
            role="region"
            aria-label="Okuma ve erişilebilirlik ayarları"
            className="mx-auto mb-8 w-full rounded-2xl border p-4 shadow-md sm:p-5"
            style={{
              maxWidth: "48rem",
              borderColor: "var(--reader-border)",
              backgroundColor: "var(--reader-surface)",
              color: "var(--reader-fg)",
            }}
          >
            {renderSettingsControls(false)}
          </div>
        )}

        {/* Discreet corner toggle once scrolled past header (or in Focus Mode) */}
        {(isScrolledPastHeader || focusMode) && panelAnchor !== "corner" && (
          <div
            className={cn(
              "fixed right-4 z-[65] flex items-center gap-2 sm:right-6",
              cookieBannerVisible ? "bottom-24 sm:bottom-24" : "bottom-4 sm:bottom-6"
            )}
          >
            {focusMode && (
              <button
                type="button"
                onClick={() => {
                  setFocusMode(false);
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
                <span>Odak Çık</span>
              </button>
            )}
            <button
              ref={cornerTriggerRef}
              type="button"
              aria-expanded={false}
              onClick={() => setPanelAnchor("corner")}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold shadow-lg backdrop-blur-md transition-transform hover:scale-[1.02]"
              style={{
                borderColor: "var(--reader-border)",
                backgroundColor: "var(--reader-surface)",
                color: "var(--reader-fg)",
              }}
              aria-label="Okuma Ayarları"
              title="Okuma & Erişilebilirlik"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Okuma Ayarları</span>
            </button>
          </div>
        )}

        {/* Corner Floating Accessibility Popover (only when scrolled & opened from corner) */}
        {panelAnchor === "corner" && (
          <div
            ref={cornerPanelRef}
            id={settingsPanelId}
            role="region"
            aria-label="Okuma ve erişilebilirlik ayarları"
            className={cn(
              "fixed right-4 z-[70] w-[min(25rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border p-4 shadow-2xl backdrop-blur-md sm:right-6",
              cookieBannerVisible
                ? "bottom-24 max-h-[72vh] sm:bottom-24"
                : "bottom-4 max-h-[82vh] sm:bottom-6"
            )}
            style={{
              borderColor: "var(--reader-border)",
              backgroundColor: "var(--reader-surface)",
              color: "var(--reader-fg)",
            }}
          >
            {renderSettingsControls(true)}
          </div>
        )}

        {/* Main Literary Essay Surface */}
        <article
          className="editorial-prose mx-auto w-full space-y-8 transition-[max-width] duration-200"
          style={{ maxWidth: measureCss }}
        >
          <div className="contents">{headerSlot}</div>

          {coverSlot ? <div className="contents">{coverSlot}</div> : null}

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
              className="rounded-3xl border p-5 sm:p-6 space-y-4"
              style={{
                borderColor: "var(--reader-border)",
                backgroundColor: "var(--reader-surface)",
              }}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="font-serif text-lg font-bold tracking-tight">
                    Bu Yazıyı Paylaş
                  </h2>
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: "var(--reader-muted)" }}
                  >
                    Okuduğunuz bu metni sevdiklerinize gönderin ya da daha sonra okumak üzere listenize ekleyin.
                  </p>
                </div>

                <button
                  type="button"
                  aria-pressed={isSaved}
                  onClick={handleBookmarkToggle}
                  className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors hover:opacity-90"
                  style={{
                    borderColor: isSaved
                      ? "var(--reader-accent)"
                      : "var(--reader-border)",
                    backgroundColor: isSaved ? "var(--reader-bg)" : "transparent",
                    color: isSaved ? "var(--reader-accent)" : "var(--reader-fg)",
                  }}
                >
                  {isSaved ? (
                    <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {isSaved ? "Okuma Listemde" : "Okuma Listesine Ekle"}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors hover:opacity-85"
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
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors hover:opacity-85"
                  style={{
                    borderColor: "var(--reader-border)",
                    backgroundColor: "var(--reader-bg)",
                    color: "var(--reader-fg)",
                  }}
                >
                  <span className="font-bold" aria-hidden="true">𝕏</span>
                  X&apos;te Paylaş
                </a>

                <a
                  href={linkedinHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors hover:opacity-85"
                  style={{
                    borderColor: "var(--reader-border)",
                    backgroundColor: "var(--reader-bg)",
                    color: "var(--reader-fg)",
                  }}
                >
                  <span className="font-extrabold text-sky-600 dark:text-sky-400" aria-hidden="true">
                    in
                  </span>
                  LinkedIn
                </a>

                <a
                  href={mailHref}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors hover:opacity-85"
                  style={{
                    borderColor: "var(--reader-border)",
                    backgroundColor: "var(--reader-bg)",
                    color: "var(--reader-fg)",
                  }}
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  E-posta
                </a>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors hover:opacity-85"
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
                  {linkCopied ? "Bağlantı Kopyalandı" : "Bağlantıyı Kopyala"}
                </button>

                {canNativeShare && (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors hover:opacity-85"
                    style={{
                      borderColor: "var(--reader-border)",
                      backgroundColor: "var(--reader-bg)",
                      color: "var(--reader-fg)",
                    }}
                  >
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Diğer…
                  </button>
                )}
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
