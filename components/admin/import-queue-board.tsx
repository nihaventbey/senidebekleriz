"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileEdit,
  Globe,
  Inbox,
  Loader2,
  Radar,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import {
  buildImportEditorUrl,
  useImportQueue,
  type ImportJob,
  type ImportTargetType,
} from "@/components/admin/import-queue-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type QueueBucket = "active" | "error" | "draft" | "published" | "deleted";
type QueueFilter = "all" | "draft" | "published" | "active" | "error";

const TYPE_BADGE: Record<ImportTargetType, { label: string }> = {
  news: { label: "Haber" },
  event: { label: "Etkinlik" },
  article: { label: "Rehber" },
  multi: { label: "Bülten" },
};

const ALT_TARGET_OPTIONS: Array<{
  type: Exclude<ImportTargetType, "multi">;
  label: string;
}> = [
  { type: "news", label: "Haber Yap" },
  { type: "event", label: "Etkinlik Yap" },
  { type: "article", label: "Rehber Yap" },
];

const TR_TIME_FORMAT = new Intl.DateTimeFormat("tr-TR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Istanbul",
});

function formatIstanbulTime(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return TR_TIME_FORMAT.format(date);
}

export function classifyImportJob(job: ImportJob): QueueBucket {
  if (job.status === "running" || job.status === "queued") return "active";
  if (job.status === "error" || job.status === "duplicate_blocked") return "error";
  if (job.targetDeleted) return "deleted";
  if (job.isPublished) return "published";
  return "draft";
}

function getJobSortRank(job: ImportJob): number {
  if (job.status === "running") return 0;
  if (job.status === "queued") return 1;
  if (job.status === "error") return 2;
  if (job.status === "duplicate_blocked") return 3;
  if (job.targetDeleted) return 6;
  if (job.isPublished) return 5;
  return 4;
}

export type QueueCounts = {
  total: number;
  running: number;
  queued: number;
  active: number;
  draft: number;
  published: number;
  errorOnly: number;
  duplicate: number;
  error: number;
  deleted: number;
};

export function useImportQueueCounts(jobs: ImportJob[]): QueueCounts {
  return useMemo(() => {
    let running = 0;
    let queued = 0;
    let draft = 0;
    let published = 0;
    let errorOnly = 0;
    let duplicate = 0;
    let deleted = 0;

    for (const job of jobs) {
      if (job.status === "running") running += 1;
      else if (job.status === "queued") queued += 1;
      else if (job.status === "error") errorOnly += 1;
      else if (job.status === "duplicate_blocked") duplicate += 1;
      else if (job.targetDeleted) deleted += 1;
      else if (job.isPublished) published += 1;
      else draft += 1;
    }

    return {
      total: jobs.length,
      running,
      queued,
      active: running + queued,
      draft,
      published,
      errorOnly,
      duplicate,
      error: errorOnly + duplicate,
      deleted,
    };
  }, [jobs]);
}

function JobLeadingIcon({
  job,
  bucket,
}: {
  job: ImportJob;
  bucket: QueueBucket;
}) {
  if (job.status === "running") {
    return <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />;
  }
  if (job.status === "queued") {
    return <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />;
  }
  if (job.status === "error") {
    return (
      <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
    );
  }
  if (job.status === "duplicate_blocked") {
    return (
      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
    );
  }
  if (bucket === "published") {
    return (
      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
    );
  }
  if (bucket === "deleted") {
    return <Trash2 className="h-4 w-4 shrink-0 text-muted-foreground/70" />;
  }
  return (
    <FileEdit className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
  );
}

