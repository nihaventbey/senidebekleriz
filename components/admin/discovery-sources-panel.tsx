"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Loader2,
  Plus,
  Power,
  RefreshCw,
  Rss,
  Search,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  createDiscoverySource,
  deleteDiscoverySource,
  toggleDiscoverySource,
  updateDiscoverySourceCategory,
} from "@/lib/actions/discovery";
import {
  DISCOVERY_CATEGORIES,
  getCategoryMeta,
} from "@/lib/discovery/categories";
import type { AdminDiscoverySourceItem } from "@/lib/data/admin-discovery";
import type { DiscoverySourceType } from "@/lib/discovery/types";
import { toast } from "@/lib/toast";

type DiscoverySourcesPanelProps = {
  sources: AdminDiscoverySourceItem[];
};

const SOURCE_CATEGORY_CHOICES = DISCOVERY_CATEGORIES.filter(
  (c) => !["diger", "genel", "muze_rehberi"].includes(c.value)
);

function formatRelativeSync(iso?: string | null): string {
  if (!iso) return "Henüz taranmadı";
  const diffMs = Date.now() - Date.parse(iso);
  if (!Number.isFinite(diffMs) || diffMs < 0) return "Az önce";
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins} dk önce`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} sa önce`;
  const days = Math.floor(hours / 24);
  return `${days} gün önce`;
}

