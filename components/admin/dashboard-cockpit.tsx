"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Bot,
  CalendarDays,
  ChevronDown,
  Clock,
  Compass,
  ExternalLink,
  Feather,
  Layers,
  ListChecks,
  Loader2,
  MapPin,
  Newspaper,
  Pencil,
  Plus,
  RotateCcw,
  Send,
  Star,
  UserPlus,
  X,
} from "lucide-react";
import { DiscoverySyncButton } from "@/components/admin/discovery-sync-button";
import { AdSenseReadiness } from "@/components/admin/adsense-readiness";
import {
  buildImportEditorUrl,
  useImportQueue,
  type ImportTargetType,
} from "@/components/admin/import-queue-provider";
import { getCityName } from "@/lib/cities/lookup";
import type { SiteDuplicateMatch } from "@/lib/discovery/duplicate-guard";
import type {
  AdminDashboardStats,
  ContentReadinessStats,
} from "@/lib/data/admin-stats";
import type { AdminDiscoveryListItem } from "@/lib/data/admin-discovery";
import { rejectDiscovery } from "@/lib/actions/discovery";
import { triggerAutopilotAction } from "@/lib/actions/autopilot";
import { toast } from "@/lib/toast";

type CockpitProps = {
  stats: AdminDashboardStats;
  readiness: ContentReadinessStats;
  pendingDiscoveries: AdminDiscoveryListItem[];
  submissionSummary?: {
    newCount: number;
    urgentOpenCount: number;
    tableMissing?: boolean;
  };
};

type DuplicatePromptState = {
  id: string;
  title: string;
  targetType: Exclude<ImportTargetType, "multi">;
  duplicate: SiteDuplicateMatch;
};

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Günaydın";
  if (hour >= 12 && hour < 18) return "İyi Günler";
  if (hour >= 18 && hour < 22) return "İyi Akşamlar";
  return "İyi Geceler";
}

