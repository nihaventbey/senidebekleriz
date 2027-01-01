"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileEdit,
  Loader2,
  Maximize2,
} from "lucide-react";
import {
  ImportQueueBoard,
  useImportQueueCounts,
  type QueueCounts,
} from "@/components/admin/import-queue-board";
import { useImportQueue } from "@/components/admin/import-queue-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function getSummaryText(counts: QueueCounts): string {
  if (counts.active > 0) {
    const activeParts: string[] = [];
    if (counts.running > 0) activeParts.push(`${counts.running} hazırlanıyor`);
    if (counts.queued > 0) activeParts.push(`${counts.queued} sırada`);
    return activeParts.join(" · ");
  }

  const parts: string[] = [];
  if (counts.draft > 0) parts.push(`${counts.draft} taslak`);
  if (counts.published > 0) parts.push(`${counts.published} yayında`);
  if (counts.errorOnly > 0) parts.push(`${counts.errorOnly} hata`);
  if (counts.duplicate > 0) parts.push(`${counts.duplicate} benzer`);
  if (parts.length > 0) return parts.join(" · ");

  if (counts.deleted > 0) return `${counts.deleted} silindi`;
  return "Kuyruk boş";
}

export function ImportQueueWidget() {
  const pathname = usePathname();
  const { jobs } = useImportQueue();
  const [expanded, setExpanded] = useState(false);

  const counts = useImportQueueCounts(jobs);

  if (
    pathname === "/yonetim/kuyruk" ||
    pathname?.startsWith("/yonetim/kuyruk/") ||
    jobs.length === 0
  ) {
    return null;
  }

  const summaryText = getSummaryText(counts);

  const statusTone =
    counts.active > 0
      ? "border-primary/40 text-foreground"
      : counts.errorOnly > 0
      ? "border-rose-500/40 text-rose-700 dark:text-rose-300"
      : counts.draft > 0 || counts.duplicate > 0
      ? "border-amber-500/40 text-amber-800 dark:text-amber-300"
      : counts.published > 0
      ? "border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
      : "border-border/80 text-muted-foreground";

  function renderStatusIcon(className: string) {
    if (counts.active > 0) {
      return (
        <Loader2 className={cn(className, "animate-spin text-primary")} />
      );
    }
    if (counts.errorOnly > 0) {
      return (
        <AlertCircle
          className={cn(className, "text-rose-600 dark:text-rose-400")}
        />
      );
    }
    if (counts.draft > 0) {
      return (
        <FileEdit
          className={cn(className, "text-amber-600 dark:text-amber-400")}
        />
      );
    }
    if (counts.duplicate > 0) {
      return (
        <AlertTriangle
          className={cn(className, "text-amber-600 dark:text-amber-400")}
        />
      );
    }
    return (
      <CheckCircle2
        className={cn(className, "text-emerald-600 dark:text-emerald-400")}
      />
    );
  }

  return (
    <div className="fixed bottom-20 right-3 md:bottom-5 md:right-5 z-40 flex flex-col items-end gap-2">
      {expanded && (
        <div
          role="region"
          aria-label="Arka plan içerik hazırlama kuyruğu"
          className="w-[min(calc(100vw-1.5rem),26rem)] max-h-[65vh] flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card/95 backdrop-blur-md shadow-2xl animate-in fade-in slide-in-from-bottom-2 duration-150"
        >
          {/* Compact Header */}
          <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-muted/40 px-3.5 py-2.5 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              {renderStatusIcon("h-3.5 w-3.5 shrink-0")}
              <span className="truncate text-xs font-semibold text-foreground">
                İçerik Kuyruğu
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                asChild
                className="h-6 px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground gap-1"
              >
                <Link
                  href="/yonetim/kuyruk"
                  onClick={() => setExpanded(false)}
                >
                  <Maximize2 className="h-3 w-3" />
                  <span>Tam Sayfa</span>
                </Link>
              </Button>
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

          <ImportQueueBoard
            variant="drawer"
            onNavigate={() => setExpanded(false)}
          />
        </div>
      )}

      {/* Collapsed Pill Toggle */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className={cn(
          "inline-flex items-center gap-2 rounded-full border bg-card/95 px-3.5 py-2 text-xs font-semibold shadow-lg backdrop-blur-md transition-all hover:bg-card active:scale-95 tabular-nums",
          statusTone
        )}
        aria-expanded={expanded}
        aria-label="Arka plan içerik kuyruğunu aç/kapat"
      >
        {renderStatusIcon("h-3.5 w-3.5 shrink-0")}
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
