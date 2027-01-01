"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Loader2,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import {
  buildImportEditorUrl,
  useImportQueue,
  type ImportJob,
  type ImportTargetType,
} from "@/components/admin/import-queue-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const TYPE_BADGE: Record<ImportTargetType, { label: string; className: string }> = {
  news: {
    label: "Haber",
    className:
      "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  },
  event: {
    label: "Etkinlik",
    className:
      "border-blue-500/30 bg-blue-500/10 text-blue-800 dark:text-blue-300",
  },
  article: {
    label: "Rehber",
    className:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
  },
  multi: {
    label: "Bülten",
    className:
      "border-purple-500/30 bg-purple-500/10 text-purple-800 dark:text-purple-300",
  },
};

function getSummaryText(stats: {
  running: number;
  queued: number;
  done: number;
  errors: number;
  duplicates: number;
}): string {
  const parts: string[] = [];
  if (stats.running > 0) parts.push(`${stats.running} hazırlanıyor`);
  if (stats.queued > 0) parts.push(`${stats.queued} sırada`);
  if (parts.length > 0) return parts.join(" · ");

  if (stats.errors > 0 && stats.done > 0) {
    return `${stats.done} hazır · ${stats.errors} hata`;
  }
  if (stats.errors > 0) return `${stats.errors} hata`;
  if (stats.duplicates > 0 && stats.done > 0) {
    return `${stats.done} hazır · ${stats.duplicates} benzer`;
  }
  if (stats.duplicates > 0) return `${stats.duplicates} benzer içerik`;
  return `${stats.done} taslak hazır`;
}

function JobStatusIcon({ status }: { status: ImportJob["status"] }) {
  switch (status) {
    case "running":
      return <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />;
    case "queued":
      return <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />;
    case "done":
      return (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
      );
    case "duplicate_blocked":
      return (
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
      );
    case "error":
      return (
        <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
      );
  }
}

