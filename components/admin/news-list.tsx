"use client";

import { useState, useTransition, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Plus,
  Pencil,
  Trash2,
  ExternalLink,
  Eye,
  EyeOff,
  ScanEye,
  Star,
  Newspaper,
  Compass,
  CheckSquare,
  Square,
  Share2,
} from "lucide-react";
import {
  clearNewsTimeExpired,
  deleteNews,
  togglePublishNews,
  toggleFeaturedNews,
  bulkPublishNews,
  bulkFeaturedNews,
  bulkDeleteNews,
} from "@/lib/actions/news";
import { getCityName } from "@/lib/cities/lookup";
import { formatExpiredDatesSummary } from "@/lib/dates/extract-turkish-dates";
import type { AdminNewsListItem } from "@/lib/data/admin-news";
import { toast } from "@/lib/toast";
import {
  NEWS_CATEGORIES,
  NEWS_CATEGORY_LABELS,
  NEWS_CATEGORY_COLORS,
} from "@/lib/taxonomy/news-categories";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminTableToolbar } from "@/components/admin/data-table/admin-table-toolbar";
import { AdminBulkActionBar } from "@/components/admin/data-table/admin-bulk-action-bar";
import { AdminContentPreviewDrawer } from "@/components/admin/data-table/admin-content-preview-drawer";

type NewsStatusFilter = "all" | "published" | "draft" | "featured" | "expired";

type Props = {
  newsList: AdminNewsListItem[];
  initialStatusFilter?: NewsStatusFilter;
};

