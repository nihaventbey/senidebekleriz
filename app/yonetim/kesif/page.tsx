import Link from "next/link";
import { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Calendar, Layers, Rss } from "lucide-react";
import {
  countPendingDiscoveries,
  getDiscoveredContentPaginated,
  getDiscoveryFacetCounts,
  getDiscoverySourcesWithDetails,
  getPublishedCategoryGapStats,
  type DiscoverySortOption,
} from "@/lib/data/admin-discovery";
import { DiscoveryList } from "@/components/admin/discovery-list";
import { DiscoverySyncButton } from "@/components/admin/discovery-sync-button";
import { DiscoverySourcesPanel } from "@/components/admin/discovery-sources-panel";
import { getCategoryOptionsForType } from "@/lib/discovery/categories";
import { getCurrentQuarterInfo } from "@/lib/discovery/quarter";
import type { DiscoveryContentType, DiscoveryStatus } from "@/lib/discovery/types";

export const metadata: Metadata = {
  title: "İçerik Keşfi",
};

export const dynamic = "force-dynamic";
export const maxDuration = 120;

type Props = {
  searchParams: Promise<{
    durum?: string;
    tip?: string;
    kategori?: string;
    sehir?: string;
    kaynak?: string;
    q?: string;
    sirala?: string;
    sekme?: string;
    sayfa?: string;
    limit?: string;
  }>;
};

