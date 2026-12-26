"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Mail,
  MessageCircle,
  Share2,
  Smartphone,
  X,
} from "lucide-react";
import { ColumnShareCardModal } from "@/components/shared/column-share-card-modal";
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
  authorRole?: string | null;
  authorAvatarUrl?: string | null;
  categoryLabel?: string | null;
  summary?: string | null;
  subtitle?: string | null;
  publishedAt?: string | null;
  startsAt?: string | null;
  venueName?: string | null;
  readingMinutes?: number | null;
  subtitleText?: string | null;
  entityLabel?: string;
  enableShareCard?: boolean;
};

/**
 * Copies text reliably across HTTPS, localhost, and non-HTTPS LAN origins.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard?.writeText &&
    (typeof window === "undefined" || window.isSecureContext)
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  if (typeof document === "undefined") return false;
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-9999px";
    area.style.left = "-9999px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.focus();
    area.select();
    area.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function buildCanonicalShareUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}${normalizedPath}`;
  }
  return `${getSiteUrl()}${normalizedPath}`;
}

const noopSubscribe = () => () => {};

function subscribeMobileMedia(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(max-width: 639px)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getMobileSnapshot(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(max-width: 639px)").matches;
}

export function useContentShare(props: ContentShareProps) {
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const [linkCopied, setLinkCopied] = useState(false);
  const canNativeShare = useSyncExternalStore(
    noopSubscribe,
    () =>
      typeof navigator !== "undefined" && typeof navigator.share === "function",
    () => false
  );
  const origin = useSyncExternalStore(
    noopSubscribe,
    () => (typeof window !== "undefined" ? window.location.origin : getSiteUrl()),
    () => getSiteUrl()
  );
  const shareUrl = `${origin}${props.path.startsWith("/") ? props.path : `/${props.path}`}`;
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const isSaved = isBookmarked(props.id);
  const bookmarkConfig = getBookmarkConfig(props.type);

  const handleBookmarkToggle = useCallback(() => {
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
  }, [
    isSaved,
    bookmarkConfig.addedToast,
    bookmarkConfig.removedToast,
    props.id,
    props.title,
    props.slug,
    props.type,
    props.coverImage,
    props.cityName,
    props.authorName,
    props.categoryLabel,
    props.startsAt,
    props.venueName,
    props.readingMinutes,
    toggleBookmark,
  ]);

  const handleCopyLink = useCallback(async () => {
    const targetUrl = buildCanonicalShareUrl(props.path);
    const ok = await copyTextToClipboard(targetUrl);
    if (ok) {
      setLinkCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setLinkCopied(false), 2200);
      toast.success("Bağlantı kopyalandı.");
    } else {
      toast.error("Bağlantı kopyalanamadı", "Tarayıcı izni reddedildi.");
    }
  }, [props.path]);

  const handleNativeShare = useCallback(async () => {
    const currentUrl = buildCanonicalShareUrl(props.path);
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function"
    ) {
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
  }, [handleCopyLink, props.path, props.subtitleText, props.title]);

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
    shareUrl,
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

type ShareActionsListProps = {
  title: string;
  linkCopied: boolean;
  canNativeShare: boolean;
  enableShareCard?: boolean;
  whatsappHref: string;
  xHref: string;
  linkedinHref: string;
  mailHref: string;
  onCopy: () => Promise<void>;
  onNativeShare: () => Promise<void>;
  onOpenCardModal?: () => void;
  onClose: () => void;
  itemClassName: string;
  cardItemClassName: string;
};

function ShareActionsList({
  linkCopied,
  canNativeShare,
  enableShareCard,
  whatsappHref,
  xHref,
  linkedinHref,
  mailHref,
  onCopy,
  onNativeShare,
  onOpenCardModal,
  onClose,
  itemClassName,
  cardItemClassName,
}: ShareActionsListProps) {
  return (
    <div className="space-y-1">
      {enableShareCard && onOpenCardModal && (
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenCardModal();
          }}
          className={cardItemClassName}
        >
          <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="flex-1 text-left">Story / Kart Oluştur</span>
          <span className="text-[10px] font-bold opacity-80">9:16 · 16:9</span>
        </button>
      )}

      <button
        type="button"
        onClick={async () => {
          await onCopy();
          onClose();
        }}
        className={itemClassName}
      >
        {linkCopied ? (
          <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        ) : (
          <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <span>{linkCopied ? "Bağlantı Kopyalandı" : "Bağlantıyı Kopyala"}</span>
      </button>

      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClose}
        className={itemClassName}
      >
        <MessageCircle
          className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
          aria-hidden="true"
        />
        <span>WhatsApp</span>
      </a>

      <a
        href={xHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClose}
        className={itemClassName}
      >
        <span className="inline-flex w-4 justify-center font-bold" aria-hidden="true">
          𝕏
        </span>
        <span>X&apos;te Paylaş</span>
      </a>

      <a
        href={linkedinHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClose}
        className={itemClassName}
      >
        <span
          className="inline-flex w-4 justify-center font-extrabold text-sky-600 dark:text-sky-400"
          aria-hidden="true"
        >
          in
        </span>
        <span>LinkedIn</span>
      </a>

      <a href={mailHref} onClick={onClose} className={itemClassName}>
        <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>E-posta</span>
      </a>

      {canNativeShare && (
        <button
          type="button"
          onClick={async () => {
            await onNativeShare();
            onClose();
          }}
          className={itemClassName}
        >
          <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Diğer Uygulamalar…</span>
        </button>
      )}
    </div>
  );
}

/**
 * Reusable mobile-first share sheet (`<dialog>` bottom sheet on `< 640px`,
 * or clamped/flipped fixed popover on desktop when `anchorRef` is provided).
 */
