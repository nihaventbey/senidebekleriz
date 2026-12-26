"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, ImageDown, Loader2, MessageCircle, Share2 } from "lucide-react";
import { shareOrDownloadQuoteCard } from "@/lib/reading/quote-card-canvas";
import {
  cleanSelectedQuoteText,
  getSafeSelectionRect,
  isRangeWithinProse,
} from "@/lib/reading/selection-utils";
import { getCookieConsent } from "@/components/layout/cookie-consent";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type SelectionState = {
  text: string;
  top: number;
  left: number;
  dockBottom: boolean;
};

type SelectionQuoteToolbarProps = {
  title: string;
  path: string;
  authorName?: string | null;
  subtitle?: string | null;
};

async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

function getClampedProseRange(range: Range, container: HTMLElement): Range {
  if (container.contains(range.commonAncestorContainer)) {
    return range;
  }

  const clamped = range.cloneRange();
  const bounds = document.createRange();
  bounds.selectNodeContents(container);

  if (clamped.compareBoundaryPoints(Range.START_TO_START, bounds) < 0) {
    clamped.setStart(bounds.startContainer, bounds.startOffset);
  }
  if (clamped.compareBoundaryPoints(Range.END_TO_END, bounds) > 0) {
    clamped.setEnd(bounds.endContainer, bounds.endOffset);
  }
  return clamped;
}

