"use client";

import { Fragment, useEffect, useMemo, useRef, useState, useTransition } from "react";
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
  AlertTriangle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CheckSquare,
  Clock,
  ExternalLink,
  Eye,
  GitMerge,
  Layers,
  Loader2,
  Lock,
  Newspaper,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  bulkDeleteDiscovery,
  bulkRejectDiscovery,
  deleteAllDiscoveredContentByFilter,
  rejectDiscovery,
  restoreExpiredDiscovery,
} from "@/lib/actions/discovery";
import { formatExpiredDatesSummary } from "@/lib/dates/extract-turkish-dates";
import {
  buildImportEditorUrl,
  useImportQueue,
  type ImportTargetType,
} from "@/components/admin/import-queue-provider";
import { getCityName } from "@/lib/cities/lookup";
import { getCategoryMeta } from "@/lib/discovery/categories";
import { clusterDiscoveryItems } from "@/lib/discovery/clustering";
import { DiscoveryPreviewDrawer } from "@/components/admin/discovery-preview-drawer";
import type { SiteDuplicateMatch } from "@/lib/discovery/duplicate-guard";
import type {
  AdminDiscoveryListItem,
  DiscoverySortOption,
} from "@/lib/data/admin-discovery";
import { toast } from "@/lib/toast";

const TYPE_LABELS: Record<string, string> = {
  news: "Haber",
  event: "Etkinlik",
  article: "Gezi",
  unknown: "Belirsiz",
};

type Props = {
  items: AdminDiscoveryListItem[];
  filter?: string;
  typeFilter?: string;
  categoryFilter?: string;
  cityFilter?: string;
  sourceFilter?: string;
  searchQuery?: string;
  sortBy?: DiscoverySortOption;
  availableCities?: Array<{ slug: string; count: number }>;
  availableSources?: Array<{ name: string; count: number }>;
  totalCount: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
};

