"use client";

import { useState, useTransition, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  Check,
  ExternalLink,
  EyeOff,
  Loader2,
  Pencil,
  Search,
  MapPinned,
  BookOpen,
  Zap,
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
import { UniversalUrlImportModal } from "@/components/admin/universal-url-import-modal";

type Props = {
  articles: AdminArticleListItem[];
};

export function ArticlesList({ articles }: Props) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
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
      {/* Category Tabs & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border bg-card p-3 shadow-xs">
        <div className="flex items-center gap-1 rounded-lg bg-muted/60 p-1">
          <button
            onClick={() => setActiveTab("all")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
              activeTab === "all"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Tümü ({articles.length})
          </button>
          <button
            onClick={() => setActiveTab("guides")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
              activeTab === "guides"
                ? "bg-background text-primary shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <MapPinned className="h-3.5 w-3.5 text-primary" />
            <span>Şehir Gezi Rehberleri ({cityGuides.length})</span>
          </button>
          <button
            onClick={() => setActiveTab("blog")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
              activeTab === "blog"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 text-purple-500" />
            <span>Tematik Bloglar ({thematicBlogs.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsImportModalOpen(true)}
            className="gap-1.5 text-xs font-semibold text-primary border-primary/30 hover:bg-primary/5 shrink-0 h-8.5"
          >
            <Zap className="h-3.5 w-3.5 text-amber-500" />
            URL&apos;den Rehber Çek
          </Button>

          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Başlık veya şehir ara..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8.5 pl-8 text-xs"
            />
          </div>
        </div>
      </div>

      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2.5">
          <span className="text-xs font-semibold text-primary">
            {selectedIds.size} yazı seçildi
          </span>
          <div className="flex flex-wrap items-center gap-2">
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
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={isPending}
              onClick={() => setSelectedIds(new Set())}
              className="h-7 text-xs"
            >
              Seçimi Kaldır
            </Button>
          </div>
        </div>
      )}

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
                      <div className="truncate max-w-[340px]" title={`${article.title} (Sitede Görüntüle)`}>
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
                        <Link
                          href={`/blog/${article.slug}`}
                          prefetch={false}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:underline"
                        >
                          {article.slug}
                        </Link>
                      </div>
                    </TableCell>

                    <TableCell>
                      <Badge variant={article.is_published ? "default" : "outline"} className="text-[10px]">
                        {article.is_published ? "Yayında" : "Taslak"}
                      </Badge>
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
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

      <UniversalUrlImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        defaultTarget="article"
        title="URL'den Gezi Rehberi Çek"
      />
    </div>
  );
}
