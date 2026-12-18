"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  ChevronDown,
  Crosshair,
  Globe2,
  Loader2,
  RefreshCw,
  Rss,
  Zap,
} from "lucide-react";
import { toast } from "@/lib/toast";
import { TARGETED_SCAN_CATEGORIES } from "@/lib/discovery/categories";
import { UniversalUrlImportModal } from "@/components/admin/universal-url-import-modal";

type DiscoverySyncButtonProps = {
  defaultImportTarget?: "auto" | "news" | "event" | "article";
};

export function DiscoverySyncButton({
  defaultImportTarget = "auto",
}: DiscoverySyncButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [menuOpen, setMenuOpen] = useState(false);
  const [urlModalOpen, setUrlModalOpen] = useState(false);
  const [activeTargetLabel, setActiveTargetLabel] = useState<string | null>(
    null
  );

  function handleDiscoverySync(category?: string, label?: string) {
    setMenuOpen(false);
    setActiveTargetLabel(label || "Günlük Tarama");

    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/discovery/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(category ? { category } : {}),
        });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "Keşif sync başarısız");
        }

        toast.success(
          label ? `${label} taraması tamamlandı` : "Dengeli keşif taraması tamamlandı",
          `${data.itemsInserted} yeni, ${data.itemsSkipped} atlandı`
        );

        if (category) {
          const targetTip = ["konser", "atolye"].includes(category)
            ? "event"
            : "news";
          router.push(
            `/yonetim/kesif?durum=pending_review&tip=${targetTip}&kategori=${encodeURIComponent(
              category
            )}`
          );
        } else {
          router.refresh();
        }
      } catch (error) {
        toast.error(
          "Keşif sync başarısız",
          error instanceof Error ? error.message : undefined
        );
      } finally {
        setActiveTargetLabel(null);
      }
    });
  }

  function handleTicketingSync() {
    setMenuOpen(false);
    setActiveTargetLabel("Biletleme Siteleri");

    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/events/sync-ticketing", {
          method: "POST",
        });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "Biletleme senkronizasyonu başarısız");
        }

        toast.success(
          "Biletleme siteleri tarandı!",
          `${data.itemsInserted} yeni etkinlik (${data.artistCardsEnriched} bilgi kartı), ${data.itemsSkipped} atlandı.`
        );
        router.push("/yonetim/etkinlikler?durum=pending_review");
      } catch (error) {
        toast.error(
          "Biletleme taraması başarısız",
          error instanceof Error ? error.message : undefined
        );
      } finally {
        setActiveTargetLabel(null);
      }
    });
  }

  function handleEventRssSync() {
    setMenuOpen(false);
    setActiveTargetLabel("Etkinlik RSS");

    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/events/sync", { method: "POST" });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "Etkinlik RSS sync başarısız");
        }

        toast.success(
          "Etkinlik RSS sync tamamlandı",
          `${data.itemsQueued} yeni, ${data.itemsSkipped} atlandı`
        );
        router.push("/yonetim/etkinlikler?durum=pending_review");
      } catch (error) {
        toast.error(
          "Etkinlik RSS sync başarısız",
          error instanceof Error ? error.message : undefined
        );
      } finally {
        setActiveTargetLabel(null);
      }
    });
  }

  return (
    <>
      <div className="relative flex flex-wrap items-center gap-2 shrink-0">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setUrlModalOpen(true)}
          className="h-9 gap-1.5 text-xs font-semibold text-primary border-primary/30 hover:bg-primary/5 shadow-xs"
        >
          <Zap className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
          <span>URL&apos;den Çek</span>
        </Button>

        <div className="relative">
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={isPending}
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            className="h-9 gap-1.5 text-xs font-semibold shadow-xs"
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>{activeTargetLabel ? `${activeTargetLabel}...` : "Tara"}</span>
            <ChevronDown className="h-3.5 w-3.5 opacity-80" />
          </Button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute right-0 top-full mt-1.5 z-50 w-72 rounded-2xl border border-border bg-card p-1.5 shadow-xl animate-in fade-in zoom-in-95">
                <p className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Genel Tarama Motorları
                </p>

                <button
                  type="button"
                  onClick={() => handleDiscoverySync()}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-foreground hover:bg-muted transition-colors"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span>Dengeli Günlük Tara (Tüm Kaynaklar)</span>
                </button>

                <button
                  type="button"
                  onClick={handleTicketingSync}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-foreground hover:bg-muted transition-colors"
                >
                  <Globe2 className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                  <span>Biletleme Sitelerini Tara (Passo / Biletix / Biletinial)</span>
                </button>

                <button
                  type="button"
                  onClick={handleEventRssSync}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-foreground hover:bg-muted transition-colors"
                >
                  <Rss className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span>Etkinlik RSS Senkronizasyonu</span>
                </button>

                <div className="my-1.5 border-t border-border/70" />

                <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <Crosshair className="h-3 w-3 text-primary" />
                  <span>Kategoriye Özel Hedefli Tara</span>
                </p>

                <div className="max-h-60 overflow-y-auto">
                  {TARGETED_SCAN_CATEGORIES.map((item) => (
                    <button
                      key={item.category}
                      type="button"
                      onClick={() =>
                        handleDiscoverySync(item.category, item.label)
                      }
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-foreground hover:bg-muted transition-colors"
                    >
                      <span className="text-sm leading-none">{item.emoji}</span>
                      <span className="flex-1 truncate">Sadece {item.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <UniversalUrlImportModal
        isOpen={urlModalOpen}
        onClose={() => setUrlModalOpen(false)}
        defaultTarget={defaultImportTarget}
        title="URL'den İçerik Çek & Taslağa Aktar"
      />
    </>
  );
}
