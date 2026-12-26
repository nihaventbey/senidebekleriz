"use client";

import { useEffect, useId, useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  ChevronRight,
  CloudUpload,
  CheckCircle2,
  Crop,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Loader2,
  Upload,
  Sparkles,
  Move,
  RotateCcw,
  Crosshair,
  X,
} from "lucide-react";
import { toast } from "@/lib/toast";
import { AiImageModal } from "@/components/admin/ai-image-modal";
import {
  MediaLibraryModal,
  type MediaLibraryItem,
} from "@/components/admin/media-library-modal";
import {
  ImageCropModal,
  type CropConfirmResult,
} from "@/components/admin/image-crop-modal";
import {
  parseCoverImage,
  formatCoverImageUrl,
  DEFAULT_FOCAL_X,
  DEFAULT_FOCAL_Y,
} from "@/lib/media/cover-position";
import {
  isVerticalImage,
  probeImageDimensions,
  type BlurBackdropSpec,
  type CropRect,
} from "@/lib/media/crop-math";

type CoverImageInputProps = {
  value: string;
  onChange: (newUrl: string) => void;
  folder: "news" | "events" | "articles" | "places" | "cities" | "columns" | "authors" | "uploads";
  slugHint?: string;
  label?: string;
  name?: string;
  onOpenAiModal?: () => void;
  compact?: boolean;
  variant?: "cover" | "avatar";
};

function checkIsStoredWebp(url: string): boolean {
  if (!url) return false;
  const clean = url.split("#")[0];
  const isSupabase =
    clean.includes("/storage/v1/object/public/media") ||
    clean.includes("/storage/v1/object/authenticated/media");
  return isSupabase && /\.webp(\?|$)/i.test(clean);
}

const FOCAL_PRESETS = [
  { label: "⬆️ Üst (Kafa Payı)", x: 50, y: 10 },
  { label: "👤 Portre İdeal", x: 50, y: 22 },
  { label: "🎯 Tam Merkez", x: 50, y: 50 },
  { label: "⬇️ Alt Odak", x: 50, y: 80 },
] as const;

type PendingCropState = {
  sourceSrc: string;
  sourceFile?: File | null;
  objectUrlToRevoke?: string | null;
  isVertical: boolean;
  initialDimensions?: { width: number; height: number } | null;
};

