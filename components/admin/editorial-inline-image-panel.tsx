"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  Check,
  Crop,
  FolderOpen,
  ImagePlus,
  Link2,
  Loader2,
  RefreshCw,
  Search,
  Upload,
  X,
} from "lucide-react";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ImageCropModal,
  type CropConfirmResult,
} from "@/components/admin/image-crop-modal";
import {
  isVerticalImage,
  probeImageDimensions,
  type BlurBackdropSpec,
  type CropRect,
} from "@/lib/media/crop-math";
import {
  INLINE_IMAGE_ALIGN_OPTIONS,
  INLINE_IMAGE_SIZE_OPTIONS,
  type InlineImageAlign,
  type InlineImageSize,
} from "@/lib/media/inline-image-layout";
import { cn } from "@/lib/utils";

type UploadFolder = "news" | "events" | "articles" | "columns";
type PanelTab = "library" | "url" | "upload";

type MediaLibraryItem = {
  name: string;
  path: string;
  folder: string;
  url: string;
  updatedAt: string;
  size: number;
};

type EditorialInlineImagePanelProps = {
  uploadFolder: UploadFolder;
  slugHint?: string;
  defaultAlt?: string;
  onInsert: (payload: {
    url: string;
    alt: string;
    size: InlineImageSize;
    align: InlineImageAlign;
    caption?: string;
  }) => void;
  onClose: () => void;
};

type PendingCropState = {
  sourceSrc: string;
  sourceFile: File | null;
  objectUrlToRevoke?: string;
  isVertical: boolean;
  initialDimensions?: { width: number; height: number } | null;
};

const LIBRARY_FOLDERS = [
  { key: "all", label: "Tümü" },
  { key: "news", label: "Haberler" },
  { key: "events", label: "Etkinlikler" },
  { key: "articles", label: "Rehberler" },
  { key: "columns", label: "Köşe" },
  { key: "uploads", label: "Yüklemeler" },
  { key: "cities", label: "Şehirler" },
] as const;