export function DiscoverySourcesPanel({ sources }: DiscoverySourcesPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [syncingSourceId, setSyncingSourceId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyActiveFilter, setOnlyActiveFilter] = useState<
    "all" | "active" | "inactive"
  >("all");

  // New source form state
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<DiscoverySourceType>("google_news_rss");
  const [newQueryOrUrl, setNewQueryOrUrl] = useState("");
  const [newDefaultCategory, setNewDefaultCategory] = useState("sinema");

  const filteredSources = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase("tr-TR");
    return sources.filter((src) => {
      if (onlyActiveFilter === "active" && !src.is_active) return false;
      if (onlyActiveFilter === "inactive" && src.is_active) return false;
      if (!q) return true;
      return (
        src.name.toLocaleLowerCase("tr-TR").includes(q) ||
        src.query_or_url.toLocaleLowerCase("tr-TR").includes(q) ||
        (src.effectiveCategory || "").toLowerCase().includes(q)
      );
    });
  }, [sources, searchQuery, onlyActiveFilter]);

  function handleCreateSource(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      try {
        await createDiscoverySource({
          name: newName,
          source_type: newType,
          query_or_url: newQueryOrUrl,
          default_category: newDefaultCategory || null,
        });
        toast.success("Yeni keşif kaynağı eklendi");
        setNewName("");
        setNewQueryOrUrl("");
        router.refresh();
      } catch (err) {
        toast.error(
          "Kaynak eklenemedi",
          err instanceof Error ? err.message : undefined
        );
      }
    });
  }

  function handleToggle(src: AdminDiscoverySourceItem) {
    startTransition(async () => {
      try {
        await toggleDiscoverySource(src.id, !src.is_active);
        toast.success(
          !src.is_active ? "Kaynak aktifleştirildi" : "Kaynak duraklatıldı",
          src.name
        );
        router.refresh();
      } catch (err) {
        toast.error(
          "Durum güncellenemedi",
          err instanceof Error ? err.message : undefined
        );
      }
    });
  }

  function handleCategoryChange(src: AdminDiscoverySourceItem, nextCat: string) {
    startTransition(async () => {
      try {
        await updateDiscoverySourceCategory(src.id, nextCat || null);
        toast.success("Varsayılan kategori güncellendi", src.name);
        router.refresh();
      } catch (err) {
        toast.error(
          "Kategori güncellenemedi",
          err instanceof Error ? err.message : undefined
        );
      }
    });
  }

  function handleDelete(src: AdminDiscoverySourceItem) {
    if (!confirm(`"${src.name}" kaynağını kalıcı olarak silmek istiyor musunuz?`)) {
      return;
    }
    startTransition(async () => {
      try {
        await deleteDiscoverySource(src.id);
        toast.success("Kaynak silindi");
        router.refresh();
      } catch (err) {
        toast.error(
          "Kaynak silinemedi",
          err instanceof Error ? err.message : undefined
        );
      }
    });
  }

  async function handleSyncSingle(src: AdminDiscoverySourceItem) {
    setSyncingSourceId(src.id);
    try {
      const res = await fetch("/api/admin/discovery/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceId: src.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Kaynak taranamadı");
      }
      toast.success(
        `${src.name} tarandı`,
        `${data.itemsInserted} yeni, ${data.itemsSkipped} atlandı`
      );
      router.refresh();
    } catch (err) {
      toast.error(
        "Kaynak tarama hatası",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSyncingSourceId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Add Source Card */}
      <form
        onSubmit={handleCreateSource}
        className="rounded-2xl border bg-card p-4 sm:p-5 space-y-4 shadow-xs"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-foreground">
          <Rss className="h-4 w-4 text-primary" />
          <span>Yeni RSS / Google Haberler Kaynağı Ekle</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-3 space-y-1">
            <label
              htmlFor="new-source-name"
              className="text-[11px] font-medium text-muted-foreground"
            >
              Kaynak Adı
            </label>
            <Input
              id="new-source-name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Örn. Beyazperde Sinema"
              required
              className="h-9 text-xs"
            />
          </div>

          <div className="md:col-span-2 space-y-1">
            <label
              htmlFor="new-source-type"
              className="text-[11px] font-medium text-muted-foreground"
            >
              Kaynak Tipi
            </label>
            <select
              id="new-source-type"
              value={newType}
              onChange={(e) =>
                setNewType(e.target.value as DiscoverySourceType)
              }
              className="h-9 w-full rounded-md border bg-background px-2.5 text-xs"
            >
              <option value="google_news_rss">Google Haberler Sorgusu</option>
              <option value="rss">Doğrudan RSS Adresi</option>
            </select>
          </div>

          <div className="md:col-span-4 space-y-1">
            <label
              htmlFor="new-source-query"
              className="text-[11px] font-medium text-muted-foreground"
            >
              {newType === "rss" ? "RSS URL (https://...)" : "Arama Sorgusu"}
            </label>
            <Input
              id="new-source-query"
              value={newQueryOrUrl}
              onChange={(e) => setNewQueryOrUrl(e.target.value)}
              placeholder={
                newType === "rss"
                  ? "https://ornek.com/feed/"
                  : "(sinema OR belgesel) festival Türkiye"
              }
              required
              className="h-9 text-xs"
            />
          </div>

          <div className="md:col-span-2 space-y-1">
            <label
              htmlFor="new-source-cat"
              className="text-[11px] font-medium text-muted-foreground"
            >
              Varsayılan Kategori
            </label>
            <select
              id="new-source-cat"
              value={newDefaultCategory}
              onChange={(e) => setNewDefaultCategory(e.target.value)}
              className="h-9 w-full rounded-md border bg-background px-2.5 text-xs"
            >
              <option value="">Otomatik (AI)</option>
              {SOURCE_CATEGORY_CHOICES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.emoji} {c.shortLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-1 flex items-end">
            <Button
              type="submit"
              size="sm"
              disabled={isPending}
              className="h-9 w-full gap-1 text-xs"
            >
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>Ekle</span>
            </Button>
          </div>
        </div>
      </form>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Kaynak veya sorgu ara..."
            className="h-8 pl-8 text-xs"
          />
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          {(
            [
              { key: "all", label: `Tümü (${sources.length})` },
              {
                key: "active",
                label: `Aktif (${sources.filter((s) => s.is_active).length})`,
              },
              {
                key: "inactive",
                label: `Pasif (${sources.filter((s) => !s.is_active).length})`,
              },
            ] as const
          ).map((tab) => (
            <Button
              key={tab.key}
              type="button"
              size="sm"
              variant={onlyActiveFilter === tab.key ? "secondary" : "ghost"}
              onClick={() => setOnlyActiveFilter(tab.key)}
              className="h-8 text-xs"
            >
              {tab.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Sources Table */}
      <div className="overflow-x-auto rounded-2xl border bg-card shadow-xs">
        <Table className="min-w-[920px]">
          <TableHeader>
            <TableRow>
              <TableHead className="w-[26%]">Kaynak</TableHead>
              <TableHead className="w-[10%]">Tip</TableHead>
              <TableHead className="w-[28%]">Sorgu / RSS Adresi</TableHead>
              <TableHead className="w-[15%]">Varsayılan Kategori</TableHead>
              <TableHead className="w-[11%]">Son Tarama</TableHead>
              <TableHead className="w-[120px] text-right">İşlem</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredSources.map((src) => {
              const catMeta = getCategoryMeta(src.effectiveCategory);
              const isRowSyncing = syncingSourceId === src.id;
              return (
                <TableRow
                  key={src.id}
                  className={!src.is_active ? "opacity-60" : undefined}
                >
                  <TableCell className="font-medium text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          src.is_active ? "bg-emerald-500" : "bg-muted-foreground"
                        }`}
                      />
                      <span className="line-clamp-2">{src.name}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[10px]">
                      {src.source_type === "rss" ? "RSS" : "G-News"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-[11px] text-muted-foreground max-w-[260px]">
                    <span className="line-clamp-2 break-all">
                      {src.query_or_url}
                    </span>
                  </TableCell>
                  <TableCell>
                    <select
                      aria-label={`${src.name} varsayılan kategorisi`}
                      value={src.default_category || src.effectiveCategory || ""}
                      disabled={isPending}
                      onChange={(e) => handleCategoryChange(src, e.target.value)}
                      className="h-7 w-full rounded-md border bg-background px-2 text-[11px]"
                    >
                      <option value="">Otomatik (AI)</option>
                      {SOURCE_CATEGORY_CHOICES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.emoji} {c.shortLabel}
                        </option>
                      ))}
                    </select>
                    {catMeta && !src.default_category && (
                      <span className="mt-0.5 block text-[10px] text-muted-foreground">
                        Otomatik öneri: {catMeta.emoji} {catMeta.shortLabel}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-[11px] text-muted-foreground whitespace-nowrap">
                    {formatRelativeSync(src.last_synced_at)}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={isPending || isRowSyncing}
                        onClick={() => handleSyncSingle(src)}
                        className="h-7 w-7 p-0"
                        title="Bu kaynağı hemen tara"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${
                            isRowSyncing ? "animate-spin text-primary" : ""
                          }`}
                        />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={isPending}
                        onClick={() => handleToggle(src)}
                        className="h-7 w-7 p-0"
                        title={src.is_active ? "Duraklat" : "Aktifleştir"}
                      >
                        <Power
                          className={`h-3.5 w-3.5 ${
                            src.is_active
                              ? "text-emerald-600"
                              : "text-muted-foreground"
                          }`}
                        />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={isPending}
                        onClick={() => handleDelete(src)}
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                        title="Kaynağı sil"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
