"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";

type LightboxItem = {
  src: string;
  alt: string;
  caption: string;
};

const ZOOM_STEPS = [1, 1.75, 2.5, 3];

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function getCaptionForImage(img: HTMLImageElement): string {
  const figure = img.closest("figure");
  const figcaption = figure?.querySelector("figcaption");
  if (figcaption?.textContent?.trim()) {
    return figcaption.textContent.trim();
  }
  return img.getAttribute("alt")?.trim() || "";
}

function isEligibleImage(img: HTMLImageElement): boolean {
  if (img.hasAttribute("data-lightbox-ignore")) return false;
  if (img.getAttribute("aria-hidden") === "true") return false;
  if (img.closest("[data-lightbox-ignore]")) return false;
  if (img.closest(".editorial-inline-related")) return false;
  if (!img.currentSrc && !img.getAttribute("src")) return false;
  // Exclude tiny icons/avatars once loaded
  if (img.complete && img.naturalWidth > 0 && img.naturalWidth < 140) {
    return false;
  }
  return true;
}

export function EditorialImageLightbox() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<LightboxItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const dragStartRef = useRef<{
    x: number;
    y: number;
    originX: number;
    originY: number;
    pointerId: number;
  } | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const pinchRef = useRef<{ distance: number; startZoom: number } | null>(null);
  const lastTapRef = useRef<number>(0);

  const resetTransform = useCallback(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setIsDragging(false);
  }, []);

  const openAt = useCallback(
    (nextItems: LightboxItem[], idx: number) => {
      if (nextItems.length === 0) return;
      setItems(nextItems);
      setActiveIndex(clamp(idx, 0, nextItems.length - 1));
      resetTransform();
      const dialog = dialogRef.current;
      if (dialog && !dialog.open) {
        dialog.showModal();
      }
    },
    [resetTransform]
  );

  const goPrev = useCallback(() => {
    if (items.length <= 1) return;
    resetTransform();
    setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
  }, [items.length, resetTransform]);

  const goNext = useCallback(() => {
    if (items.length <= 1) return;
    resetTransform();
    setActiveIndex((prev) => (prev + 1) % items.length);
  }, [items.length, resetTransform]);

  const adjustZoom = useCallback((direction: 1 | -1) => {
    setZoom((prev) => {
      if (direction === 1) {
        const higher = ZOOM_STEPS.find((s) => s > prev + 0.05);
        return higher ?? ZOOM_STEPS[ZOOM_STEPS.length - 1];
      }
      const lower = [...ZOOM_STEPS].reverse().find((s) => s < prev - 0.05);
      const next = lower ?? 1;
      if (next <= 1.02) setOffset({ x: 0, y: 0 });
      return next;
    });
  }, []);

  // Attach discovery click/keyboard handlers to eligible images inside [data-lightbox-scope]
  useEffect(() => {
    const scopeNodes = Array.from(
      document.querySelectorAll<HTMLElement>("[data-lightbox-scope]")
    );
    if (scopeNodes.length === 0) return;

    function scanImages(): HTMLImageElement[] {
      const seen = new Set<HTMLImageElement>();
      const collected: HTMLImageElement[] = [];
      for (const scope of scopeNodes) {
        const imgs = Array.from(scope.querySelectorAll<HTMLImageElement>("img"));
        for (const img of imgs) {
          if (seen.has(img) || !isEligibleImage(img)) continue;
          seen.add(img);
          collected.push(img);
        }
      }
      return collected;
    }

    const cleanups: Array<() => void> = [];
    const eligible = scanImages();

    for (const img of eligible) {
      img.classList.add("sdb-lightbox-zoomable");
      if (!img.hasAttribute("tabindex")) img.setAttribute("tabindex", "0");
      if (!img.hasAttribute("role")) img.setAttribute("role", "button");
      const currentAlt = img.getAttribute("alt")?.trim();
      img.setAttribute(
        "aria-label",
        currentAlt ? `Görseli büyüt: ${currentAlt}` : "Görseli tam ekranda büyüt"
      );

      const handleOpen = (e: Event) => {
        e.preventDefault();
        const latest = scanImages();
        const gallery: LightboxItem[] = latest.map((el) => ({
          src: el.currentSrc || el.src,
          alt: el.getAttribute("alt")?.trim() || "",
          caption: getCaptionForImage(el),
        }));
        const targetIdx = Math.max(0, latest.indexOf(img));
        openAt(gallery, targetIdx);
      };

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") {
          handleOpen(e);
        }
      };

      img.addEventListener("click", handleOpen);
      img.addEventListener("keydown", handleKeyDown);
      cleanups.push(() => {
        img.classList.remove("sdb-lightbox-zoomable");
        img.removeEventListener("click", handleOpen);
        img.removeEventListener("keydown", handleKeyDown);
      });
    }

    return () => {
      for (const fn of cleanups) fn();
    };
  }, [openAt]);

  // Safari fallback for closedby="any" light dismiss (per Modern Web Guidance)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    let pressedBackdrop = false;

    const isOutsideStageImage = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      return target === dialog || target === stageRef.current;
    };

    const onPointerDown = (e: PointerEvent) => {
      pressedBackdrop = isOutsideStageImage(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedBackdrop && isOutsideStageImage(e)) {
        dialog.close();
      }
      pressedBackdrop = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  // Keyboard navigation while modal is open (Esc is handled natively by <dialog>)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    function onKeyDown(e: KeyboardEvent) {
      if (!dialog?.open) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        adjustZoom(1);
      } else if (e.key === "-") {
        e.preventDefault();
        adjustZoom(-1);
      } else if (e.key === "0") {
        e.preventDefault();
        resetTransform();
      }
    }

    function onClose() {
      resetTransform();
    }

    window.addEventListener("keydown", onKeyDown);
    dialog.addEventListener("close", onClose);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      dialog.removeEventListener("close", onClose);
    };
  }, [goPrev, goNext, adjustZoom, resetTransform]);

  function handleDoubleToggle() {
    if (zoom > 1.1) {
      resetTransform();
    } else {
      setZoom(2.2);
      setOffset({ x: 0, y: 0 });
    }
  }

  function handleImagePointerDown(e: React.PointerEvent<HTMLImageElement>) {
    if (zoom <= 1.02) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      originX: offset.x,
      originY: offset.y,
      pointerId: e.pointerId,
    };
  }

  function handleImagePointerMove(e: React.PointerEvent<HTMLImageElement>) {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const maxPanX = window.innerWidth * 0.45 * (zoom - 1);
    const maxPanY = window.innerHeight * 0.45 * (zoom - 1);
    setOffset({
      x: clamp(start.originX + (e.clientX - start.x), -maxPanX, maxPanX),
      y: clamp(start.originY + (e.clientY - start.y), -maxPanY, maxPanY),
    });
  }

  function handleImagePointerUp(e: React.PointerEvent<HTMLImageElement>) {
    if (dragStartRef.current?.pointerId === e.pointerId) {
      dragStartRef.current = null;
      setIsDragging(false);
    }
  }

  // Mobile pinch-to-zoom + swipe prev/next + double-tap
  function handleStageTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchRef.current = {
        distance: Math.hypot(dx, dy),
        startZoom: zoom,
      };
      swipeStartRef.current = null;
    } else if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapRef.current < 260 && (e.target as HTMLElement)?.tagName === "IMG") {
        handleDoubleToggle();
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;
      if (zoom <= 1.02) {
        swipeStartRef.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
        };
      }
    }
  }

  function handleStageTouchMove(e: React.TouchEvent<HTMLDivElement>) {
    if (e.touches.length === 2 && pinchRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (pinchRef.current.distance > 0) {
        const nextZoom = clamp(
          pinchRef.current.startZoom * (dist / pinchRef.current.distance),
          1,
          3
        );
        setZoom(nextZoom);
        if (nextZoom <= 1.02) setOffset({ x: 0, y: 0 });
      }
    }
  }

  function handleStageTouchEnd(e: React.TouchEvent<HTMLDivElement>) {
    if (pinchRef.current && e.touches.length < 2) {
      pinchRef.current = null;
    }
    if (swipeStartRef.current && zoom <= 1.02 && e.changedTouches.length === 1) {
      const dx = e.changedTouches[0].clientX - swipeStartRef.current.x;
      const dy = e.changedTouches[0].clientY - swipeStartRef.current.y;
      swipeStartRef.current = null;
      if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0) goNext();
        else goPrev();
      }
    }
  }

  const active = items[activeIndex];
  const hasMultiple = items.length > 1;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-label="Görsel galerisi"
      className="sdb-lightbox m-0 h-[100dvh] max-h-none w-screen max-w-none flex-col justify-between bg-transparent p-0 text-white outline-none"
    >
      {active && (
        <>
          {/* Top Glass HUD */}
          <div className="relative z-20 flex items-center justify-between gap-3 px-4 pt-4 pb-2 sm:px-6">
            <div>
              {hasMultiple ? (
                <span className="inline-flex h-9 items-center rounded-full border border-white/15 bg-zinc-950/70 px-3.5 text-xs font-bold tracking-wide text-white/95 backdrop-blur-md tabular-nums">
                  {activeIndex + 1} / {items.length}
                </span>
              ) : (
                <span />
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex h-9 items-center rounded-full border border-white/15 bg-zinc-950/70 p-1 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => adjustZoom(-1)}
                  disabled={zoom <= 1.02}
                  aria-label="Uzaklaştır"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/15 disabled:opacity-35"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={resetTransform}
                  aria-label="Yakınlaştırmayı sıfırla"
                  className="min-w-[3.1rem] px-1 text-center text-[11px] font-bold text-white/95 tabular-nums hover:text-white"
                >
                  %{Math.round(zoom * 100)}
                </button>
                <button
                  type="button"
                  onClick={() => adjustZoom(1)}
                  disabled={zoom >= 2.98}
                  aria-label="Yakınlaştır"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/15 disabled:opacity-35"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                autoFocus
                onClick={() => dialogRef.current?.close()}
                aria-label="Galeriyi kapat"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-zinc-950/75 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 backdrop-blur-md"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Stage */}
          <div
            ref={stageRef}
            onClick={(e) => {
              if (e.target === stageRef.current && zoom <= 1.02) {
                dialogRef.current?.close();
              }
            }}
            onTouchStart={handleStageTouchStart}
            onTouchMove={handleStageTouchMove}
            onTouchEnd={handleStageTouchEnd}
            className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-4 py-2 sm:px-16"
          >
            {hasMultiple && (
              <button
                type="button"
                onClick={goPrev}
                aria-label="Önceki görsel"
                className="absolute left-3 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-zinc-950/65 text-white transition-colors hover:bg-white/20 backdrop-blur-md sm:inline-flex"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
            )}

            <img
              src={active.src}
              alt={active.alt}
              draggable={false}
              onDoubleClick={handleDoubleToggle}
              onPointerDown={handleImagePointerDown}
              onPointerMove={handleImagePointerMove}
              onPointerUp={handleImagePointerUp}
              onPointerCancel={handleImagePointerUp}
              style={{
                transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})`,
                touchAction: zoom > 1.02 ? "none" : "pan-y",
              }}
              className={cn(
                "sdb-lightbox-img max-h-[76dvh] max-w-full select-none rounded-xl object-contain shadow-2xl",
                !isDragging && "transition-transform duration-200 ease-out",
                zoom > 1.02
                  ? isDragging
                    ? "cursor-grabbing"
                    : "cursor-grab"
                  : "cursor-zoom-in"
              )}
            />

            {hasMultiple && (
              <button
                type="button"
                onClick={goNext}
                aria-label="Sonraki görsel"
                className="absolute right-3 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-zinc-950/65 text-white transition-colors hover:bg-white/20 backdrop-blur-md sm:inline-flex"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Bottom Caption & Thumbnail Strip */}
          <div className="relative z-20 flex flex-col items-center gap-3 px-4 pt-2 pb-5 sm:px-6">
            {active.caption && (
              <p className="max-w-2xl rounded-full bg-zinc-950/60 px-4 py-1.5 text-center text-xs leading-relaxed text-white/90 backdrop-blur-md sm:text-sm">
                {active.caption}
              </p>
            )}

            {hasMultiple && (
              <div
                aria-label="Görsel küçük resimleri"
                className="flex max-w-full items-center gap-2 overflow-x-auto pb-1"
              >
                {items.map((item, idx) => {
                  const isCurrent = idx === activeIndex;
                  return (
                    <button
                      key={`${item.src}-${idx}`}
                      type="button"
                      onClick={() => {
                        resetTransform();
                        setActiveIndex(idx);
                      }}
                      aria-label={`Görsel ${idx + 1}`}
                      aria-current={isCurrent ? "true" : undefined}
                      className={cn(
                        "h-11 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition-all",
                        isCurrent
                          ? "border-primary opacity-100 scale-105 shadow-md"
                          : "border-white/15 opacity-55 hover:opacity-90"
                      )}
                    >
                      <img
                        src={item.src}
                        alt=""
                        aria-hidden="true"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}