export function ImportQueueWidget() {
  const { jobs, retryJob, dismissJob, clearFinished } = useImportQueue();
  const [expanded, setExpanded] = useState(false);

  const stats = useMemo(() => {
    let running = 0;
    let queued = 0;
    let done = 0;
    let errors = 0;
    let duplicates = 0;

    for (const job of jobs) {
      if (job.status === "running") running += 1;
      else if (job.status === "queued") queued += 1;
      else if (job.status === "done") done += 1;
      else if (job.status === "error") errors += 1;
      else if (job.status === "duplicate_blocked") duplicates += 1;
    }

    return {
      running,
      queued,
      done,
      errors,
      duplicates,
      finished: done + errors + duplicates,
      active: running + queued,
    };
  }, [jobs]);

  const orderedJobs = useMemo(() => {
    const rank: Record<ImportJob["status"], number> = {
      running: 0,
      queued: 1,
      duplicate_blocked: 2,
      error: 3,
      done: 4,
    };
    return [...jobs].sort((a, b) => {
      const rankDiff = rank[a.status] - rank[b.status];
      if (rankDiff !== 0) return rankDiff;
      return b.updatedAt - a.updatedAt;
    });
  }, [jobs]);

  if (jobs.length === 0) return null;

  const summaryText = getSummaryText(stats);

  return (
    <div className="fixed bottom-20 right-3 md:bottom-5 md:right-5 z-40 flex flex-col items-end gap-2">
      {expanded && (
        <div
          role="region"
          aria-label="Arka plan içerik hazırlama kuyruğu"
          className="w-80 sm:w-96 max-h-[60vh] flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card/95 backdrop-blur-md shadow-2xl animate-in fade-in slide-in-from-bottom-2 duration-150"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-muted/40 px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              {stats.active > 0 ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" />
              ) : stats.errors > 0 ? (
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              )}
              <span className="truncate text-xs font-bold text-foreground">
                İçerik Kuyruğu ({summaryText})
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {stats.finished > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={clearFinished}
                  className="h-6 px-2 text-[10px] font-semibold text-muted-foreground hover:text-foreground gap-1"
                  title="Biten işlemleri listeden temizle"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Temizlenenleri Sil</span>
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setExpanded(false)}
                className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                aria-label="Kuyruk panelini küçült"
              >
                <ChevronDown className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Job List */}
          <ul className="flex-1 overflow-y-auto divide-y divide-border/60">
            {orderedJobs.map((job) => {
              const typeMeta = TYPE_BADGE[job.targetType];
              const targetUrl = job.editUrl
                ? buildImportEditorUrl(job.editUrl, job.targetType)
                : "";

              return (
                <li key={job.id} className="p-3 space-y-2 hover:bg-muted/25 transition-colors">
                  <div className="flex items-start gap-2.5">
                    <div className="pt-0.5">
                      <JobStatusIcon status={job.status} />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant="outline"
                          className={`text-[10px] px-1.5 py-0 h-4 font-semibold ${typeMeta.className}`}
                        >
                          {typeMeta.label}
                        </Badge>

                        {job.status !== "running" && (
                          <button
                            type="button"
                            onClick={() => dismissJob(job.id)}
                            className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                            aria-label="Kaldır"
                            title="Kaldır"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>

                      <p className="text-xs font-semibold leading-snug text-foreground line-clamp-2 break-words">
                        {job.generatedTitle || job.title}
                      </p>

                      {job.status === "queued" && (
                        <p className="text-[11px] text-muted-foreground">
                          Sırada bekliyor...
                        </p>
                      )}
                      {job.status === "running" && (
                        <p className="text-[11px] text-primary font-medium">
                          AI taslağı hazırlanıyor...
                        </p>
                      )}
                      {job.status === "error" && job.error && (
                        <p className="text-[11px] text-rose-600 dark:text-rose-400 line-clamp-2">
                          {job.error}
                        </p>
                      )}
                      {job.status === "duplicate_blocked" && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-300 line-clamp-2">
                          Benzer: {job.duplicate?.title || job.error}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Direct Row Actions */}
                  {(job.status === "done" ||
                    job.status === "error" ||
                    job.status === "duplicate_blocked") && (
                    <div className="flex flex-wrap items-center justify-end gap-1.5 pl-6">
                      {job.status === "done" && targetUrl && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            asChild
                            className="h-6 px-2 text-[11px] font-semibold border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                          >
                            <Link href={targetUrl}>Düzenle →</Link>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            asChild
                            className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                            title="Yeni sekmede aç"
                          >
                            <a
                              href={targetUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label="Yeni sekmede aç"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </Button>
                        </>
                      )}

                      {job.status === "error" && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => retryJob(job.id)}
                            className="h-6 px-2 text-[11px] font-semibold gap-1 border-rose-500/40 text-rose-700 hover:bg-rose-500/10 dark:text-rose-300"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Tekrar Dene</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              retryJob(job.id, {
                                targetType:
                                  job.targetType === "event" ? "news" : "event",
                              })
                            }
                            className="h-6 px-2 text-[11px] font-medium"
                          >
                            {job.targetType === "event"
                              ? "Haber Yap"
                              : "Etkinlik Yap"}
                          </Button>
                        </>
                      )}

                      {job.status === "duplicate_blocked" && (
                        <>
                          {job.duplicate?.editUrl && (
                            <Button
                              size="sm"
                              variant="ghost"
                              asChild
                              className="h-6 px-2 text-[11px] font-medium"
                            >
                              <Link href={job.duplicate.editUrl}>
                                Mevcut İçerik
                              </Link>
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => retryJob(job.id, { force: true })}
                            className="h-6 px-2 text-[11px] font-semibold border-amber-500/40 text-amber-800 hover:bg-amber-500/10 dark:text-amber-300"
                          >
                            Yine de Üret
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Collapsed Pill Toggle */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-bold shadow-lg backdrop-blur-md transition-all active:scale-95 ${
          stats.active > 0
            ? "border-primary/40 bg-card/95 text-foreground hover:bg-card"
            : stats.errors > 0
            ? "border-rose-500/40 bg-card/95 text-rose-700 dark:text-rose-300 hover:bg-card"
            : stats.duplicates > 0
            ? "border-amber-500/40 bg-card/95 text-amber-800 dark:text-amber-300 hover:bg-card"
            : "border-emerald-500/40 bg-card/95 text-emerald-700 dark:text-emerald-300 hover:bg-card"
        }`}
        aria-expanded={expanded}
        aria-label="Arka plan içerik kuyruğunu aç/kapat"
      >
        {stats.active > 0 ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" />
        ) : stats.errors > 0 ? (
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
        ) : stats.duplicates > 0 ? (
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        )}
        <span>{summaryText}</span>
        {expanded ? (
          <ChevronDown className="h-3.5 w-3.5 opacity-70" />
        ) : (
          <ChevronUp className="h-3.5 w-3.5 opacity-70" />
        )}
      </button>
    </div>
  );
}
