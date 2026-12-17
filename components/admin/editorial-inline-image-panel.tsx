"use client";

import { useId, useRef, useState } from "react";
import {
  Crop,
  ImagePlus,
  Link2,
  Loader2,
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

type UploadFolder = "news" | "events" | "articles" | "columns";

type EditorialInlineImagePanelProps = {
  uploadFolder: UploadFolder;
  slugHint?: string;
  defaultAlt?: string;
  onInsert: (payload: { url: string; alt: string }) => void;
  onClose: () => void;
};

type PendingCropState = {
  sourceSrc: string;
  sourceFile: File | null;
  objectUrlToRevoke?: string;
  isVertical: boolean;
  initialDimensions?: { width: number; height: number } | null;
};

export function EditorialInlineImagePanel({
  uploadFolder,
  slugHint,
  defaultAlt = "",
  onInsert,
  onClose,
}: EditorialInlineImagePanelProps) {
  const urlInputId = useId();
  const altInputId = useId();
  const fileInputId = useId();
  const cropCheckboxId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [imageUrl, setImageUrl] = useState("");
  const [altText, setAltText] = useState(defaultAlt);
  const [openCropStudio, setOpenCropStudio] = useState(true);
  const [busyAction, setBusyAction] = useState<
    "url" | "file" | "crop" | null
  >(null);
  const [pendingCrop, setPendingCrop] = useState<PendingCropState | null>(null);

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
    });
    setImageUrl("");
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
      aria-label="Görsel Ekle ve WebP Dönüştürücü"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
          <ImagePlus className="h-4 w-4 text-primary" />
          <span>Görsel Ekle → WebP Dönüştür &amp; Sunucuya Yükle</span>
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

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label
            htmlFor={altInputId}
            className="block text-[11px] font-medium text-muted-foreground"
          >
            Görsel açıklaması (alt metin)
          </label>
          <Input
            id={altInputId}
            type="text"
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            placeholder="Örn. Sahne görünümü veya sergi detayı"
            disabled={isBusy}
            className="h-8 text-xs bg-background"
          />
        </div>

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
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/50">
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
