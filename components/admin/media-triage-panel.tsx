"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crop,
  FolderOpen,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  MediaLibraryModal,
  type MediaLibraryItem,
} from "@/components/admin/media-library-modal";
import { parseCoverImage } from "@/lib/media/cover-position";
import {
  extractMarkdownImages,
  insertTextAtCursor,
  removeAllMarkdownImages,
  removeMarkdownImageAtIndex,
  replaceMarkdownImageAtIndex,
} from "@/lib/media/markdown-images";
import type {
  MediaTriageCandidate,
  MediaTriageCandidateSource,
  MediaTriageCoverSource,
  MediaTriageMeta,
} from "@/lib/media/media-triage";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export type MediaTriagePanelProps = {
  coverImage: string;
  onCoverImageChange: (url: string) => void;
  content: string;
  onContentChange: (nextContent: string) => void;
  mediaTriage: MediaTriageMeta | null;
  onMediaTriageChange: (next: MediaTriageMeta) => void;
  isPublished: boolean;
  folder: "news" | "events" | "articles";
  slugHint: string;
  aiCompletedNonce?: number;
  onRequestCrop?: () => void;
};

const COVER_SOURCE_LABELS: Record<MediaTriageCoverSource, string> = {
  og: "OG",
  jsonld: "JSON-LD",
  body: "Kaynak",
  artist: "Sanatçı",
  manual: "Manuel",
  none: "Eksik",
};

const CANDIDATE_SOURCE_LABELS: Record<MediaTriageCandidateSource, string> = {
  og: "OG",
  jsonld: "JSON-LD",
  figure: "Figure",
  body: "Gövde",
  artist: "Sanatçı",
};

type LibraryTarget =
  | { kind: "cover" }
  | { kind: "inline"; index: number }
  | null;

type DimMap = Record<string, { w: number; h: number }>;