export function ShareOptionsDialog({
  open,
  onClose,
  props,
  variant = "default",
  anchorRef,
  panelId,
  forceSheet = false,
}: {
  open: boolean;
  onClose: () => void;
  props: ContentShareProps;
  variant?: "default" | "reader";
  anchorRef?: React.RefObject<HTMLElement | null>;
  panelId?: string;
  forceSheet?: boolean;
}) {
  const share = useContentShare(props);
  const sheetRef = useRef<HTMLDialogElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const isViewportMobile = useSyncExternalStore(
    subscribeMobileMedia,
    getMobileSnapshot,
    () => true
  );
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [popoverCoords, setPopoverCoords] = useState<{
    top: number;
    left: number;
  }>({ top: 72, left: 12 });

  const useSheet = forceSheet || isViewportMobile || !anchorRef;

  // Sync mobile/modal <dialog>
  useEffect(() => {
    const dialog = sheetRef.current;
    if (!dialog) return;

    if (open && useSheet) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, useSheet]);

  // Compute clamped & flipped viewport coordinates for desktop popover
  const updatePopoverPosition = useCallback(() => {
    const anchor = anchorRef?.current;
    const panel = popoverRef.current;
    if (!anchor) return;

    const aRect = anchor.getBoundingClientRect();
    const panelW = panel?.offsetWidth || 240;
    const panelH = panel?.offsetHeight || 280;
    const pad = 12;
    const gap = 8;

    let left = aRect.right - panelW;
    if (left < pad) left = aRect.left;
    left = Math.max(pad, Math.min(window.innerWidth - panelW - pad, left));

    let top = aRect.bottom + gap;
    if (top + panelH > window.innerHeight - pad) {
      const above = aRect.top - panelH - gap;
      top =
        above >= pad
          ? above
          : Math.max(pad, window.innerHeight - panelH - pad);
    }

    setPopoverCoords({ top: Math.round(top), left: Math.round(left) });
  }, [anchorRef]);

  useLayoutEffect(() => {
    if (!open || useSheet) return;
    updatePopoverPosition();
  }, [open, useSheet, updatePopoverPosition]);

  useEffect(() => {
    if (!open || useSheet) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (anchorRef?.current?.contains(target)) return;
      onClose();
    }

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", updatePopoverPosition);
    window.addEventListener("scroll", updatePopoverPosition, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", updatePopoverPosition);
      window.removeEventListener("scroll", updatePopoverPosition);
    };
  }, [open, useSheet, onClose, anchorRef, updatePopoverPosition]);

  const isReader = variant === "reader";
  const desktopItemCls = isReader
    ? "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors hover:opacity-80"
    : "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors hover:bg-muted";
  const mobileItemCls =
    "flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition-colors hover:bg-muted active:bg-muted";
  const cardCls = isReader
    ? "flex min-h-11 sm:min-h-9 w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-bold transition-opacity hover:opacity-90"
    : "flex min-h-11 sm:min-h-9 w-full items-center gap-2.5 rounded-xl border border-primary/35 bg-primary/10 px-3 py-2 text-xs font-bold text-primary transition-colors hover:bg-primary/15";

  return (
    <>
      {open && !useSheet && (
        <div
          ref={popoverRef}
          id={panelId}
          role="region"
          aria-label="Paylaşım seçenekleri"
          style={{
            top: `${popoverCoords.top}px`,
            left: `${popoverCoords.left}px`,
            ...(isReader
              ? {
                  borderColor: "var(--reader-border)",
                  backgroundColor: "var(--reader-surface)",
                  color: "var(--reader-fg)",
                }
              : undefined),
          }}
          className={cn(
            "fixed z-50 w-60 max-w-[calc(100vw-24px)] rounded-2xl border p-1.5 shadow-xl",
            !isReader && "border-border/80 bg-popover text-popover-foreground"
          )}
        >
          <ShareActionsList
            title={props.title}
            linkCopied={share.linkCopied}
            canNativeShare={share.canNativeShare}
            enableShareCard={props.enableShareCard}
            whatsappHref={share.whatsappHref}
            xHref={share.xHref}
            linkedinHref={share.linkedinHref}
            mailHref={share.mailHref}
            onCopy={share.handleCopyLink}
            onNativeShare={share.handleNativeShare}
            onOpenCardModal={() => setCardModalOpen(true)}
            onClose={onClose}
            itemClassName={desktopItemCls}
            cardItemClassName={cardCls}
          />
        </div>
      )}

      {/* Mobile Bottom Sheet (<dialog> guarantees zero viewport clipping) */}
      <dialog
        ref={sheetRef}
        onCancel={(e) => {
          e.preventDefault();
          onClose();
        }}
        onClick={(e) => {
          if (e.target === sheetRef.current) onClose();
        }}
        aria-label="Paylaşım seçenekleri"
        className={cn(
          "fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-3xl border-t p-0 shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-[2px]",
          isReader
            ? ""
            : "border-border/80 bg-popover text-popover-foreground"
        )}
        style={
          isReader
            ? {
                borderColor: "var(--reader-border)",
                backgroundColor: "var(--reader-surface)",
                color: "var(--reader-fg)",
              }
            : undefined
        }
      >
        <div className="px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div
            className="mx-auto mb-3 h-1 w-10 rounded-full bg-current opacity-20"
            aria-hidden="true"
          />
          <div className="mb-3 flex items-start justify-between gap-3 px-1">
            <div className="min-w-0">
              <p className="text-sm font-bold leading-snug">Paylaş</p>
              <p className="line-clamp-1 text-xs opacity-65">{props.title}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Paylaşım menüsünü kapat"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-muted"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <ShareActionsList
            title={props.title}
            linkCopied={share.linkCopied}
            canNativeShare={share.canNativeShare}
            enableShareCard={props.enableShareCard}
            whatsappHref={share.whatsappHref}
            xHref={share.xHref}
            linkedinHref={share.linkedinHref}
            mailHref={share.mailHref}
            onCopy={share.handleCopyLink}
            onNativeShare={share.handleNativeShare}
            onOpenCardModal={() => setCardModalOpen(true)}
            onClose={onClose}
            itemClassName={mobileItemCls}
            cardItemClassName={cardCls}
          />
        </div>
      </dialog>

      {props.enableShareCard && (
        <ColumnShareCardModal
          open={cardModalOpen}
          onClose={() => setCardModalOpen(false)}
          shareUrl={share.shareUrl}
          onCopyLink={share.handleCopyLink}
          card={{
            title: props.title,
            slug: props.slug,
            summary: props.summary,
            subtitle: props.subtitle,
            categoryLabel: props.categoryLabel || "Köşe",
            readingMinutes: props.readingMinutes,
            publishedAt: props.publishedAt,
            authorName: props.authorName,
            authorRole: props.authorRole,
            authorAvatarUrl: props.authorAvatarUrl,
            coverImage: props.coverImage,
          }}
        />
      )}
    </>
  );
}

