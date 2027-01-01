"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckSquare,
  ExternalLink,
  Eye,
  EyeOff,
  Feather,
  Loader2,
  Pencil,
  Plus,
  ScanEye,
  Square,
  Star,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminTableToolbar } from "@/components/admin/data-table/admin-table-toolbar";
import { AdminBulkActionBar } from "@/components/admin/data-table/admin-bulk-action-bar";
import { AdminContentPreviewDrawer } from "@/components/admin/data-table/admin-content-preview-drawer";
import {
  PromoteGuestAuthorModal,
  type GuestAuthorModalGroup,
} from "@/components/admin/promote-guest-author-modal";
import { AuthorAvatar } from "@/components/columns/author-avatar";
import { normalizeGuestAuthorKey } from "@/lib/columns/guest-authors";
import {
  bulkDeleteColumns,
  bulkPublishColumns,
  deleteColumn,
  toggleFeaturedColumn,
  togglePublishColumn,
} from "@/lib/actions/columns";
import {
  COLUMN_CATEGORIES,
  COLUMN_CATEGORY_BADGE_STYLES,
  COLUMN_CATEGORY_LABELS,
  type ColumnCategory,
} from "@/lib/columns/categories";
import type {
  AdminAuthorItem,
  AdminColumnListItem,
} from "@/lib/data/admin-columns";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type ColumnStatusFilter = "all" | "published" | "draft" | "featured";

type Props = {
  columns: AdminColumnListItem[];
  authors: AdminAuthorItem[];
  missingTable?: boolean;
  initialStatusFilter?: ColumnStatusFilter;
};