export function DiscoveryList({
  items,
  filter = "pending_review",
  typeFilter,
  categoryFilter,
  cityFilter,
  sourceFilter,
  searchQuery = "",
  sortBy = "gap_priority",
  availableCities = [],
  availableSources = [],
  totalCount,
  totalPages,
  currentPage,
  pageSize,
}: Props) {
  const router = useRouter();
  const {
    completedRevision,
    dismissJob,
    enqueueImport,
    getJobForDiscovery,
    retryJob,
  } = useImportQueue();
  const lastRefreshRevisionRef = useRef(completedRevision);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<{
    item: AdminDiscoveryListItem;
    duplicates: AdminDiscoveryListItem[];
  } | null>(null);
  const [duplicatePrompt, setDuplicatePrompt] = useState<{
    id: string;
    title: string;
    action: "news" | "event" | "article";
    duplicate: SiteDuplicateMatch;
  } | null>(null);
  const [clusterSimilar, setClusterSimilar] = useState(
    filter === "pending_review"
  );
  const [expandedClusters, setExpandedClusters] = useState<Set<string>>(
    new Set()
  );
  const [searchInput, setSearchInput] = useState(searchQuery);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (completedRevision === lastRefreshRevisionRef.current) return;
    lastRefreshRevisionRef.current = completedRevision;
    const timer = setTimeout(() => {
      router.refresh();
    }, 500);
    return () => clearTimeout(timer);
  }, [completedRevision, router]);

  const clusters = useMemo(() => {
    if (!clusterSimilar) {
      return items.map((item) => ({ primary: item, duplicates: [] }));
    }
    return clusterDiscoveryItems(items);
  }, [items, clusterSimilar]);

  const unlockedItems = useMemo(
    () => items.filter((i) => i.status !== "imported" && !i.target_id),
    [items]
  );

  const isAllSelected =
    unlockedItems.length > 0 && selectedIds.size === unlockedItems.length;

  function toggleSelectAll() {
    if (isAllSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(unlockedItems.map((i) => i.id)));
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function toggleClusterExpand(primaryId: string) {
    setExpandedClusters((prev) => {
      const next = new Set(prev);
      if (next.has(primaryId)) next.delete(primaryId);
      else next.add(primaryId);
      return next;
    });
  }

  function buildUrlWithUpdates(
    updates: Record<string, string | undefined | null>
  ): string {
    const params = new URLSearchParams();
    const merged: Record<string, string | undefined | null> = {
      durum: filter,
      tip: typeFilter,
      kategori: categoryFilter,
      sehir: cityFilter,
      kaynak: sourceFilter,
      q: searchQuery || undefined,
      sirala: sortBy !== "gap_priority" ? sortBy : undefined,
      limit: pageSize !== 25 ? String(pageSize) : undefined,
      ...updates,
    };

    for (const [k, v] of Object.entries(merged)) {
      if (v) params.set(k, v);
    }
    return `/yonetim/kesif?${params.toString()}`;
  }

  function getPageUrl(targetPage: number, targetLimit?: number) {
    return buildUrlWithUpdates({
      sayfa: targetPage > 1 ? String(targetPage) : undefined,
      limit:
        (targetLimit || pageSize) !== 25
          ? String(targetLimit || pageSize)
          : undefined,
    });
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    router.push(
      buildUrlWithUpdates({
        q: searchInput.trim() || undefined,
        sayfa: undefined,
      })
    );
  }

  function resolveDefaultTargetType(item: AdminDiscoveryListItem): ImportTargetType {
    if (item.content_type === "event") return "event";
    if (item.content_type === "article") return "article";
    if ((item.content_type as string) === "bulletin") return "multi";
    return "news";
  }

  function requestImport(
    item: AdminDiscoveryListItem,
    action: ImportTargetType,
    options?: { force?: boolean; publish?: boolean }
  ) {
    // Fast 0-token pre-AI duplicate check using precomputed server match
    if (action !== "multi" && !options?.force && item.existingMatch) {
      setDuplicatePrompt({
        id: item.id,
        title: item.title,
        action,
        duplicate: item.existingMatch,
      });
      return;
    }

    const result = enqueueImport({
      discoveryId: item.id,
      title: item.title,
      targetType: action,
      force: options?.force,
      publish: options?.publish,
    });

    if (result === "duplicate_job") {
      toast.info("Bu içerik zaten kuyrukta veya hazırlandı.");
    }
  }

  function handleBulkImport(publish: boolean = false) {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const confirmMsg = publish
      ? `${ids.length} adet içeriği arka planda yapay zeka ile üretip DOĞRUDAN YAYINA ALMAK istediğinize emin misiniz?`
      : `${ids.length} adet içeriği arka planda taslak olarak kuyruğa eklemek istediğinize emin misiniz?`;
    if (!confirm(confirmMsg)) return;

    const itemById = new Map(items.map((i) => [i.id, i]));
    let enqueuedCount = 0;
    let skippedDuplicateJob = 0;

    for (const id of ids) {
      const item = itemById.get(id);
      if (!item || item.status === "imported" || item.target_id) continue;
      const targetType = resolveDefaultTargetType(item);
      const res = enqueueImport({
        discoveryId: item.id,
        title: item.title,
        targetType,
        publish,
      });
      if (res === "enqueued") enqueuedCount += 1;
      else skippedDuplicateJob += 1;
    }

    setSelectedIds(new Set());
    if (enqueuedCount > 0) {
      const skippedNote =
        skippedDuplicateJob > 0
          ? ` (${skippedDuplicateJob} kayıt zaten kuyruktaydı)`
          : "";
      toast.success(
        `${enqueuedCount} adet içerik arka plan kuyruğuna eklendi${skippedNote}`
      );
    } else if (skippedDuplicateJob > 0) {
      toast.info("Seçili içeriklerin tamamı zaten kuyrukta.");
    }
  }

  function handleBulkReject() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (!confirm(`${ids.length} adet içeriği reddetmek istediğinize emin misiniz?`))
      return;

    startTransition(async () => {
      try {
        await bulkRejectDiscovery(ids);
        toast.success(`${ids.length} adet keşif kaydı topluca reddedildi`);
        setSelectedIds(new Set());
        router.refresh();
      } catch (err: any) {
        toast.error("Toplu reddetme hatası", err.message);
      }
    });
  }

  function handleBulkDelete() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (
      !confirm(
        `${ids.length} adet içeriği kalıcı olarak silmek istediğinize emin misiniz?`
      )
    )
      return;

    startTransition(async () => {
      try {
        const res = await bulkDeleteDiscovery(ids);
        const lockedNote =
          res.skippedLockedCount && res.skippedLockedCount > 0
            ? ` (${res.skippedLockedCount} kilitli kayıt korundu)`
            : "";
        toast.success(`${res.count} adet keşif kaydı silindi${lockedNote}`);
        setSelectedIds(new Set());
        router.refresh();
      } catch (err: any) {
        toast.error("Toplu silme hatası", err.message);
      }
    });
  }

  const effectiveTypeFilter =
    typeFilter && typeFilter !== "all" ? typeFilter : undefined;

  function getActiveScopeLabel(): string {
    const parts: string[] = [
      filter === "pending_review"
        ? "Onay Bekleyen"
        : filter === "imported"
        ? "İçe Aktarılan"
        : filter === "rejected"
        ? "Reddedilen"
        : filter === "expired"
        ? "Tarihi Geçmiş"
        : "Tüm Durumlar",
    ];
    if (effectiveTypeFilter) {
      parts.push(
        effectiveTypeFilter === "news"
          ? "Haberler"
          : effectiveTypeFilter === "event"
          ? "Etkinlikler"
          : "Gezi Rehberleri"
      );
    }
    if (categoryFilter) {
      const meta = getCategoryMeta(categoryFilter, effectiveTypeFilter);
      parts.push(meta ? meta.label : categoryFilter);
    }
    return parts.join(" › ");
  }

  function handleClearAllInFilter(olderThanDays?: number) {
    const scopeLabel = getActiveScopeLabel();
    const promptMsg = olderThanDays
      ? `${scopeLabel} içindeki ${olderThanDays} günden eski keşif kayıtları kalıcı olarak silinecek. Devam edilsin mi?`
      : `DİKKAT: Yalnızca [${scopeLabel}] filtresindeki (${totalCount}) kayıt kalıcı olarak silinecek. Diğer kategoriler etkilenmez. Emin misiniz?`;

    if (!confirm(promptMsg)) return;

    startTransition(async () => {
      try {
        const res = await deleteAllDiscoveredContentByFilter({
          status: filter,
          contentType: effectiveTypeFilter,
          category: categoryFilter,
          olderThanDays,
        });
        toast.success(
          olderThanDays
            ? `${res.deletedCount} adet eski kayıt temizlendi (kilitli içerikler korundu)`
            : `${scopeLabel} içindeki ${res.deletedCount} kayıt temizlendi (kilitli içerikler korundu)`
        );
        setSelectedIds(new Set());
        router.refresh();
      } catch (err: any) {
        toast.error("Temizleme hatası", err.message);
      }
    });
  }

  function handleReject(id: string) {
    setPendingId(id);
    setPendingAction("reject");
    startTransition(async () => {
      try {
        await rejectDiscovery(id);
        toast.success("Keşif kaydı reddedildi");
        router.refresh();
      } catch (error) {
        toast.error(
          "İşlem başarısız",
          error instanceof Error ? error.message : undefined
        );
      } finally {
        setPendingId(null);
        setPendingAction(null);
      }
    });
  }

  function handleRestore(id: string) {
    setPendingId(id);
    setPendingAction("restore");
    startTransition(async () => {
      try {
        const res = await restoreExpiredDiscovery(id);
        if (!res.ok) {
          toast.error("Geri alma başarısız", res.error);
          return;
        }
        toast.success("Kayıt onay bekleyenlere geri alındı");
        router.refresh();
      } catch (error) {
        toast.error(
          "İşlem başarısız",
          error instanceof Error ? error.message : undefined
        );
      } finally {
        setPendingId(null);
        setPendingAction(null);
      }
    });
  }

  function renderRow(
    item: AdminDiscoveryListItem,
    duplicates: AdminDiscoveryListItem[] = [],
    isDuplicateSubRow = false
  ) {
    const job = getJobForDiscovery(item.id);
    const isQueueQueued = job?.status === "queued";
    const isQueueRunning = job?.status === "running";
    const isQueueActive = isQueueQueued || isQueueRunning;
    const isQueueDone = job?.status === "done";
    const isQueueError = job?.status === "error";
    const isQueueDuplicate = job?.status === "duplicate_blocked";
    const queueEditorUrl =
      isQueueDone && job?.editUrl
        ? buildImportEditorUrl(job.editUrl, job.targetType)
        : "";
    const busy = (isPending && pendingId === item.id) || isQueueActive;
    const isLocked = item.status === "imported" || Boolean(item.target_id);
    const isSelected = !isLocked && !isQueueActive && selectedIds.has(item.id);
    const formattedTitle =
      item.title.length > 90 ? `${item.title.slice(0, 90).trim()}...` : item.title;
    const formattedSnippet =
      item.snippet && item.snippet.length > 125
        ? `${item.snippet.slice(0, 125).trim()}...`
        : item.snippet;
    const catMeta = getCategoryMeta(item.category, item.content_type);
    const isExpanded = expandedClusters.has(item.id);

    return (
      <TableRow
        key={item.id}
        className={`transition-colors ${
          isLocked || isQueueDone
            ? "bg-emerald-500/[0.08] hover:bg-emerald-500/[0.13] border-l-4 border-l-emerald-500"
            : isQueueRunning
            ? "bg-primary/[0.04] hover:bg-primary/[0.07] border-l-4 border-l-primary"
            : "hover:bg-muted/40"
        } ${isSelected ? "bg-primary/5" : ""} ${
          isDuplicateSubRow ? "bg-muted/25 text-xs" : ""
        }`}
      >
        <TableCell className="text-center py-3">
          {isLocked || isQueueDone ? (
            <span
              className="inline-flex items-center justify-center gap-0.5 text-emerald-600 dark:text-emerald-400"
              title="İçeriğe dönüştürüldü — silinmeye karşı kilitli"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <Lock className="h-3 w-3 shrink-0 opacity-80" />
            </span>
          ) : isQueueRunning ? (
            <Loader2 className="h-4 w-4 mx-auto animate-spin text-primary" />
          ) : isQueueQueued ? (
            <Clock className="h-4 w-4 mx-auto text-muted-foreground" />
          ) : (
            <button
              type="button"
              onClick={() => toggleSelect(item.id)}
              className="p-1 rounded text-muted-foreground hover:text-foreground"
              aria-label={isSelected ? "Seçimi kaldır" : "Seç"}
            >
              {isSelected ? (
                <CheckSquare className="h-4 w-4 text-primary" />
              ) : (
                <Square className="h-4 w-4" />
              )}
            </button>
          )}
        </TableCell>
        <TableCell className="overflow-hidden py-3 pr-3">
          <div className={`space-y-1 ${isDuplicateSubRow ? "pl-4 border-l-2 border-primary/30" : ""}`}>
            <button
              type="button"
              onClick={() => setPreviewItem({ item, duplicates })}
              className={`text-left font-bold text-sm leading-snug line-clamp-2 break-words transition-colors ${
                isLocked
                  ? "text-emerald-950 dark:text-emerald-100 hover:text-emerald-700 dark:hover:text-emerald-300"
                  : "text-foreground hover:text-primary"
              }`}
              title="Önizleme ve kategori düzenleme için tıklayın"
            >
              {formattedTitle}
            </button>
            {isLocked && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/15 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>İçeriğe Dönüştürüldü</span>
                  <Lock className="h-2.5 w-2.5" />
                </span>
                {item.target_edit_url ? (
                  <Link
                    href={item.target_edit_url}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-background px-2 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300"
                  >
                    <span>
                      {item.target_is_published ? "Yayında · Düzenle" : "Taslak · Düzenle"} →
                    </span>
                  </Link>
                ) : item.target_deleted ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                    Hedef içerik silinmiş
                  </span>
                ) : null}
              </div>
            )}
            {!isLocked && item.existingMatch && (
              <div className="pt-0.5">
                <Link
                  href={item.existingMatch.editUrl}
                  className="inline-flex max-w-full items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/12 px-2 py-0.5 text-[10px] font-semibold text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
                  title={item.existingMatch.title}
                >
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  <span className="truncate">
                    Sitede benzeri var (
                    {item.existingMatch.matchReason === "exact_url"
                      ? "Birebir URL"
                      : `%${Math.round(item.existingMatch.score * 100)}`}
                    ): {item.existingMatch.title}
                  </span>
                </Link>
              </div>
            )}
            {item.status === "expired" &&
              (item.expiry_info?.extracted_dates?.length ? (
                <p
                  className="text-[11px] tabular-nums text-muted-foreground truncate"
                  title={item.expiry_info.extracted_dates[0]?.contextSnippet}
                >
                  Metin tarihi: {formatExpiredDatesSummary(item.expiry_info.extracted_dates)}
                </p>
              ) : item.expiry_info?.reason === "stale_age" ? (
                <p className="text-[11px] tabular-nums text-muted-foreground">
                  14+ gün eski
                </p>
              ) : null)}
            {formattedSnippet && !isDuplicateSubRow && (
              <p
                className="line-clamp-2 text-xs text-muted-foreground break-words leading-relaxed"
                title={item.snippet || undefined}
              >
                {formattedSnippet}
              </p>
            )}
            {duplicates.length > 0 && !isDuplicateSubRow && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => toggleClusterExpand(item.id)}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2 py-0.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-500/20 dark:text-amber-300 transition-colors"
                >
                  <GitMerge className="h-3 w-3" />
                  <span>
                    {isExpanded
                      ? "Benzer kaynakları gizle"
                      : `+${duplicates.length} benzer kaynak`}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    startTransition(async () => {
                      await bulkRejectDiscovery(duplicates.map((d) => d.id));
                      toast.success(`${duplicates.length} kopya reddedildi`);
                      router.refresh();
                    });
                  }}
                  className="text-[11px] font-medium text-muted-foreground hover:text-destructive underline"
                >
                  Kopyaları reddet
                </button>
              </div>
            )}
          </div>
        </TableCell>
        <TableCell className="overflow-hidden pr-2">
          <div className="flex flex-col items-start gap-1">
            <Badge
              variant="outline"
              className="text-[10px] font-medium whitespace-nowrap"
            >
              {TYPE_LABELS[item.content_type] || item.content_type}
            </Badge>
            <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
              {catMeta && (
                <Badge
                  variant="outline"
                  className={`text-[10px] font-semibold whitespace-nowrap ${catMeta.badgeClass}`}
                >
                  {catMeta.shortLabel}
                </Badge>
              )}
              {item.status === "pending_review" &&
                sortBy === "gap_priority" &&
                item.category_published_7d !== null &&
                item.category_published_7d <= 1 && (
                  <span className="text-[10px] font-medium tabular-nums text-amber-700/90 dark:text-amber-400/90 whitespace-nowrap">
                    · 7g: {item.category_published_7d} yayın
                  </span>
                )}
            </div>
          </div>
        </TableCell>
        <TableCell className="overflow-hidden pr-2">
          <span className="text-xs text-muted-foreground font-medium truncate block">
            {getCityName(item.city_slug) || "—"}
          </span>
        </TableCell>
        <TableCell className="overflow-hidden pr-3">
          <a
            href={item.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center text-xs text-primary hover:underline truncate max-w-full"
            title={item.source_name || item.source_url}
          >
            <span className="truncate">{item.source_name || "Kaynak"}</span>
            <ExternalLink className="ml-1 h-3 w-3 shrink-0" />
          </a>
          {item.confidence !== null && (
            <span className="block text-[10px] text-muted-foreground mt-0.5">
              Güven: %{Math.round(item.confidence * 100)}
            </span>
          )}
        </TableCell>
        <TableCell className="text-right whitespace-nowrap pl-2">
          {item.status === "pending_review" ? (
            (() => {
              if (isQueueQueued) {
                return (
                  <div className="inline-flex items-center justify-end gap-1.5">
                    <Badge
                      variant="outline"
                      className="h-7 gap-1.5 border-border bg-muted/60 px-2.5 text-[11px] font-semibold text-muted-foreground"
                    >
                      <Clock className="h-3 w-3" />
                      <span>Sırada</span>
                    </Badge>
                  </div>
                );
              }

              if (isQueueRunning) {
                return (
                  <div className="inline-flex items-center justify-end gap-1.5">
                    <Badge
                      variant="outline"
                      className="h-7 gap-1.5 border-primary/40 bg-primary/10 px-2.5 text-[11px] font-semibold text-primary"
                    >
                      <Loader2 className="h-3 w-3 animate-spin" />
                      <span>AI Hazırlıyor...</span>
                    </Badge>
                  </div>
                );
              }

              if (isQueueDone) {
                return (
                  <div className="inline-flex items-center justify-end gap-1">
                    <Badge
                      variant="outline"
                      className="h-7 gap-1 border-emerald-500/40 bg-emerald-500/10 px-2 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Taslak Hazır</span>
                    </Badge>
                    {queueEditorUrl && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          asChild
                          className="h-7 px-2 text-[11px] font-semibold border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                        >
                          <Link href={queueEditorUrl}>Düzenle →</Link>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          asChild
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                          title="Yeni sekmede aç"
                        >
                          <a
                            href={queueEditorUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Yeni sekmede aç"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </Button>
                      </>
                    )}
                  </div>
                );
              }

              if (isQueueError && job) {
                const isErrorMenuOpen = openMenuId === item.id;
                return (
                  <div className="relative inline-flex items-center justify-end gap-1">
                    <Badge
                      variant="outline"
                      className="h-7 gap-1 border-rose-500/40 bg-rose-500/10 px-2 text-[10px] font-semibold text-rose-700 dark:text-rose-300"
                      title={job.error}
                    >
                      <span>Hata</span>
                    </Badge>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => retryJob(job.id)}
                      className="h-7 px-2 text-[11px] font-semibold gap-1 border-rose-500/40 text-rose-700 hover:bg-rose-500/10 dark:text-rose-300"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Tekrar Dene</span>
                    </Button>
                    <div className="relative">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setOpenMenuId(isErrorMenuOpen ? null : item.id)
                        }
                        className="h-7 w-6 p-0 text-muted-foreground hover:text-foreground"
                        title="Farklı türde dene"
                        aria-label="Farklı türde dene"
                      >
                        <ChevronDown className="h-3 w-3" />
                      </Button>
                      {isErrorMenuOpen && (
                        <>
                          <div
                            className="fixed inset-0 z-40"
                            onClick={() => setOpenMenuId(null)}
                          />
                          <div className="absolute right-0 top-full mt-1 z-50 w-44 rounded-xl border border-border/80 bg-card p-1 shadow-lg text-left animate-in fade-in zoom-in-95">
                            <p className="px-2 py-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                              Farklı Türde Dene:
                            </p>
                            {job.targetType !== "news" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  retryJob(job.id, { targetType: "news" });
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-foreground hover:bg-muted font-medium"
                              >
                                <Newspaper className="h-3.5 w-3.5 text-amber-600" />
                                <span>Haber Yap</span>
                              </button>
                            )}
                            {job.targetType !== "event" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  retryJob(job.id, { targetType: "event" });
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-foreground hover:bg-muted font-medium"
                              >
                                <CalendarDays className="h-3.5 w-3.5 text-blue-600" />
                                <span>Etkinlik Yap</span>
                              </button>
                            )}
                            {job.targetType !== "article" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  retryJob(job.id, { targetType: "article" });
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-foreground hover:bg-muted font-medium"
                              >
                                <BookOpen className="h-3.5 w-3.5 text-emerald-600" />
                                <span>Rehber Yap</span>
                              </button>
                            )}
                            {job.targetType !== "multi" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  retryJob(job.id, { targetType: "multi" });
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-foreground hover:bg-muted font-medium"
                              >
                                <Layers className="h-3.5 w-3.5 text-purple-600" />
                                <span>Bülteni Ayrıştır</span>
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => dismissJob(job.id)}
                      className="h-7 w-6 p-0 text-muted-foreground hover:text-foreground"
                      title="Hatayı kapat"
                      aria-label="Hatayı kapat"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                );
              }

              if (isQueueDuplicate && job) {
                return (
                  <div className="inline-flex items-center justify-end gap-1">
                    <Badge
                      variant="outline"
                      className="h-7 gap-1 border-amber-500/40 bg-amber-500/10 px-2 text-[10px] font-semibold text-amber-800 dark:text-amber-300"
                      title={job.duplicate?.title || job.error}
                    >
                      <AlertTriangle className="h-3 w-3" />
                      <span>Benzer İçerik</span>
                    </Badge>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => retryJob(job.id, { force: true })}
                      className="h-7 px-2 text-[11px] font-semibold border-amber-500/40 text-amber-800 hover:bg-amber-500/10 dark:text-amber-300"
                    >
                      Yine de Üret
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => dismissJob(job.id)}
                      className="h-7 w-6 p-0 text-muted-foreground hover:text-foreground"
                      title="Uyarıyı kapat"
                      aria-label="Uyarıyı kapat"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                );
              }

              const isEvent = item.content_type === "event";
              const isArticle = item.content_type === "article";
              const isBulletin = (item.content_type as string) === "bulletin";

              const primaryConfig = isEvent
                ? {
                    key: "event" as const,
                    label: "Etkinlik",
                    icon: CalendarDays,
                    className: "bg-blue-600 hover:bg-blue-700 text-white",
                    fn: () => requestImport(item, "event"),
                  }
                : isArticle
                ? {
                    key: "article" as const,
                    label: "Rehber",
                    icon: BookOpen,
                    className: "bg-emerald-600 hover:bg-emerald-700 text-white",
                    fn: () => requestImport(item, "article"),
                  }
                : isBulletin
                ? {
                    key: "multi" as const,
                    label: "Ayrıştır",
                    icon: Layers,
                    className: "bg-purple-600 hover:bg-purple-700 text-white",
                    fn: () => requestImport(item, "multi"),
                  }
                : {
                    key: "news" as const,
                    label: "Haber",
                    icon: Newspaper,
                    className: "bg-amber-600 hover:bg-amber-700 text-white",
                    fn: () => requestImport(item, "news"),
                  };

              const PrimaryIcon = primaryConfig.icon;
              const isMenuOpen = openMenuId === item.id;

              return (
                <div className="relative inline-flex items-center justify-end gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setPreviewItem({ item, duplicates })}
                    className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                    title="Hızlı önizleme & kategori düzenleme"
                    aria-label="Hızlı önizleme"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </Button>

                  <Button
                    size="sm"
                    variant="default"
                    disabled={busy}
                    onClick={primaryConfig.fn}
                    className={`h-7 px-2.5 text-[11px] font-semibold gap-1.5 shadow-xs ${primaryConfig.className}`}
                    title={`Önerilen: ${primaryConfig.label} olarak aktar`}
                  >
                    <PrimaryIcon className="h-3 w-3" />
                    <span>{primaryConfig.label}</span>
                  </Button>

                  <div className="relative">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        setOpenMenuId(isMenuOpen ? null : item.id)
                      }
                      className="h-7 w-6 p-0 text-muted-foreground hover:text-foreground"
                      title="Farklı türe dönüştür"
                    >
                      <ChevronDown className="h-3 w-3" />
                    </Button>

                    {isMenuOpen && (
                      <>
                        <div
                          className="fixed inset-0 z-40"
                          onClick={() => setOpenMenuId(null)}
                        />
                        <div className="absolute right-0 top-full mt-1 z-50 w-44 rounded-xl border border-border/80 bg-card p-1 shadow-lg text-left animate-in fade-in zoom-in-95">
                          <p className="px-2 py-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                            Farklı Türde Aktar:
                          </p>
                          {primaryConfig.key !== "news" && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                requestImport(item, "news");
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-foreground hover:bg-muted font-medium"
                            >
                              <Newspaper className="h-3.5 w-3.5 text-amber-600" />
                              <span>Haber Yap</span>
                            </button>
                          )}
                          {primaryConfig.key !== "event" && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                requestImport(item, "event");
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-foreground hover:bg-muted font-medium"
                            >
                              <CalendarDays className="h-3.5 w-3.5 text-blue-600" />
                              <span>Etkinlik Yap</span>
                            </button>
                          )}
                          {primaryConfig.key !== "article" && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                requestImport(item, "article");
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-foreground hover:bg-muted font-medium"
                            >
                              <BookOpen className="h-3.5 w-3.5 text-emerald-600" />
                              <span>Rehber Yap</span>
                            </button>
                          )}
                          {primaryConfig.key !== "multi" && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                requestImport(item, "multi");
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-foreground hover:bg-muted font-medium"
                            >
                              <Layers className="h-3.5 w-3.5 text-purple-600" />
                              <span>Bülteni Ayrıştır</span>
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => handleReject(item.id)}
                    className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    title="Listeden Kaldır / Reddet"
                  >
                    {busy && pendingAction === "reject" ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <X className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>
              );
            })()
          ) : (
            <div className="inline-flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setPreviewItem({ item, duplicates })}
                className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                title="Önizle"
              >
                <Eye className="h-3.5 w-3.5" />
              </Button>
              {item.status === "imported" || item.target_id ? (
                <div className="inline-flex items-center gap-1">
                  {item.target_edit_url ? (
                    <Button
                      size="sm"
                      variant="outline"
                      asChild
                      className="h-7 px-2 text-[11px] font-semibold border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                    >
                      <Link href={item.target_edit_url}>Düzenle →</Link>
                    </Button>
                  ) : (
                    <Badge
                      variant="outline"
                      className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 gap-1"
                    >
                      <Lock className="h-3 w-3" />
                      Kilitli
                    </Badge>
                  )}
                </div>
              ) : item.status === "expired" ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => handleRestore(item.id)}
                  className="h-7 px-2.5 text-[11px] font-medium gap-1 text-muted-foreground hover:text-foreground"
                  title="Onay bekleyenlere geri al"
                >
                  {busy && pendingAction === "restore" ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <RotateCcw className="h-3 w-3" />
                  )}
                  <span>Geri Al</span>
                </Button>
              ) : (
                <Badge
                  variant="outline"
                  className="bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300"
                >
                  Reddedildi
                </Badge>
              )}
            </div>
          )}
        </TableCell>
      </TableRow>
    );
  }

  const hasSubFilters = Boolean(
    searchQuery || cityFilter || sourceFilter || sortBy !== "gap_priority"
  );

  return (
    <div className="space-y-3">
      {/* Single-line Operations Bar (Status + Search + City + Source + Sort + Clustering) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 rounded-2xl border bg-card/60 p-2.5">
        <div className="lg:col-span-2">
          <select
            aria-label="Durum filtresi"
            value={filter}
            onChange={(e) =>
              router.push(
                buildUrlWithUpdates({
                  durum: e.target.value,
                  sayfa: undefined,
                })
              )
            }
            className="h-8 w-full rounded-md border bg-background px-2 text-xs font-medium"
          >
            <option value="pending_review">Onay Bekleyen</option>
            <option value="imported">İçe Aktarılan</option>
            <option value="expired">Tarihi Geçmiş</option>
            <option value="all">Tümü (Kilitliler Dahil)</option>
            <option value="rejected">Reddedilen</option>
          </select>
        </div>

        <form onSubmit={handleSearchSubmit} className="lg:col-span-3 flex gap-1.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Başlık veya kelime ara..."
              className="h-8 pl-8 text-xs bg-background"
            />
          </div>
          <Button type="submit" size="sm" variant="secondary" className="h-8 px-2.5 text-xs">
            Ara
          </Button>
        </form>

        <div className="lg:col-span-2">
          <select
            aria-label="Şehir filtresi"
            value={cityFilter || ""}
            onChange={(e) =>
              router.push(
                buildUrlWithUpdates({
                  sehir: e.target.value || undefined,
                  sayfa: undefined,
                })
              )
            }
            className="h-8 w-full rounded-md border bg-background px-2 text-xs"
          >
            <option value="">Tüm Şehirler</option>
            {availableCities.map((c) => (
              <option key={c.slug} value={c.slug}>
                {getCityName(c.slug) || c.slug} ({c.count})
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <select
            aria-label="Kaynak filtresi"
            value={sourceFilter || ""}
            onChange={(e) =>
              router.push(
                buildUrlWithUpdates({
                  kaynak: e.target.value || undefined,
                  sayfa: undefined,
                })
              )
            }
            className="h-8 w-full rounded-md border bg-background px-2 text-xs"
          >
            <option value="">Tüm Kaynaklar</option>
            {availableSources.map((s) => (
              <option key={s.name} value={s.name}>
                {s.name} ({s.count})
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <select
            aria-label="Sıralama seçici"
            value={sortBy}
            onChange={(e) =>
              router.push(
                buildUrlWithUpdates({
                  sirala:
                    e.target.value === "gap_priority"
                      ? undefined
                      : e.target.value,
                  sayfa: undefined,
                })
              )
            }
            className="h-8 w-full rounded-md border bg-background px-2 text-xs"
          >
            <option value="gap_priority">Eksik Konular Önde (Yeniden Eskiye)</option>
            <option value="discovered">Sırala: Keşif Tarihi</option>
            <option value="published">Sırala: Kaynak Tarihi</option>
            <option value="confidence">Sırala: AI Güven Skoru</option>
          </select>
        </div>

        <div className="lg:col-span-1 flex items-center justify-end gap-1">
          <Button
            type="button"
            size="sm"
            variant={clusterSimilar ? "secondary" : "outline"}
            onClick={() => setClusterSimilar((prev) => !prev)}
            className="h-8 px-2 text-[11px] gap-1 w-full lg:w-auto"
            title="Aynı haberi veren farklı siteleri tek satırda toplar"
          >
            <GitMerge className="h-3.5 w-3.5" />
            <span>Grupla</span>
          </Button>
          {hasSubFilters && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              asChild
              className="h-8 px-1.5 text-[11px]"
              title="Alt filtreleri sıfırla"
            >
              <Link
                href={buildUrlWithUpdates({
                  q: undefined,
                  sehir: undefined,
                  kaynak: undefined,
                  sirala: undefined,
                  sayfa: undefined,
                })}
                onClick={() => setSearchInput("")}
              >
                <X className="h-3.5 w-3.5" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Top Controls: Total Count, Page Size Selector, & Scoped Cleanup */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground pb-1">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-foreground">
            Toplam {totalCount.toLocaleString("tr-TR")} içerik
          </span>
          <span>·</span>
          <span>
            Sayfa {currentPage} / {totalPages}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span>Sayfa Başı:</span>
            {[25, 50, 100].map((l) => (
              <Button
                key={l}
                variant={pageSize === l ? "secondary" : "ghost"}
                size="sm"
                asChild
                className="h-7 px-2 text-xs"
              >
                <Link href={getPageUrl(1, l)}>{l}</Link>
              </Button>
            ))}
          </div>

          {totalCount > 0 && filter === "pending_review" && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isPending}
              onClick={() => handleClearAllInFilter(14)}
              className="h-7 text-xs text-amber-700 hover:bg-amber-500/10 dark:text-amber-300 gap-1 font-medium"
              title="Bu filtreden 14 günden eski bekleyenleri sil"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>14+ Gün Eskileri Temizle</span>
            </Button>
          )}

          {totalCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isPending}
              onClick={() => handleClearAllInFilter()}
              className="h-7 text-xs text-destructive hover:bg-destructive/10 gap-1 font-medium"
              title={`Yalnızca aktif filtredeki (${getActiveScopeLabel()}) kayıtları temizle`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>
                {categoryFilter || typeFilter
                  ? "Bu Filtreyi Temizle"
                  : "Bu Listeyi Temizle"}
              </span>
            </Button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed py-16 text-center text-muted-foreground">
          <Sparkles className="h-10 w-10 mx-auto opacity-40 mb-2 text-primary" />
          <p className="text-sm font-medium">
            {categoryFilter || hasSubFilters
              ? "Seçili filtre veya kategoride eşleşen içerik bulunamadı. Yukarıdan 'Kategori Tara' ile bu alana özel tarama yapabilirsiniz."
              : filter === "pending_review"
              ? "Onay bekleyen keşif bulunmuyor. 'Şimdi Tara' butonunu kullanarak yeni içerik çekebilirsiniz."
              : filter === "expired"
              ? "Tarihi geçmiş keşif kaydı bulunmuyor."
              : "Henüz keşfedilen içerik yok."}
          </p>
        </div>
      ) : (
        <>
          {/* Bulk Action Bar (When 1+ items selected) */}
          {selectedIds.size > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-primary/10 border border-primary/30 shadow-sm animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-[11px]">
                  {selectedIds.size}
                </span>
                <span>içerik seçildi</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleBulkImport(true)}
                  className="h-8 text-xs font-bold gap-1.5 shadow-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Seçilenleri Üret &amp; Yayınla ({selectedIds.size})</span>
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleBulkImport(false)}
                  className="h-8 text-xs font-semibold gap-1.5"
                >
                  <span>Taslaklara Aktar ({selectedIds.size})</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={handleBulkReject}
                  className="h-8 text-xs font-semibold text-rose-600 border-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 gap-1.5"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Reddet</span>
                </Button>

                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={isPending}
                  onClick={handleBulkDelete}
                  className="h-8 text-xs font-bold gap-1.5 shadow-xs"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Sil ({selectedIds.size})</span>
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedIds(new Set())}
                  className="h-8 text-xs text-muted-foreground"
                >
                  Vazgeç
                </Button>
              </div>
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto rounded-2xl border bg-card shadow-xs">
            <Table className="w-full min-w-[1060px] table-fixed">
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
                  <TableHead className="w-[42%]">Başlık &amp; Özet</TableHead>
                  <TableHead className="w-[14%]">Tür &amp; Kategori</TableHead>
                  <TableHead className="w-[10%]">Şehir</TableHead>
                  <TableHead className="w-[13%]">Kaynak</TableHead>
                  <TableHead className="w-[235px] text-right">
                    İşlem &amp; Aktar
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clusters.map(({ primary, duplicates }) => {
                  const isExpanded = expandedClusters.has(primary.id);
                  return (
                    <Fragment key={primary.id}>
                      {renderRow(primary, duplicates, false)}
                      {isExpanded &&
                        duplicates.map((dup) => renderRow(dup, [], true))}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 text-xs">
          <p className="text-muted-foreground">
            Sayfa{" "}
            <span className="font-semibold text-foreground">{currentPage}</span>{" "}
            / {totalPages} (Toplam {totalCount.toLocaleString("tr-TR")} kayıt)
          </p>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              asChild={currentPage > 1}
              className="h-8 px-3 text-xs"
            >
              {currentPage > 1 ? (
                <Link href={getPageUrl(currentPage - 1)}>← Önceki</Link>
              ) : (
                <span>← Önceki</span>
              )}
            </Button>

            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(
                  (p) =>
                    p === 1 ||
                    p === totalPages ||
                    Math.abs(p - currentPage) <= 2
                )
                .map((p, idx, arr) => {
                  const prev = arr[idx - 1];
                  const hasGap = prev && p - prev > 1;

                  return (
                    <span key={p} className="flex items-center">
                      {hasGap && (
                        <span className="px-1 text-muted-foreground">…</span>
                      )}
                      <Button
                        variant={p === currentPage ? "default" : "outline"}
                        size="sm"
                        asChild
                        className="h-8 w-8 p-0 text-xs"
                      >
                        <Link href={getPageUrl(p)}>{p}</Link>
                      </Button>
                    </span>
                  );
                })}
            </div>

            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              asChild={currentPage < totalPages}
              className="h-8 px-3 text-xs"
            >
              {currentPage < totalPages ? (
                <Link href={getPageUrl(currentPage + 1)}>Sonraki →</Link>
              ) : (
                <span>Sonraki →</span>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* Slide-over Preview Drawer (Idea 3) */}
      <DiscoveryPreviewDrawer
        item={previewItem?.item || null}
        duplicates={previewItem?.duplicates || []}
        onClose={() => setPreviewItem(null)}
      />

      {/* 0-Token Pre-AI Duplicate Warning Confirmation Modal */}
      {duplicatePrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dup-guard-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-card p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div className="space-y-1 min-w-0">
                <h3 id="dup-guard-title" className="text-sm font-bold text-foreground">
                  Sitede Benzer Bir İçerik Bulundu
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Mükerrer üretim ve gereksiz AI token harcamasını önlemek için işlem durduruldu.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border/70 bg-muted/35 p-3 space-y-1.5 text-xs">
              <p className="font-bold text-foreground leading-snug">
                {duplicatePrompt.duplicate.title}
              </p>
              <p className="text-muted-foreground">
                Durum:{" "}
                <strong className="text-foreground">
                  {duplicatePrompt.duplicate.isPublished ? "Yayında" : "Taslak"}
                </strong>{" "}
                · Eşleşme:{" "}
                <strong className="text-amber-700 dark:text-amber-300">
                  {duplicatePrompt.duplicate.matchReason === "exact_url"
                    ? "Birebir Kaynak URL"
                    : `%${Math.round(duplicatePrompt.duplicate.score * 100)} Başlık Benzerliği`}
                </strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setDuplicatePrompt(null)}
                className="h-8 text-xs"
              >
                Vazgeç
              </Button>
              <Button
                type="button"
                variant="default"
                size="sm"
                asChild
                className="h-8 text-xs"
              >
                <Link
                  href={duplicatePrompt.duplicate.editUrl}
                  onClick={() => setDuplicatePrompt(null)}
                >
                  Mevcut İçeriği Aç →
                </Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const { id, title, action } = duplicatePrompt;
                  setDuplicatePrompt(null);
                  const res = enqueueImport({
                    discoveryId: id,
                    title,
                    targetType: action,
                    force: true,
                  });
                  if (res === "duplicate_job") {
                    toast.info("Bu içerik zaten hazırlanıyor.");
                  }
                }}
                className="h-8 text-xs border-amber-500/40 hover:bg-amber-500/10"
              >
                Yine de Yeni Üret (AI)
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
