"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Mail,
  MessageCircle,
  Share2,
} from "lucide-react";
import { useBookmarks } from "@/lib/hooks/use-bookmarks";
import { getBookmarkConfig } from "@/lib/bookmarks/bookmark-config";
import { getSiteUrl } from "@/lib/agents/site";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export type ContentShareProps = {
  id: string;
  title: string;
  slug: string;
  path: string;
  type: "news" | "article" | "event" | "column";
  coverImage?: string | null;
  cityName?: string | null;
  authorName?: string | null;
  categoryLabel?: string | null;
  startsAt?: string | null;
  venueName?: string | null;
  readingMinutes?: number | null;
  subtitleText?: string | null;
  entityLabel?: string;
};

function useContentShare(props: ContentShareProps) {
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const [linkCopied, setLinkCopied] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [shareUrl, setShareUrl] = useState(() => `${getSiteUrl()}${props.path}`);

  useEffect(() => {
    setShareUrl(`${window.location.origin}${props.path}`);
    setCanNativeShare(
      typeof navigator !== "undefined" && typeof navigator.share === "function"
    );
  }, [props.path]);

  const isSaved = isBookmarked(props.id);
  const bookmarkConfig = getBookmarkConfig(props.type);

  function handleBookmarkToggle() {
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
    toast.success(
      isSaved ? bookmarkConfig.removedToast : bookmarkConfig.addedToast
    );
  }

  async function handleCopyLink() {
    const targetUrl =
      typeof window !== "undefined" ? window.location.href : shareUrl;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(targetUrl);
      } else {
        const area = document.createElement("textarea");
        area.value = targetUrl;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.focus();
        area.select();
        document.execCommand("copy");
        document.body.removeChild(area);
      }
      setLinkCopied(true);
      toast.success("Bağlantı kopyalandı.");
      window.setTimeout(() => setLinkCopied(false), 2200);
    } catch {
      toast.error("Bağlantı kopyalanamadı", "Tarayıcı izni reddedildi.");
    }
  }

  async function handleNativeShare() {
    const currentUrl =
      typeof window !== "undefined" ? window.location.href : shareUrl;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: props.title,
          text: props.subtitleText || props.title,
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

  const shareText = props.subtitleText
    ? `${props.title} — ${props.subtitleText}`
    : props.title;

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
    props.title
  )}&body=${encodeURIComponent(`${shareText}\n\n${shareUrl}`)}`;

  return {
    isSaved,
    bookmarkConfig,
    linkCopied,
    canNativeShare,
    handleBookmarkToggle,
    handleCopyLink,
    handleNativeShare,
    whatsappHref,
    xHref,
    linkedinHref,
    mailHref,
  };
}

export function ContentShareToolbar(props: ContentShareProps) {
  const {
    isSaved,
    bookmarkConfig,
    linkCopied,
    canNativeShare,
    handleBookmarkToggle,
    handleCopyLink,
    handleNativeShare,
    whatsappHref,
    xHref,
    linkedinHref,
    mailHref,
  } = useContentShare(props);

  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const shareMenuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!shareMenuOpen) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setShareMenuOpen(false);
    }

    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node | null;
      if (target && !containerRef.current?.contains(target)) {
        setShareMenuOpen(false);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [shareMenuOpen]);

  return (
    <div className="inline-flex items-center rounded-xl border border-border/70 bg-card/90 p-0.5 shadow-xs">
      <button
        type="button"
        aria-pressed={isSaved}
        onClick={handleBookmarkToggle}
        className={cn(
          "inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors hover:bg-muted",
          isSaved ? "text-primary" : "text-foreground"
        )}
        aria-label={
          isSaved
            ? bookmarkConfig.removedToast
            : bookmarkConfig.addLabel
        }
        title={isSaved ? "Kaydedildi" : bookmarkConfig.addLabel}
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

      <span className="mx-0.5 h-4 w-px bg-border/80" aria-hidden="true" />

      <div ref={containerRef} className="relative">
        <button
          type="button"
          aria-expanded={shareMenuOpen}
          aria-controls={shareMenuOpen ? shareMenuId : undefined}
          onClick={() => setShareMenuOpen((prev) => !prev)}
          className={cn(
            "inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-foreground transition-colors hover:bg-muted",
            shareMenuOpen && "bg-muted"
          )}
          aria-label="Paylaşım seçenekleri"
          title="Paylaş"
        >
          <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Paylaş</span>
        </button>

        {shareMenuOpen && (
          <div
            id={shareMenuId}
            role="region"
            aria-label="Paylaşım seçenekleri"
            className="absolute right-0 top-full z-40 mt-2 w-52 rounded-2xl border border-border/80 bg-popover p-1.5 text-popover-foreground shadow-xl"
          >
            <button
              type="button"
              onClick={async () => {
                await handleCopyLink();
                setShareMenuOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition-colors hover:bg-muted"
            >
              {linkCopied ? (
                <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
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
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors hover:bg-muted"
            >
              <MessageCircle
                className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <span>WhatsApp</span>
            </a>
            <a
              href={xHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setShareMenuOpen(false)}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors hover:bg-muted"
            >
              <span className="inline-flex w-3.5 justify-center font-bold" aria-hidden="true">
                𝕏
              </span>
              <span>X&apos;te Paylaş</span>
            </a>
            <a
              href={linkedinHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setShareMenuOpen(false)}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors hover:bg-muted"
            >
              <span
                className="inline-flex w-3.5 justify-center font-extrabold text-sky-600 dark:text-sky-400"
                aria-hidden="true"
              >
                in
              </span>
              <span>LinkedIn</span>
            </a>
            <a
              href={mailHref}
              onClick={() => setShareMenuOpen(false)}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors hover:bg-muted"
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
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition-colors hover:bg-muted"
              >
                <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Diğer…</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function ContentShareSection(props: ContentShareProps) {
  const {
    isSaved,
    bookmarkConfig,
    linkCopied,
    canNativeShare,
    handleBookmarkToggle,
    handleCopyLink,
    handleNativeShare,
    whatsappHref,
    xHref,
    linkedinHref,
    mailHref,
  } = useContentShare(props);

  const entityLabel = props.entityLabel || "İçeriği";

  return (
    <section
      aria-label={`${entityLabel} paylaş ve kaydet`}
      className="rounded-2xl border border-border/70 bg-muted/25 px-4 py-3.5 sm:px-5 sm:py-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-base font-bold tracking-tight text-foreground">
            {entityLabel} Kaydet &amp; Paylaş
          </h2>
          <p className="text-xs text-muted-foreground">
            {bookmarkConfig.group === "reading"
              ? "Okuma listenize ekleyin veya tek tıkla bağlantıyı paylaşın."
              : "Ajandanıza ekleyin veya tek tıkla bağlantıyı paylaşın."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={isSaved}
            onClick={handleBookmarkToggle}
            className={cn(
              "inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors hover:bg-muted",
              isSaved
                ? "border-primary bg-primary/10 text-primary"
                : "border-border/80 bg-background text-foreground"
            )}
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
            className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-border/80 bg-background px-2.5 py-1 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
          >
            <MessageCircle
              className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            WhatsApp
          </a>

          <a
            href={xHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border/80 bg-background px-2.5 py-1 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
          >
            <span className="font-bold" aria-hidden="true">
              𝕏
            </span>
            <span className="sr-only sm:not-sr-only">X</span>
          </a>

          <a
            href={linkedinHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border/80 bg-background px-2.5 py-1 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
          >
            <span
              className="font-extrabold text-sky-600 dark:text-sky-400"
              aria-hidden="true"
            >
              in
            </span>
            <span className="sr-only sm:not-sr-only">LinkedIn</span>
          </a>

          <a
            href={mailHref}
            className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border/80 bg-background px-2.5 py-1 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
          >
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">E-posta</span>
          </a>

          <button
            type="button"
            onClick={handleCopyLink}
            className={cn(
              "inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors hover:bg-muted",
              linkCopied
                ? "border-primary bg-primary/10 text-primary"
                : "border-border/80 bg-background text-foreground"
            )}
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
              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border/80 bg-background px-2.5 py-1 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              Diğer…
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