export function ContentShareToolbar(
  props: ContentShareProps & {
    variant?: "default" | "reader";
    extraSlot?: ReactNode;
  }
) {
  const { variant = "default", extraSlot, ...shareProps } = props;
  const share = useContentShare(shareProps);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const shareMenuId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const isReader = variant === "reader";

  return (
    <div
      className={cn(
        "inline-flex shrink-0 items-center rounded-xl border p-0.5 shadow-xs",
        !isReader && "border-border/70 bg-card/90"
      )}
      style={
        isReader
          ? {
              borderColor: "var(--reader-border)",
              backgroundColor: "var(--reader-surface)",
            }
          : undefined
      }
    >
      <button
        type="button"
        aria-pressed={share.isSaved}
        onClick={share.handleBookmarkToggle}
        className={cn(
          "inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors sm:min-h-8 sm:min-w-0",
          !isReader && "hover:bg-muted",
          !isReader && (share.isSaved ? "text-primary" : "text-foreground"),
          isReader && "hover:opacity-85"
        )}
        style={
          isReader
            ? {
                backgroundColor: share.isSaved
                  ? "var(--reader-bg)"
                  : "transparent",
                color: share.isSaved
                  ? "var(--reader-accent)"
                  : "var(--reader-fg)",
              }
            : undefined
        }
        aria-label={
          share.isSaved
            ? share.bookmarkConfig.removedToast
            : share.bookmarkConfig.addLabel
        }
        title={share.isSaved ? "Kaydedildi" : share.bookmarkConfig.addLabel}
      >
        {share.isSaved ? (
          <BookmarkCheck className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
        ) : (
          <Bookmark className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">
          {share.isSaved ? "Kaydedildi" : "Kaydet"}
        </span>
      </button>

      <span
        className={cn("mx-0.5 h-4 w-px", !isReader && "bg-border/80")}
        style={isReader ? { backgroundColor: "var(--reader-border)" } : undefined}
        aria-hidden="true"
      />

      <button
        ref={triggerRef}
        type="button"
        aria-expanded={shareMenuOpen}
        aria-controls={shareMenuOpen ? shareMenuId : undefined}
        onClick={() => setShareMenuOpen((prev) => !prev)}
        className={cn(
          "inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors sm:min-h-8 sm:min-w-0",
          !isReader && "text-foreground hover:bg-muted",
          !isReader && shareMenuOpen && "bg-muted",
          isReader && "hover:opacity-85"
        )}
        style={
          isReader
            ? {
                backgroundColor: shareMenuOpen
                  ? "var(--reader-bg)"
                  : "transparent",
                color: "var(--reader-fg)",
              }
            : undefined
        }
        aria-label="Paylaşım seçenekleri"
        title="Paylaş"
      >
        <Share2 className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Paylaş</span>
      </button>

      {extraSlot && (
        <>
          <span
            className={cn("mx-0.5 h-4 w-px", !isReader && "bg-border/80")}
            style={
              isReader ? { backgroundColor: "var(--reader-border)" } : undefined
            }
            aria-hidden="true"
          />
          {extraSlot}
        </>
      )}

      <ShareOptionsDialog
        open={shareMenuOpen}
        onClose={() => setShareMenuOpen(false)}
        props={shareProps}
        variant={variant}
        anchorRef={triggerRef}
        panelId={shareMenuId}
      />
    </div>
  );
}

export function ContentShareSection(
  props: ContentShareProps & {
    sectionId?: string;
    variant?: "default" | "reader";
  }
) {
  const { sectionId, variant = "default", ...shareProps } = props;
  const share = useContentShare(shareProps);
  const [cardModalOpen, setCardModalOpen] = useState(false);

  const entityLabel = shareProps.entityLabel || "İçeriği";
  const isReader = variant === "reader";

  const chipStyle = isReader
    ? {
        borderColor: "var(--reader-border)",
        backgroundColor: "var(--reader-bg)",
        color: "var(--reader-fg)",
      }
    : undefined;

  const chipClass = cn(
    "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors sm:min-h-8 sm:justify-start sm:rounded-lg sm:px-2.5 sm:py-1",
    isReader
      ? "hover:opacity-85"
      : "border-border/80 bg-background text-foreground hover:bg-muted"
  );

  return (
    <section
      id={sectionId}
      aria-label={`${entityLabel} paylaş ve kaydet`}
      className={cn(
        "rounded-2xl border px-4 py-4 sm:px-5",
        !isReader && "border-border/70 bg-muted/25"
      )}
      style={
        isReader
          ? {
              borderColor: "var(--reader-border)",
              backgroundColor: "var(--reader-surface)",
            }
          : undefined
      }
    >
      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h2
            className={cn(
              "text-base font-bold tracking-tight",
              isReader ? "font-serif" : "text-foreground"
            )}
          >
            {entityLabel} Kaydet &amp; Paylaş
          </h2>
          <p
            className={cn("text-xs", !isReader && "text-muted-foreground")}
            style={isReader ? { color: "var(--reader-muted)" } : undefined}
          >
            {share.bookmarkConfig.group === "reading"
              ? "Okuma listenize ekleyin, bağlantı paylaşın veya kart oluşturun."
              : "Ajandanıza ekleyin veya tek tıkla bağlantıyı paylaşın."}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-1.5">
          {shareProps.enableShareCard && (
            <button
              type="button"
              onClick={() => setCardModalOpen(true)}
              className={cn(
                "col-span-2 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors sm:col-span-1 sm:min-h-8 sm:rounded-lg sm:px-2.5 sm:py-1",
                isReader
                  ? "hover:opacity-90"
                  : "border-primary/40 bg-primary/10 text-primary hover:bg-primary/15"
              )}
              style={
                isReader
                  ? {
                      borderColor: "var(--reader-accent)",
                      backgroundColor: "var(--reader-accent)",
                      color: "var(--reader-accent-fg)",
                    }
                  : undefined
              }
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Story / Kart (9:16 · 16:9)</span>
            </button>
          )}

          <button
            type="button"
            aria-pressed={share.isSaved}
            onClick={share.handleBookmarkToggle}
            className={cn(
              chipClass,
              !isReader &&
                share.isSaved &&
                "border-primary bg-primary/10 text-primary"
            )}
            style={
              isReader
                ? {
                    borderColor: share.isSaved
                      ? "var(--reader-accent)"
                      : "var(--reader-border)",
                    backgroundColor: "var(--reader-bg)",
                    color: share.isSaved
                      ? "var(--reader-accent)"
                      : "var(--reader-fg)",
                  }
                : undefined
            }
          >
            {share.isSaved ? (
              <BookmarkCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Bookmark className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{share.isSaved ? "Kaydedildi" : "Kaydet"}</span>
          </button>

          <a
            href={share.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className={chipClass}
            style={chipStyle}
          >
            <MessageCircle
              className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <span>WhatsApp</span>
          </a>

          <a
            href={share.xHref}
            target="_blank"
            rel="noopener noreferrer"
            className={chipClass}
            style={chipStyle}
          >
            <span className="font-bold" aria-hidden="true">
              𝕏
            </span>
            <span>X</span>
          </a>

          <a
            href={share.linkedinHref}
            target="_blank"
            rel="noopener noreferrer"
            className={chipClass}
            style={chipStyle}
          >
            <span
              className="font-extrabold text-sky-600 dark:text-sky-400"
              aria-hidden="true"
            >
              in
            </span>
            <span>LinkedIn</span>
          </a>

          <a href={share.mailHref} className={chipClass} style={chipStyle}>
            <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>E-posta</span>
          </a>

          <button
            type="button"
            onClick={share.handleCopyLink}
            className={cn(
              chipClass,
              !isReader &&
                share.linkCopied &&
                "border-primary bg-primary/10 text-primary"
            )}
            style={
              isReader
                ? {
                    borderColor: share.linkCopied
                      ? "var(--reader-accent)"
                      : "var(--reader-border)",
                    backgroundColor: "var(--reader-bg)",
                    color: share.linkCopied
                      ? "var(--reader-accent)"
                      : "var(--reader-fg)",
                  }
                : undefined
            }
          >
            {share.linkCopied ? (
              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{share.linkCopied ? "Kopyalandı" : "Kopyala"}</span>
          </button>

          {share.canNativeShare && (
            <button
              type="button"
              onClick={share.handleNativeShare}
              className={cn(chipClass, "col-span-2 sm:col-span-1")}
              style={chipStyle}
            >
              <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Diğer Uygulamalar…</span>
            </button>
          )}
        </div>
      </div>

      {shareProps.enableShareCard && (
        <ColumnShareCardModal
          open={cardModalOpen}
          onClose={() => setCardModalOpen(false)}
          shareUrl={share.shareUrl}
          onCopyLink={share.handleCopyLink}
          card={{
            title: shareProps.title,
            slug: shareProps.slug,
            summary: shareProps.summary,
            subtitle: shareProps.subtitle,
            categoryLabel: shareProps.categoryLabel || "Köşe",
            readingMinutes: shareProps.readingMinutes,
            publishedAt: shareProps.publishedAt,
            authorName: shareProps.authorName,
            authorRole: shareProps.authorRole,
            authorAvatarUrl: shareProps.authorAvatarUrl,
            coverImage: shareProps.coverImage,
          }}
        />
      )}
    </section>
  );
}
