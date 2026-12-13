"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Check,
  Crop,
  Loader2,
  Move,
  RotateCcw,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AVATAR_CROP_PRESETS,
  COVER_CROP_PRESETS,
  computeCoverFit,
  computeOffsetForFocalPreset,
  computePixelExtractRect,
  probeImageDimensions,
  type CropRect,
} from "@/lib/media/crop-math";

export type CropConfirmResult = {
  crop: CropRect;
  croppedBlob?: Blob;
  aspectId: string;
};

type ImageCropModalProps = {
  isOpen: boolean;
  sourceSrc: string | null;
  sourceFile?: File | null;
  mode: "cover" | "avatar";
  isVerticalSource?: boolean;
  initialDimensions?: { width: number; height: number } | null;
  busy?: boolean;
  onClose: () => void;
  onConfirmCrop: (result: CropConfirmResult) => Promise<void> | void;
  onUploadOriginal?: () => Promise<void> | void;
};

const QUICK_FOCALS = [
  { label: "⬆️ Üst", x: 50, y: 8 },
  { label: "👤 Portre", x: 50, y: 22 },
  { label: "🎯 Merkez", x: 50, y: 50 },
  { label: "⬇️ Alt", x: 50, y: 88 },
] as const;

function exportCanvasBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

export function ImageCropModal({
  isOpen,
  sourceSrc,
  sourceFile,
  mode,
  isVerticalSource,
  initialDimensions,
  busy = false,
  onClose,
  onConfirmCrop,
  onUploadOriginal,
}: ImageCropModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const presets = mode === "avatar" ? AVATAR_CROP_PRESETS : COVER_CROP_PRESETS;
  const defaultPresetId = mode === "avatar" ? "1:1" : "16:9";

  const [aspectId, setAspectId] = useState<string>(defaultPresetId);
  const [zoom, setZoom] = useState<number>(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({
    w: 0,
    h: 0,
  });
  const [frameSize, setFrameSize] = useState<{ w: number; h: number }>({
    w: 360,
    h: 240,
  });
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    startOffsetX: number;
    startOffsetY: number;
  } | null>(null);
  const initializedImageKeyRef = useRef<string>("");

  const activePreset =
    presets.find((p) => p.id === aspectId) || presets[0];

  // Sync open/close with native <dialog>.showModal()
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && sourceSrc) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen, sourceSrc]);

  // Reset preset and zoom whenever modal opens for a new mode/source,
  // preserving already-decoded or pre-probed natural dimensions so coverFit never gets stuck at 0x0.
  useEffect(() => {
    if (!isOpen || !sourceSrc) return;
    let cancelled = false;

    initializedImageKeyRef.current = "";
    setAspectId(mode === "avatar" ? "1:1" : "16:9");
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setLocalError(null);

    const imgEl = imgRef.current;
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
      setNaturalSize({ w: imgEl.naturalWidth, h: imgEl.naturalHeight });
    } else if (
      initialDimensions &&
      initialDimensions.width > 0 &&
      initialDimensions.height > 0
    ) {
      setNaturalSize({
        w: initialDimensions.width,
        h: initialDimensions.height,
      });
    } else {
      setNaturalSize({ w: 0, h: 0 });
    }

    probeImageDimensions(sourceSrc).then((dims) => {
      if (cancelled || !dims) return;
      setNaturalSize((prev) =>
        prev.w === dims.width && prev.h === dims.height
          ? prev
          : { w: dims.width, h: dims.height }
      );
    });

    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    sourceSrc,
    mode,
    initialDimensions?.width,
    initialDimensions?.height,
  ]);

  // Track rendered crop frame dimensions cleanly for accurate pan math
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !isOpen) return;

    const updateFrame = () => {
      const rect = frame.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        setFrameSize({ w: rect.width, h: rect.height });
      }
    };

    updateFrame();
    const rafId = window.requestAnimationFrame(updateFrame);
    const observer = new ResizeObserver(updateFrame);
    observer.observe(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [isOpen, aspectId]);

  const detectedVertical =
    isVerticalSource ??
    (naturalSize.w > 0 && naturalSize.h > naturalSize.w * 1.02);

  // Initialize ideal portrait/upper-third focal position once image dimensions load
  useEffect(() => {
    if (!isOpen || naturalSize.w <= 0 || frameSize.w <= 0) return;
    const key = `${sourceSrc || ""}:${aspectId}:${mode}`;
    if (initializedImageKeyRef.current === key) return;
    initializedImageKeyRef.current = key;

    const initialFocalY = mode === "avatar" ? 25 : detectedVertical ? 22 : 50;
    const presetOffsets = computeOffsetForFocalPreset({
      imgW: naturalSize.w,
      imgH: naturalSize.h,
      frameW: frameSize.w,
      frameH: frameSize.h,
      zoom: 1,
      focalX: 50,
      focalY: initialFocalY,
    });
    setOffset({ x: presetOffsets.offsetX, y: presetOffsets.offsetY });
    setZoom(1);
  }, [isOpen, sourceSrc, aspectId, mode, detectedVertical, naturalSize.w, naturalSize.h, frameSize.w, frameSize.h]);

  const coverFit = useMemo(() => {
    if (naturalSize.w <= 0 || naturalSize.h <= 0) {
      return null;
    }
    return computeCoverFit({
      imgW: naturalSize.w,
      imgH: naturalSize.h,
      frameW: frameSize.w,
      frameH: frameSize.h,
      zoom,
      offsetX: offset.x,
      offsetY: offset.y,
    });
  }, [naturalSize.w, naturalSize.h, frameSize.w, frameSize.h, zoom, offset.x, offset.y]);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!coverFit || busy) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startOffsetX: coverFit.offsetX,
      startOffsetY: coverFit.offsetY,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDragging || !dragStartRef.current || !coverFit) return;
    const dx = e.clientX - dragStartRef.current.clientX;
    const dy = e.clientY - dragStartRef.current.clientY;
    const nextFit = computeCoverFit({
      imgW: naturalSize.w,
      imgH: naturalSize.h,
      frameW: frameSize.w,
      frameH: frameSize.h,
      zoom,
      offsetX: dragStartRef.current.startOffsetX + dx,
      offsetY: dragStartRef.current.startOffsetY + dy,
    });
    setOffset({ x: nextFit.offsetX, y: nextFit.offsetY });
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (isDragging) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture already released
      }
      setIsDragging(false);
      dragStartRef.current = null;
    }
  }

  function handleWheelZoom(e: React.WheelEvent<HTMLDivElement>) {
    if (!coverFit || busy) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom((prev) => Math.max(1, Math.min(3, Number((prev + delta).toFixed(2)))));
  }

  function applyQuickFocal(focalX: number, focalY: number) {
    if (naturalSize.w <= 0) return;
    const next = computeOffsetForFocalPreset({
      imgW: naturalSize.w,
      imgH: naturalSize.h,
      frameW: frameSize.w,
      frameH: frameSize.h,
      zoom,
      focalX,
      focalY,
    });
    setOffset({ x: next.offsetX, y: next.offsetY });
  }

  function handlePresetSelect(nextAspectId: string) {
    initializedImageKeyRef.current = "";
    setAspectId(nextAspectId);
  }

  async function handleConfirm() {
    if (!coverFit || busy) return;
    setLocalError(null);

    let croppedBlob: Blob | undefined;

    if (sourceFile && imgRef.current && naturalSize.w > 0 && naturalSize.h > 0) {
      try {
        const pxRect = computePixelExtractRect(
          coverFit.cropRect,
          naturalSize.w,
          naturalSize.h
        );
        const maxOutDim = mode === "avatar" ? 800 : 1600;
        const scale = Math.min(
          1,
          maxOutDim / Math.max(pxRect.width, pxRect.height)
        );
        const outW = Math.max(1, Math.round(pxRect.width * scale));
        const outH = Math.max(1, Math.round(pxRect.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext("2d");

        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(
            imgRef.current,
            pxRect.left,
            pxRect.top,
            pxRect.width,
            pxRect.height,
            0,
            0,
            outW,
            outH
          );
          const webpBlob = await exportCanvasBlob(canvas, "image/webp", 0.9);
          croppedBlob =
            webpBlob || (await exportCanvasBlob(canvas, "image/png")) || undefined;
        }
      } catch {
        // Fallback: upload original file + normalized crop coordinates for Sharp server-side extraction
        croppedBlob = undefined;
      }
    }

    await onConfirmCrop({
      crop: coverFit.cropRect,
      croppedBlob,
      aspectId: activePreset.id,
    });
  }

  const pxOutputPreview = useMemo(() => {
    if (!coverFit || naturalSize.w <= 0 || naturalSize.h <= 0) return null;
    return computePixelExtractRect(coverFit.cropRect, naturalSize.w, naturalSize.h);
  }, [coverFit, naturalSize.w, naturalSize.h]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        if (busy) {
          e.preventDefault();
        }
      }}
      onClose={() => {
        if (isOpen && !busy) {
          onClose();
        }
      }}
      className="m-auto w-[min(94vw,42rem)] max-h-[92dvh] overflow-y-auto rounded-2xl border border-border bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-xs"
    >
      <div className="flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border/70 bg-muted/40 px-5 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Crop className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 id={titleId} className="text-sm font-bold text-foreground truncate">
                {mode === "avatar"
                  ? "Yazar Profil Fotoğrafını Kırp"
                  : "Görseli Kırp ve Kadrajı Ayarla"}
              </h1>
              <p className="text-[11px] text-muted-foreground truncate">
                {mode === "avatar"
                  ? "Dairesel profil görünümü için yüz veya konuyu merkeze hizalayın."
                  : "Dikey veya geniş görselleri hedef kart/hero oranına göre kırpın."}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Kırpma penceresini kapat"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-5">
          {/* Vertical notice & resolution badge */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {presets.map((preset) => {
                const isActive = activePreset.id === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={busy}
                    onClick={() => handlePresetSelect(preset.id)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      isActive
                        ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                        : "border-border/80 bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {naturalSize.w > 0 && (
              <span className="rounded-md border border-border/70 bg-muted/40 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                {detectedVertical ? "Dikey" : "Yatay"} · {naturalSize.w}×{naturalSize.h}
                {pxOutputPreview
                  ? ` → ${pxOutputPreview.width}×${pxOutputPreview.height}`
                  : ""}
              </span>
            )}
          </div>

          {detectedVertical && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200">
              Dikey görsel algılandı
              {naturalSize.w > 0 && naturalSize.h > 0
                ? ` (${naturalSize.w}×${naturalSize.h} px)`
                : ""}
              . İçerik kartlarında kafa/konu kesilmemesi için sürükleyerek kırpma alanını seçebilir veya alttaki <strong>4:5 / 3:4</strong> oranlarından birine geçebilirsiniz.
            </div>
          )}

          {/* Interactive crop frame */}
          <div className="flex justify-center rounded-xl border border-border/80 bg-neutral-950/90 p-3 sm:p-4">
            <div
              ref={frameRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onWheel={handleWheelZoom}
              style={{
                aspectRatio: `${activePreset.ratio}`,
                width:
                  activePreset.ratio < 1
                    ? "min(100%, 260px)"
                    : activePreset.ratio === 1
                    ? "min(100%, 320px)"
                    : "100%",
                maxHeight: "340px",
              }}
              className={`relative overflow-hidden rounded-xl border border-white/25 bg-black select-none touch-none ${
                isDragging ? "cursor-grabbing ring-2 ring-primary" : "cursor-grab"
              }`}
              title="Görseli sürükleyerek hizalayın, fare tekerleğiyle yakınlaştırın"
            >
              {sourceSrc && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  key={sourceSrc}
                  ref={imgRef}
                  src={sourceSrc}
                  alt="Kırpma önizleme görseli"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  onLoad={(e) => {
                    const el = e.currentTarget;
                    if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                      setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
                      setLocalError(null);
                    }
                  }}
                  onError={() =>
                    setLocalError(
                      "Görsel önizlemesi yüklenemedi. Yine de doğrudan URL aktarımı yapabilirsiniz."
                    )
                  }
                  style={
                    coverFit
                      ? {
                          width: `${coverFit.dispW}px`,
                          height: `${coverFit.dispH}px`,
                          maxWidth: "none",
                          maxHeight: "none",
                          left: "50%",
                          top: "50%",
                          transform: `translate(calc(-50% + ${coverFit.offsetX}px), calc(-50% + ${coverFit.offsetY}px))`,
                        }
                      : {
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                        }
                  }
                  className="pointer-events-none absolute select-none"
                />
              )}

              {/* Circular avatar vignette overlay for avatar / 1:1 profile framing */}
              {(mode === "avatar" || activePreset.id === "1:1") && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.48)]"
                />
              )}

              {/* Rule-of-thirds grid overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-45"
              >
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

              <div className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-xs">
                <Move className="h-3 w-3" aria-hidden="true" />
                <span>Sürükleyerek konumlandırın</span>
              </div>
            </div>
          </div>

          {localError && (
            <p className="text-xs font-medium text-destructive">{localError}</p>
          )}

          {/* Controls: Zoom + Quick Focal Presets + Mini Avatar Preview */}
          <div className="grid gap-3 rounded-xl border border-border/70 bg-muted/25 p-3 sm:grid-cols-12 sm:items-center">
            <div className="space-y-1.5 sm:col-span-6">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-foreground">Yakınlaştırma</span>
                <span className="font-mono text-muted-foreground">
                  {zoom.toFixed(2)}×
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy || zoom <= 1}
                  onClick={() =>
                    setZoom((z) => Math.max(1, Number((z - 0.15).toFixed(2))))
                  }
                  aria-label="Uzaklaştır"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:text-foreground disabled:opacity-40"
                >
                  <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.02}
                  value={zoom}
                  disabled={busy}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  aria-label="Yakınlaştırma oranı"
                  className="h-1.5 w-full cursor-pointer accent-primary"
                />
                <button
                  type="button"
                  disabled={busy || zoom >= 3}
                  onClick={() =>
                    setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))
                  }
                  aria-label="Yakınlaştır"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:text-foreground disabled:opacity-40"
                >
                  <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:col-span-6 sm:justify-end">
              {QUICK_FOCALS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  disabled={busy || naturalSize.w <= 0}
                  onClick={() => applyQuickFocal(preset.x, preset.y)}
                  className="rounded-lg border border-border/70 bg-background px-2 py-1 text-[10px] font-semibold text-muted-foreground hover:text-foreground"
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setZoom(1);
                  applyQuickFocal(50, mode === "avatar" ? 25 : detectedVertical ? 22 : 50);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-border/70 bg-background px-2 py-1 text-[10px] font-medium text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Sıfırla
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 bg-muted/40 px-5 py-3.5">
          <div>
            {sourceFile && onUploadOriginal && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={onUploadOriginal}
                className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Kırpmadan Yükle
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={onClose}
              className="h-8 text-xs"
            >
              Vazgeç
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={busy || !coverFit}
              onClick={handleConfirm}
              className="h-8 gap-1.5 text-xs font-semibold"
              autoFocus
            >
              {busy ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Kaydediliyor...</span>
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kırp ve Uygula</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