export default async function AdminDiscoveryPage({ searchParams }: Props) {
  const {
    durum,
    tip,
    kategori,
    sehir,
    kaynak,
    q,
    sirala,
    sekme,
    sayfa,
    limit,
  } = await searchParams;

  const quarterInfo = getCurrentQuarterInfo();
  const activeTab = sekme === "kaynaklar" ? "kaynaklar" : "liste";

  const status: DiscoveryStatus =
    durum === "pending_review" ||
    durum === "imported" ||
    durum === "rejected"
      ? durum
      : "pending_review";

  const contentType: DiscoveryContentType | undefined =
    tip === "news" || tip === "event" || tip === "article" ? tip : undefined;

  const sortBy: DiscoverySortOption =
    sirala === "published" || sirala === "confidence" ? sirala : "discovered";

  const currentPage = parseInt(sayfa || "1", 10) || 1;
  const pageSize = parseInt(limit || "25", 10) || 25;

  const categoryOptions = getCategoryOptionsForType(contentType);

  const [pendingCount, sources] = await Promise.all([
    countPendingDiscoveries(),
    getDiscoverySourcesWithDetails(),
  ]);

  const statusFilters = [
    { key: "pending_review", label: "⏳ Onay Bekleyen" },
    { key: "imported", label: "✅ İçe Aktarılan" },
    { key: "rejected", label: "❌ Reddedilen" },
  ] as const;

  const typeFilters = [
    { key: undefined, label: "Tüm Tipler" },
    { key: "news", label: "📰 Kültür Haberleri" },
    { key: "event", label: "🎭 Etkinlikler" },
    { key: "article", label: "🗺️ Gezi & Rehber" },
  ] as const;

  if (activeTab === "kaynaklar") {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">İçerik Keşfi</h1>
            <p className="text-muted-foreground">
              RSS ve Google Haberler kaynaklarını yönetin, yeni sinema/kültür akışları ekleyin.
              {pendingCount > 0 && (
                <Badge variant="secondary" className="ml-2">
                  {pendingCount} onay bekliyor
                </Badge>
              )}
            </p>
          </div>
          <DiscoverySyncButton />
        </div>

        <div className="flex items-center gap-2 border-b pb-3">
          <Button variant="outline" size="sm" asChild>
            <Link href="/yonetim/kesif" className="gap-1.5">
              <Layers className="h-4 w-4" />
              <span>İçerik Kuyruğu ({pendingCount})</span>
            </Link>
          </Button>
          <Button variant="default" size="sm" asChild>
            <Link href="/yonetim/kesif?sekme=kaynaklar" className="gap-1.5">
              <Rss className="h-4 w-4" />
              <span>Kaynaklar ({sources.length})</span>
            </Link>
          </Button>
        </div>

        <DiscoverySourcesPanel sources={sources} />
      </div>
    );
  }

  const [paginated, facets, gapStats] = await Promise.all([
    getDiscoveredContentPaginated({
      status,
      contentType,
      category: kategori,
      citySlug: sehir,
      sourceName: kaynak,
      q,
      sort: sortBy,
      page: currentPage,
      limit: pageSize,
    }),
    getDiscoveryFacetCounts({ status, contentType }),
    getPublishedCategoryGapStats(7),
  ]);

  function buildFilterHref(overrides: Record<string, string | undefined>) {
    const params = new URLSearchParams();
    const state: Record<string, string | undefined> = {
      durum: status,
      tip: contentType,
      kategori,
      sehir,
      kaynak,
      q,
      sirala: sortBy !== "discovered" ? sortBy : undefined,
      ...overrides,
    };
    for (const [k, v] of Object.entries(state)) {
      if (v) params.set(k, v);
    }
    return `/yonetim/kesif?${params.toString()}`;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">İçerik Keşfi</h1>
          <p className="text-muted-foreground">
            Kategorize kültür-sanat, sinema, edebiyat ve etkinlik tarama kokpiti.
            {pendingCount > 0 && (
              <Badge variant="secondary" className="ml-2">
                {pendingCount} onay bekliyor
              </Badge>
            )}
          </p>
          <div className="flex items-center gap-2 mt-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Calendar className="h-3.5 w-3.5" />
              Aktif Dönem: {quarterInfo.label}
            </span>
            <span className="text-xs text-muted-foreground hidden sm:inline">
              · Yalnızca {quarterInfo.year} {quarterInfo.quarter}. çeyrek haberleri taranır
            </span>
          </div>
        </div>
        <DiscoverySyncButton />
      </div>

      {/* Top Section Tabs: Queue vs Sources */}
      <div className="flex items-center gap-2 border-b pb-3">
        <Button variant="default" size="sm" asChild>
          <Link href="/yonetim/kesif" className="gap-1.5">
            <Layers className="h-4 w-4" />
            <span>İçerik Kuyruğu ({pendingCount})</span>
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href="/yonetim/kesif?sekme=kaynaklar" className="gap-1.5">
            <Rss className="h-4 w-4" />
            <span>Kaynaklar ({sources.length})</span>
          </Link>
        </Button>
      </div>

      {/* Idea 1: Published Category Gap Radar (Last 7 Days) */}
      <div className="rounded-2xl border bg-card/70 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-foreground">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
            <span>Son 7 Gün Yayın Dengesi &amp; Hazır Keşifler</span>
          </div>
          <span className="text-[11px] text-muted-foreground">
            Eksik kalan kategoriye tıklayıp bekleyen içerikleri anında açabilirsiniz
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {gapStats.map((stat) => {
            const isLow = stat.publishedLast7Days === 0;
            const isActive = kategori === stat.category;
            return (
              <Link
                key={stat.category}
                href={`/yonetim/kesif?durum=pending_review&tip=${stat.targetType}&kategori=${stat.category}`}
                className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs transition-colors ${
                  isActive
                    ? "border-primary bg-primary/10 text-foreground font-semibold"
                    : isLow
                    ? "border-amber-500/35 bg-amber-500/8 hover:bg-amber-500/15"
                    : "border-border/70 bg-background hover:bg-muted"
                }`}
              >
                <span>{stat.emoji}</span>
                <span className="font-medium">{stat.shortLabel}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                    isLow
                      ? "bg-amber-500/20 text-amber-800 dark:text-amber-300"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {stat.publishedLast7Days} yayın
                </span>
                <span className="text-[10px] text-primary font-semibold">
                  {stat.pendingInDiscovery} hazır
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Status Tabs */}
      <div className="flex flex-wrap gap-2">
        {statusFilters.map((f) => (
          <Button
            key={f.key}
            variant={status === f.key ? "default" : "outline"}
            size="sm"
            asChild
          >
            <Link
              href={buildFilterHref({
                durum: f.key,
                sayfa: undefined,
              })}
            >
              {f.label}
            </Link>
          </Button>
        ))}
      </div>

      {/* Content Type Tabs */}
      <div className="flex flex-wrap gap-2">
        {typeFilters.map((f) => (
          <Button
            key={f.label}
            variant={
              (!contentType && !f.key) || contentType === f.key
                ? "default"
                : "outline"
            }
            size="sm"
            asChild
          >
            <Link
              href={buildFilterHref({
                tip: f.key,
                kategori: undefined,
                sayfa: undefined,
              })}
            >
              {f.label}
            </Link>
          </Button>
        ))}
      </div>

      {/* Subcategory Chips with Live Counts */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border/60 bg-muted/20 p-2.5">
        <span className="text-[11px] font-semibold text-muted-foreground px-1">
          Alt Kategori:
        </span>
        <Link
          href={buildFilterHref({ kategori: undefined, sayfa: undefined })}
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
            !kategori
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-background text-muted-foreground hover:text-foreground"
          }`}
        >
          <span>Tümü</span>
          <span className="text-[10px] opacity-80">({facets.total})</span>
        </Link>

        {categoryOptions.map((cat) => {
          const count = facets.byCategory[cat.value] || 0;
          const active = kategori === cat.value;
          return (
            <Link
              key={cat.value}
              href={buildFilterHref({ kategori: cat.value, sayfa: undefined })}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                active
                  ? "border-primary bg-primary text-primary-foreground font-semibold"
                  : count > 0
                  ? "border-border bg-background text-foreground hover:bg-muted"
                  : "border-border/50 bg-background/50 text-muted-foreground/70 hover:text-foreground"
              }`}
            >
              <span>{cat.emoji}</span>
              <span>{cat.shortLabel}</span>
              <span
                className={`text-[10px] ${
                  active ? "opacity-90" : "text-muted-foreground"
                }`}
              >
                ({count})
              </span>
            </Link>
          );
        })}
      </div>

      <DiscoveryList
        items={paginated.items}
        filter={status}
        typeFilter={contentType}
        categoryFilter={kategori}
        cityFilter={sehir}
        sourceFilter={kaynak}
        searchQuery={q || ""}
        sortBy={sortBy}
        availableCities={facets.cities}
        availableSources={facets.sources}
        totalCount={paginated.totalCount}
        totalPages={paginated.totalPages}
        currentPage={paginated.page}
        pageSize={paginated.limit}
      />
    </div>
  );
}