export function MediaTriagePanel({
  coverImage,
  onCoverImageChange,
  content,
  onContentChange,
  mediaTriage,
  onMediaTriageChange,
  isPublished,
  folder,
  slugHint,
  aiCompletedNonce = 0,
  onRequestCrop,
}: MediaTriagePanelProps) {
  const inlineImages = useMemo(() => extractMarkdownImages(content), [content]);
  const candidates = mediaTriage?.candidates ?? [];
  const hasCover = Boolean(coverImage && coverImage.trim());
  const cleanCoverSrc = hasCover ? parseCoverImage(coverImage).src : "";

  const isUnreviewed =
    !isPublished &&
    (inlineImages.length > 0 ||
      !hasCover ||
      (mediaTriage !== null && mediaTriage.reviewed_at === null));

  const [isOpen, setIsOpen] = useState<boolean>(isUnreviewed);
  const [candidatesOpen, setCandidatesOpen] = useState<boolean>(false);
  const [libraryTarget, setLibraryTarget] = useState<LibraryTarget>(null);
  const [dimsByUrl, setDimsByUrl] = useState<DimMap>({});
  const [uploadingCandidateKey, setUploadingCandidateKey] = useState<string | null>(null);
  const lastAiNonceRef = useRef<number>(aiCompletedNonce);

  // Check ?triage=1 query parameter safely on client mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("triage") === "1") {
      setIsOpen(true);
    }
  }, []);

  // Auto-open immediately after in-form AI generation completes
  useEffect(() => {
    if (aiCompletedNonce > lastAiNonceRef.current) {
      lastAiNonceRef.current = aiCompletedNonce;
      setIsOpen(true);
      if ((mediaTriage?.candidates?.length ?? 0) > 0) {
        setCandidatesOpen(true);
      }
    }
  }, [aiCompletedNonce, mediaTriage?.candidates?.length]);

  const coverSource: MediaTriageCoverSource = !hasCover
    ? "none"
    : mediaTriage?.cover_source && mediaTriage.cover_source !== "none"
    ? mediaTriage.cover_source
    : "manual";

  const isReviewed = Boolean(mediaTriage?.reviewed_at);

  function recordDimensions(url: string, img: HTMLImageElement) {
    if (!url || !img.naturalWidth || !img.naturalHeight) return;
    setDimsByUrl((prev) => {
      const existing = prev[url];
      if (
        existing &&
        existing.w === img.naturalWidth &&
        existing.h === img.naturalHeight
      ) {
        return prev;
      }
      return {
        ...prev,
        [url]: { w: img.naturalWidth, h: img.naturalHeight },
      };
    });
  }

  function formatDims(url: string): string | null {
    const d = dimsByUrl[url];
    if (!d) return null;
    return `${d.w}×${d.h}`;
  }

  function updateTriage(patch: Partial<MediaTriageMeta>) {
    onMediaTriageChange({
      reviewed_at: mediaTriage?.reviewed_at ?? null,
      cover_source: mediaTriage?.cover_source ?? coverSource,
      ...(mediaTriage?.candidates ? { candidates: mediaTriage.candidates } : {}),
      ...patch,
    });
  }

  function handleMarkReviewed() {
    updateTriage({ reviewed_at: new Date().toISOString() });
    setIsOpen(false);
    toast.success("Görseller onaylandı");
  }

  function handleClearAllInline() {
    if (inlineImages.length === 0) return;
    const next = removeAllMarkdownImages(content);
    onContentChange(next);
    toast.success(`${inlineImages.length} gövde görseli temizlendi`);
  }

  function handleRemoveCover() {
    onCoverImageChange("");
    updateTriage({ cover_source: "none", reviewed_at: null });
    toast.success("Kapak görseli kaldırıldı");
  }

  function handleRemoveInline(index: number) {
    const next = removeMarkdownImageAtIndex(content, index);
    onContentChange(next);
    toast.success(`#${index + 1} gövde görseli silindi`);
  }

  function handlePromoteInlineToCover(index: number, url: string) {
    onCoverImageChange(url);
    const next = removeMarkdownImageAtIndex(content, index);
    onContentChange(next);
    updateTriage({ cover_source: "body", reviewed_at: null });
    toast.success("Görsel kapak yapıldı ve gövdeden kaldırıldı");
  }

  function handleLibrarySelect(item: MediaLibraryItem) {
    if (!libraryTarget) return;
    if (libraryTarget.kind === "cover") {
      onCoverImageChange(item.url);
      updateTriage({ cover_source: "manual" });
      toast.success("Kapak görseli güncellendi");
    } else {
      const next = replaceMarkdownImageAtIndex(
        content,
        libraryTarget.index,
        item.url
      );
      onContentChange(next);
      toast.success(`#${libraryTarget.index + 1} gövde görseli değiştirildi`);
    }
    setLibraryTarget(null);
  }

  async function handleCandidateAction(
    candidate: MediaTriageCandidate,
    action: "cover" | "inline"
  ) {
    const key = `${action}:${candidate.url}`;
    setUploadingCandidateKey(key);
    try {
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrl: candidate.url,
          folder,
          slugHint: slugHint || "gorsel",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.url) {
        throw new Error(
          data?.error || "Görsel indirilemedi veya WebP'ye dönüştürülemedi."
        );
      }

      if (action === "cover") {
        onCoverImageChange(data.url);
        updateTriage({
          cover_source:
            candidate.source === "figure" ? "body" : candidate.source,
        });
        toast.success("Aday görsel WebP olarak kapak yapıldı");
      } else {
        const alt = (candidate.alt || "İçerik görseli").replace(/[\[\]]/g, " ");
        const { value } = insertTextAtCursor(content, `![${alt}](${data.url})`);
        onContentChange(value);
        toast.success("Aday görsel WebP olarak gövdeye eklendi");
      }
    } catch (err) {
      toast.error(
        "Görsel eklenemedi",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setUploadingCandidateKey(null);
    }
  }

  if (!isOpen) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-card px-3.5 py-2 shadow-xs">
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="inline-flex min-w-0 items-center gap-2 text-xs font-semibold text-foreground hover:text-primary"
        >
          {isReviewed ? (
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          ) : !hasCover || inlineImages.length > 0 ? (
            <ShieldAlert
              className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
          ) : (
            <ImageIcon
              className="h-4 w-4 shrink-0 text-primary"
              aria-hidden="true"
            />
          )}
          <span className="truncate">
            Görsel Kontrol (Kapak{hasCover ? "" : " Eksik"} + {inlineImages.length} gövde)
          </span>
          {candidates.length > 0 && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
              {candidates.length} aday
            </span>
          )}
        </button>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setIsOpen(true)}
          className="h-7 gap-1 px-2 text-[11px] font-medium"
        >
          <span>Aç</span>
          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
    );
  }

  const coverDims = cleanCoverSrc ? formatDims(cleanCoverSrc) : null;

  return (
    <section
      aria-label="Görsel Kontrol ve Triyaj Paneli"
      className="space-y-4 rounded-2xl border border-border/80 bg-card p-4 shadow-xs sm:p-5"
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border/60 pb-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <ImageIcon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <h2 className="text-xs font-bold tracking-tight text-foreground">
            Görsel Kontrol Paneli
          </h2>
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
            Kapak: {hasCover ? "Var" : "Yok"} · Gövde: {inlineImages.length} görsel · Aday:{" "}
            {candidates.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {inlineImages.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleClearAllInline}
              className="h-7 gap-1 border-destructive/30 px-2.5 text-[11px] font-medium text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              <span>Tüm Gövde Görsellerini Temizle ({inlineImages.length})</span>
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            onClick={handleMarkReviewed}
            className="h-7 gap-1 px-2.5 text-[11px] font-semibold"
          >
            <Check className="h-3 w-3" aria-hidden="true" />
            <span>Görseller Tamam</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setIsOpen(false)}
            aria-label="Görsel kontrol panelini kapat"
            className="h-7 w-7 text-muted-foreground"
          >
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Cover Card + Inline Body Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {/* Cover Card */}
        <article className="flex flex-col justify-between gap-2.5 rounded-xl border border-primary/25 bg-primary/[0.03] p-2.5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-foreground">
                <Sparkles className="h-3 w-3 text-primary" aria-hidden="true" />
                Kapak Görseli
              </span>
              <div className="flex items-center gap-1">
                {coverDims && (
                  <span className="rounded bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                    {coverDims}
                  </span>
                )}
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                    hasCover
                      ? "bg-primary/15 text-primary"
                      : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  )}
                >
                  {COVER_SOURCE_LABELS[coverSource]}
                </span>
              </div>
            </div>

            <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border/60 bg-muted">
              {cleanCoverSrc ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={cleanCoverSrc}
                  alt="Kapak önizleme"
                  onLoad={(e) => recordDimensions(cleanCoverSrc, e.currentTarget)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-center text-[11px] text-muted-foreground">
                  <ImageIcon className="h-5 w-5 opacity-50" aria-hidden="true" />
                  <span>Kapak yok (tipografik yer tutucu)</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setLibraryTarget({ kind: "cover" })}
              className="h-7 flex-1 gap-1 px-2 text-[10px] font-medium"
            >
              <FolderOpen className="h-3 w-3" aria-hidden="true" />
              <span>Medyadan Değiştir</span>
            </Button>

            {onRequestCrop && hasCover && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRequestCrop}
                className="h-7 gap-1 px-2 text-[10px] font-medium"
              >
                <Crop className="h-3 w-3" aria-hidden="true" />
                <span>Kırp</span>
              </Button>
            )}

            {hasCover && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRemoveCover}
                className="h-7 gap-1 px-2 text-[10px] font-medium text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                <span>Kaldır</span>
              </Button>
            )}
          </div>
        </article>

        {/* Inline Body Image Cards (#1..N) */}
        {inlineImages.map((img) => {
          const dims = formatDims(img.url);
          return (
            <article
              key={`${img.index}-${img.url}`}
              className="flex flex-col justify-between gap-2.5 rounded-xl border border-border/70 bg-muted/20 p-2.5"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-background px-2 py-0.5 text-[10px] font-bold text-foreground shadow-2xs">
                    #{img.index + 1} Gövde
                  </span>
                  {dims && (
                    <span className="rounded bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                      {dims}
                    </span>
                  )}
                </div>

                <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border/60 bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.alt || `Gövde görseli ${img.index + 1}`}
                    onLoad={(e) => recordDimensions(img.url, e.currentTarget)}
                    className="h-full w-full object-cover"
                  />
                </div>

                <p className="line-clamp-1 text-[11px] text-muted-foreground">
                  {img.alt || "Alt metni yok"}
                </p>
              </div>

              <div className="flex flex-wrap gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handlePromoteInlineToCover(img.index, img.url)}
                  className="h-7 flex-1 gap-1 px-2 text-[10px] font-medium"
                >
                  <ImagePlus className="h-3 w-3" aria-hidden="true" />
                  <span>Kapak Yap</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setLibraryTarget({ kind: "inline", index: img.index })
                  }
                  className="h-7 gap-1 px-2 text-[10px] font-medium"
                >
                  <FolderOpen className="h-3 w-3" aria-hidden="true" />
                  <span>Medyadan Değiştir</span>
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRemoveInline(img.index)}
                  className="h-7 gap-1 px-2 text-[10px] font-medium text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  <span>Sil</span>
                </Button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Collapsible Source Candidates Strip */}
      {candidates.length > 0 && (
        <div className="rounded-xl border border-border/70 bg-muted/15">
          <button
            type="button"
            onClick={() => setCandidatesOpen((prev) => !prev)}
            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-semibold text-foreground hover:bg-muted/30"
          >
            <span className="inline-flex items-center gap-1.5">
              <ImagePlus className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Kaynaktan Çekilen Adaylar ({candidates.length})</span>
            </span>
            {candidatesOpen ? (
              <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            )}
          </button>

          {candidatesOpen && (
            <div className="grid gap-2.5 border-t border-border/60 p-3 sm:grid-cols-2 lg:grid-cols-3">
              {candidates.map((cand) => {
                const dims =
                  formatDims(cand.url) ||
                  (cand.width && cand.height ? `${cand.width}×${cand.height}` : null);
                const coverBusy = uploadingCandidateKey === `cover:${cand.url}`;
                const inlineBusy = uploadingCandidateKey === `inline:${cand.url}`;
                const anyBusy = uploadingCandidateKey !== null;

                return (
                  <article
                    key={cand.url}
                    className="flex flex-col justify-between gap-2 rounded-lg border border-border/60 bg-card p-2"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                          {CANDIDATE_SOURCE_LABELS[cand.source]}
                        </span>
                        <div className="flex items-center gap-1">
                          {dims && (
                            <span className="font-mono text-[10px] text-muted-foreground">
                              {dims}
                            </span>
                          )}
                          {cand.rejected_reason && (
                            <span
                              title={cand.rejected_reason}
                              className="max-w-[120px] truncate rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300"
                            >
                              {cand.rejected_reason}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="relative aspect-video w-full overflow-hidden rounded-md border border-border/50 bg-muted">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={cand.url}
                          alt={cand.alt || "Kaynak aday görsel"}
                          loading="lazy"
                          onLoad={(e) => recordDimensions(cand.url, e.currentTarget)}
                          className="h-full w-full object-cover"
                        />
                      </div>

                      {cand.alt && (
                        <p className="line-clamp-1 text-[10px] text-muted-foreground">
                          {cand.alt}
                        </p>
                      )}
                    </div>

                    <div className="flex gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={anyBusy}
                        onClick={() => handleCandidateAction(cand, "cover")}
                        className="h-7 flex-1 gap-1 px-2 text-[10px] font-medium"
                      >
                        {coverBusy && (
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                        )}
                        <span>Kapak Yap</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={anyBusy}
                        onClick={() => handleCandidateAction(cand, "inline")}
                        className="h-7 flex-1 gap-1 px-2 text-[10px] font-medium"
                      >
                        {inlineBusy && (
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                        )}
                        <span>Gövdeye Ekle</span>
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      <MediaLibraryModal
        isOpen={libraryTarget !== null}
        onClose={() => setLibraryTarget(null)}
        defaultFolder={folder}
        title={
          libraryTarget?.kind === "cover"
            ? "Kapak Görselini Medya Kütüphanesinden Seç"
            : "Gövde Görselini Medya Kütüphanesinden Değiştir"
        }
        onSelect={handleLibrarySelect}
      />
    </section>
  );
}
