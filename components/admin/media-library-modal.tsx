"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Crop,
  FolderOpen,
  Loader2,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type MediaLibraryItem = {
  name: string;
  path: string;
  folder: string;
  url: string;
  updatedAt: string;
  size: number;
};

export const MEDIA_LIBRARY_FOLDERS = [
  { key: "all", label: "Tümü" },
  { key: "news", label: "Haberler" },
  { key: "events", label: "Etkinlikler" },
  { key: "articles", label: "Rehberler" },
  { key: "columns", label: "Köşe" },
  { key: "uploads", label: "Yüklemeler" },
  { key: "cities", label: "Şehirler" },
  { key: "authors", label: "Yazarlar" },
  { key: "places", label: "Mekânlar" },
] as const;

type MediaLibraryModalProps = {
  isOpen: boolean;
  onClose: () => void;
  defaultFolder?: string;
  title?: string;
  onSelect: (item: MediaLibraryItem) => void;
  onSelectAndCrop?: (item: MediaLibraryItem) => void;
};

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function MediaLibraryModal({
  isOpen,
  onClose,
  defaultFolder = "all",
  title = "Medya Kütüphanesinden Seç",
  onSelect,
  onSelectAndCrop,
}: MediaLibraryModalProps) {
  const [mounted, setMounted] = useState(false);
  const [folder, setFolder] = useState(defaultFolder || "all");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<MediaLibraryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<MediaLibraryItem | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setFolder(defaultFolder || "all");
    setSelected(null);
    setError(null);
  }, [isOpen, defaultFolder]);

  const fetchLibrary = useCallback(async (targetFolder: string, q: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ folder: targetFolder, limit: "80" });
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/admin/media/library?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Medya kütüphanesi yüklenemedi.");
      }
      setItems(Array.isArray(data?.items) ? data.items : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Medya kütüphanesi yüklenemedi."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      void fetchLibrary(folder, query);
    }, 160);
    return () => window.clearTimeout(timer);
  }, [isOpen, folder, query, fetchLibrary]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!mounted || !isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border/70 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
              <FolderOpen className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-foreground sm:text-base">
                {title}
              </h2>
              <p className="truncate text-[11px] text-muted-foreground">
                Supabase medya deposundaki WebP görselleri seçebilir veya kırpabilirsiniz.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Medya kütüphanesini kapat"
            className="h-8 w-8 shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Filters */}
        <div className="flex shrink-0 flex-col gap-2.5 border-b border-border/60 bg-muted/20 px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-1.5">
            {MEDIA_LIBRARY_FOLDERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => {
                  setFolder(f.key);
                  setSelected(null);
                }}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                  folder === f.key
                    ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                    : "border-border/70 bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Dosya veya yol ara..."
                className="h-8.5 bg-background pl-8 text-xs"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void fetchLibrary(folder, query)}
              disabled={loading}
              className="h-8.5 gap-1.5 px-2.5 text-xs"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", loading && "animate-spin")}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Yenile</span>
            </Button>
          </div>
        </div>

        {/* Grid Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {error ? (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive">
              {error}
            </div>
          ) : loading ? (
            <div className="flex h-52 items-center justify-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Medya kütüphanesi yükleniyor...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/80 bg-muted/15 text-center text-xs text-muted-foreground">
              <FolderOpen className="h-6 w-6 opacity-50" aria-hidden="true" />
              <p>Bu klasörde eşleşen görsel bulunamadı.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {items.map((item) => {
                const isSelected = selected?.path === item.path;
                const sizeLabel = formatFileSize(item.size);
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => setSelected(item)}
                    onDoubleClick={() => {
                      onSelect(item);
                      onClose();
                    }}
                    className={cn(
                      "group relative overflow-hidden rounded-xl border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                      isSelected
                        ? "border-primary ring-2 ring-primary/40 shadow-sm"
                        : "border-border/70 bg-background hover:border-primary/50"
                    )}
                    title={item.path}
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.url}
                        alt={item.name}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                      <span className="absolute left-1.5 top-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white">
                        {item.folder}
                      </span>
                      {isSelected && (
                        <span className="absolute right-1.5 top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
                          <Check className="h-3 w-3" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                    <div className="space-y-0.5 bg-card px-2 py-1.5">
                      <p className="truncate text-[11px] font-medium text-foreground">
                        {item.name}
                      </p>
                      {sizeLabel && (
                        <p className="text-[10px] text-muted-foreground tabular-nums">
                          {sizeLabel}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-border/70 bg-muted/20 px-4 py-3 sm:px-5">
          <p className="min-w-0 truncate text-[11px] text-muted-foreground">
            {selected ? selected.path : `${items.length} görsel listelendi`}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onClose} className="h-8 text-xs">
              Vazgeç
            </Button>
            {onSelectAndCrop && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!selected}
                onClick={() => {
                  if (!selected) return;
                  onSelectAndCrop(selected);
                  onClose();
                }}
                className="h-8 gap-1.5 text-xs font-semibold"
              >
                <Crop className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Seç &amp; Kırp / Blur</span>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              disabled={!selected}
              onClick={() => {
                if (!selected) return;
                onSelect(selected);
                onClose();
              }}
              className="h-8 gap-1.5 px-3.5 text-xs font-semibold"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Seçili Görseli Kullan</span>
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