function getTodayFormatted(): string {
  try {
    return new Intl.DateTimeFormat("tr-TR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date());
  } catch {
    return "Bugün";
  }
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  try {
    return new Intl.DateTimeFormat("tr-TR", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

const TARGET_LABEL: Record<ImportTargetType, string> = {
  news: "Haber Yap",
  event: "Etkinlik Yap",
  article: "Rehber Yap",
  multi: "Bülteni Ayrıştır",
};

const QUICK_IMPORT_OPTIONS: Array<{
  id: "auto" | "news" | "event" | "article";
  label: string;
}> = [
  { id: "auto", label: "Otomatik" },
  { id: "news", label: "Haber" },
  { id: "event", label: "Etkinlik" },
  { id: "article", label: "Rehber" },
];

export function DashboardCockpit({
  stats,
  readiness,
  pendingDiscoveries,
  submissionSummary,
}: CockpitProps) {
  const router = useRouter();
  const {
    completedRevision,
    dismissJob,
    enqueueImport,
    getJobForDiscovery,
    retryJob,
  } = useImportQueue();
  const lastRefreshRevisionRef = useRef(completedRevision);

  const [quickAiUrl, setQuickAiUrl] = useState("");
  const [quickTargetType, setQuickTargetType] = useState<
    "auto" | "news" | "event" | "article"
  >("auto");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [duplicatePrompt, setDuplicatePrompt] =
    useState<DuplicatePromptState | null>(null);

  const [isRejectPending, startRejectTransition] = useTransition();
  const [isAutopilotRunning, startAutopilotTransition] = useTransition();
  const [isQuickImportPending, startQuickImportTransition] = useTransition();

  const greeting = useMemo(() => getGreeting(), []);
  const todayDateStr = useMemo(() => getTodayFormatted(), []);

  useEffect(() => {
    if (completedRevision === lastRefreshRevisionRef.current) return;
    lastRefreshRevisionRef.current = completedRevision;
    const timer = setTimeout(() => {
      router.refresh();
    }, 500);
    return () => clearTimeout(timer);
  }, [completedRevision, router]);

  function handleRunAutopilot() {
    startAutopilotTransition(async () => {
      try {
        const res = await triggerAutopilotAction();
        if (res.eventsPublished > 0 || res.newsPublished > 0) {
          toast.success(
            `Oto-Pilot tamamlandı: ${res.eventsPublished} etkinlik, ${res.newsPublished} haber yayınlandı`
          );
        } else {
          toast.info("Oto-Pilot kontrolü tamamlandı", res.details.join(" · "));
        }
        router.refresh();
      } catch (err) {
        toast.error(
          "Oto-Pilot hatası",
          err instanceof Error ? err.message : undefined
        );
      }
    });
  }

  function requestDiscoveryImport(
    item: AdminDiscoveryListItem,
    targetType: ImportTargetType,
    force = false
  ) {
    if (targetType !== "multi" && !force && item.existingMatch) {
      setDuplicatePrompt({
        id: item.id,
        title: item.title,
        targetType,
        duplicate: item.existingMatch,
      });
      return;
    }

    const result = enqueueImport({
      discoveryId: item.id,
      title: item.title,
      targetType,
      force,
    });

    if (result === "duplicate_job") {
      toast.info("Bu içerik zaten kuyrukta veya hazırlandı");
    }
  }

  function handleRejectDiscovery(id: string) {
    setRejectingId(id);
    startRejectTransition(async () => {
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
        setRejectingId(null);
      }
    });
  }

  function handleQuickAiSubmit(e: React.FormEvent) {
    e.preventDefault();
    const url = quickAiUrl.trim();
    if (!url) {
      toast.error("Lütfen geçerli bir URL girin");
      return;
    }

    startQuickImportTransition(async () => {
      try {
        const res = await fetch("/api/admin/universal-import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url,
            targetType: quickTargetType,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "İçerik çekilemedi");
        }

        const typeLabels: Record<string, string> = {
          news: "Kültür Haberi",
          event: "Etkinlik",
          article: "Gezi Rehberi",
        };
        const typeName = typeLabels[data.type] || "İçerik";
        toast.success(`${typeName} taslağı oluşturuldu`, data.title);
        setQuickAiUrl("");
        router.push(data.editUrl);
      } catch (err) {
        toast.error(
          "İçe aktarma hatası",
          err instanceof Error ? err.message : "İçerik çekilemedi"
        );
      }
    });
  }

  const coveragePct = Math.min(
    100,
    Math.max(0, Math.round((stats.citiesWithActivity / 81) * 100))
  );
  const visibleMissingCities = stats.missingActivityCityNames.slice(0, 24);
  const hiddenMissingCount =
    stats.missingActivityCityNames.length - visibleMissingCities.length;

  return (
    <div className="mx-auto max-w-[1600px] space-y-5 pb-10">
      {/* Urgent Single-Line Alert Banners */}
      {submissionSummary &&
        (submissionSummary.newCount > 0 ||
          submissionSummary.urgentOpenCount > 0) && (
          <Link
            href="/yonetim/basvurular"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/35 bg-rose-500/[0.06] px-3.5 py-2 text-xs transition-colors hover:bg-rose-500/[0.1]"
          >
            <span className="flex items-center gap-2 font-medium text-foreground">
              <AlertCircle
                className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400"
                aria-hidden="true"
              />
              <span className="tabular-nums">
                {submissionSummary.newCount} yeni başvuru
                {submissionSummary.urgentOpenCount > 0
                  ? ` · ${submissionSummary.urgentOpenCount} acil KVKK / içerik kaldırma`
                  : ""}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-rose-700 dark:text-rose-300">
              İncele
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </span>
          </Link>
        )}

      {stats.guestAuthorCount > 0 && (
        <Link
          href="/yonetim/yazarlar#profilsiz-yazarlar"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-amber-500/[0.06] px-3.5 py-2 text-xs transition-colors hover:bg-amber-500/[0.1]"
        >
          <span className="flex items-center gap-2 font-medium text-foreground">
            <UserPlus
              className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400"
              aria-hidden="true"
            />
            <span className="tabular-nums">
              {stats.guestAuthorCount} profilsiz yazar dönüştürülebilir
              {stats.guestAuthorPreviewNames.length > 0
                ? ` · ${stats.guestAuthorPreviewNames.join(", ")}`
                : ""}
            </span>
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-amber-800 dark:text-amber-300">
            Yönet
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </span>
        </Link>
      )}

      {/* Compact Top Ops Header + Single-Line URL Import */}
      <header className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="flex flex-col gap-3 px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
            <h1 className="text-lg font-semibold tracking-tight text-foreground">
              {greeting}, Editör
            </h1>
            <span className="text-xs text-muted-foreground">{todayDateStr}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1">
              <Button asChild size="sm" className="h-8 px-2.5 text-xs font-medium gap-1">
                <Link href="/yonetim/haberler/yeni">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Haber</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs font-medium gap-1"
              >
                <Link href="/yonetim/etkinlikler/yeni">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Etkinlik</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs font-medium gap-1"
              >
                <Link href="/yonetim/yazilar/yeni">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Rehber</span>
                </Link>
              </Button>
            </div>

            <div className="h-4 w-px bg-border hidden sm:block" aria-hidden="true" />

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isAutopilotRunning}
              onClick={handleRunAutopilot}
              className="h-8 px-2.5 text-xs font-medium gap-1.5"
              title="Onaylı taslakları otomatik yayınla"
            >
              {isAutopilotRunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Bot className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              )}
              <span>Oto-Pilot</span>
            </Button>

            <DiscoverySyncButton />
          </div>
        </div>

        <form
          onSubmit={handleQuickAiSubmit}
          className="flex flex-col gap-2 border-t border-border/60 bg-muted/20 px-4 py-2.5 sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-0.5 rounded-lg border border-border/70 bg-background p-0.5 shrink-0 self-start sm:self-auto">
            {QUICK_IMPORT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setQuickTargetType(opt.id)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  quickTargetType === opt.id
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-0">
            <Input
              type="url"
              placeholder="Haber veya etkinlik URL'si (https://...)"
              value={quickAiUrl}
              onChange={(e) => setQuickAiUrl(e.target.value)}
              className="h-8 text-xs pr-7 bg-background"
            />
            {quickAiUrl && (
              <button
                type="button"
                onClick={() => setQuickAiUrl("")}
                className="absolute right-2 top-2 text-muted-foreground hover:text-foreground"
                aria-label="URL temizle"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <Button
            type="submit"
            size="sm"
            variant="secondary"
            disabled={isQuickImportPending}
            className="h-8 px-3 text-xs font-medium gap-1.5 shrink-0"
          >
            {isQuickImportPending ? (
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-3 w-3" aria-hidden="true" />
            )}
            <span>{isQuickImportPending ? "Hazırlanıyor..." : "Aktar"}</span>
          </Button>
        </form>
      </header>

      {/* 5-Tile Quiet Tabular-Nums KPI Strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {/* 1. Kültür Haberleri */}
        <Link
          href="/yonetim/haberler"
          className="group rounded-xl border border-border bg-card px-4 py-3.5 transition-colors hover:border-foreground/25"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Kültür Haberleri
            </span>
            <Newspaper
              className="h-4 w-4 text-muted-foreground/80 shrink-0"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
            {stats.newsTotal.toLocaleString("tr-TR")}
          </div>
          <div className="mt-1 text-[11px] tabular-nums text-muted-foreground truncate">
            {stats.newsPublished.toLocaleString("tr-TR")} yayında
            {stats.newsDraft > 0 ? ` · ${stats.newsDraft} taslak` : ""}
          </div>
        </Link>

        {/* 2. Etkinlikler */}
        <Link
          href="/yonetim/etkinlikler"
          className="group rounded-xl border border-border bg-card px-4 py-3.5 transition-colors hover:border-foreground/25"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Etkinlikler
            </span>
            <CalendarDays
              className="h-4 w-4 text-muted-foreground/80 shrink-0"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
            {stats.eventsTotal.toLocaleString("tr-TR")}
          </div>
          <div className="mt-1 text-[11px] tabular-nums text-muted-foreground truncate">
            {stats.eventsPublished.toLocaleString("tr-TR")} yayında
            {stats.eventsPending > 0 ? (
              <span className="text-amber-700 dark:text-amber-400">
                {` · ${stats.eventsPending} onayda`}
              </span>
            ) : null}
          </div>
        </Link>

        {/* 3. Keşif Kuyruğu */}
        <Link
          href="/yonetim/kesif"
          className={`group rounded-xl border px-4 py-3.5 transition-colors ${
            stats.pendingDiscoveries > 0
              ? "border-amber-500/40 bg-amber-500/[0.04] hover:border-amber-500/60"
              : "border-border bg-card hover:border-foreground/25"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Keşif Kuyruğu
            </span>
            <Compass
              className={`h-4 w-4 shrink-0 ${
                stats.pendingDiscoveries > 0
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-muted-foreground/80"
              }`}
              aria-hidden="true"
            />
          </div>
          <div
            className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${
              stats.pendingDiscoveries > 0
                ? "text-amber-700 dark:text-amber-300"
                : "text-foreground"
            }`}
          >
            {stats.pendingDiscoveries.toLocaleString("tr-TR")}
          </div>
          <div
            className={`mt-1 text-[11px] truncate ${
              stats.pendingDiscoveries > 0
                ? "text-amber-700 dark:text-amber-400 font-medium"
                : "text-muted-foreground"
            }`}
          >
            {stats.pendingDiscoveries > 0 ? "Onay bekliyor" : "Kuyruk temiz"}
          </div>
        </Link>

        {/* 4. Rehber & Yazılar */}
        <Link
          href="/yonetim/yazilar"
          className="group rounded-xl border border-border bg-card px-4 py-3.5 transition-colors hover:border-foreground/25"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Rehber &amp; Yazılar
            </span>
            <BookOpen
              className="h-4 w-4 text-muted-foreground/80 shrink-0"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
            {stats.articles.toLocaleString("tr-TR")}
          </div>
          <div className="mt-1 text-[11px] tabular-nums text-muted-foreground truncate">
            {stats.publishedArticles} yayında · {readiness.citiesWithGuide}/81 il
          </div>
        </Link>

        {/* 5. İl Kapsama */}
        <Link
          href="/yonetim/sehirler"
          className={`group rounded-xl border px-4 py-3.5 transition-colors col-span-2 sm:col-span-1 ${
            stats.citiesWithoutActivity > 0
              ? "border-rose-500/35 bg-rose-500/[0.03] hover:border-rose-500/55"
              : "border-border bg-card hover:border-foreground/25"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              İl Kapsama
            </span>
            <MapPin
              className={`h-4 w-4 shrink-0 ${
                stats.citiesWithoutActivity > 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-muted-foreground/80"
              }`}
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
            {stats.citiesWithActivity}
            <span className="text-sm font-normal text-muted-foreground">
              {" "}
              / 81
            </span>
          </div>
          <div className="mt-2 h-[3px] w-full rounded-full bg-muted overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                stats.citiesWithoutActivity > 0
                  ? "bg-rose-500"
                  : "bg-emerald-600 dark:bg-emerald-500"
              }`}
              style={{ width: `${coveragePct}%` }}
            />
          </div>
          <div
            className={`mt-1.5 text-[11px] tabular-nums truncate ${
              stats.citiesWithoutActivity > 0
                ? "text-rose-700 dark:text-rose-400 font-medium"
                : "text-muted-foreground"
            }`}
          >
            {stats.citiesWithoutActivity > 0
              ? `${stats.citiesWithoutActivity} ilde etkinlik yok`
              : "Tüm iller aktif"}
          </div>
        </Link>
      </section>

      {/* Quick Editorial Shortcuts */}
      <nav
        aria-label="Hızlı erişim"
        className="flex flex-wrap items-center gap-2"
      >
        <Link
          href="/yonetim/kose"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
        >
          <Feather className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
          <span>Köşe Yazıları</span>
        </Link>
        <Link
          href="/yonetim/vitrin"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
        >
          <Star className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
          <span>Vitrin Sıralaması</span>
        </Link>
        <Link
          href="/yonetim/kuyruk"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
        >
          <ListChecks className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
          <span>İçerik Kuyruğu</span>
        </Link>
      </nav>

      {/* 2-Column Monitoring Workspace (8 / 4) */}
      <div className="grid gap-5 xl:grid-cols-12 items-start">
        {/* Left: Canlı Keşif Kuyruğu */}
        <section className="xl:col-span-8 rounded-xl border border-border bg-card overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border/70">
            <div className="flex items-center gap-2 min-w-0">
              <Compass
                className="h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <h2 className="text-sm font-medium text-foreground truncate">
                Canlı Keşif Kuyruğu
              </h2>
              {stats.pendingDiscoveries > 0 && (
                <span className="inline-flex items-center rounded-md bg-amber-500/12 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-amber-800 dark:text-amber-300">
                  {stats.pendingDiscoveries}
                </span>
              )}
            </div>

            <Link
              href="/yonetim/kesif"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors shrink-0"
            >
              Tümünü Gör
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>

          {pendingDiscoveries.length === 0 ? (
            <div className="px-4 py-12 text-center text-xs text-muted-foreground">
              Onay bekleyen kayıt yok.
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {pendingDiscoveries.slice(0, 6).map((item) => {
                const job = getJobForDiscovery(item.id);
                const isQueued = job?.status === "queued";
                const isRunning = job?.status === "running";
                const isDone = job?.status === "done";
                const isError = job?.status === "error";
                const isDuplicateBlocked = job?.status === "duplicate_blocked";
                const isRejecting = isRejectPending && rejectingId === item.id;
                const cityLabel = getCityName(item.city_slug) || item.city_slug;

                const recommendedTarget: ImportTargetType =
                  item.content_type === "event"
                    ? "event"
                    : item.content_type === "article"
                    ? "article"
                    : (item.content_type as string) === "bulletin"
                    ? "multi"
                    : "news";

                const PrimaryIcon =
                  recommendedTarget === "event"
                    ? CalendarDays
                    : recommendedTarget === "article"
                    ? BookOpen
                    : recommendedTarget === "multi"
                    ? Layers
                    : Newspaper;

                const isMenuOpen = openMenuId === item.id;
                const queueEditorUrl =
                  isDone && job?.editUrl
                    ? buildImportEditorUrl(job.editUrl, job.targetType)
                    : "";

                return (
                  <div
                    key={item.id}
                    className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between transition-colors ${
                      isDone
                        ? "bg-emerald-500/[0.04]"
                        : isRunning
                        ? "bg-muted/40"
                        : "hover:bg-muted/30"
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span
                          className="text-sm font-medium text-foreground truncate max-w-full"
                          title={item.title}
                        >
                          {item.title}
                        </span>
                        {!isDone && item.existingMatch && (
                          <Link
                            href={item.existingMatch.editUrl}
                            className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 hover:bg-amber-500/15 dark:text-amber-300 shrink-0"
                            title={item.existingMatch.title}
                          >
                            <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
                            <span className="tabular-nums">
                              Benzer ·{" "}
                              {item.existingMatch.matchReason === "exact_url"
                                ? "URL"
                                : `%${Math.round(item.existingMatch.score * 100)}`}
                            </span>
                          </Link>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                        {cityLabel && <span>{cityLabel}</span>}
                        {cityLabel && <span aria-hidden="true">·</span>}
                        <a
                          href={item.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
                        >
                          <span className="truncate max-w-[200px]">
                            {item.source_name || "Kaynak"}
                          </span>
                          <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                        </a>
                        {item.confidence !== null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              %{Math.round(item.confidence * 100)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Row Status / Actions */}
                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                      {isQueued ? (
                        <span className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-muted/60 px-2.5 text-[11px] font-medium text-muted-foreground">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          <span>Sırada</span>
                        </span>
                      ) : isRunning ? (
                        <span className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-muted px-2.5 text-[11px] font-medium text-foreground">
                          <Loader2
                            className="h-3 w-3 animate-spin"
                            aria-hidden="true"
                          />
                          <span>AI Hazırlıyor...</span>
                        </span>
                      ) : isDone ? (
                        <>
                          {queueEditorUrl ? (
                            <Button
                              asChild
                              variant="outline"
                              size="sm"
                              className="h-7 px-2.5 text-[11px] font-medium border-emerald-500/35 bg-emerald-500/10 text-emerald-800 hover:bg-emerald-500/15 dark:text-emerald-300"
                            >
                              <Link href={queueEditorUrl}>
                                Taslak Hazır · Düzenle →
                              </Link>
                            </Button>
                          ) : (
                            <span className="inline-flex h-7 items-center rounded-md bg-emerald-500/12 px-2.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                              Taslak Hazır
                            </span>
                          )}
                        </>
                      ) : isError && job ? (
                        <>
                          <span
                            className="inline-flex h-7 items-center rounded-md border border-rose-500/35 bg-rose-500/10 px-2 text-[11px] font-medium text-rose-700 dark:text-rose-300"
                            title={job.error}
                          >
                            Hata
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => retryJob(job.id)}
                            className="h-7 px-2 text-[11px] font-medium gap-1"
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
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
                            className="h-7 px-2 text-[11px] font-medium"
                          >
                            {job.targetType === "event"
                              ? "Haber Yap"
                              : "Etkinlik Yap"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => dismissJob(job.id)}
                            className="h-7 w-6 p-0 text-muted-foreground hover:text-foreground"
                            title="Hatayı kapat"
                            aria-label="Hatayı kapat"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </>
                      ) : isDuplicateBlocked && job ? (
                        <>
                          <span
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 text-[11px] font-medium text-amber-800 dark:text-amber-300"
                            title={job.duplicate?.title || job.error}
                          >
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                            <span>Benzer İçerik</span>
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => retryJob(job.id, { force: true })}
                            className="h-7 px-2 text-[11px] font-medium"
                          >
                            Yine de Üret
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isRejecting}
                            onClick={() =>
                              requestDiscoveryImport(item, recommendedTarget)
                            }
                            className="h-7 px-2.5 text-[11px] font-medium gap-1.5"
                          >
                            <PrimaryIcon
                              className="h-3 w-3 text-muted-foreground"
                              aria-hidden="true"
                            />
                            <span>{TARGET_LABEL[recommendedTarget]}</span>
                          </Button>

                          <div className="relative">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isRejecting}
                              onClick={() =>
                                setOpenMenuId(isMenuOpen ? null : item.id)
                              }
                              className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                              title="Farklı türde aktar"
                              aria-label="Farklı türde aktar"
                            >
                              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>

                            {isMenuOpen && (
                              <>
                                <div
                                  className="fixed inset-0 z-40"
                                  onClick={() => setOpenMenuId(null)}
                                />
                                <div className="absolute right-0 top-full z-50 mt-1 w-40 rounded-lg border border-border bg-card p-1 shadow-md">
                                  {(
                                    ["news", "event", "article", "multi"] as const
                                  )
                                    .filter((t) => t !== recommendedTarget)
                                    .map((t) => {
                                      const MenuIcon =
                                        t === "news"
                                          ? Newspaper
                                          : t === "event"
                                          ? CalendarDays
                                          : t === "article"
                                          ? BookOpen
                                          : Layers;
                                      return (
                                        <button
                                          key={t}
                                          type="button"
                                          onClick={() => {
                                            setOpenMenuId(null);
                                            requestDiscoveryImport(item, t);
                                          }}
                                          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium text-foreground hover:bg-muted transition-colors"
                                        >
                                          <MenuIcon
                                            className="h-3.5 w-3.5 text-muted-foreground"
                                            aria-hidden="true"
                                          />
                                          <span>{TARGET_LABEL[t]}</span>
                                        </button>
                                      );
                                    })}
                                </div>
                              </>
                            )}
                          </div>

                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={isRejecting}
                            onClick={() => handleRejectDiscovery(item.id)}
                            className="h-7 w-7 p-0 text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10"
                            title="Reddet"
                            aria-label="Reddet"
                          >
                            {isRejecting ? (
                              <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Yayın Hazırlığı & Eksik İller */}
        <aside className="xl:col-span-4 space-y-5">
          <AdSenseReadiness
            stats={readiness}
            newsPublished={stats.newsPublished}
            eventsPublished={stats.eventsPublished}
          />

          {stats.missingActivityCityNames.length > 0 && (
            <section className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border/70">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-medium text-foreground">
                    Eksik İller
                  </h2>
                  <span className="inline-flex items-center rounded-md bg-rose-500/12 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-rose-700 dark:text-rose-300">
                    {stats.citiesWithoutActivity}
                  </span>
                </div>
                <Link
                  href="/yonetim/sehirler"
                  className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                  81 İl
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
              <div className="px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                {visibleMissingCities.join(", ")}
                {hiddenMissingCount > 0 ? ` · +${hiddenMissingCount} il` : ""}
              </div>
            </section>
          )}
        </aside>
      </div>

      {/* Bottom 2-Column Activity Stream */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Son Haberler */}
        <section className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border/70">
            <div className="flex items-center gap-2">
              <Newspaper
                className="h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <h2 className="text-sm font-medium text-foreground">
                Son Haberler
              </h2>
            </div>
            <Link
              href="/yonetim/haberler"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Tümü
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>

          {stats.recentNews.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-muted-foreground">
              Haber yok.
            </p>
          ) : (
            <div className="divide-y divide-border/60">
              {stats.recentNews.map((news) => (
                <div
                  key={news.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-muted/30 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {news.coverImage ? (
                      <div className="h-9 w-12 shrink-0 overflow-hidden rounded-md border border-border/60 bg-muted">
                        <img
                          src={news.coverImage}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex h-9 w-12 shrink-0 items-center justify-center rounded-md border border-border/60 bg-muted/50 text-muted-foreground">
                        <Newspaper className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <Link
                        href={`/yonetim/haberler/${news.slug}/duzenle`}
                        className="block truncate text-sm font-medium text-foreground hover:underline"
                        title={news.title}
                      >
                        {news.title}
                      </Link>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {news.cityName || "Genel"}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="hidden sm:inline text-[11px] tabular-nums text-muted-foreground">
                      {formatDate(news.updatedAt)}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                        news.isPublished
                          ? "bg-muted text-foreground/80"
                          : "bg-amber-500/12 text-amber-800 dark:text-amber-300"
                      }`}
                    >
                      {news.isPublished ? "Yayında" : "Taslak"}
                    </span>
                    <Button
                      asChild
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                    >
                      <Link
                        href={`/yonetim/haberler/${news.slug}/duzenle`}
                        aria-label="Düzenle"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Son Etkinlikler */}
        <section className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border/70">
            <div className="flex items-center gap-2">
              <CalendarDays
                className="h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <h2 className="text-sm font-medium text-foreground">
                Son Etkinlikler
              </h2>
            </div>
            <Link
              href="/yonetim/etkinlikler"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Tümü
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>

          {stats.recentEvents.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-muted-foreground">
              Etkinlik yok.
            </p>
          ) : (
            <div className="divide-y divide-border/60">
              {stats.recentEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-muted/30 transition-colors"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/yonetim/etkinlikler/${evt.slug}/duzenle`}
                      className="block truncate text-sm font-medium text-foreground hover:underline"
                      title={evt.title}
                    >
                      {evt.title}
                    </Link>
                    <div className="text-[11px] text-muted-foreground truncate capitalize">
                      {evt.eventType || "Etkinlik"} · {evt.cityName || "—"}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="hidden sm:inline text-[11px] tabular-nums text-muted-foreground">
                      {formatDate(evt.startsAt || evt.updatedAt)}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                        evt.status === "published"
                          ? "bg-muted text-foreground/80"
                          : "bg-amber-500/12 text-amber-800 dark:text-amber-300"
                      }`}
                    >
                      {evt.status === "published" ? "Yayında" : "Onayda"}
                    </span>
                    <Button
                      asChild
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                    >
                      <Link
                        href={`/yonetim/etkinlikler/${evt.slug}/duzenle`}
                        aria-label="Düzenle"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Duplicate Pre-Check Confirmation Modal */}
      {duplicatePrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cockpit-duplicate-title"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-xl space-y-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="h-4 w-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-1">
                <h3
                  id="cockpit-duplicate-title"
                  className="text-sm font-semibold text-foreground"
                >
                  Benzer içerik mevcut
                </h3>
                <p className="text-xs text-muted-foreground truncate" title={duplicatePrompt.duplicate.title}>
                  {duplicatePrompt.duplicate.title}
                </p>
                <p className="text-[11px] tabular-nums text-muted-foreground">
                  {duplicatePrompt.duplicate.matchReason === "exact_url"
                    ? "Birebir URL eşleşmesi"
                    : `%${Math.round(duplicatePrompt.duplicate.score * 100)} benzerlik`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 text-xs"
                onClick={() => setDuplicatePrompt(null)}
              >
                Vazgeç
              </Button>
              <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                <Link
                  href={
                    duplicatePrompt.duplicate.editUrl ||
                    duplicatePrompt.duplicate.publicUrl
                  }
                  onClick={() => setDuplicatePrompt(null)}
                >
                  Mevcut İçeriği Aç
                </Link>
              </Button>
              <Button
                type="button"
                size="sm"
                className="h-8 text-xs"
                onClick={() => {
                  const prompt = duplicatePrompt;
                  setDuplicatePrompt(null);
                  enqueueImport({
                    discoveryId: prompt.id,
                    title: prompt.title,
                    targetType: prompt.targetType,
                    force: true,
                  });
                }}
              >
                Yine de Üret
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