export function AdminColumnsList({
  columns,
  authors,
  missingTable = false,
  initialStatusFilter = "all",
}: Props) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<ColumnStatusFilter>(initialStatusFilter);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [authorFilter, setAuthorFilter] = useState<string>("all");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [promoteTarget, setPromoteTarget] =
    useState<GuestAuthorModalGroup | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isPending, startTransition] = useTransition();

  function openPromoteModalForColumn(col: AdminColumnListItem) {
    const guestName = (col.guest_author_name || "").trim();
    if (!guestName) return;
    const key = normalizeGuestAuthorKey(guestName);
    const matching = columns.filter(
      (item) =>
        !item.author_id &&
        item.guest_author_name &&
        normalizeGuestAuthorKey(item.guest_author_name) === key
    );
    const matchedExisting =
      authors.find((a) => normalizeGuestAuthorKey(a.name) === key) || null;
    setPromoteTarget({
      displayName: guestName,
      sampleRole:
        matching.find((m) => m.guest_author_role?.trim())?.guest_author_role ||
        null,
      sampleBio:
        matching.find((m) => m.guest_author_bio?.trim())?.guest_author_bio ||
        null,
      columns: matching.map((m) => ({
        id: m.id,
        title: m.title,
        slug: m.slug,
        is_published: m.is_published,
      })),
      matchedExistingAuthor: matchedExisting
        ? {
            id: matchedExisting.id,
            name: matchedExisting.name,
            slug: matchedExisting.slug,
          }
        : null,
    });
  }

  const guestColumnsCount = useMemo(
    () => columns.filter((c) => !c.author_id && Boolean(c.guest_author_name)).length,
    [columns]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase("tr-TR");
    return columns.filter((col) => {
      if (statusFilter === "published" && !col.is_published) return false;
      if (statusFilter === "draft" && col.is_published) return false;
      if (statusFilter === "featured" && !col.is_featured) return false;
      if (categoryFilter !== "all" && col.category !== categoryFilter) {
        return false;
      }
      if (authorFilter !== "all") {
        if (authorFilter === "__guest__") {
          if (col.author_id || !col.guest_author_name) return false;
        } else if (authorFilter === "none") {
          if (col.author_id || col.guest_author_name) return false;
        } else if (col.author_id !== authorFilter) {
          return false;
        }
      }
      if (q) {
        const hay = `${col.title} ${col.subtitle || ""} ${
          col.summary || ""
        } ${col.author_name || ""}`.toLocaleLowerCase("tr-TR");
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    columns,
    statusFilter,
    categoryFilter,
    authorFilter,
    searchQuery,
  ]);

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedIds.size === filtered.length && filtered.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((c) => c.id)));
    }
  }

  function handleTogglePublish(id: string, current: boolean) {
    setPendingId(id);
    startTransition(async () => {
      try {
        await togglePublishColumn(id, !current);
        toast.success(!current ? "Köşe yazısı yayınlandı" : "Taslağa alındı");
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

  function handleToggleFeatured(id: string, current: boolean) {
    setPendingId(id);
    startTransition(async () => {
      try {
        await toggleFeaturedColumn(id, !current);
        toast.success(
          !current ? "Vitrine taşındı" : "Vitrinden çıkarıldı"
        );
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
    if (!confirm(`"${title}" yazısını silmek istediğinize emin misiniz?`)) {
      return;
    }
    setPendingId(id);
    startTransition(async () => {
      try {
        await deleteColumn(id);
        toast.success("Köşe yazısı silindi");
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        router.refresh();
      } catch (err) {
        toast.error(
          "Silinemedi",
          err instanceof Error ? err.message : undefined
        );
      } finally {
        setPendingId(null);
      }
    });
  }

  function handleBulkPublish(publish: boolean) {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    startTransition(async () => {
      try {
        await bulkPublishColumns(ids, publish);
        toast.success(
          publish
            ? `${ids.length} yazı yayınlandı`
            : `${ids.length} yazı taslağa alındı`
        );
        setSelectedIds(new Set());
        router.refresh();
      } catch (err) {
        toast.error(
          "Toplu işlem başarısız",
          err instanceof Error ? err.message : undefined
        );
      }
    });
  }

  function handleBulkDelete() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (
      !confirm(
        `Seçilen ${ids.length} köşe yazısını kalıcı olarak silmek istediğinize emin misiniz?`
      )
    ) {
      return;
    }
    startTransition(async () => {
      try {
        await bulkDeleteColumns(ids);
        toast.success(`${ids.length} yazı silindi`);
        setSelectedIds(new Set());
        router.refresh();
      } catch (err) {
        toast.error(
          "Toplu silme başarısız",
          err instanceof Error ? err.message : undefined
        );
      }
    });
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Köşe & Dergi Yazıları"
        actions={
          <>
            <Button variant="outline" size="sm" asChild className="gap-1.5 text-xs">
              <Link href="/yonetim/yazarlar">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Yazarları Yönet ({authors.length})
              </Link>
            </Button>
            <Button size="sm" asChild className="gap-1.5 text-xs font-semibold">
              <Link href="/yonetim/kose/yeni">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Yeni Köşe Yazısı
              </Link>
            </Button>
          </>
        }
      />

      {missingTable && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-bold">Veritabanı Migration Gerekli</p>
            <p className="text-xs leading-relaxed">
              Supabase projenizde <code className="font-mono">editorial_columns</code> ve{" "}
              <code className="font-mono">authors</code> tabloları henüz
              oluşturulmamış. Lütfen{" "}
              <code className="font-mono">
                supabase/migrations/019_columns_and_authors.sql
              </code>{" "}
              dosyasını Supabase SQL Editor&apos;da çalıştırın.
            </p>
          </div>
        </div>
      )}

      <AdminTableToolbar
        statusTabs={[
          {
            key: "all",
            label: `Tümü (${columns.length})`,
            active: statusFilter === "all",
            onClick: () => setStatusFilter("all"),
          },
          {
            key: "published",
            label: `Yayında (${columns.filter((c) => c.is_published).length})`,
            active: statusFilter === "published",
            onClick: () => setStatusFilter("published"),
          },
          {
            key: "draft",
            label: `Taslak (${columns.filter((c) => !c.is_published).length})`,
            active: statusFilter === "draft",
            onClick: () => setStatusFilter("draft"),
          },
          {
            key: "featured",
            label: `Vitrin (${columns.filter((c) => c.is_featured).length})`,
            active: statusFilter === "featured",
            onClick: () => setStatusFilter("featured"),
          },
        ]}
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Yazı veya yazar ara..."
        extraFilterSlot={
          <>
            <Select
              value={categoryFilter}
              onValueChange={(val) => setCategoryFilter(val || "all")}
            >
              <SelectTrigger className="h-9 w-full text-xs sm:w-44">
                <SelectValue placeholder="Tüm Kategoriler">
                  {categoryFilter === "all"
                    ? "Tüm Kategoriler"
                    : COLUMN_CATEGORIES.find((c) => c.key === categoryFilter)
                        ?.label || categoryFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">
                  Tüm Kategoriler
                </SelectItem>
                {COLUMN_CATEGORIES.map((cat) => (
                  <SelectItem key={cat.key} value={cat.key} className="text-xs">
                    {cat.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={authorFilter}
              onValueChange={(val) => setAuthorFilter(val || "all")}
            >
              <SelectTrigger className="h-9 w-full text-xs sm:w-44">
                <SelectValue placeholder="Tüm Yazarlar">
                  {authorFilter === "all"
                    ? "Tüm Yazarlar"
                    : authorFilter === "__guest__"
                      ? `Profilsiz Yazarlar (${guestColumnsCount})`
                      : authorFilter === "none"
                        ? "Yazar Atanmamış"
                        : authors.find((a) => a.id === authorFilter)?.name ||
                          "Tüm Yazarlar"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">
                  Tüm Yazarlar
                </SelectItem>
                <SelectItem value="__guest__" className="text-xs">
                  Profilsiz Yazarlar ({guestColumnsCount})
                </SelectItem>
                <SelectItem value="none" className="text-xs">
                  Yazar Atanmamış
                </SelectItem>
                {authors.map((a) => (
                  <SelectItem key={a.id} value={a.id} className="text-xs">
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        }
      />

      <AdminBulkActionBar
        selectedCount={selectedIds.size}
        entityLabel="köşe yazısı"
        onClearSelection={() => setSelectedIds(new Set())}
      >
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isPending}
          onClick={() => handleBulkPublish(true)}
          className="h-7 text-xs"
        >
          Yayınla
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isPending}
          onClick={() => handleBulkPublish(false)}
          className="h-7 text-xs"
        >
          Taslağa Al
        </Button>
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={isPending}
          onClick={handleBulkDelete}
          className="h-7 text-xs"
        >
          Sil
        </Button>
      </AdminBulkActionBar>

      {/* Tablo / Boş Durum */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border/80 bg-card px-6 py-16 text-center space-y-4">
          <Feather className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-foreground">
              {columns.length === 0
                ? "Henüz köşe yazısı eklenmemiş"
                : "Filtrelere uygun yazı bulunamadı"}
            </h2>
            <p className="mx-auto max-w-md text-xs text-muted-foreground sm:text-sm">
              {columns.length === 0
                ? "İlk öykü, kişisel gezi yazısı, deneme veya kültür eleştirinizi oluşturarak Köşe & Dergi vitrinini başlatın."
                : "Arama veya kategori filtresini değiştirmeyi deneyin."}
            </p>
          </div>
          {columns.length === 0 && (
            <Button asChild size="sm" className="gap-1.5">
              <Link href="/yonetim/kose/yeni">
                <Plus className="h-4 w-4" aria-hidden="true" />
                İlk Köşe Yazısını Oluştur
              </Link>
            </Button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xs">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    aria-label="Tümünü seç"
                    className="flex h-6 w-6 items-center justify-center text-muted-foreground hover:text-foreground"
                  >
                    {selectedIds.size === filtered.length && filtered.length > 0 ? (
                      <CheckSquare className="h-4 w-4 text-primary" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>
                </TableHead>
                <TableHead>Başlık</TableHead>
                <TableHead className="hidden md:table-cell">Yazar</TableHead>
                <TableHead className="hidden sm:table-cell">Kategori</TableHead>
                <TableHead className="hidden lg:table-cell">Durum</TableHead>
                <TableHead className="text-right">İşlemler</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((col) => {
                const busy = isPending && pendingId === col.id;
                const catKey = (
                  col.category in COLUMN_CATEGORY_LABELS
                    ? col.category
                    : "edebiyat"
                ) as ColumnCategory;
                const catLabel = COLUMN_CATEGORY_LABELS[catKey];
                const catBadge = COLUMN_CATEGORY_BADGE_STYLES[catKey];

                return (
                  <TableRow key={col.id}>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => toggleSelect(col.id)}
                        aria-label={`${col.title} seç`}
                        className="flex h-6 w-6 items-center justify-center text-muted-foreground hover:text-foreground"
                      >
                        {selectedIds.has(col.id) ? (
                          <CheckSquare className="h-4 w-4 text-primary" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>
                    </TableCell>
                    <TableCell className="max-w-md">
                      <div className="flex items-center gap-1.5">
                        {col.is_published ? (
                          <>
                            <Link
                              href={`/kose/${col.slug}`}
                              prefetch={false}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-foreground hover:text-primary hover:underline line-clamp-1"
                            >
                              {col.title}
                            </Link>
                            <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPreviewId(col.id)}
                            className="text-left font-semibold text-foreground hover:text-primary hover:underline line-clamp-1 cursor-pointer"
                            title="Taslağı hızlı önizle"
                          >
                            {col.title}
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground line-clamp-1">
                        {col.author_name ? `${col.author_name} · ` : ""}
                        /kose/{col.slug}
                      </p>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {col.author_name ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <AuthorAvatar
                            name={col.author_name}
                            avatarUrl={col.author_avatar_url}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <span className="text-xs font-medium text-foreground">
                              {col.author_name}
                            </span>
                            {!col.author_id && col.guest_author_name && (
                              <div className="mt-0.5 flex items-center gap-1.5">
                                <Badge
                                  variant="outline"
                                  className="border-amber-500/40 bg-amber-500/10 px-1.5 py-0 text-[10px] font-semibold text-amber-800 dark:text-amber-300"
                                >
                                  Profilsiz
                                </Badge>
                                <button
                                  type="button"
                                  onClick={() => openPromoteModalForColumn(col)}
                                  className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-primary hover:underline"
                                >
                                  <UserPlus className="h-2.5 w-2.5" aria-hidden="true" />
                                  Kalıcı Yap
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Editör Masası
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <Badge
                        variant="outline"
                        className={cn("text-[11px] font-semibold", catBadge)}
                      >
                        {catLabel}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant={col.is_published ? "default" : "secondary"}
                          className="text-[10px]"
                        >
                          {col.is_published ? "Yayında" : "Taslak"}
                        </Badge>
                        {col.is_featured && (
                          <Badge
                            variant="outline"
                            className="border-amber-500/40 bg-amber-500/10 text-[10px] text-amber-700 dark:text-amber-300"
                          >
                            Vitrin
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-primary"
                          onClick={() => setPreviewId(col.id)}
                          title="Hızlı Önizleme"
                        >
                          <ScanEye className="h-3.5 w-3.5" />
                        </Button>
                        {col.is_published && (
                          <Button
                            variant="ghost"
                            size="icon"
                            asChild
                            className="h-8 w-8"
                            title="Sitede Gör"
                          >
                            <Link
                              href={`/kose/${col.slug}`}
                              prefetch={false}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          disabled={busy}
                          onClick={() =>
                            handleToggleFeatured(col.id, col.is_featured)
                          }
                          title={
                            col.is_featured
                              ? "Vitrinden Çıkar"
                              : "Vitrine Taşı"
                          }
                        >
                          <Star
                            className={cn(
                              "h-3.5 w-3.5",
                              col.is_featured
                                ? "fill-amber-500 text-amber-500"
                                : "text-muted-foreground"
                            )}
                          />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          disabled={busy}
                          onClick={() =>
                            handleTogglePublish(col.id, col.is_published)
                          }
                          title={
                            col.is_published ? "Taslağa Al" : "Yayınla"
                          }
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : col.is_published ? (
                            <Eye className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          asChild
                          className="h-8 w-8"
                          title="Düzenle"
                        >
                          <Link href={`/yonetim/kose/${col.slug}/duzenle`}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                          disabled={busy}
                          onClick={() => handleDelete(col.id, col.title)}
                          title="Sil"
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
        kind="column"
        itemId={previewId}
        onClose={() => setPreviewId(null)}
        togglingPublish={isPending && pendingId === previewId}
        onTogglePublish={(payload) =>
          handleTogglePublish(payload.id, payload.isPublished)
        }
      />

      <PromoteGuestAuthorModal
        open={Boolean(promoteTarget)}
        onClose={() => setPromoteTarget(null)}
        guestGroup={promoteTarget}
        existingAuthors={authors}
      />
    </div>
  );
}
