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
  Check,
  ExternalLink,
  EyeOff,
  Loader2,
  Pencil,
  ScanEye,
  Compass,
  MapPinned,
  BookOpen,
  CheckSquare,
  Square,
  Trash2,
} from "lucide-react";
import {
  publishArticle,
  unpublishArticle,
  bulkPublishArticles,
  bulkDeleteArticles,
} from "@/lib/actions/articles";
import { getCityName } from "@/lib/cities/lookup";
import type { AdminArticleListItem } from "@/lib/data/admin-articles";
import { toast } from "@/lib/toast";
import { AdminTableToolbar } from "@/components/admin/data-table/admin-table-toolbar";
import { AdminBulkActionBar } from "@/components/admin/data-table/admin-bulk-action-bar";
import { AdminContentPreviewDrawer } from "@/components/admin/data-table/admin-content-preview-drawer";

type Props = {
  articles: AdminArticleListItem[];
};

export function ArticlesList({ articles }: Props) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isPending, startTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<"all" | "guides" | "blog">("all");
  const [searchQuery, setSearchQuery] = useState("");

  const cityGuides = useMemo(() => articles.filter((a) => Boolean(a.city_slug)), [articles]);
  const thematicBlogs = useMemo(() => articles.filter((a) => !a.city_slug), [articles]);

  const filteredArticles = useMemo(() => {
    let list = articles;
    if (activeTab === "guides") list = cityGuides;
    if (activeTab === "blog") list = thematicBlogs;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.slug.toLowerCase().includes(q) ||
          (a.city_slug && a.city_slug.toLowerCase().includes(q))
      );
    }
    return list;
  }, [articles, activeTab, cityGuides, thematicBlogs, searchQuery]);

  function handlePublish(id: string) {
    setPendingId(id);
    startTransition(async () => {
      try {
        await publishArticle(id);
        toast.success("Yazı yayınlandı");
        router.refresh();
      } catch (error) {
        toast.error(
          "Yayınlanamadı",
          error instanceof Error ? error.message : undefined
        );
      } finally {
        setPendingId(null);
      }
    });
  }

  function handleUnpublish(id: string) {
    setPendingId(id);
    startTransition(async () => {
      try {
        await unpublishArticle(id);
        toast.success("Yazı taslağa alındı");
        router.refresh();
      } catch (error) {
        toast.error(
          "Taslağa alınamadı",
          error instanceof Error ? error.message : undefined
        );
      } finally {
        setPendingId(null);
      }
    });
  }

  const isAllSelected =
    filteredArticles.length > 0 &&
    filteredArticles.every((a) => selectedIds.has(a.id));

  function toggleSelectAll() {
    if (isAllSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredArticles.map((a) => a.id)));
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

  function handleBulkPublish(isPublished: boolean) {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    startTransition(async () => {
      try {
        await bulkPublishArticles(ids, isPublished);
        toast.success(
          isPublished
            ? `${ids.length} yazı yayınlandı ✅`
            : `${ids.length} yazı taslağa alındı ⏸️`
        );
        setSelectedIds(new Set());
        router.refresh();
      } catch (error) {
        toast.error(
          "Toplu işlem başarısız",
          error instanceof Error ? error.message : undefined
        );
      }
    });
  }

  function handleBulkDelete() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (!confirm(`Seçili ${ids.length} yazıyı kalıcı olarak silmek istediğinize emin misiniz?`)) {
      return;
    }
    startTransition(async () => {
      try {
        await bulkDeleteArticles(ids);
        toast.success(`${ids.length} yazı silindi 🗑️`);
        setSelectedIds(new Set());
        router.refresh();
      } catch (error) {
        toast.error(
          "Toplu silme başarısız",
          error instanceof Error ? error.message : undefined
        );
      }
    });
  }

  return (
    <div className="space-y-4">
      <AdminTableToolbar
        statusTabs={[
          {
            key: "all",
            label: `Tümü (${articles.length})`,
            active: activeTab === "all",
            onClick: () => setActiveTab("all"),
          },
          {
            key: "guides",
            label: `Şehir Gezi Rehberleri (${cityGuides.length})`,
            active: activeTab === "guides",
            onClick: () => setActiveTab("guides"),
          },
          {
            key: "blog",
            label: `Tematik Bloglar (${thematicBlogs.length})`,
            active: activeTab === "blog",
            onClick: () => setActiveTab("blog"),
          },
        ]}
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Başlık veya şehir ara..."
        extraFilterSlot={
          <Button asChild variant="outline" size="sm" className="h-9 gap-1.5 text-xs font-semibold shrink-0">
            <Link href="/yonetim/kesif?tip=article">
              <Compass className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Keşiften Çek →</span>
            </Link>
          </Button>
        }
      />

      <AdminBulkActionBar
        selectedCount={selectedIds.size}
        entityLabel="yazı"
        onClearSelection={() => setSelectedIds(new Set())}
      >
        <Button
          type="button"
          size="sm"
          disabled={isPending}
          onClick={() => handleBulkPublish(true)}
          className="h-7 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          <Check className="h-3.5 w-3.5" />
          Yayınla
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
          Taslağa Al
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

      {filteredArticles.length === 0 ? (
        <div className="rounded-lg border py-12 text-center text-muted-foreground text-sm">
          Arama kriterine uygun yazı bulunamadı.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table className="w-full min-w-[780px] table-fixed">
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
                <TableHead className="w-[35%]">Başlık</TableHead>
                <TableHead className="w-[20%]">Tür & Şehir</TableHead>
                <TableHead className="w-[21%]">Slug / Adres</TableHead>
                <TableHead className="w-[8%]">Durum</TableHead>
                <TableHead className="w-[12%] text-right">İşlemler</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredArticles.map((article) => {
                const busy = isPending && pendingId === article.id;
                const isSelected = selectedIds.has(article.id);
                const isGuide = Boolean(article.city_slug);
                const cityName = getCityName(article.city_slug);

                return (
                  <TableRow key={article.id} className={isSelected ? "bg-primary/5" : undefined}>
                    <TableCell className="text-center">
                      <button
                        type="button"
                        onClick={() => toggleSelect(article.id)}
                        className="p-1 rounded text-muted-foreground hover:text-foreground"
                      >
                        {isSelected ? (
                          <CheckSquare className="h-4 w-4 text-primary" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>
                    </TableCell>
                    <TableCell className="font-medium">
                      <div className="truncate max-w-[340px]" title={article.is_published ? `${article.title} (Sitede Görüntüle)` : "Taslağı hızlı önizle"}>
                        {article.is_published ? (
                          <Link
                            href={`/blog/${article.slug}`}
                            prefetch={false}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:underline hover:text-primary flex items-center gap-1.5"
                          >
                            <span className="truncate">{article.title}</span>
                            <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPreviewId(article.id)}
                            className="hover:underline hover:text-primary flex items-center gap-1.5 text-left w-full cursor-pointer"
                          >
                            <span className="truncate">{article.title}</span>
                          </button>
                        )}
                      </div>
                    </TableCell>

                    <TableCell>
                      {isGuide ? (
                        <Badge variant="secondary" className="gap-1 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border-blue-200 dark:border-blue-800 text-[11px]">
                          <MapPinned className="h-2.5 w-2.5" />
                          <span>{cityName || article.city_slug} Rehberi</span>
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="gap-1 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800 text-[11px]">
                          <BookOpen className="h-2.5 w-2.5" />
                          <span>Tematik Blog</span>
                        </Badge>
                      )}
                    </TableCell>

                    <TableCell>
                      <div className="truncate max-w-[220px] font-mono text-[11px] text-muted-foreground" title={article.slug}>
                        {article.is_published ? (
                          <Link
                            href={`/blog/${article.slug}`}
                            prefetch={false}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:underline"
                          >
                            {article.slug}
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPreviewId(article.id)}
                            className="hover:underline text-left truncate max-w-full cursor-pointer"
                            title="Taslağı hızlı önizle"
                          >
                            {article.slug}
                          </button>
                        )}
                      </div>
                    </TableCell>

                    <TableCell>
                      <Badge variant={article.is_published ? "default" : "outline"} className="text-[10px]">
                        {article.is_published ? "Yayında" : "Taslak"}
                      </Badge>
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setPreviewId(article.id)}
                          title="Hızlı Önizleme"
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-primary"
                        >
                          <ScanEye className="h-3.5 w-3.5" />
                        </Button>
                        {!article.is_published ? (
                          <Button
                            size="sm"
                            variant="default"
                            disabled={busy}
                            onClick={() => handlePublish(article.id)}
                            title="Yayınla"
                            className="h-7 w-7 p-0"
                          >
                            {busy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => handleUnpublish(article.id)}
                            title="Taslağa al"
                            className="h-7 w-7 p-0"
                          >
                            {busy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" />
                            )}
                          </Button>
                        )}
                        <Button variant="outline" size="sm" asChild className="gap-1 h-7 px-2 text-xs">
                          <Link href={`/yonetim/yazilar/${article.slug}/duzenle`} prefetch={false}>
                            <Pencil className="h-3 w-3 text-amber-600" />
                            <span>Düzenle</span>
                          </Link>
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
        kind="article"
        itemId={previewId}
        onClose={() => setPreviewId(null)}
        togglingPublish={isPending && pendingId === previewId}
        onTogglePublish={(payload) =>
          payload.isPublished ? handleUnpublish(payload.id) : handlePublish(payload.id)
        }
      />
    </div>
  );
}
