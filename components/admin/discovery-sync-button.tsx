"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ChevronDown, Crosshair, Loader2, RefreshCw } from "lucide-react";
import { toast } from "@/lib/toast";
import { TARGETED_SCAN_CATEGORIES } from "@/lib/discovery/categories";

export function DiscoverySyncButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeTargetLabel, setActiveTargetLabel] = useState<string | null>(null);

  function handleSync(category?: string, label?: string) {
    setMenuOpen(false);
    setActiveTargetLabel(label || null);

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
          router.push(`/yonetim/kesif?durum=pending_review&kategori=${encodeURIComponent(category)}`);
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

  return (
    <div className="relative flex flex-wrap items-center gap-2 shrink-0">
      <Button
        type="button"
        variant="default"
        onClick={() => handleSync()}
        disabled={isPending}
      >
        {isPending && !activeTargetLabel ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <RefreshCw className="mr-2 h-4 w-4" />
        )}
        Şimdi Tara
      </Button>

      <div className="relative">
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          className="gap-1.5"
        >
          {isPending && activeTargetLabel ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Crosshair className="h-4 w-4 text-primary" />
          )}
          <span>{activeTargetLabel ? `${activeTargetLabel}...` : "Kategori Tara"}</span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </Button>

        {menuOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setMenuOpen(false)}
            />
            <div className="absolute right-0 top-full mt-1.5 z-50 w-64 rounded-2xl border border-border bg-card p-1.5 shadow-xl animate-in fade-in zoom-in-95">
              <p className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Hedefli Kategori Taraması
              </p>
              {TARGETED_SCAN_CATEGORIES.map((item) => (
                <button
                  key={item.category}
                  type="button"
                  onClick={() => handleSync(item.category, item.label)}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-foreground hover:bg-muted transition-colors"
                >
                  <span className="text-sm leading-none">{item.emoji}</span>
                  <span className="flex-1 truncate">Sadece {item.label}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