export function SelectionQuoteToolbar({
  title,
  path,
  authorName,
  subtitle,
}: SelectionQuoteToolbarProps) {
  const [selection, setSelection] = useState<SelectionState | null>(null);
  const [creatingCard, setCreatingCard] = useState(false);
  const [cookieBannerVisible, setCookieBannerVisible] = useState(false);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const anchorScrollYRef = useRef<number>(0);

  useEffect(() => {
    const syncCookieBanner = () => setCookieBannerVisible(!getCookieConsent());
    syncCookieBanner();
    window.addEventListener("sdb-cookie-consent-changed", syncCookieBanner);
    window.addEventListener("storage", syncCookieBanner);
    return () => {
      window.removeEventListener("sdb-cookie-consent-changed", syncCookieBanner);
      window.removeEventListener("storage", syncCookieBanner);
    };
  }, []);

  const clearSelection = useCallback(() => {
    setSelection(null);
  }, []);

  useEffect(() => {
    let timer: number | null = null;

    function measureSelection() {
      const container = document.querySelector<HTMLElement>("[data-reading-prose]");
      if (!container) return;

      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        setSelection(null);
        return;
      }

      const rawRange = sel.getRangeAt(0);
      if (!isRangeWithinProse(rawRange, container)) {
        setSelection(null);
        return;
      }

      const targetRange = getClampedProseRange(rawRange, container);
      const rawText = container.contains(rawRange.commonAncestorContainer)
        ? sel.toString()
        : targetRange.toString();

      const text = cleanSelectedQuoteText(rawText);
      if (!text) {
        setSelection(null);
        return;
      }

      const rect = getSafeSelectionRect(targetRange);
      if (!rect) {
        setSelection(null);
        return;
      }

      const toolbarWidth = Math.min(296, window.innerWidth - 24);
      const half = toolbarWidth / 2;
      const centerX = rect.left + rect.width / 2;
      const clampedLeft = Math.min(
        window.innerWidth - 12 - half,
        Math.max(12 + half, centerX)
      );
      const preferredTop = rect.top - 52;
      const clampedTop =
        preferredTop < 72
          ? Math.min(window.innerHeight - 64, rect.bottom + 10)
          : preferredTop;

      const dockBottom =
        window.innerWidth < 640 ||
        (typeof window.matchMedia === "function" &&
          window.matchMedia("(pointer: coarse)").matches);

      anchorScrollYRef.current = window.scrollY;
      setSelection({ text, top: clampedTop, left: clampedLeft, dockBottom });
    }

    function scheduleMeasure(delay = 90) {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(measureSelection, delay);
    }

    function onPointerUp() {
      scheduleMeasure(80);
    }

    function onSelectionChange() {
      scheduleMeasure(140);
    }

    function onPointerDown(e: PointerEvent) {
      if (toolbarRef.current?.contains(e.target as Node)) return;
      window.setTimeout(() => {
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed) setSelection(null);
      }, 60);
    }

    function onScroll() {
      if (Math.abs(window.scrollY - anchorScrollYRef.current) > 40) {
        clearSelection();
      }
    }

    document.addEventListener("mouseup", onPointerUp);
    document.addEventListener("touchend", onPointerUp, { passive: true });
    document.addEventListener("keyup", onPointerUp);
    document.addEventListener("selectionchange", onSelectionChange);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", clearSelection);

    return () => {
      if (timer !== null) window.clearTimeout(timer);
      document.removeEventListener("mouseup", onPointerUp);
      document.removeEventListener("touchend", onPointerUp);
      document.removeEventListener("keyup", onPointerUp);
      document.removeEventListener("selectionchange", onSelectionChange);
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", clearSelection);
    };
  }, [clearSelection]);

  if (!selection) return null;

  const fullUrl =
    typeof window !== "undefined" ? `${window.location.origin}${path}` : path;
  const attribution = authorName ? `${authorName}, “${title}”` : `“${title}”`;
  const formattedQuote = `«${selection.text}»\n— ${attribution}\n${fullUrl}`;

  async function handleCopy() {
    const ok = await copyToClipboard(formattedQuote);
    if (ok) {
      toast.success("Alıntı kopyalandı", "Kaynak bağlantısıyla birlikte panoya alındı.");
      setSelection(null);
    } else {
      toast.error("Kopyalanamadı", "Tarayıcı pano erişimine izin vermedi.");
    }
  }

  async function handleCardShare() {
    if (creatingCard) return;
    setCreatingCard(true);
    try {
      const result = await shareOrDownloadQuoteCard({
        quote: selection!.text,
        title,
        authorName,
        subtitle,
      });
      if (result === "downloaded") {
        toast.success("Alıntı kartı indirildi", "1080×1350 PNG olarak kaydedildi.");
      } else if (result === "failed") {
        toast.error("Kart oluşturulamadı", "Lütfen tekrar deneyin.");
      }
      setSelection(null);
    } finally {
      setCreatingCard(false);
    }
  }

  const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    `«${selection.text.slice(0, 210)}» — ${title}`
  )}&url=${encodeURIComponent(fullUrl)}`;

  const waHref = `https://wa.me/?text=${encodeURIComponent(formattedQuote)}`;

  return (
    <div
      ref={toolbarRef}
      role="toolbar"
      aria-label="Seçili alıntı paylaşım araçları"
      style={
        selection.dockBottom
          ? undefined
          : {
              top: `${selection.top}px`,
              left: `${selection.left}px`,
              transform: "translateX(-50%)",
            }
      }
      className={cn(
        "fixed z-50 flex max-w-[calc(100vw-24px)] items-center gap-0.5 rounded-full border border-white/15 bg-zinc-950/95 px-1.5 py-1 text-white shadow-2xl backdrop-blur-md",
        selection.dockBottom &&
          (cookieBannerVisible
            ? "left-1/2 bottom-24 -translate-x-1/2"
            : "left-1/2 bottom-[max(1rem,env(safe-area-inset-bottom))] -translate-x-1/2")
      )}
    >
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors hover:bg-white/15"
        title="Alıntıyı bağlantıyla kopyala"
      >
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Kopyala</span>
      </button>

      <a
        href={xHref}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-8 items-center justify-center rounded-full px-2.5 text-[11px] font-bold transition-colors hover:bg-white/15"
        aria-label="Alıntıyı X'te paylaş"
        title="X'te paylaş"
      >
        <Share2 className="mr-1 h-3 w-3" aria-hidden="true" />
        X
      </a>

      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-8 items-center justify-center rounded-full px-2 text-[11px] font-semibold text-emerald-300 transition-colors hover:bg-white/15"
        aria-label="Alıntıyı WhatsApp'ta paylaş"
        title="WhatsApp"
      >
        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </a>

      <span className="mx-0.5 h-4 w-px bg-white/15" aria-hidden="true" />

      <button
        type="button"
        onClick={handleCardShare}
        disabled={creatingCard}
        className="inline-flex h-8 items-center gap-1 rounded-full bg-primary/90 px-2.5 text-[11px] font-bold text-primary-foreground transition-colors hover:bg-primary disabled:opacity-60"
        title="1080×1350 PNG alıntı kartı indir veya paylaş"
      >
        {creatingCard ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <ImageDown className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>Kart</span>
      </button>
    </div>
  );
}