export function CoverImageInput({
  value,
  onChange,
  folder,
  slugHint = "kapak",
  label = "Kapak Görseli URL",
  name = "cover_image",
  onOpenAiModal,
  compact = false,
  variant,
}: CoverImageInputProps) {
  const cropMode = variant ?? (folder === "authors" ? "avatar" : "cover");
  const isAvatar = cropMode === "avatar";

  const fileInputId = useId();
  const [transferring, setTransferring] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [cropSaving, setCropSaving] = useState(false);
  const [pendingCrop, setPendingCrop] = useState<PendingCropState | null>(null);
  const [previewVersion, setPreviewVersion] = useState<number>(0);
  const [isInternalAiModalOpen, setIsInternalAiModalOpen] = useState(false);
  const [isLibraryModalOpen, setIsLibraryModalOpen] = useState(false);
  const [showUrlRow, setShowUrlRow] = useState(false);
  const [previewRatio, setPreviewRatio] = useState<"16/9" | "21/9" | "1/1">(
    isAvatar ? "1/1" : "16/9"
  );
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    startX: number;
    startY: number;
  } | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  const revokeUrlRef = useRef<string | null>(null);
  useEffect(() => {
    revokeUrlRef.current = pendingCrop?.objectUrlToRevoke || null;
  }, [pendingCrop]);

  useEffect(() => {
    return () => {
      if (revokeUrlRef.current) {
        URL.revokeObjectURL(revokeUrlRef.current);
      }
    };
  }, []);

  function closeCropModal() {
    if (pendingCrop?.objectUrlToRevoke) {
      URL.revokeObjectURL(pendingCrop.objectUrlToRevoke);
    }
    setPendingCrop(null);
  }

  const parsed = parseCoverImage(value);
  const trimmed = parsed.src;
  const isExternalOrNonWebp =
    trimmed.startsWith("http") && !checkIsStoredWebp(trimmed);
  const isStoredWebp = checkIsStoredWebp(trimmed);
  const storedFileName = isStoredWebp
    ? trimmed.split("?")[0].split("/").pop() || "webp"
    : null;

  function updateFocalPoint(nextX: number, nextY: number) {
    if (!trimmed) return;
    const encoded = formatCoverImageUrl(trimmed, nextX, nextY, true);
    onChange(encoded);
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!trimmed) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startX: parsed.x,
      startY: parsed.y,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDragging || !dragStartRef.current || !previewContainerRef.current) {
      return;
    }
    const rect = previewContainerRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    // Dragging image down reveals top (decreases Y%); dragging right reveals left (decreases X%)
    const deltaXPercent = ((e.clientX - dragStartRef.current.clientX) / rect.width) * 100;
    const deltaYPercent = ((e.clientY - dragStartRef.current.clientY) / rect.height) * 100;

    const nextX = Math.max(0, Math.min(100, Math.round(dragStartRef.current.startX - deltaXPercent)));
    const nextY = Math.max(0, Math.min(100, Math.round(dragStartRef.current.startY - deltaYPercent)));
    updateFocalPoint(nextX, nextY);
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (isDragging) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture already lost
      }
      setIsDragging(false);
      dragStartRef.current = null;
    }
  }

  async function handleTransferUrl() {
    if (!trimmed) {
      toast.error("Önce bir görsel URL'si girin.");
      return;
    }

    setTransferring(true);
    try {
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrl: trimmed,
          folder,
          slugHint: slugHint || "kapak",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Görsel sunucuya aktarılamadı.");
      }

      const nextUrl = parsed.hasCustomPosition
        ? formatCoverImageUrl(data.url, parsed.x, parsed.y, true)
        : data.url;
      onChange(nextUrl);
      setPreviewVersion(Date.now());
      toast.success("Görsel başlık slug'ına göre WebP formatında (EXIF temiz) sunucuya aktarıldı!");
    } catch (err) {
      toast.error(
        "Sunucuya aktarılamadı",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setTransferring(false);
    }
  }

  async function uploadBinaryToServer(
    fileOrBlob: File | Blob,
    fileNameHint: string,
    crop?: CropRect,
    blurBackdrop?: BlurBackdropSpec
  ) {
    const formData = new FormData();
    formData.append("file", fileOrBlob, fileNameHint);
    formData.append("folder", folder);
    formData.append("slugHint", slugHint || fileNameHint.replace(/\.[^.]+$/, ""));
    if (crop) {
      formData.append("crop", JSON.stringify(crop));
    }
    if (blurBackdrop) {
      formData.append("blurBackdrop", JSON.stringify(blurBackdrop));
    }

    const res = await fetch("/api/admin/upload", {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Dosya yüklenemedi.");
    }
    return data.url as string;
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    try {
      const dims = await probeImageDimensions(objectUrl);
      const vertical = dims ? isVerticalImage(dims.width, dims.height) : false;

      if (isAvatar || vertical) {
        setPendingCrop({
          sourceSrc: objectUrl,
          sourceFile: file,
          objectUrlToRevoke: objectUrl,
          isVertical: vertical,
          initialDimensions: dims,
        });
        return;
      }

      URL.revokeObjectURL(objectUrl);
      setUploadingFile(true);
      const url = await uploadBinaryToServer(file, file.name);
      onChange(url);
      setPreviewVersion(Date.now());
      toast.success("Dosya başlık slug'ına göre WebP formatında (EXIF temiz) yüklendi!");
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      toast.error(
        "Görsel yüklenemedi",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setUploadingFile(false);
    }
  }

  async function handleCropConfirm(result: CropConfirmResult) {
    if (!pendingCrop) return;
    setCropSaving(true);
    try {
      if (pendingCrop.sourceFile) {
        let uploadedUrl: string;
        if (result.croppedBlob) {
          const ext = result.croppedBlob.type === "image/png" ? "png" : "webp";
          const safeSlug = slugHint || pendingCrop.sourceFile.name.replace(/\.[^.]+$/, "");
          uploadedUrl = await uploadBinaryToServer(
            result.croppedBlob,
            `${safeSlug}.${ext}`
          );
        } else {
          uploadedUrl = await uploadBinaryToServer(
            pendingCrop.sourceFile,
            pendingCrop.sourceFile.name,
            result.crop,
            result.blurBackdrop
          );
        }
        onChange(uploadedUrl);
        setPreviewVersion(Date.now());
        closeCropModal();
        toast.success(
          result.blurBackdrop
            ? "Görsel bulanık arka planla WebP formatında yüklendi!"
            : "Görsel kırpılarak WebP formatında yüklendi!"
        );
        return;
      }

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrl: pendingCrop.sourceSrc,
          folder,
          slugHint: slugHint || "kapak",
          crop: result.crop,
          blurBackdrop: result.blurBackdrop,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Görsel kırpılamadı.");
      }

      onChange(data.url);
      setPreviewVersion(Date.now());
      closeCropModal();
      toast.success(
        result.blurBackdrop
          ? "Görsel bulanık arka planla WebP formatında güncellendi!"
          : "Görsel kırpılarak WebP formatında güncellendi!"
      );
    } catch (err) {
      toast.error(
        "Kırpma kaydedilemedi",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setCropSaving(false);
    }
  }

  async function handleUploadOriginalWithoutCrop() {
    if (!pendingCrop?.sourceFile) return;
    setCropSaving(true);
    try {
      const url = await uploadBinaryToServer(
        pendingCrop.sourceFile,
        pendingCrop.sourceFile.name
      );
      onChange(url);
      setPreviewVersion(Date.now());
      closeCropModal();
      toast.success("Dosya orijinal oranıyla WebP formatında yüklendi!");
    } catch (err) {
      toast.error(
        "Görsel yüklenemedi",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setCropSaving(false);
    }
  }

  async function openCropForExistingUrl(explicitUrl?: string) {
    const targetSrc = explicitUrl ? parseCoverImage(explicitUrl).src : trimmed;
    if (!targetSrc) return;
    const dims = await probeImageDimensions(targetSrc);
    setPendingCrop({
      sourceSrc: targetSrc,
      sourceFile: null,
      objectUrlToRevoke: null,
      isVertical: dims ? isVerticalImage(dims.width, dims.height) : false,
      initialDimensions: dims,
    });
  }

  function handleSelectFromLibrary(item: MediaLibraryItem) {
    onChange(item.url);
    setPreviewVersion(Date.now());
    setShowUrlRow(false);
    toast.success("Kapak görseli medya kütüphanesinden seçildi.");
  }

  function handleSelectAndCropFromLibrary(item: MediaLibraryItem) {
    void openCropForExistingUrl(item.url);
  }

  const shouldShowUrlRow = showUrlRow || !trimmed || isExternalOrNonWebp;

  const previewSrc =
    trimmed && previewVersion
      ? `${trimmed}${trimmed.includes("?") ? "&" : "?"}v=${previewVersion}`
      : trimmed;

  const focalStudio = trimmed ? (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-muted-foreground">
          Kafa veya konuyu ortalamak için sürükleyin:
        </span>
        <div className="flex items-center gap-1">
          {isAvatar && (
            <button
              type="button"
              onClick={() => setPreviewRatio("1/1")}
              className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                previewRatio === "1/1"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              Profil (1:1)
            </button>
          )}
          <button
            type="button"
            onClick={() => setPreviewRatio("16/9")}
            className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition-colors ${
              previewRatio === "16/9"
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            Kart (16:9)
          </button>
          <button
            type="button"
            onClick={() => setPreviewRatio("21/9")}
            className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition-colors ${
              previewRatio === "21/9"
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            Hero (21:9)
          </button>
        </div>
      </div>

      <div className={compact ? "space-y-3" : "grid gap-4 md:grid-cols-12 items-center"}>
        <div className={compact ? "" : "md:col-span-7"}>
          <div
            ref={previewContainerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              aspectRatio:
                previewRatio === "1/1"
                  ? "1 / 1"
                  : previewRatio === "21/9"
                  ? "21 / 9"
                  : "16 / 9",
              maxWidth: previewRatio === "1/1" ? "220px" : undefined,
              marginInline: previewRatio === "1/1" ? "auto" : undefined,
            }}
            className={`group relative w-full overflow-hidden border border-border bg-black/40 select-none touch-none ${
              previewRatio === "1/1" ? "rounded-full" : "rounded-xl"
            } ${
              isDragging ? "cursor-grabbing ring-2 ring-primary" : "cursor-grab"
            }`}
            title="Fotoğrafı basılı tutup sürükleyerek yukarı/aşağı veya sağa/sola kaydırabilirsiniz"
          >
            <img
              src={previewSrc}
              alt="Kapak görseli kadraj önizleme"
              draggable={false}
              style={{ objectPosition: parsed.objectPosition }}
              className="h-full w-full object-cover pointer-events-none select-none"
              loading="lazy"
              referrerPolicy="no-referrer"
            />

            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-0 group-hover:opacity-60 transition-opacity">
              <div className="border-r border-b border-white/25" />
              <div className="border-r border-b border-white/25" />
              <div className="border-b border-white/25" />
              <div className="border-r border-b border-white/25" />
              <div className="border-r border-b border-white/25" />
              <div className="border-b border-white/25" />
              <div className="border-r border-white/25" />
              <div className="border-r border-white/25" />
              <div />
            </div>

            <div
              style={{ left: `${parsed.x}%`, top: `${parsed.y}%` }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-full bg-primary/80 text-white shadow-md ring-2 ring-white/90 transition-transform"
            >
              <Crosshair className="h-3.5 w-3.5" />
            </div>

            <div className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-black/70 backdrop-blur-xs px-2 py-0.5 text-[10px] font-medium text-white/90">
              Sürükleyerek hizalayın
            </div>
          </div>
        </div>

        <div className={compact ? "space-y-3" : "md:col-span-5 space-y-3"}>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-foreground">
                Dikey (Y):
              </span>
              <span className="font-mono text-muted-foreground">{parsed.y}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={parsed.y}
              onChange={(e) => updateFocalPoint(parsed.x, Number(e.target.value))}
              className="w-full accent-primary h-1.5 cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-foreground">
                Yatay (X):
              </span>
              <span className="font-mono text-muted-foreground">{parsed.x}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={parsed.x}
              onChange={(e) => updateFocalPoint(Number(e.target.value), parsed.y)}
              className="w-full accent-primary h-1.5 cursor-pointer"
            />
          </div>

          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {FOCAL_PRESETS.map((preset) => {
              const active = parsed.x === preset.x && parsed.y === preset.y;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => updateFocalPoint(preset.x, preset.y)}
                  className={`rounded-lg border px-2 py-1 text-[10px] font-semibold transition-all ${
                    active
                      ? "border-primary bg-primary/15 text-primary shadow-2xs"
                      : "border-border/70 bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
            {parsed.hasCustomPosition && (
              <button
                type="button"
                onClick={() => {
                  onChange(
                    formatCoverImageUrl(
                      trimmed,
                      DEFAULT_FOCAL_X,
                      DEFAULT_FOCAL_Y,
                      false
                    )
                  );
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-border/70 bg-background px-2 py-1 text-[10px] font-medium text-muted-foreground hover:text-foreground"
                title="Varsayılan portre kadrajına sıfırla"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                Sıfırla
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div className="space-y-3">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Label htmlFor={name} className="truncate text-xs font-semibold">
            {label}
          </Label>
          {isStoredWebp && (
            <Badge
              variant="secondary"
              className="max-w-[160px] shrink-0 gap-1 truncate border-0 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
              title={storedFileName || undefined}
            >
              <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {compact ? "WebP" : `WebP (${storedFileName})`}
              </span>
            </Badge>
          )}
        </div>
      </div>

      {/* Standardized 4-Source Toolbar */}
      <div
        className={
          compact
            ? "grid grid-cols-2 gap-1.5 sm:grid-cols-4"
            : "flex flex-wrap items-center gap-1.5"
        }
      >
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={uploadingFile || transferring || cropSaving}
          onClick={() => setIsLibraryModalOpen(true)}
          className="h-8 justify-center gap-1 px-2 text-[11px] font-semibold"
          title="Supabase medya kütüphanesinden görsel seç"
        >
          <FolderOpen className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span className="truncate">Kütüphane</span>
        </Button>

        <label
          htmlFor={fileInputId}
          className="inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-md border border-input bg-background px-2 text-[11px] font-semibold transition-colors hover:bg-accent hover:text-accent-foreground focus-within:ring-2 focus-within:ring-ring"
          title="Cihazdan görsel yükle (otomatik WebP)"
        >
          {uploadingFile ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">Yükle</span>
          <input
            id={fileInputId}
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={uploadingFile || cropSaving}
            onChange={handleFileUpload}
          />
        </label>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            if (onOpenAiModal) onOpenAiModal();
            else setIsInternalAiModalOpen(true);
          }}
          className="h-8 justify-center gap-1 border-primary/30 px-2 text-[11px] font-semibold text-primary hover:bg-primary/10"
          title="Yapay zeka ile konuya uygun görsel üret"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">AI Görsel</span>
        </Button>

        <Button
          type="button"
          variant={shouldShowUrlRow ? "secondary" : "outline"}
          size="sm"
          onClick={() => setShowUrlRow((prev) => !prev)}
          className="h-8 justify-center gap-1 px-2 text-[11px] font-semibold"
          title="Görsel bağlantısı (URL) gir veya düzenle"
        >
          <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">URL</span>
        </Button>
      </div>

      {/* Hidden input carries full value including #pos=X,Y for native FormData */}
      <input type="hidden" name={name} value={value} />

      {/* Preview + Single Clean Action Row */}
      {compact && (
        trimmed ? (
          <div className="space-y-2">
            {isAvatar ? (
              <div className="flex justify-center py-1">
                <div className="relative h-28 w-28 overflow-hidden rounded-full border-2 border-border/80 bg-muted/40 shadow-xs">
                  <img
                    src={previewSrc}
                    alt="Profil fotoğrafı önizleme"
                    style={{ objectPosition: parsed.objectPosition }}
                    className="h-full w-full object-cover"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                </div>
              </div>
            ) : (
              <div className="aspect-video w-full overflow-hidden rounded-xl border border-border/70 bg-muted/40">
                <img
                  src={previewSrc}
                  alt="Kapak görseli önizleme"
                  style={{ objectPosition: parsed.objectPosition }}
                  className="h-full w-full object-cover"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={uploadingFile || transferring || cropSaving}
                onClick={() => void openCropForExistingUrl()}
                className="h-7.5 flex-1 gap-1.5 text-[11px] font-semibold"
              >
                <Crop className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kırp / Blur</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={uploadingFile || transferring || cropSaving}
                onClick={() => {
                  onChange("");
                  setShowUrlRow(false);
                }}
                className="h-7.5 gap-1 px-2.5 text-[11px] text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kaldır</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/80 bg-muted/20 px-4 py-5 text-center">
            <ImageIcon className="h-5 w-5 text-muted-foreground/70" aria-hidden="true" />
            <p className="text-[11px] text-muted-foreground">
              {isAvatar
                ? "Kütüphaneden seçin, yükleyin veya bağlantı yapıştırın."
                : "Kütüphaneden seçin, yükleyin, AI üretin veya URL girin."}
            </p>
          </div>
        )
      )}

      {!compact && trimmed && (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploadingFile || transferring || cropSaving}
            onClick={() => void openCropForExistingUrl()}
            className="h-7.5 gap-1.5 text-xs font-semibold"
          >
            <Crop className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kırp / Blur</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={uploadingFile || transferring || cropSaving}
            onClick={() => {
              onChange("");
              setShowUrlRow(false);
            }}
            className="h-7.5 gap-1 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kaldır</span>
          </Button>
        </div>
      )}

      {/* URL Input Row (visible when toggled, empty, or external non-WebP URL) */}
      {shouldShowUrlRow && (
        <div className="flex gap-2">
          <Input
            id={name}
            type="url"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="https://... (Görsel bağlantısı)"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            className="h-9 flex-1 text-xs"
          />
          <Button
            type="button"
            variant={isExternalOrNonWebp ? "default" : "secondary"}
            size="sm"
            disabled={!trimmed || transferring}
            onClick={handleTransferUrl}
            className="h-9 shrink-0 gap-1.5 text-xs font-semibold"
            title="Görseli indirir, EXIF bilgilerini temizler, WebP formatına çevirip sunucuya kaydeder"
          >
            {transferring ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span className={compact ? "hidden sm:inline" : ""}>Aktarılıyor...</span>
              </>
            ) : (
              <>
                <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{compact ? "WebP Aktar" : "Sunucuya Aktar (WebP)"}</span>
              </>
            )}
          </Button>
        </div>
      )}

      {trimmed && (
        compact ? (
          <details className="admin-disclosure overflow-hidden rounded-xl border border-border/70 bg-muted/20">
            <summary className="flex cursor-pointer select-none items-center justify-between gap-2 px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted/40">
              <span className="flex items-center gap-1.5">
                <ChevronRight className="admin-disclosure-chevron h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                <Move className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Kadraj &amp; Kafa Payı</span>
              </span>
              <span className="rounded-full border border-border/70 bg-background px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                X: {parsed.x}% · Y: {parsed.y}%
              </span>
            </summary>
            <div className="border-t border-border/60 p-3">
              {focalStudio}
            </div>
          </details>
        ) : (
          <div className="rounded-2xl border border-border/70 bg-muted/20 p-3.5 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Move className="h-3.5 w-3.5 text-primary" />
              <span>Kadraj &amp; Kafa Payı Konumlandırma</span>
              <Badge variant="outline" className="text-[10px] font-mono px-1.5 py-0">
                X: {parsed.x}% · Y: {parsed.y}%
              </Badge>
            </div>
            {focalStudio}
          </div>
        )
      )}

      {!onOpenAiModal && (
        <AiImageModal
          isOpen={isInternalAiModalOpen}
          onClose={() => setIsInternalAiModalOpen(false)}
          onSelectImage={(newUrl) => {
            onChange(newUrl);
            setPreviewVersion(Date.now());
          }}
          initialTitle={slugHint?.replace(/[-_]/g, " ")}
        />
      )}

      <MediaLibraryModal
        isOpen={isLibraryModalOpen}
        onClose={() => setIsLibraryModalOpen(false)}
        defaultFolder={folder}
        title="Kapak Görseli Seç (Medya Kütüphanesi)"
        onSelect={handleSelectFromLibrary}
        onSelectAndCrop={handleSelectAndCropFromLibrary}
      />

      <ImageCropModal
        isOpen={Boolean(pendingCrop)}
        sourceSrc={pendingCrop?.sourceSrc || null}
        sourceFile={pendingCrop?.sourceFile || null}
        mode={cropMode}
        isVerticalSource={pendingCrop?.isVertical}
        initialDimensions={pendingCrop?.initialDimensions}
        busy={cropSaving}
        onClose={closeCropModal}
        onConfirmCrop={handleCropConfirm}
        onUploadOriginal={
          pendingCrop?.sourceFile ? handleUploadOriginalWithoutCrop : undefined
        }
      />
    </div>
  );
}