export function EditorialInlineImagePanel({
  uploadFolder,
  slugHint,
  defaultAlt = "",
  onInsert,
  onClose,
}: EditorialInlineImagePanelProps) {
  const urlInputId = useId();
  const altInputId = useId();
  const captionInputId = useId();
  const fileInputId = useId();
  const cropCheckboxId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<PanelTab>("library");
  const [imageUrl, setImageUrl] = useState("");
  const [altText, setAltText] = useState(defaultAlt);
  const [captionText, setCaptionText] = useState("");
  const [selectedSize, setSelectedSize] = useState<InlineImageSize>("full");
  const [selectedAlign, setSelectedAlign] = useState<InlineImageAlign>("center");
  const [openCropStudio, setOpenCropStudio] = useState(true);
  const [busyAction, setBusyAction] = useState<
    "url" | "file" | "crop" | null
  >(null);
  const [pendingCrop, setPendingCrop] = useState<PendingCropState | null>(null);

  // Supabase media library state
  const [libraryFolder, setLibraryFolder] = useState<string>("all");
  const [libraryQuery, setLibraryQuery] = useState("");
  const [libraryItems, setLibraryItems] = useState<MediaLibraryItem[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [selectedLibraryItem, setSelectedLibraryItem] =
    useState<MediaLibraryItem | null>(null);

  const fetchLibrary = useCallback(async (folder: string, q: string) => {
    setLibraryLoading(true);
    setLibraryError(null);
    try {
      const params = new URLSearchParams({ folder, limit: "60" });
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/admin/media/library?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Medya kütüphanesi yüklenemedi.");
      }
      setLibraryItems(Array.isArray(data?.items) ? data.items : []);
    } catch (err) {
      setLibraryError(
        err instanceof Error ? err.message : "Medya kütüphanesi yüklenemedi."
      );
    } finally {
      setLibraryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab !== "library") return;
    const timer = window.setTimeout(() => {
      void fetchLibrary(libraryFolder, libraryQuery);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [activeTab, libraryFolder, libraryQuery, fetchLibrary]);

  function buildInlineSlugHint(baseHint?: string): string {
    const cleanBase = (baseHint || slugHint || "icerik")
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60);
    const stamp = Date.now().toString(36);
    return `${cleanBase || "icerik"}-ic-${stamp}`;
  }

  function closeCropModal() {
    if (pendingCrop?.objectUrlToRevoke) {
      URL.revokeObjectURL(pendingCrop.objectUrlToRevoke);
    }
    setPendingCrop(null);
  }

  async function uploadBinaryToServer(
    fileOrBlob: File | Blob,
    fileNameHint: string,
    crop?: CropRect,
    blurBackdrop?: BlurBackdropSpec
  ): Promise<string> {
    const formData = new FormData();
    formData.append("file", fileOrBlob, fileNameHint);
    formData.append("folder", uploadFolder);
    formData.append(
      "slugHint",
      buildInlineSlugHint(fileNameHint.replace(/\.[^.]+$/, ""))
    );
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
      throw new Error(data.error || "Görsel WebP formatına dönüştürülemedi.");
    }
    return data.url as string;
  }

  async function uploadRemoteUrlToServer(
    targetUrl: string,
    crop?: CropRect,
    blurBackdrop?: BlurBackdropSpec
  ): Promise<string> {
    const res = await fetch("/api/admin/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        imageUrl: targetUrl,
        folder: uploadFolder,
        slugHint: buildInlineSlugHint(),
        crop,
        blurBackdrop,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Görsel URL üzerinden yüklenemedi.");
    }
    return data.url as string;
  }

  function finishInsert(uploadedUrl: string, successMessage: string) {
    onInsert({
      url: uploadedUrl,
      alt: altText.trim() || defaultAlt.trim() || "İçerik görseli",
      size: selectedSize,
      align: selectedAlign,
      caption: captionText.trim() || undefined,
    });
    setImageUrl("");
    setCaptionText("");
    setSelectedLibraryItem(null);
    toast.success(successMessage);
    onClose();
  }

  async function handleDirectUrlUpload() {
    const trimmed = imageUrl.trim();
    if (!trimmed) {
      toast.error("Önce bir görsel URL'si girin.");
      return;
    }

    setBusyAction("url");
    try {
      const uploadedUrl = await uploadRemoteUrlToServer(trimmed);
      finishInsert(
        uploadedUrl,
        "Görsel WebP formatına (EXIF temiz) çevrilip sunucuya eklendi!"
      );
    } catch (err) {
      toast.error(
        "URL'den görsel eklenemedi",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setBusyAction(null);
    }
  }

  function handleOpenUrlCropModal() {
    const trimmed = imageUrl.trim();
    if (!trimmed) {
      toast.error("Önce bir görsel URL'si girin.");
      return;
    }
    setPendingCrop({
      sourceSrc: trimmed,
      sourceFile: null,
      isVertical: false,
      initialDimensions: null,
    });
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    try {
      const dims = await probeImageDimensions(objectUrl);
      const vertical = dims ? isVerticalImage(dims.width, dims.height) : false;

      if (openCropStudio || vertical) {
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
      setBusyAction("file");
      const uploadedUrl = await uploadBinaryToServer(file, file.name);
      finishInsert(
        uploadedUrl,
        "Görsel WebP formatında (EXIF temiz) sunucuya yüklendi!"
      );
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      toast.error(
        "Görsel yüklenemedi",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCropConfirm(result: CropConfirmResult) {
    if (!pendingCrop) return;
    setBusyAction("crop");
    try {
      let uploadedUrl: string;
      if (pendingCrop.sourceFile) {
        if (result.croppedBlob) {
          const ext = result.croppedBlob.type === "image/png" ? "png" : "webp";
          const baseName = pendingCrop.sourceFile.name.replace(/\.[^.]+$/, "");
          uploadedUrl = await uploadBinaryToServer(
            result.croppedBlob,
            `${baseName}.${ext}`
          );
        } else {
          uploadedUrl = await uploadBinaryToServer(
            pendingCrop.sourceFile,
            pendingCrop.sourceFile.name,
            result.crop,
            result.blurBackdrop
          );
        }
      } else {
        uploadedUrl = await uploadRemoteUrlToServer(
          pendingCrop.sourceSrc,
          result.crop,
          result.blurBackdrop
        );
      }

      closeCropModal();
      finishInsert(
        uploadedUrl,
        result.blurBackdrop
          ? "Görsel bulanık arka planla WebP formatında eklendi!"
          : "Görsel kırpılarak WebP formatında eklendi!"
      );
    } catch (err) {
      toast.error(
        "Görsel işlenemedi",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleUploadOriginalWithoutCrop() {
    if (!pendingCrop?.sourceFile) return;
    setBusyAction("crop");
    try {
      const uploadedUrl = await uploadBinaryToServer(
        pendingCrop.sourceFile,
        pendingCrop.sourceFile.name
      );
      closeCropModal();
      finishInsert(
        uploadedUrl,
        "Görsel kırpmadan WebP formatında sunucuya yüklendi!"
      );
    } catch (err) {
      toast.error(
        "Görsel yüklenemedi",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setBusyAction(null);
    }
  }

  const isBusy = busyAction !== null;

  return (
    <div
      className="rounded-xl border border-primary/25 bg-muted/30 p-3.5 space-y-3"
      role="region"
      aria-label="Görsel Ekle, Medya Kütüphanesi ve Boyutlandırma"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
          <ImagePlus className="h-4 w-4 text-primary" />
          <span>Metin İçi Görsel Ekle &amp; Boyutlandır</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={isBusy}
          className="inline-flex items-center justify-center rounded-md p-1 text-muted-foreground hover:bg-background hover:text-foreground transition-colors"
          aria-label="Görsel ekleme panelini kapat"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* 3-Tab Switcher */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border/60 bg-background p-1">
        <button
          type="button"
          onClick={() => setActiveTab("library")}
          className={cn(
            "inline-flex flex-1 min-w-[120px] items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors",
            activeTab === "library"
              ? "bg-primary text-primary-foreground shadow-2xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <FolderOpen className="h-3.5 w-3.5" />
          <span>Medya Kütüphanesi</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("url")}
          className={cn(
            "inline-flex flex-1 min-w-[110px] items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors",
            activeTab === "url"
              ? "bg-primary text-primary-foreground shadow-2xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <Link2 className="h-3.5 w-3.5" />
          <span>URL → WebP</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("upload")}
          className={cn(
            "inline-flex flex-1 min-w-[110px] items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors",
            activeTab === "upload"
              ? "bg-primary text-primary-foreground shadow-2xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <Upload className="h-3.5 w-3.5" />
          <span>Cihazdan Yükle</span>
        </button>
      </div>

      {/* Common Alt & Caption Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <label
            htmlFor={altInputId}
            className="block text-[11px] font-medium text-muted-foreground"
          >
            Alt metin (SEO &amp; erişilebilirlik)
          </label>
          <Input
            id={altInputId}
            type="text"
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            placeholder="Örn. Sergi salonundan detay görünümü"
            disabled={isBusy}
            className="h-8 text-xs bg-background"
          />
        </div>
        <div className="space-y-1">
          <label
            htmlFor={captionInputId}
            className="block text-[11px] font-medium text-muted-foreground"
          >
            Görsel altı açıklaması (isteğe bağlı)
          </label>
          <Input
            id={captionInputId}
            type="text"
            value={captionText}
            onChange={(e) => setCaptionText(e.target.value)}
            placeholder="Örn. Fotoğraf: Arşiv seçkisi, 2026"
            disabled={isBusy}
            className="h-8 text-xs bg-background"
          />
        </div>
      </div>

      {/* Size & Alignment Controls (applied to all 3 tabs) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/70 px-2.5 py-2">
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Boyut:
          </span>
          {INLINE_IMAGE_SIZE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setSelectedSize(opt.key)}
              className={cn(
                "rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors",
                selectedSize === opt.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border/70 bg-background text-muted-foreground hover:text-foreground"
              )}
            >
              {opt.shortLabel} ({opt.percentLabel})
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Hiza:
          </span>
          {INLINE_IMAGE_ALIGN_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setSelectedAlign(opt.key)}
              className={cn(
                "rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors",
                selectedAlign === opt.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border/70 bg-background text-muted-foreground hover:text-foreground"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab 1: Supabase Media Library Picker */}
      {activeTab === "library" && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {LIBRARY_FOLDERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setLibraryFolder(f.key)}
                  className={cn(
                    "rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors",
                    libraryFolder === f.key
                      ? "border-primary/60 bg-primary/12 text-primary"
                      : "border-border/60 bg-background text-muted-foreground hover:text-foreground"
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                <Input
                  value={libraryQuery}
                  onChange={(e) => setLibraryQuery(e.target.value)}
                  placeholder="Dosya ara..."
                  className="h-7 w-40 pl-6 text-[11px] bg-background"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void fetchLibrary(libraryFolder, libraryQuery)}
                disabled={libraryLoading}
                className="h-7 w-7 p-0"
                title="Yenile"
              >
                <RefreshCw
                  className={cn("h-3 w-3", libraryLoading && "animate-spin")}
                />
              </Button>
            </div>
          </div>

          {libraryError ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {libraryError}
            </p>
          ) : libraryLoading ? (
            <div className="flex h-36 items-center justify-center rounded-lg border border-border/60 bg-background/50 text-xs text-muted-foreground gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Supabase medya kütüphanesi yükleniyor...</span>
            </div>
          ) : libraryItems.length === 0 ? (
            <div className="flex h-28 items-center justify-center rounded-lg border border-dashed border-border/70 bg-background/40 text-xs text-muted-foreground">
              Bu klasörde eşleşen görsel bulunamadı.
            </div>
          ) : (
            <div className="max-h-60 overflow-y-auto rounded-lg border border-border/60 bg-background/50 p-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {libraryItems.map((item) => {
                  const isSelected = selectedLibraryItem?.path === item.path;
                  return (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => {
                        setSelectedLibraryItem(item);
                        if (!altText.trim() || altText === defaultAlt) {
                          const guess = item.name
                            .replace(/\.[^.]+$/, "")
                            .replace(/[-_]+/g, " ")
                            .trim();
                          if (guess.length >= 3) setAltText(guess);
                        }
                      }}
                      className={cn(
                        "group relative overflow-hidden rounded-lg border text-left transition-all",
                        isSelected
                          ? "border-primary ring-2 ring-primary/40 shadow-sm"
                          : "border-border/60 hover:border-primary/50"
                      )}
                      title={item.path}
                    >
                      <div className="aspect-[16/10] w-full overflow-hidden bg-muted">
                        <img
                          src={item.url}
                          alt={item.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                      </div>
                      {isSelected && (
                        <span className="absolute right-1.5 top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                      <p className="truncate bg-card px-1.5 py-1 text-[10px] font-medium text-foreground">
                        {item.name}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <span className="truncate text-[11px] text-muted-foreground">
              {selectedLibraryItem
                ? `Seçili: ${selectedLibraryItem.path}`
                : "Eklemek istediğiniz görseli seçin."}
            </span>
            <Button
              type="button"
              size="sm"
              disabled={!selectedLibraryItem}
              onClick={() => {
                if (!selectedLibraryItem) return;
                finishInsert(
                  selectedLibraryItem.url,
                  "Görsel medya kütüphanesinden metne eklendi!"
                );
              }}
              className="h-8 px-3 text-xs font-semibold"
            >
              Seçili Görseli Ekle
            </Button>
          </div>
        </div>
      )}

      {/* Tab 2: URL -> WebP */}
      {activeTab === "url" && (
        <div className="space-y-1.5">
          <label
            htmlFor={urlInputId}
            className="block text-[11px] font-medium text-muted-foreground"
          >
            Harici Görsel URL&apos;si (WebP olarak sunucuya aktarılır)
          </label>
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Link2 className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                id={urlInputId}
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleDirectUrlUpload();
                  }
                }}
                placeholder="https://ornek.com/gorsel.jpg"
                disabled={isBusy}
                className="h-8 pl-8 text-xs bg-background"
              />
            </div>
            <Button
              type="button"
              size="sm"
              onClick={handleDirectUrlUpload}
              disabled={isBusy || !imageUrl.trim()}
              className="h-8 px-2.5 text-xs shrink-0"
            >
              {busyAction === "url" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
              ) : (
                <Upload className="h-3.5 w-3.5 mr-1" />
              )}
              WebP Ekle
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleOpenUrlCropModal}
              disabled={isBusy || !imageUrl.trim()}
              className="h-8 px-2 text-xs shrink-0"
              title="URL görselini kırp veya dikey görsele bulanık arka plan ekle"
            >
              <Crop className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Tab 3: Upload from Device */}
      {activeTab === "upload" && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <label
            htmlFor={cropCheckboxId}
            className="inline-flex items-center gap-2 text-[11px] text-muted-foreground cursor-pointer select-none"
          >
            <input
              id={cropCheckboxId}
              type="checkbox"
              checked={openCropStudio}
              onChange={(e) => setOpenCropStudio(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-border accent-primary"
            />
            <span>
              Dosya yüklerken kırpma / bulanık arka plan penceresini aç
            </span>
          </label>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              id={fileInputId}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
              onChange={handleFileSelect}
              className="hidden"
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={isBusy}
              onClick={() => fileInputRef.current?.click()}
              className="h-8 text-xs"
            >
              {busyAction === "file" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
              ) : (
                <Upload className="h-3.5 w-3.5 mr-1.5" />
              )}
              Cihazdan Seç → WebP Yükle
            </Button>
          </div>
        </div>
      )}

      <ImageCropModal
        isOpen={Boolean(pendingCrop)}
        sourceSrc={pendingCrop?.sourceSrc || null}
        sourceFile={pendingCrop?.sourceFile || null}
        mode="cover"
        isVerticalSource={pendingCrop?.isVertical}
        initialDimensions={pendingCrop?.initialDimensions}
        busy={busyAction === "crop"}
        onClose={closeCropModal}
        onConfirmCrop={handleCropConfirm}
        onUploadOriginal={
          pendingCrop?.sourceFile ? handleUploadOriginalWithoutCrop : undefined
        }
      />
    </div>
  );
}