export function AdminNewsList({
  newsList,
  initialStatusFilter = "all",
}: Props) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<NewsStatusFilter>(initialStatusFilter);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isPending, startTransition] = useTransition();

  const expiredCount = useMemo(
    () => newsList.filter((n) => Boolean(n.time_expired_at)).length,
    [newsList]
  );

  const activeStatusFilter =
    statusFilter === "expired" && expiredCount === 0 ? "all" : statusFilter;

  const filtered = useMemo(() => {
    let list = newsList;

    if (activeStatusFilter === "published") {
      list = list.filter((n) => n.is_published);
    } else if (activeStatusFilter === "draft") {
      list = list.filter((n) => !n.is_published);
    } else if (activeStatusFilter === "featured") {
      list = list.filter((n) => n.is_featured);
    } else if (activeStatusFilter === "expired") {
      list = list.filter((n) => Boolean(n.time_expired_at));
    }

    if (categoryFilter !== "all") {
      list = list.filter((n) => n.category === categoryFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          (n.summary && n.summary.toLowerCase().includes(q)) ||
          (n.city_slug && n.city_slug.toLowerCase().includes(q))
      );
    }

    return list;
  }, [newsList, activeStatusFilter, categoryFilter, searchQuery]);

  function handleTogglePublish(id: string, current: boolean) {
    setPendingId(id);
    startTransition(async () => {
      try {
        await togglePublishNews(id, !current);
        toast.success(!current ? "Haber yayına alındı" : "Haber taslağa alındı");
        router.refresh();
      } catch (err: any) {
        toast.error("İşlem başarısız", err.message);
      } finally {
        setPendingId(null);
      }
    });
  }

  function handleToggleFeatured(id: string, current: boolean) {
    setPendingId(id);
    startTransition(async () => {
      try {
        await toggleFeaturedNews(id, !current);
        toast.success(!current ? "Haber manşete taşındı" : "Manşetten çıkarıldı");
        router.refresh();
      } catch (err: any) {
        toast.error("İşlem başarısız", err.message);
      } finally {
        setPendingId(null);
      }
    });
  }

  function handleClearTimeExpired(id: string) {
    setPendingId(id);
    startTransition(async () => {
      try {
        const res = await clearNewsTimeExpired(id);
        if (!res.ok) {
          toast.error("İşlem başarısız", res.error);
          return;
        }
        toast.success("Haber güncel olarak işaretlendi");
        router.refresh();
      } catch (err) {
        toast.error(
          "İşlem başarısız",
          err instanceof Error ? err.message : undefined
        );
      } finally {
        setPendingId(null);
      }
    });
  }

  function handleDelete(id: string, title: string) {
    if (!confirm(`"${title}" haberini silmek istediğinize emin misiniz?`)) return;

    setPendingId(id);
    startTransition(async () => {
      try {
        await deleteNews(id);
        toast.success("Haber silindi");
        router.refresh();
      } catch (err: any) {
        toast.error("Silinemedi", err.message);
      } finally {
        setPendingId(null);
      }
    });
  }

  const isAllSelected =
    filtered.length > 0 && filtered.every((item) => selectedIds.has(item.id));

  function toggleSelectAll() {
    if (isAllSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((item) => item.id)));
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleBulkPublish(publish: boolean) {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    startTransition(async () => {
      try {
        await bulkPublishNews(ids, publish);
        toast.success(
          publish
            ? `${ids.length} haber yayına alındı`
            : `${ids.length} haber taslağa çekildi`
        );
        setSelectedIds(new Set());
        router.refresh();
      } catch (err: any) {
        toast.error("Toplu işlem başarısız", err.message);
      }
    });
  }

  function handleBulkFeatured(featured: boolean) {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    startTransition(async () => {
      try {
        await bulkFeaturedNews(ids, featured);
        toast.success(
          featured
            ? `${ids.length} haber manşete taşındı`
            : `${ids.length} haber manşetten çıkarıldı`
        );
        setSelectedIds(new Set());
        router.refresh();
      } catch (err: any) {
        toast.error("Toplu işlem başarısız", err.message);
      }
    });
  }

  function handleBulkDelete() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (!confirm(`Seçili ${ids.length} haberi kalıcı olarak silmek istediğinize emin misiniz?`)) {
      return;
    }
    startTransition(async () => {
      try {
        await bulkDeleteNews(ids);
        toast.success(`${ids.length} haber silindi`);
        setSelectedIds(new Set());
        router.refresh();
      } catch (err: any) {
        toast.error("Toplu silme başarısız", err.message);
      }
    });
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Kültür & Sanat Haberleri"
        actions={
          <>
            <Button asChild variant="outline" size="sm" className="h-9 gap-1.5 text-xs font-semibold shadow-xs">
              <Link href="/yonetim/kesif?tip=news">
                <Compass className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Keşiften Çek →</span>
              </Link>
            </Button>

            <Button asChild size="sm" className="h-9 gap-1.5 text-xs font-semibold shadow-xs">
              <Link href="/yonetim/haberler/yeni">
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Yeni Haber Ekle</span>
              </Link>
            </Button>
          </>
        }
      />

      <AdminTableToolbar
        statusTabs={[
          {
            key: "all",
            label: `Tümü (${newsList.length})`,
            active: activeStatusFilter === "all",
            onClick: () => setStatusFilter("all"),
          },
          {
            key: "published",
            label: `Yayında (${newsList.filter((n) => n.is_published).length})`,
            active: activeStatusFilter === "published",
            onClick: () => setStatusFilter("published"),
          },
          {
            key: "draft",
            label: `Taslak (${newsList.filter((n) => !n.is_published).length})`,
            active: activeStatusFilter === "draft",
            onClick: () => setStatusFilter("draft"),
          },
          {
            key: "featured",
            label: `Vitrin (${newsList.filter((n) => n.is_featured).length})`,
            active: activeStatusFilter === "featured",
            onClick: () => setStatusFilter("featured"),
          },
          ...(expiredCount > 0
            ? [
                {
                  key: "expired",
                  label: `Tarihi Geçmiş (${expiredCount})`,
                  active: activeStatusFilter === "expired",
                  onClick: () => setStatusFilter("expired"),
                },
              ]
            : []),
        ]}
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Haber başlığı veya şehir ara..."
        extraFilterSlot={
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Kategori filtresi"
            className="h-9 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="all">Tüm Kategoriler</option>
            {NEWS_CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        }
      />

      <AdminBulkActionBar
        selectedCount={selectedIds.size}
        entityLabel="haber"
        onClearSelection={() => setSelectedIds(new Set())}
      >
        <Button
          type="button"
          size="sm"
          disabled={isPending}
          onClick={() => handleBulkPublish(true)}
          className="h-7 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          <Eye className="h-3.5 w-3.5" />
          Yayına Al
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isPending}
          onClick={() => handleBulkPublish(false)}
          className="h-7 text-xs gap-1"
        >
          <EyeOff className="h-3.5 w-3.5" />
          Taslağa Çek
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isPending}
          onClick={() => handleBulkFeatured(true)}
          className="h-7 text-xs gap-1 text-amber-600 border-amber-300"
        >
          <Star className="h-3.5 w-3.5 fill-current" />
          Manşete Taşı
        </Button>
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={isPending}
          onClick={handleBulkDelete}
          className="h-7 text-xs gap-1"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Sil
        </Button>
      </AdminBulkActionBar>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed py-16 text-center text-muted-foreground">
          <Newspaper className="h-10 w-10 mx-auto opacity-40 mb-2" />
          <p className="text-sm font-medium">Haber bulunamadı.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-card shadow-xs">
          <Table className="w-full min-w-[840px]">
            <TableHeader>
              <TableRow>
                <TableHead className="w-[44px] text-center">
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    className="p-1 rounded text-muted-foreground hover:text-foreground"
                    title={isAllSelected ? "Seçimi Kaldır" : "Tümünü Seç"}
                  >
                    {isAllSelected ? (
                      <CheckSquare className="h-4 w-4 text-primary" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>
                </TableHead>
                <TableHead className="w-[8%]">Görsel</TableHead>
                <TableHead className="w-[33%]">Başlık & Kaynak</TableHead>
                <TableHead className="w-[14%]">Kategori</TableHead>
                <TableHead className="w-[11%]">Şehir</TableHead>
                <TableHead className="w-[12%]">Durum</TableHead>
                <TableHead className="w-[18%] text-right">İşlemler</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((item) => {
                const busy = isPending && pendingId === item.id;
                const isSelected = selectedIds.has(item.id);
                const categoryLabel = NEWS_CATEGORY_LABELS[item.category as keyof typeof NEWS_CATEGORY_LABELS] || item.category;
                const categoryColor = NEWS_CATEGORY_COLORS[item.category as keyof typeof NEWS_CATEGORY_COLORS] || "bg-primary text-white";
                const cityName = getCityName(item.city_slug) || item.city_slug;

                return (
                  <TableRow key={item.id} className={`hover:bg-muted/40 ${isSelected ? "bg-primary/5" : ""}`}>
                    <TableCell className="text-center">
                      <button
                        type="button"
                        onClick={() => toggleSelect(item.id)}
                        className="p-1 rounded text-muted-foreground hover:text-foreground"
                      >
                        {isSelected ? (
                          <CheckSquare className="h-4 w-4 text-primary" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>
                    </TableCell>
                    {/* Cover */}
                    <TableCell>
                      {item.cover_image ? (
                        <div className="relative h-12 w-16 overflow-hidden rounded-lg border bg-muted">
                          <img
                            src={item.cover_image}
                            alt=""
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        </div>
                      ) : (
                        <div className="flex h-12 w-16 items-center justify-center rounded-lg border bg-muted/60 text-muted-foreground">
                          <Newspaper className="h-5 w-5 opacity-40" />
                        </div>
                      )}
                    </TableCell>

                    {/* Title */}
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-1.5">
                        {item.is_published ? (
                          <>
                            <Link
                              href={`/haber/${item.slug}`}
                              prefetch={false}
                              target="_blank"
                              className="hover:underline hover:text-primary font-bold line-clamp-1 max-w-[320px]"
                              title={item.title}
                            >
                              {item.title}
                            </Link>
                            <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPreviewId(item.id)}
                            className="text-left hover:underline hover:text-primary font-bold line-clamp-1 max-w-[320px] cursor-pointer"
                            title="Taslağı hızlı önizle"
                          >
                            {item.title}
                          </button>
                        )}
                      </div>
                      {item.time_expired_at && (() => {
                        const dateSummary = formatExpiredDatesSummary(item.detected_dates);
                        return (
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                            <span
                              className="tabular-nums truncate max-w-[260px]"
                              title={item.detected_dates?.[0]?.contextSnippet}
                            >
                              {dateSummary ? `Metin tarihi: ${dateSummary}` : "Tarihi geçmiş"}
                            </span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleClearTimeExpired(item.id)}
                              className="shrink-0 font-medium text-foreground/70 hover:text-foreground underline underline-offset-2 disabled:opacity-50 cursor-pointer"
                            >
                              Güncel İşaretle
                            </button>
                          </div>
                        );
                      })()}
                      {item.source_name && (
                        <p className="mt-0.5 text-[11px] text-muted-foreground truncate max-w-[280px]">
                          Kaynak: {item.source_name}
                        </p>
                      )}
                    </TableCell>

                    {/* Category */}
                    <TableCell>
                      <Badge className={`text-[10px] font-semibold px-2 py-0.5 shadow-xs border-0 ${categoryColor}`}>
                        {categoryLabel}
                      </Badge>
                    </TableCell>

                    {/* City */}
                    <TableCell>
                      <span className="text-xs font-medium text-muted-foreground">
                        {cityName || "Genel"}
                      </span>
                    </TableCell>

                    {/* Status */}
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Badge
                          variant={item.is_published ? "default" : "secondary"}
                          className="text-[10px]"
                        >
                          {item.is_published ? "Yayında" : "Taslak"}
                        </Badge>
                        {item.is_featured && (
                          <Badge variant="outline" className="text-[10px] inline-flex items-center gap-1 bg-amber-500/10 text-amber-600 border-amber-300">
                            <Star className="h-3 w-3" aria-hidden="true" />
                            Vitrin
                          </Badge>
                        )}
                      </div>
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="text-right">
                      <div className="flex justify-end items-center gap-1">
                        {/* Quick Preview */}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setPreviewId(item.id)}
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-primary"
                          title="Hızlı Önizleme"
                        >
                          <ScanEye className="h-3.5 w-3.5" />
                        </Button>

                        {/* Toggle Featured */}
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() => handleToggleFeatured(item.id, item.is_featured)}
                          className={`h-7 w-7 p-0 ${item.is_featured ? "text-amber-500" : "text-muted-foreground hover:text-amber-500"}`}
                          title={item.is_featured ? "Manşetten çıkar" : "Manşete taşı"}
                        >
                          <Star className="h-3.5 w-3.5 fill-current" />
                        </Button>

                        {/* Toggle Publish */}
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() => handleTogglePublish(item.id, item.is_published)}
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                          title={item.is_published ? "Taslağa al" : "Yayına al"}
                        >
                          {item.is_published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </Button>

                        {/* Social Media Studio */}
                        <Button
                          variant="ghost"
                          size="sm"
                          asChild
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-primary"
                          title="Sosyal Medya Paketi Üret"
                        >
                          <Link
                            href={`/yonetim/sosyal-medya?sourceType=news&sourceId=${item.id}`}
                            prefetch={false}
                            aria-label="Sosyal Medya Paketi Üret"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                          </Link>
                        </Button>

                        {/* Edit */}
                        <Button variant="ghost" size="sm" asChild className="h-7 w-7 p-0 text-muted-foreground hover:text-primary">
                          <Link href={`/yonetim/haberler/${item.slug}/duzenle`} prefetch={false}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Link>
                        </Button>

                        {/* Delete */}
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() => handleDelete(item.id, item.title)}
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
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
      )}

      <AdminContentPreviewDrawer
        kind="news"
        itemId={previewId}
        onClose={() => setPreviewId(null)}
        togglingPublish={isPending && pendingId === previewId}
        onTogglePublish={(payload) => handleTogglePublish(payload.id, payload.isPublished)}
      />
    </div>
  );
}
