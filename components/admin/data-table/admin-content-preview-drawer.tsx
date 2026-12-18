"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  Maximize2,
  Pencil,
  User,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MarkdownContent } from "@/components/markdown/markdown-content";
import {
  getAdminContentPreview,
  type AdminPreviewKind,
  type AdminPreviewPayload,
} from "@/lib/actions/admin-preview";
import { toast } from "@/lib/toast";

type AdminContentPreviewDrawerProps = {
  kind: AdminPreviewKind;
  itemId: string | null;
  onClose: () => void;
  onTogglePublish?: (payload: AdminPreviewPayload) => Promise<void> | void;
  togglingPublish?: boolean;
};

export function AdminContentPreviewDrawer({
  kind,
  itemId,
  onClose,
  onTogglePublish,
  togglingPublish = false,
}: AdminContentPreviewDrawerProps) {
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<AdminPreviewPayload | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!itemId) {
      setPreview(null);
      setErrorText(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorText(null);

    getAdminContentPreview(kind, itemId, false)
      .then((res) => {
        if (cancelled) return;
        if (!res) {
          setErrorText("İçerik önizlemesi yüklenemedi.");
          setPreview(null);
        } else {
          setPreview(res);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorText(
          err instanceof Error ? err.message : "Önizleme alınırken hata oluştu."
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [kind, itemId]);

  useEffect(() => {
    if (!itemId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [itemId, onClose]);

  if (!itemId) return null;

  async function handlePublishClick() {
    if (!preview || !onTogglePublish) return;
    try {
      await onTogglePublish(preview);
      const refreshed = await getAdminContentPreview(kind, preview.id, false);
      if (refreshed) setPreview(refreshed);
    } catch (err) {
      toast.error(
        "Durum güncellenemedi",
        err instanceof Error ? err.message : undefined
      );
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-xs"
        onClick={onClose}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Hızlı içerik önizleme"
        className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l bg-card shadow-2xl animate-in slide-in-from-right duration-200"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 border-b px-5 py-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <Eye className="h-4 w-4 text-primary shrink-0" />
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Hızlı Önizleme
            </span>
            {preview && (
              <Badge
                variant={preview.isPublished ? "default" : "secondary"}
                className="text-[11px]"
              >
                {preview.statusLabel}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {preview && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                asChild
                className="h-7 px-2.5 text-[11px] gap-1"
              >
                <a
                  href={preview.fullPreviewHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Maximize2 className="h-3 w-3" />
                  <span>Tam Sayfa</span>
                </a>
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="h-8 w-8 p-0"
              aria-label="Önizlemeyi kapat"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
              <Loader2 className="h-7 w-7 animate-spin text-primary" />
              <p className="text-xs font-medium">İçerik hazırlanıyor...</p>
            </div>
          ) : errorText ? (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive">
              {errorText}
            </div>
          ) : preview ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {preview.categoryLabel && (
                  <Badge variant="outline" className="font-semibold">
                    {preview.categoryLabel}
                  </Badge>
                )}
                {preview.cityName && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-primary" />
                    {preview.cityName}
                  </span>
                )}
                {preview.dateLabel && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {preview.dateLabel}
                  </span>
                )}
                {preview.authorName && (
                  <span className="inline-flex items-center gap-1">
                    <User className="h-3.5 w-3.5" />
                    {preview.authorName}
                  </span>
                )}
              </div>

              <h2 className="text-xl sm:text-2xl font-extrabold leading-snug text-foreground">
                {preview.title}
              </h2>

              {preview.subtitle && (
                <p className="text-sm italic text-muted-foreground">
                  {preview.subtitle}
                </p>
              )}

              {preview.venueName && (
                <p className="text-xs font-semibold text-foreground">
                  Mekân: {preview.venueName}
                </p>
              )}

              {preview.coverImage && (
                <div className="overflow-hidden rounded-2xl border bg-muted aspect-video">
                  <img
                    src={preview.coverImage}
                    alt={preview.title}
                    style={{
                      objectPosition: preview.coverObjectPosition || "center",
                    }}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              {preview.summary && (
                <p className="border-l-4 border-primary pl-3.5 py-1 text-sm font-medium text-muted-foreground">
                  {preview.summary}
                </p>
              )}

              <div className="prose prose-sm sm:prose-base dark:prose-invert max-w-none pt-1">
                <MarkdownContent html={preview.contentHtml} />
              </div>

              {(preview.sourceName || preview.sourceUrl) && (
                <div className="rounded-xl border bg-muted/30 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">
                    Kaynak: <strong>{preview.sourceName || "Belirtilmemiş"}</strong>
                  </span>
                  {preview.sourceUrl && (
                    <a
                      href={preview.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                    >
                      Orijinal Link
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Footer Actions */}
        {preview && (
          <div className="border-t bg-muted/20 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {onTogglePublish && (
                <Button
                  type="button"
                  size="sm"
                  variant={preview.isPublished ? "outline" : "default"}
                  disabled={togglingPublish}
                  onClick={handlePublishClick}
                  className={
                    preview.isPublished
                      ? "h-8 text-xs gap-1.5"
                      : "h-8 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                  }
                >
                  {togglingPublish ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : preview.isPublished ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {preview.isPublished ? "Taslağa Çek" : "Hemen Yayına Al"}
                  </span>
                </Button>
              )}

              <Button size="sm" variant="secondary" asChild className="h-8 text-xs gap-1.5">
                <Link href={preview.editHref} onClick={onClose}>
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Düzenle</span>
                </Link>
              </Button>
            </div>

            {preview.isPublished ? (
              <Button size="sm" variant="ghost" asChild className="h-8 text-xs gap-1 text-primary">
                <a
                  href={preview.publicHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>Canlı Sayfada Gör</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
            ) : (
              <span className="text-[11px] text-muted-foreground">
                Taslak — kamu URL&apos;si yayına alınınca aktifleşir
              </span>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