function StatusBadge({
  job,
  bucket,
}: {
  job: ImportJob;
  bucket: QueueBucket;
}) {
  if (job.status === "running") {
    return (
      <Badge
        variant="outline"
        className="h-5 px-1.5 py-0 text-[10px] font-semibold border-primary/30 bg-primary/10 text-primary"
      >
        İŞLENİYOR
      </Badge>
    );
  }
  if (job.status === "queued") {
    return (
      <Badge
        variant="outline"
        className="h-5 px-1.5 py-0 text-[10px] font-semibold border-border bg-muted/60 text-muted-foreground"
      >
        SIRADA
      </Badge>
    );
  }
  if (job.status === "error") {
    return (
      <Badge
        variant="outline"
        className="h-5 px-1.5 py-0 text-[10px] font-semibold border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300"
      >
        HATA
      </Badge>
    );
  }
  if (job.status === "duplicate_blocked") {
    return (
      <Badge
        variant="outline"
        className="h-5 px-1.5 py-0 text-[10px] font-semibold border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300"
      >
        BENZER
      </Badge>
    );
  }
  if (bucket === "published") {
    return (
      <Badge
        variant="outline"
        className="h-5 px-1.5 py-0 text-[10px] font-semibold border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
      >
        YAYINDA
      </Badge>
    );
  }
  if (bucket === "deleted") {
    return (
      <Badge
        variant="outline"
        className="h-5 px-1.5 py-0 text-[10px] font-medium border-border bg-muted/50 text-muted-foreground"
      >
        Silindi
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="h-5 px-1.5 py-0 text-[10px] font-semibold border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300"
    >
      TASLAK
    </Badge>
  );
}

export type ImportQueueBoardProps = {
  variant: "drawer" | "page";
  onNavigate?: () => void;
};

export function ImportQueueBoard({
  variant,
  onNavigate,
}: ImportQueueBoardProps) {
  const {
    jobs,
    isRefreshing,
    refreshStatuses,
    retryJob,
    dismissJob,
    clearErrors,
  } = useImportQueue();
  const [filter, setFilter] = useState<QueueFilter>("all");

  const counts = useImportQueueCounts(jobs);

  const effectiveFilter: QueueFilter =
    (filter === "active" && counts.active === 0) ||
    (filter === "error" && counts.error === 0)
      ? "all"
      : filter;

  const filteredJobs = useMemo(() => {
    const filtered = jobs.filter((job) => {
      if (effectiveFilter === "all") return true;
      return classifyImportJob(job) === effectiveFilter;
    });

    return filtered.sort((a, b) => {
      const rankDiff = getJobSortRank(a) - getJobSortRank(b);
      if (rankDiff !== 0) return rankDiff;
      return b.updatedAt - a.updatedAt;
    });
  }, [jobs, effectiveFilter]);

  const filterTabs: Array<{
    key: QueueFilter;
    label: string;
    count: number;
  }> = [
    { key: "all", label: "Tümü", count: counts.total },
    { key: "draft", label: "Taslak", count: counts.draft },
    { key: "published", label: "Yayında", count: counts.published },
    ...(counts.active > 0
      ? [{ key: "active" as const, label: "İşlemde", count: counts.active }]
      : []),
    ...(counts.error > 0
      ? [{ key: "error" as const, label: "Hata", count: counts.error }]
      : []),
  ];

  const clearableCount = counts.error + counts.deleted;
  const isDrawer = variant === "drawer";

  return (
    <div
      className={cn(
        isDrawer
          ? "flex min-h-0 flex-1 flex-col overflow-hidden"
          : "overflow-hidden rounded-2xl border border-border/80 bg-card"
      )}
    >
      {/* Toolbar: Filter Pills + Shared Actions */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/25 shrink-0",
          isDrawer ? "px-3 py-2" : "px-4 py-3"
        )}
      >
        <div
          className="flex flex-wrap items-center gap-1"
          role="tablist"
          aria-label="Kuyruk filtresi"
        >
          {filterTabs.map((tab) => {
            const active = effectiveFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.key)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium tabular-nums transition-colors",
                  isDrawer ? "text-[11px]" : "text-xs",
                  active
                    ? "bg-primary/10 text-primary ring-1 ring-inset ring-primary/30"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <span>{tab.label}</span>
                <span className="opacity-75">({tab.count})</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isRefreshing}
            onClick={() => {
              void refreshStatuses();
            }}
            className={cn(
              "gap-1.5 text-muted-foreground hover:text-foreground",
              isDrawer ? "h-7 px-2 text-[11px]" : "h-8 px-2.5 text-xs"
            )}
            title="Durumları yenile"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")}
            />
            <span>Yenile</span>
          </Button>

          {clearableCount > 0 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={clearErrors}
              className={cn(
                "gap-1.5 text-muted-foreground hover:text-rose-700 dark:hover:text-rose-300",
                isDrawer ? "h-7 px-2 text-[11px]" : "h-8 px-2.5 text-xs"
              )}
              title="Hata, benzer ve silinen kayıtları temizle"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Hataları Temizle</span>
            </Button>
          )}
        </div>
      </div>

      {/* Empty States */}
      {jobs.length === 0 ? (
        <div
          className={cn(
            "flex flex-col items-center justify-center text-center gap-3",
            isDrawer ? "px-4 py-10" : "px-6 py-16"
          )}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-border/70 bg-muted/40 text-muted-foreground">
            <Inbox className="h-5 w-5" />
          </div>
          <p className="text-sm font-medium text-foreground">
            Kuyrukta henüz içerik yok.
          </p>
          <Button size="sm" variant="outline" asChild className="gap-1.5 text-xs">
            <Link href="/yonetim/kesif" onClick={onNavigate}>
              <Radar className="h-3.5 w-3.5" />
              <span>İçerik Keşfine Git</span>
            </Link>
          </Button>
        </div>
      ) : filteredJobs.length === 0 ? (
        <div
          className={cn(
            "flex flex-col items-center justify-center text-center gap-2.5",
            isDrawer ? "px-4 py-8" : "px-6 py-12"
          )}
        >
          <p className="text-sm text-muted-foreground">
            Bu filtrede içerik yok.
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setFilter("all")}
            className="h-7 px-3 text-xs"
          >
            Tümünü Göster
          </Button>
        </div>
      ) : (
        <ul
          className={cn(
            "divide-y divide-border/60",
            isDrawer && "flex-1 overflow-y-auto"
          )}
        >
          {filteredJobs.map((job) => {
            const bucket = classifyImportJob(job);
            const typeMeta = TYPE_BADGE[job.targetType];
            const triageUrl = job.editUrl
              ? buildImportEditorUrl(job.editUrl, job.targetType)
              : "";
            const publishedTime = formatIstanbulTime(job.publishedAt);
            const canDismiss = job.status !== "running";

            const dismissButton = canDismiss ? (
              <button
                type="button"
                onClick={() => dismissJob(job.id)}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground/70 transition-colors hover:bg-muted hover:text-foreground"
                aria-label="Listeden kaldır"
                title="Listeden kaldır"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null;

            const actionControls = (
              <>
                {bucket === "draft" && triageUrl && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      asChild
                      className="h-7 px-2.5 text-xs font-semibold border-amber-500/40 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
                    >
                      <Link href={triageUrl} onClick={onNavigate}>
                        Düzenle →
                      </Link>
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      asChild
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                      title="Yeni sekmede aç"
                    >
                      <a
                        href={triageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Yeni sekmede aç"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  </>
                )}

                {bucket === "published" && (
                  <>
                    {job.publicUrl && (
                      <Button
                        size="sm"
                        variant="outline"
                        asChild
                        className="h-7 px-2.5 text-xs font-semibold gap-1 border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                      >
                        <a
                          href={job.publicUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Globe className="h-3 w-3" />
                          <span>Sitede Gör</span>
                        </a>
                      </Button>
                    )}
                    {job.editUrl && (
                      <Button
                        size="sm"
                        variant="ghost"
                        asChild
                        className="h-7 px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                      >
                        <Link href={job.editUrl} onClick={onNavigate}>
                          Düzenle
                        </Link>
                      </Button>
                    )}
                  </>
                )}

                {job.status === "error" && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => retryJob(job.id)}
                      className="h-7 px-2.5 text-xs font-semibold gap-1 border-rose-500/40 text-rose-700 hover:bg-rose-500/10 dark:text-rose-300"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Tekrar Dene</span>
                    </Button>
                    {ALT_TARGET_OPTIONS.filter(
                      (option) => option.type !== job.targetType
                    ).map((option) => (
                      <Button
                        key={option.type}
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          retryJob(job.id, { targetType: option.type })
                        }
                        className="h-7 px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                      >
                        {option.label}
                      </Button>
                    ))}
                  </>
                )}

                {job.status === "duplicate_blocked" && (
                  <>
                    {job.duplicate?.editUrl && (
                      <Button
                        size="sm"
                        variant="ghost"
                        asChild
                        className="h-7 px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
                      >
                        <Link href={job.duplicate.editUrl} onClick={onNavigate}>
                          Mevcut İçerik
                        </Link>
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => retryJob(job.id, { force: true })}
                      className="h-7 px-2.5 text-xs font-semibold border-amber-500/40 text-amber-800 hover:bg-amber-500/10 dark:text-amber-300"
                    >
                      Yine de Üret
                    </Button>
                  </>
                )}
              </>
            );

            const hasActionButtons =
              (bucket === "draft" && Boolean(triageUrl)) ||
              (bucket === "published" &&
                (Boolean(job.publicUrl) || Boolean(job.editUrl))) ||
              job.status === "error" ||
              job.status === "duplicate_blocked";

            return (
              <li
                key={job.id}
                className={cn(
                  "transition-colors hover:bg-muted/20",
                  isDrawer ? "p-3 space-y-2" : "px-4 py-3.5 sm:px-5"
                )}
              >
                <div
                  className={cn(
                    isDrawer
                      ? "flex items-start gap-2.5"
                      : "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                  )}
                >
                  {/* Left: Icon + Status/Meta + Title */}
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <div className="pt-0.5">
                      <JobLeadingIcon job={job} bucket={bucket} />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge job={job} bucket={bucket} />
                        <Badge
                          variant="outline"
                          className="h-5 px-1.5 py-0 text-[10px] font-medium border-border/80 bg-background text-muted-foreground"
                        >
                          {typeMeta.label}
                        </Badge>
                        {bucket === "draft" && job.hasCover === false && (
                          <span className="text-[11px] text-muted-foreground">
                            Kapak yok
                          </span>
                        )}
                        {bucket === "published" && publishedTime && (
                          <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                            {publishedTime}
                          </span>
                        )}
                      </div>

                      <p
                        className={cn(
                          "font-medium leading-snug text-foreground break-words",
                          isDrawer
                            ? "text-xs line-clamp-2"
                            : "text-sm line-clamp-2"
                        )}
                      >
                        {job.generatedTitle || job.title}
                      </p>

                      {job.status === "running" && (
                        <p className="text-[11px] font-medium text-primary">
                          AI taslağı hazırlanıyor...
                        </p>
                      )}
                      {job.status === "queued" && (
                        <p className="text-[11px] text-muted-foreground">
                          Sırada bekliyor...
                        </p>
                      )}
                      {job.status === "error" && job.error && (
                        <p className="text-[11px] text-rose-600 dark:text-rose-400 line-clamp-2">
                          {job.error}
                        </p>
                      )}
                      {job.status === "duplicate_blocked" && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-300 line-clamp-2">
                          {job.duplicate?.title || job.error}
                        </p>
                      )}
                    </div>

                    {isDrawer && dismissButton}
                  </div>

                  {/* Right / Drawer Footer Actions */}
                  {!isDrawer && (
                    <div className="flex flex-wrap items-center justify-end gap-1.5 pl-6 sm:pl-0 shrink-0">
                      {actionControls}
                      {dismissButton}
                    </div>
                  )}
                </div>

                {isDrawer && hasActionButtons && (
                  <div className="flex flex-wrap items-center justify-end gap-1.5 pl-6">
                    {actionControls}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function ImportQueuePageClient() {
  const { jobs } = useImportQueue();
  const counts = useImportQueueCounts(jobs);

  const activeErrorValue = counts.active + counts.error;
  const activeErrorBaseline =
    counts.active > 0 && counts.error > 0
      ? `${counts.active} işlemde · ${counts.error} hata`
      : counts.error > 0
      ? `${counts.error} hata`
      : counts.active > 0
      ? `${counts.active} işlemde`
      : "Sorun yok";

  return (
    <div className="max-w-[1400px] space-y-5">
      <AdminPageHeader
        title="İçerik Kuyruğu"
        actions={
          <Button size="sm" variant="outline" asChild className="gap-1.5 text-xs">
            <Link href="/yonetim/kesif">
              <Radar className="h-3.5 w-3.5" />
              <span>İçerik Keşfine Git</span>
            </Link>
          </Button>
        }
      />

      {/* 4-Tile Daily KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-border/80 bg-card px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Bugün Toplam
            </span>
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <Inbox className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {counts.total}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            {counts.deleted > 0 ? `${counts.deleted} silindi` : "Kayıt"}
          </p>
        </div>

        <div
          className={cn(
            "rounded-xl border px-4 py-3.5",
            counts.draft > 0
              ? "border-amber-500/35 bg-amber-500/5"
              : "border-border/80 bg-card"
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Taslak Bekleyen
            </span>
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-md",
                counts.draft > 0
                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  : "bg-muted text-muted-foreground"
              )}
            >
              <FileEdit className="h-3.5 w-3.5" />
            </span>
          </div>
          <p
            className={cn(
              "mt-2 text-2xl font-semibold tracking-tight tabular-nums",
              counts.draft > 0
                ? "text-amber-800 dark:text-amber-300"
                : "text-foreground"
            )}
          >
            {counts.draft}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {counts.draft > 0 ? "Düzenleme bekliyor" : "Temiz"}
          </p>
        </div>

        <div
          className={cn(
            "rounded-xl border px-4 py-3.5",
            counts.published > 0
              ? "border-emerald-500/30 bg-emerald-500/5"
              : "border-border/80 bg-card"
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Bugün Yayında
            </span>
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-md",
                counts.published > 0
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "bg-muted text-muted-foreground"
              )}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
            </span>
          </div>
          <p
            className={cn(
              "mt-2 text-2xl font-semibold tracking-tight tabular-nums",
              counts.published > 0
                ? "text-emerald-700 dark:text-emerald-300"
                : "text-foreground"
            )}
          >
            {counts.published}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {counts.published > 0 ? "Yayına alındı" : "Henüz yok"}
          </p>
        </div>

        <div
          className={cn(
            "rounded-xl border px-4 py-3.5",
            counts.error > 0
              ? "border-rose-500/35 bg-rose-500/5"
              : "border-border/80 bg-card"
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Aktif / Hata
            </span>
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-md",
                counts.error > 0
                  ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                  : counts.active > 0
                  ? "bg-primary/10 text-primary"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {counts.error > 0 ? (
                <AlertCircle className="h-3.5 w-3.5" />
              ) : counts.active > 0 ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Clock className="h-3.5 w-3.5" />
              )}
            </span>
          </div>
          <p
            className={cn(
              "mt-2 text-2xl font-semibold tracking-tight tabular-nums",
              counts.error > 0
                ? "text-rose-700 dark:text-rose-300"
                : counts.active > 0
                ? "text-primary"
                : "text-foreground"
            )}
          >
            {activeErrorValue}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            {activeErrorBaseline}
          </p>
        </div>
      </div>

      <ImportQueueBoard variant="page" />
    </div>
  );
}
