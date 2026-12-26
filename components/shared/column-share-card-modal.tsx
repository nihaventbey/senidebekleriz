"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Check,
  Copy,
  Download,
  Loader2,
  Moon,
  Monitor,
  Share2,
  Smartphone,
  Sun,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  canShareFilesInBrowser,
  downloadColumnShareCardBlob,
  renderColumnShareCardBlob,
  shareColumnShareCardBlob,
  type ShareCardRatio,
  type ShareCardTheme,
} from "@/lib/reading/column-share-card-canvas";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export type ColumnShareCardModalProps = {
  open: boolean;
  onClose: () => void;
  shareUrl: string;
  onCopyLink: () => Promise<void> | void;
  card: {
    title: string;
    slug: string;
    summary?: string | null;
    subtitle?: string | null;
    categoryLabel: string;
    readingMinutes?: number | null;
    publishedAt?: string | null;
    authorName?: string | null;
    authorRole?: string | null;
    authorAvatarUrl?: string | null;
    coverImage?: string | null;
  };
};

const noopSubscribe = () => () => {};

export function ColumnShareCardModal({
  open,
  onClose,
  shareUrl,
  onCopyLink,
  card,
}: ColumnShareCardModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [ratio, setRatio] = useState<ShareCardRatio>("9:16");
  const [theme, setTheme] = useState<ShareCardTheme>("paper");
  const [renderState, setRenderState] = useState<{
    key: string;
    blob: Blob | null;
    previewUrl: string | null;
  }>({ key: "", blob: null, previewUrl: null });
  const [busyAction, setBusyAction] = useState(false);
  const supportsFileShare = useSyncExternalStore(
    noopSubscribe,
    canShareFilesInBrowser,
    () => false
  );
  const [copied, setCopied] = useState(false);

  const renderKey = `${card.slug}|${card.title}|${card.coverImage || ""}|${ratio}|${theme}`;
  const blob = renderState.key === renderKey ? renderState.blob : null;
  const previewUrl = renderState.previewUrl;
  const generating = open && renderState.key !== renderKey;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;

    renderColumnShareCardBlob({
      ...card,
      ratio,
      theme,
    }).then((rendered) => {
      if (cancelled) return;
      const nextObjectUrl = rendered ? URL.createObjectURL(rendered) : null;
      setRenderState((prev) => {
        if (prev.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return {
          key: renderKey,
          blob: rendered,
          previewUrl: nextObjectUrl,
        };
      });
    });

    return () => {
      cancelled = true;
    };
  }, [open, ratio, theme, card, renderKey]);

  useEffect(() => {
    return () => {
      if (renderState.previewUrl) URL.revokeObjectURL(renderState.previewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleShare() {
    if (!blob || busyAction) return;
    setBusyAction(true);
    try {
      const outcome = await shareColumnShareCardBlob({
        blob,
        slug: card.slug,
        ratio,
        title: card.title,
        url: shareUrl,
      });
      if (outcome === "downloaded") {
        toast.success(
          "Paylaşım kartı indirildi",
          ratio === "9:16"
            ? "1080×1920 Story PNG olarak kaydedildi."
            : "1920×1080 yatay PNG olarak kaydedildi."
        );
      } else if (outcome === "failed") {
        toast.error("Kart paylaşılamadı", "Lütfen tekrar deneyin.");
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function handleDownload() {
    if (!blob || busyAction) return;
    setBusyAction(true);
    try {
      await downloadColumnShareCardBlob(blob, card.slug, ratio);
      toast.success(
        "Paylaşım kartı indirildi",
        ratio === "9:16"
          ? "1080×1920 Story PNG olarak kaydedildi."
          : "1920×1080 yatay PNG olarak kaydedildi."
      );
    } finally {
      setBusyAction(false);
    }
  }

  async function handleCopy() {
    await onCopyLink();
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      aria-labelledby="column-share-card-title"
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-3xl border-t border-border/80 bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-black/65 backdrop:backdrop-blur-xs sm:inset-0 sm:m-auto sm:w-[min(calc(100vw-2rem),38rem)] sm:rounded-3xl sm:border"
    >
      <div className="flex max-h-[92dvh] flex-col">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border/70 bg-muted/25 px-5 py-4">
          <div className="min-w-0">
            <h2
              id="column-share-card-title"
              className="font-serif text-base font-bold text-foreground sm:text-lg"
            >
              Paylaşım Kartı Oluştur
            </h2>
            <p className="text-xs text-muted-foreground">
              Hangi formatta paylaşmak istersiniz? Story (9:16) veya yatay (16:9).
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-9 w-9 shrink-0 rounded-full"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Format & Theme Pickers */}
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div
              role="group"
              aria-label="Kart boyutu"
              className="grid grid-cols-2 gap-1.5 rounded-xl border border-border/70 bg-muted/40 p-1"
            >
              <button
                type="button"
                aria-pressed={ratio === "9:16"}
                onClick={() => setRatio("9:16")}
                className={cn(
                  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors",
                  ratio === "9:16"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>9:16 Story</span>
              </button>
              <button
                type="button"
                aria-pressed={ratio === "16:9"}
                onClick={() => setRatio("16:9")}
                className={cn(
                  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors",
                  ratio === "16:9"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Monitor className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>16:9 Yatay</span>
              </button>
            </div>

            <div
              role="group"
              aria-label="Kart teması"
              className="grid grid-cols-2 gap-1.5 rounded-xl border border-border/70 bg-muted/40 p-1"
            >
              <button
                type="button"
                aria-pressed={theme === "paper"}
                onClick={() => setTheme("paper")}
                className={cn(
                  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                  theme === "paper"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Dergi</span>
              </button>
              <button
                type="button"
                aria-pressed={theme === "dark"}
                onClick={() => setTheme("dark")}
                className={cn(
                  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                  theme === "dark"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Gece</span>
              </button>
            </div>
          </div>

          {/* Live Preview */}
          <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-border/60 bg-muted/30 p-3 sm:p-4">
            {generating && !previewUrl ? (
              <div className="flex flex-col items-center gap-2 py-12 text-xs text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
                <span>Kart hazırlanıyor…</span>
              </div>
            ) : previewUrl ? (
              <div className="relative flex w-full items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt={`${card.title} paylaşım kartı önizlemesi (${ratio})`}
                  className={cn(
                    "rounded-xl shadow-lg transition-opacity duration-150",
                    generating ? "opacity-60" : "opacity-100",
                    ratio === "9:16"
                      ? "max-h-[46dvh] w-auto object-contain"
                      : "max-h-[38dvh] w-full object-contain"
                  )}
                />
                {generating && (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <Loader2 className="h-6 w-6 animate-spin text-primary drop-shadow" aria-hidden="true" />
                  </span>
                )}
              </div>
            ) : (
              <p className="py-10 text-xs text-muted-foreground">
                Kart önizlemesi oluşturulamadı.
              </p>
            )}
          </div>

          {!supportsFileShare && (
            <p className="text-center text-[11px] text-muted-foreground">
              İndirdiğiniz yüksek çözünürlüklü PNG kartını Instagram Story,
              WhatsApp Durum veya X&apos;te paylaşabilirsiniz.
            </p>
          )}
        </div>

        {/* Actions Footer */}
        <div className="flex flex-col gap-2 border-t border-border/70 bg-muted/25 px-5 py-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={handleCopy}
            className="min-h-11 gap-1.5 text-xs font-semibold sm:min-h-9"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copied ? "Bağlantı Kopyalandı" : "Bağlantıyı Kopyala"}</span>
          </Button>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            {supportsFileShare ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!blob || generating || busyAction}
                  onClick={handleDownload}
                  className="min-h-11 gap-1.5 text-xs font-semibold sm:min-h-9"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>PNG İndir</span>
                </Button>
                <Button
                  type="button"
                  disabled={!blob || generating || busyAction}
                  onClick={handleShare}
                  className="min-h-11 gap-1.5 text-xs font-semibold sm:min-h-9"
                >
                  {busyAction ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Paylaş</span>
                </Button>
              </>
            ) : (
              <Button
                type="button"
                disabled={!blob || generating || busyAction}
                onClick={handleDownload}
                className="col-span-2 min-h-11 gap-1.5 text-xs font-semibold sm:min-h-9"
              >
                {busyAction ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>PNG İndir ({ratio === "9:16" ? "1080×1920" : "1920×1080"})</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
