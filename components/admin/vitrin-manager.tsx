"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  RotateCcw,
  Save,
  Trash2,
  AlertTriangle,
  Calendar,
  Newspaper,
  Pin,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CulturalCoverPlaceholder } from "@/components/ui/cultural-cover-placeholder";
import { parseCoverImage } from "@/lib/media/cover-position";
import {
  removeFromVitrin,
  resetVitrinOrder,
  saveVitrinOrder,
} from "@/lib/actions/vitrin";

export type VitrinManagerItem = {
  id: string;
  kind: "news" | "event";
  title: string;
  slug: string;
  href: string;
  coverImage: string | null;
  categoryLabel: string;
  cityName: string | null;
  dateLabel: string;
  isOngoing?: boolean;
  vitrinOrder: number | null;
  sortTime: number;
};

type Props = {
  initialItems: VitrinManagerItem[];
  initialMigrationMissing: boolean;
};

function sortChronologically(items: VitrinManagerItem[]): VitrinManagerItem[] {
  return [...items]
    .map((item) => ({ ...item, vitrinOrder: null }))
    .sort((a, b) => b.sortTime - a.sortTime);
}

export function VitrinManager({
  initialItems,
  initialMigrationMissing,
}: Props) {
  const [items, setItems] = useState<VitrinManagerItem[]>(initialItems);
  const [isDirty, setIsDirty] = useState(false);
  const [migrationMissing, setMigrationMissing] = useState(
    initialMigrationMissing
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function moveItem(index: number, direction: "up" | "down") {
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= items.length) return;

    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);

    setItems(next);
    setIsDirty(true);
    setFeedback(null);
  }

  function handleSave() {
    setFeedback(null);
    startTransition(async () => {
      const payload = items.map((item, idx) => ({
        kind: item.kind,
        id: item.id,
        vitrinOrder: idx + 1,
      }));
      const res = await saveVitrinOrder(payload);

      if (res.migrationMissing) {
        setMigrationMissing(true);
      }

      if (!res.success) {
        setFeedback({
          type: res.migrationMissing ? "warning" : "error",
          text:
            res.warning || res.error || "Sıralama kaydedilirken hata oluştu.",
        });
        return;
      }

      setItems((prev) =>
        prev.map((item, idx) => ({ ...item, vitrinOrder: idx + 1 }))
      );
      setIsDirty(false);
      setFeedback({
        type: "success",
        text: "Vitrin sırası kaydedildi ve ana sayfa güncellendi.",
      });
    });
  }

  function handleReset() {
    setFeedback(null);
    startTransition(async () => {
      const res = await resetVitrinOrder();

      if (res.migrationMissing) {
        setMigrationMissing(true);
      }

      if (!res.success) {
        setFeedback({
          type: res.migrationMissing ? "warning" : "error",
          text:
            res.warning || res.error || "Sıralama sıfırlanırken hata oluştu.",
        });
        return;
      }

      setItems((prev) => sortChronologically(prev));
      setIsDirty(false);
      setFeedback({
        type: "success",
        text: "Vitrin otomatik kronolojik sıraya sıfırlandı.",
      });
    });
  }

  function handleRemove(item: VitrinManagerItem) {
    setFeedback(null);
    setBusyId(`${item.kind}-${item.id}`);
    startTransition(async () => {
      const res = await removeFromVitrin(item.kind, item.id);
      setBusyId(null);

      if (res.migrationMissing) {
        setMigrationMissing(true);
      }

      if (!res.success) {
        setFeedback({
          type: "error",
          text: res.error || "Öğe vitrinden çıkarılamadı.",
        });
        return;
      }

      setItems((prev) =>
        prev.filter((x) => !(x.kind === item.kind && x.id === item.id))
      );
      setFeedback({
        type: res.warning ? "warning" : "success",
        text:
          res.warning ||
          `"${item.title}" vitrinden çıkarıldı ve ana sayfa yenilendi.`,
      });
    });
  }

  const visibleCount = Math.min(items.length, 10);

  return (
    <div className="space-y-5">
      {migrationMissing && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200 sm:text-sm"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="space-y-1">
            <p className="font-semibold">
              vitrin_order sütunu henüz veritabanında bulunmuyor (Migration 036)
            </p>
            <p className="text-xs opacity-90">
              Migration 036 uygulanana kadar manuel sıra kaydetme ve sıfırlama
              pasiftir. Vitrinden çıkarma işlemi sorunsuz çalışır.
            </p>
          </div>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs font-medium sm:text-sm ${
            feedback.type === "success"
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
              : feedback.type === "warning"
                ? "border-amber-500/35 bg-amber-500/10 text-amber-900 dark:text-amber-200"
                : "border-destructive/35 bg-destructive/10 text-destructive"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Action Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground sm:text-sm">
          <span className="font-semibold text-foreground">
            Toplam {items.length} öne çıkarılmış içerik
          </span>
          <span aria-hidden="true">·</span>
          <span>Ana sayfada ilk {visibleCount} slayt gösterilir</span>
          {isDirty && (
            <Badge
              variant="outline"
              className="border-amber-500/40 bg-amber-500/10 text-[11px] font-semibold text-amber-800 dark:text-amber-300"
            >
              Kaydedilmemiş değişiklik
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReset}
            disabled={isPending || items.length === 0 || migrationMissing}
            className="gap-1.5 text-xs font-semibold"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Otomatik Kronolojik Sıraya Sıfırla
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={isPending || items.length === 0 || !isDirty || migrationMissing}
            className="gap-1.5 text-xs font-semibold"
          >
            <Save className="h-3.5 w-3.5" />
            Kaydet
          </Button>
        </div>
      </div>

      {/* Empty State */}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/80 bg-card p-12 text-center text-sm text-muted-foreground">
          Şu anda vitrinde öne çıkarılmış haber veya etkinlik bulunmuyor.
          Haberler veya Etkinlikler yönetim ekranından içerikleri öne
          çıkarabilirsiniz.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border/70 bg-card divide-y divide-border/60">
          {items.map((item, idx) => {
            const cover = parseCoverImage(item.coverImage);
            const isEvent = item.kind === "event";
            const isOverflow = idx >= 10;
            const isRowBusy = busyId === `${item.kind}-${item.id}`;

            return (
              <div
                key={`${item.kind}-${item.id}`}
                className={`flex flex-col gap-3 p-4 transition-colors sm:flex-row sm:items-center sm:gap-4 ${
                  isOverflow ? "bg-muted/30 opacity-80" : "hover:bg-muted/20"
                }`}
              >
                {/* Position Number */}
                <div className="flex items-center gap-3 sm:w-auto">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-black tabular-nums ${
                      isOverflow
                        ? "bg-muted text-muted-foreground"
                        : "bg-primary/12 text-primary"
                    }`}
                  >
                    {idx + 1}
                  </span>

                  {/* Thumbnail */}
                  <Link
                    href={item.href}
                    target="_blank"
                    className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border border-border/60 bg-muted"
                  >
                    {cover.src ? (
                      <img
                        src={cover.src}
                        alt={item.title}
                        style={{ objectPosition: cover.objectPosition }}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <CulturalCoverPlaceholder
                        category={item.categoryLabel}
                        cityName={item.cityName || undefined}
                        className="h-full w-full"
                        iconSize="sm"
                      />
                    )}
                  </Link>
                </div>

                {/* Details */}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant={isEvent ? "secondary" : "default"}
                      className="gap-1 text-[10px] font-bold uppercase tracking-wider"
                    >
                      {isEvent ? (
                        <Calendar className="h-3 w-3" />
                      ) : (
                        <Newspaper className="h-3 w-3" />
                      )}
                      {isEvent ? "Etkinlik" : "Haber"}
                    </Badge>

                    <Badge variant="outline" className="text-[10px] font-medium">
                      {item.categoryLabel}
                    </Badge>

                    {item.vitrinOrder != null && !isDirty && (
                      <Badge
                        variant="outline"
                        className="gap-1 border-primary/30 bg-primary/5 text-[10px] font-semibold text-primary"
                      >
                        <Pin className="h-2.5 w-2.5" />
                        Sabit #{item.vitrinOrder}
                      </Badge>
                    )}

                    {item.isOngoing && (
                      <Badge
                        variant="outline"
                        className="border-emerald-500/40 bg-emerald-500/10 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
                      >
                        Devam Ediyor
                      </Badge>
                    )}

                    {isOverflow && (
                      <Badge variant="outline" className="text-[10px] text-muted-foreground">
                        Sıra dışı (10+)
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-start gap-2">
                    <Link
                      href={item.href}
                      target="_blank"
                      className="line-clamp-1 text-sm font-bold text-foreground hover:text-primary hover:underline"
                    >
                      {item.title}
                    </Link>
                    <ExternalLink className="mt-1 h-3 w-3 shrink-0 text-muted-foreground" />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
                    {item.cityName && <span>{item.cityName}</span>}
                    {item.cityName && item.dateLabel && <span aria-hidden="true">·</span>}
                    {item.dateLabel && <span>{item.dateLabel}</span>}
                  </div>
                </div>

                {/* Controls */}
                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={isPending || idx === 0}
                    onClick={() => moveItem(idx, "up")}
                    aria-label="Yukarı taşı"
                    title="Yukarı taşı"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={isPending || idx === items.length - 1}
                    onClick={() => moveItem(idx, "down")}
                    aria-label="Aşağı taşı"
                    title="Aşağı taşı"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 gap-1 text-xs font-medium text-destructive hover:bg-destructive/10 hover:text-destructive"
                    disabled={isPending || isRowBusy}
                    onClick={() => handleRemove(item)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">Vitrinden Çıkar</span>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
