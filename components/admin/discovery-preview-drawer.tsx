"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Calendar,
  CalendarDays,
  ExternalLink,
  Layers,
  Loader2,
  MapPin,
  Newspaper,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getCategoryMeta,
  getCategoryOptionsForType,
} from "@/lib/discovery/categories";
import {
  bulkRejectDiscovery,
  disaggregateDiscoveryBulletin,
  importDiscoveryAsArticle,
  importDiscoveryAsEvent,
  importDiscoveryAsNews,
  rejectDiscovery,
  updateDiscoveryCategory,
} from "@/lib/actions/discovery";
import { getCityName } from "@/lib/cities/lookup";
import type { AdminDiscoveryListItem } from "@/lib/data/admin-discovery";
import { toast } from "@/lib/toast";

type DiscoveryPreviewDrawerProps = {
  item: AdminDiscoveryListItem | null;
  duplicates?: AdminDiscoveryListItem[];
  onClose: () => void;
};

function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function DiscoveryPreviewDrawer({
  item,
  duplicates = [],
  onClose,
}: DiscoveryPreviewDrawerProps) {
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState<string>(
    item?.category || "genel"
  );
  const [imgHidden, setImgHidden] = useState(false);
  const [activeAction, setActiveAction] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (item) {
      setSelectedCategory(item.category || "genel");
      setImgHidden(false);
    }
  }, [item]);

  useEffect(() => {
    if (!item) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const categoryMeta = getCategoryMeta(selectedCategory, item.content_type);
  const categoryOptions = getCategoryOptionsForType(
    item.content_type === "event" || item.content_type === "article"
      ? item.content_type
      : "news"
  );

  function handleCategoryChange(nextCat: string) {
    if (!item) return;
    setSelectedCategory(nextCat);
    setActiveAction("category");
    startTransition(async () => {
      try {
        await updateDiscoveryCategory(item.id, nextCat);
        toast.success("Kategori güncellendi", getCategoryMeta(nextCat)?.label);
        router.refresh();
      } catch (err) {
        toast.error(
          "Kategori güncellenemedi",
          err instanceof Error ? err.message : undefined
        );
      } finally {
        setActiveAction(null);
      }
    });
  }

  function handleAction(
    action: "news" | "event" | "article" | "multi" | "reject"
  ) {
    if (!item) return;
    setActiveAction(action);
    startTransition(async () => {
      try {
        if (action === "reject") {
          await rejectDiscovery(item.id);
          toast.success("Keşif kaydı reddedildi");
          onClose();
          router.refresh();
          return;
        }
        if (action === "multi") {
          const res = await disaggregateDiscoveryBulletin(item.id);
          if (!res.ok) {
            toast.error("Bülten ayrıştırılamadı", res.error);
            return;
          }
          toast.success(`${res.extractedCount} alt etkinlik ayrıştırıldı`);
          onClose();
          router.push("/yonetim/etkinlikler?durum=pending_review");
          return;
        }

        const res =
          action === "news"
            ? await importDiscoveryAsNews(item.id)
            : action === "article"
            ? await importDiscoveryAsArticle(item.id)
            : await importDiscoveryAsEvent(item.id);

        if (!res.ok) {
          toast.error("İşlem başarısız", res.error);
          return;
        }

        if (res.slug) {
          onClose();
          if (action === "news") {
            toast.success("Haber taslağı oluşturuldu");
            router.push(`/yonetim/haberler/${res.slug}/duzenle`);
          } else if (action === "article") {
            toast.success("Gezi rehberi taslağı oluşturuldu");
            router.push(`/yonetim/yazilar/${res.slug}/duzenle`);
          } else {
            toast.success("Etkinlik taslağı oluşturuldu");
            router.push(`/yonetim/etkinlikler/${res.slug}/duzenle`);
          }
        }
      } catch (err) {
        toast.error(
          "İşlem başarısız",
          err instanceof Error ? err.message : undefined
        );
      } finally {
        setActiveAction(null);
      }
    });
  }

  function handleRejectDuplicates() {
    if (duplicates.length === 0) return;
    setActiveAction("reject-dups");
    startTransition(async () => {
      try {
        await bulkRejectDiscovery(duplicates.map((d) => d.id));
        toast.success(`${duplicates.length} benzer kaynak reddedildi`);
        onClose();
        router.refresh();
      } catch (err) {
        toast.error(
          "Kopyalar reddedilemedi",
          err instanceof Error ? err.message : undefined
        );
      } finally {
        setActiveAction(null);
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-xs"
        onClick={onClose}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Keşif içeriği önizleme"
        className="relative z-10 flex h-full w-full max-w-xl flex-col border-l bg-card shadow-2xl animate-in slide-in-from-right duration-200"
      >
        <div className="flex items-center justify-between gap-3 border-b px-5 py-4">
          <div className="flex items-center gap-2 min-w-0">
            <Badge variant="outline" className="text-xs shrink-0">
              {item.content_type === "event"
                ? "🎭 Etkinlik"
                : item.content_type === "article"
                ? "🗺️ Gezi / Rehber"
                : "📰 Haber"}
            </Badge>
            {categoryMeta && (
              <Badge
                variant="outline"
                className={`text-xs shrink-0 ${categoryMeta.badgeClass}`}
              >
                {categoryMeta.emoji} {categoryMeta.label}
              </Badge>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-8 w-8 p-0"
            aria-label="Önizlemeyi kapat"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {item.cover_image && !imgHidden && (
            <div className="overflow-hidden rounded-xl border bg-muted/40">
              <img
                src={item.cover_image}
                alt={item.title}
                onError={() => setImgHidden(true)}
                className="max-h-56 w-full object-cover"
              />
            </div>
          )}

          <div className="space-y-2.5">
            <h2 className="text-lg font-bold leading-snug text-foreground">
              {item.title}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground whitespace-pre-line">
              {item.snippet || "Kaynak özeti bulunmuyor."}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl border bg-muted/25 p-3.5 text-xs">
            <div className="flex items-center gap-2 text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>
                Şehir:{" "}
                <strong className="text-foreground">
                  {getCityName(item.city_slug) || "Belirlenmedi"}
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>
                AI Güven:{" "}
                <strong className="text-foreground">
                  {item.confidence !== null
                    ? `%${Math.round(item.confidence * 100)}`
                    : "Sezgisel"}
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>
                Kaynak Tarihi:{" "}
                <strong className="text-foreground">
                  {formatDate(item.published_at_source)}
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span>
                Keşif:{" "}
                <strong className="text-foreground">
                  {formatDate(item.discovered_at)}
                </strong>
              </span>
            </div>
          </div>

          {/* Source Link & Instant Category Switcher */}
          <div className="space-y-3 rounded-xl border p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-muted-foreground">
                Kaynak: {item.source_name || "Bilinmiyor"}
              </span>
              <a
                href={item.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <span>Orijinal Kaynağı Aç</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            {categoryOptions.length > 0 && (
              <div className="pt-2 border-t flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="drawer-category-select"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground"
                >
                  <Tag className="h-3.5 w-3.5 text-primary" />
                  Alt Kategori Düzelt:
                </label>
                <select
                  id="drawer-category-select"
                  value={selectedCategory}
                  disabled={isPending}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="h-8 rounded-lg border bg-background px-2.5 text-xs font-medium text-foreground"
                >
                  {categoryOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.emoji} {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Similar / Clustered Duplicates */}
          {duplicates.length > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
                  Aynı Konuda {duplicates.length} Benzer Kaynak Bulundu
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={handleRejectDuplicates}
                  className="h-7 text-[11px] border-amber-500/40 text-amber-800 dark:text-amber-300"
                >
                  Kopyaları Reddet
                </Button>
              </div>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                {duplicates.map((dup) => (
                  <li
                    key={dup.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-background/70 px-2.5 py-1.5"
                  >
                    <span className="truncate">{dup.title}</span>
                    <span className="shrink-0 text-[11px] font-medium text-foreground">
                      {dup.source_name || "Kaynak"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Footer Action Bar */}
        {item.status === "pending_review" && (
          <div className="border-t bg-muted/20 p-4 space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Button
                type="button"
                size="sm"
                disabled={isPending}
                onClick={() => handleAction("news")}
                className="bg-amber-600 hover:bg-amber-700 text-white text-xs gap-1.5"
              >
                {isPending && activeAction === "news" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Newspaper className="h-3.5 w-3.5" />
                )}
                Haber Yap
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isPending}
                onClick={() => handleAction("event")}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5"
              >
                {isPending && activeAction === "event" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CalendarDays className="h-3.5 w-3.5" />
                )}
                Etkinlik Yap
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isPending}
                onClick={() => handleAction("article")}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5"
              >
                {isPending && activeAction === "article" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <BookOpen className="h-3.5 w-3.5" />
                )}
                Rehber Yap
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={() => handleAction("multi")}
                className="text-xs gap-1.5"
              >
                {isPending && activeAction === "multi" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Layers className="h-3.5 w-3.5 text-purple-600" />
                )}
                Ayrıştır
              </Button>
            </div>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={isPending}
              onClick={() => handleAction("reject")}
              className="w-full text-xs text-rose-600 hover:bg-rose-500/10 hover:text-rose-700"
            >
              Reddet ve Kuyruktan Çıkar
            </Button>
          </div>
        )}
      </aside>
    </div>
  );
}
