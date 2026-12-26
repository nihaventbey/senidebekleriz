"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Crop, FolderOpen, Loader2, Sparkles, Upload, X, Wand2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { AiImageModal } from "@/components/admin/ai-image-modal";
import { MediaLibraryModal } from "@/components/admin/media-library-modal";
import {
  ImageCropModal,
  type CropConfirmResult,
} from "@/components/admin/image-crop-modal";
import { parseCoverImage } from "@/lib/media/cover-position";
import { isVerticalImage, probeImageDimensions } from "@/lib/media/crop-math";

const SOURCE_LABELS: Record<string, string> = {
  manual: "Manuel",
  wikimedia: "Wikimedia",
  ai: "AI Görsel",
  import: "İçe aktarım",
};

type CoverImageFieldProps = {
  name?: string;
  defaultValue?: string | null;
  source?: string | null;
  folder: string;
  slug: string;
  label?: string;
  /** Şehir kapakları için Wikimedia öneri API'sini etkinleştirir */
  wikimediaSuggest?: boolean;
};

export function CoverImageField({
  name = "cover_image",
  defaultValue = "",
  source,
  folder,
  slug,
  label = "Kapak Görseli",
  wikimediaSuggest = false,
}: CoverImageFieldProps) {
  const [value, setValue] = useState(defaultValue || "");
  const [sourceLabel, setSourceLabel] = useState(source || "");
  const [suggestionNote, setSuggestionNote] = useState<string | null>(null);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isLibraryModalOpen, setIsLibraryModalOpen] = useState(false);
  const [uploading, startUpload] = useTransition();
  const [suggesting, startSuggest] = useTransition();
  const [cropSaving, setCropSaving] = useState(false);
  const [pendingCrop, setPendingCrop] = useState<{
    sourceSrc: string;
    sourceFile?: File | null;
    objectUrlToRevoke?: string | null;
    isVertical: boolean;
    initialDimensions?: { width: number; height: number } | null;
  } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const displaySource = sourceLabel || source;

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

  function uploadFileDirect(fileOrBlob: File | Blob, fileNameHint: string) {
    startUpload(async () => {
      try {
        const body = new FormData();
        body.set("file", fileOrBlob, fileNameHint);
        body.set("folder", folder);
        body.set("slug", slug);

        const res = await fetch("/api/admin/media", {
          method: "POST",
          body,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Yükleme başarısız");

        setValue(data.url);
        setSourceLabel("manual");
        setSuggestionNote(null);
        toast.success("Görsel yüklendi");
      } catch (error) {
        toast.error(
          "Yüklenemedi",
          error instanceof Error ? error.message : undefined
        );
      }
    });
  }

  async function handleFileSelection(file: File) {
    const objectUrl = URL.createObjectURL(file);
    const dims = await probeImageDimensions(objectUrl);
    const vertical = dims ? isVerticalImage(dims.width, dims.height) : false;

    if (vertical) {
      setPendingCrop({
        sourceSrc: objectUrl,
        sourceFile: file,
        objectUrlToRevoke: objectUrl,
        isVertical: true,
        initialDimensions: dims,
      });
      return;
    }

    URL.revokeObjectURL(objectUrl);
    uploadFileDirect(file, file.name);
  }

  async function handleCropConfirm(result: CropConfirmResult) {
    if (!pendingCrop) return;
    setCropSaving(true);
    try {
      if (pendingCrop.sourceFile) {
        const body = new FormData();
        if (result.croppedBlob) {
          const ext = result.croppedBlob.type === "image/png" ? "png" : "webp";
          body.set("file", result.croppedBlob, `${slug || "kapak"}.${ext}`);
        } else {
          body.set("file", pendingCrop.sourceFile, pendingCrop.sourceFile.name);
          body.set("crop", JSON.stringify(result.crop));
          if (result.blurBackdrop) {
            body.set("blurBackdrop", JSON.stringify(result.blurBackdrop));
          }
        }
        body.set("folder", folder);
        body.set("slugHint", slug || "kapak");

        const res = await fetch("/api/admin/upload", {
          method: "POST",
          body,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Kırpma yüklenemedi");

        setValue(data.url);
        setSourceLabel("manual");
        setSuggestionNote(null);
        closeCropModal();
        toast.success(
          result.blurBackdrop
            ? "Görsel bulanık arka planla yüklendi"
            : "Görsel kırpılarak yüklendi"
        );
        return;
      }

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrl: pendingCrop.sourceSrc,
          folder,
          slugHint: slug || "kapak",
          crop: result.crop,
          blurBackdrop: result.blurBackdrop,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Görsel kırpılamadı");

      setValue(data.url);
      setSourceLabel("manual");
      setSuggestionNote(null);
      closeCropModal();
      toast.success(
        result.blurBackdrop
          ? "Görsel bulanık arka planla güncellendi"
          : "Görsel kırpılarak güncellendi"
      );
    } catch (error) {
      toast.error(
        "Kırpılamadı",
        error instanceof Error ? error.message : undefined
      );
    } finally {
      setCropSaving(false);
    }
  }

  function handleUploadOriginal() {
    if (!pendingCrop?.sourceFile) return;
    const file = pendingCrop.sourceFile;
    closeCropModal();
    uploadFileDirect(file, file.name);
  }

  async function openCropForExistingUrl(explicitUrl?: string) {
    const cleanSrc = explicitUrl
      ? parseCoverImage(explicitUrl).src
      : parseCoverImage(value).src;
    if (!cleanSrc) return;
    const dims = await probeImageDimensions(cleanSrc);
    setPendingCrop({
      sourceSrc: cleanSrc,
      sourceFile: null,
      objectUrlToRevoke: null,
      isVertical: dims ? isVerticalImage(dims.width, dims.height) : false,
      initialDimensions: dims,
    });
  }

  function suggestWikimedia(apply: boolean) {
    if (!wikimediaSuggest || folder !== "cities") return;

    startSuggest(async () => {
      try {
        const res = await fetch("/api/admin/suggest-city-cover", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug, apply }),
        });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "Öneri alınamadı");
        }

        if (apply && data.url) {
          setValue(data.url);
          setSourceLabel("wikimedia");
          setSuggestionNote(data.note || null);
          toast.success("Wikimedia kapak uygulandı");
          return;
        }

        if (data.url) {
          setValue(data.url);
          setSourceLabel("wikimedia");
          setSuggestionNote(
            data.note
              ? `${data.source}: ${data.note} (önizleme — kaydetmek için formu gönderin)`
              : `${data.source} (önizleme — kaydetmek için formu gönderin)`
          );
          toast.success("Wikimedia önerisi yüklendi");
        }
      } catch (error) {
        toast.error(
          "Öneri alınamadı",
          error instanceof Error ? error.message : undefined
        );
      }
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor={name}>{label}</Label>
        {displaySource && SOURCE_LABELS[displaySource] && (
          <Badge variant="secondary" className="text-[10px]">
            Kaynak: {SOURCE_LABELS[displaySource]}
          </Badge>
        )}
      </div>

      <input type="hidden" name={name} value={value} />

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Input
          id={name}
          type="url"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setSuggestionNote(null);
          }}
          placeholder="https://... veya dosya yükleyin"
          className="min-w-0 flex-1"
        />
        {wikimediaSuggest && folder === "cities" && (
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => suggestWikimedia(false)}
              disabled={suggesting || uploading}
              className="shrink-0"
            >
              {suggesting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-4 w-4" />
              )}
              Wikimedia öner
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => suggestWikimedia(true)}
              disabled={suggesting || uploading}
              className="shrink-0"
            >
              Uygula ve kaydet
            </Button>
          </>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFileSelection(file);
            e.target.value = "";
          }}
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => setIsLibraryModalOpen(true)}
          className="shrink-0 gap-1.5 text-xs font-semibold"
        >
          <FolderOpen className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Kütüphane
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={() => setIsAiModalOpen(true)}
          className="shrink-0 text-xs font-semibold gap-1 text-primary border-primary/30 hover:bg-primary/5"
        >
          <Wand2 className="h-3.5 w-3.5 text-primary" />
          AI Görsel
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={() => fileRef.current?.click()}
          disabled={uploading || cropSaving}
          className="shrink-0"
        >
          {uploading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Upload className="mr-2 h-4 w-4" />
          )}
          Yükle
        </Button>
        {value && (
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => void openCropForExistingUrl()}
              disabled={uploading || cropSaving}
              className="shrink-0"
            >
              <Crop className="mr-2 h-4 w-4" />
              Kırp
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setValue("");
                setSuggestionNote(null);
              }}
              className="shrink-0"
            >
              <X className="mr-2 h-4 w-4" />
              Kaldır
            </Button>
          </>
        )}
      </div>

      {suggestionNote && (
        <p className="text-xs text-muted-foreground">{suggestionNote}</p>
      )}

      {value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={value}
          alt="Kapak önizleme"
          className="mt-2 h-40 w-full max-w-md rounded-lg border object-cover"
          referrerPolicy="no-referrer"
        />
      )}

      <AiImageModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        onSelectImage={(url) => {
          setValue(url);
          setSourceLabel("ai");
          setSuggestionNote("AI tarafından üretildi (kaydetmek için formu gönderin)");
        }}
        initialTitle={slug}
      />

      <MediaLibraryModal
        isOpen={isLibraryModalOpen}
        onClose={() => setIsLibraryModalOpen(false)}
        defaultFolder={folder}
        title="Kapak Görseli Seç (Medya Kütüphanesi)"
        onSelect={(item) => {
          setValue(item.url);
          setSourceLabel("manual");
          setSuggestionNote("Medya kütüphanesinden seçildi (kaydetmek için formu gönderin)");
        }}
        onSelectAndCrop={(item) => {
          void openCropForExistingUrl(item.url);
        }}
      />

      <ImageCropModal
        isOpen={Boolean(pendingCrop)}
        sourceSrc={pendingCrop?.sourceSrc || null}
        sourceFile={pendingCrop?.sourceFile || null}
        mode="cover"
        isVerticalSource={pendingCrop?.isVertical}
        initialDimensions={pendingCrop?.initialDimensions}
        busy={cropSaving}
        onClose={closeCropModal}
        onConfirmCrop={handleCropConfirm}
        onUploadOriginal={
          pendingCrop?.sourceFile ? handleUploadOriginal : undefined
        }
      />
    </div>
  );
}
