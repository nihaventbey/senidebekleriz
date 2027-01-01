import Link from "next/link";
import { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Layers, Rss } from "lucide-react";
import {
  getDiscoveredContentPaginated,
  getDiscoveryFacetCounts,
  getDiscoverySourcesWithDetails,
  getPublishedCategoryGapStats,
  type DiscoverySortOption,
} from "@/lib/data/admin-discovery";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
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

  const statusFilter: DiscoveryStatus | "all" =
    durum === "pending_review" ||
    durum === "imported" ||
    durum === "rejected" ||
    durum === "expired" ||
    durum === "all"
      ? durum
      : "pending_review";
  const allStatuses: DiscoveryStatus[] = [
    "pending_review",
    "imported",
    "rejected",
    "expired",
  ];

  // Default to "news" when `tip` is omitted so 1:1 news subcategories load immediately;
  // explicit `tip=all` views all types together.
  const selectedTipParam = tip || "news";
  const contentType: DiscoveryContentType | undefined =
    selectedTipParam === "news" ||
    selectedTipParam === "event" ||
    selectedTipParam === "article"
      ? selectedTipParam
      : undefined;

  const sortBy: DiscoverySortOption =
    sirala === "discovered" ||
    sirala === "published" ||
    sirala === "confidence" ||
    sirala === "gap_priority"
      ? sirala
      : "gap_priority";

  const currentPage = parseInt(sayfa || "1", 10) || 1;
  const pageSize = parseInt(limit || "25", 10) || 25;

  const categoryOptions = getCategoryOptionsForType(contentType);

  const [facets, sources, gapStats] = await Promise.all([
    statusFilter === "all"
      ? Promise.all(
          allStatuses.map((s) =>
            getDiscoveryFacetCounts({ status: s, contentType })
          )
        ).then((results) => {
          const byCategory: Record<string, number> = {};
          const cityMap = new Map<string, number>();
          const sourceMap = new Map<string, number>();
          const typeCounts = { all: 0, news: 0, event: 0, article: 0 };
          let total = 0;

          for (const res of results) {
            total += res.total;
            typeCounts.all += res.typeCounts.all;
            typeCounts.news += res.typeCounts.news;
            typeCounts.event += res.typeCounts.event;
            typeCounts.article += res.typeCounts.article;

            for (const [k, v] of Object.entries(res.byCategory)) {
              byCategory[k] = (byCategory[k] || 0) + v;
            }
            for (const c of res.cities) {
              cityMap.set(c.slug, (cityMap.get(c.slug) || 0) + c.count);
            }
            for (const s of res.sources) {
              sourceMap.set(s.name, (sourceMap.get(s.name) || 0) + s.count);
            }
          }

          return {
            total,
            typeCounts,
            byCategory,
            cities: Array.from(cityMap.entries())
              .map(([slug, count]) => ({ slug, count }))
              .sort((a, b) => b.count - a.count),
            sources: Array.from(sourceMap.entries())
              .map(([name, count]) => ({ name, count }))
              .sort((a, b) => b.count - a.count)
              .slice(0, 40),
          };
        })
      : getDiscoveryFacetCounts({ status: statusFilter, contentType }),
    getDiscoverySourcesWithDetails(),
    activeTab === "liste"
      ? getPublishedCategoryGapStats(7)
      : Promise.resolve([]),
  ]);

  const defaultImportTarget =
    contentType === "news" || contentType === "event" || contentType === "article"
      ? contentType
      : "auto";

  const workspaceTabs = [
    {
      key: "news",
      label: `Haberler (${facets.typeCounts.news})`,
      href: `/yonetim/kesif?durum=${statusFilter}&tip=news`,
      active: activeTab === "liste" && contentType === "news",
    },
    {
      key: "event",
      label: `Etkinlikler (${facets.typeCounts.event})`,
      href: `/yonetim/kesif?durum=${statusFilter}&tip=event`,
      active: activeTab === "liste" && contentType === "event",
    },
    {
      key: "article",
      label: `Gezi & Rehber (${facets.typeCounts.article})`,
      href: `/yonetim/kesif?durum=${statusFilter}&tip=article`,
      active: activeTab === "liste" && contentType === "article",
    },
    {
      key: "all",
      label: `Tümü (${facets.typeCounts.all})`,
      href: `/yonetim/kesif?durum=${statusFilter}&tip=all`,
      active: activeTab === "liste" && !contentType,
    },
  ] as const;

  const headerBlock = (
    <AdminPageHeader
      title="İçerik Keşfi"
      description={`Aktif Dönem: ${quarterInfo.label}`}
      badge={
        facets.typeCounts.all > 0 ? (
          <Badge variant="secondary" className="text-xs font-semibold">
            {facets.typeCounts.all.toLocaleString("tr-TR")}{" "}
            {statusFilter === "all"
              ? "toplam kayıt"
              : statusFilter === "pending_review"
              ? "onay bekliyor"
              : statusFilter === "imported"
              ? "içe aktarıldı"
              : statusFilter === "expired"
              ? "tarihi geçmiş"
              : "reddedildi"}
          </Badge>
        ) : null
      }
      actions={<DiscoverySyncButton defaultImportTarget={defaultImportTarget} />}
    />
  );

  const tabsStrip = (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {workspaceTabs.map((tab) => (
          <Button
            key={tab.key}
            variant={tab.active ? "default" : "outline"}
            size="sm"
            asChild
            className="h-8 text-xs"
          >
            <Link href={tab.href}>{tab.label}</Link>
          </Button>
        ))}
      </div>

      <Button
        variant={activeTab === "kaynaklar" ? "default" : "outline"}
        size="sm"
        asChild
        className="h-8 text-xs gap-1.5"
      >
        <Link href="/yonetim/kesif?sekme=kaynaklar">
          <Rss className="h-3.5 w-3.5" />
          <span>Kaynaklar ({sources.length})</span>
        </Link>
      </Button>
    </div>
  );

  if (activeTab === "kaynaklar") {
    return (
      <div className="space-y-5">
        {headerBlock}
        {tabsStrip}
        <DiscoverySourcesPanel sources={sources} />
      </div>
    );
  }

  const paginated = await getDiscoveredContentPaginated({
    status: statusFilter === "all" ? undefined : statusFilter,
    contentType,
    category: kategori,
    citySlug: sehir,
    sourceName: kaynak,
    q,
    sort: sortBy,
    page: currentPage,
    limit: pageSize,
    gapStats,
  });

  const lowGapStats = gapStats.filter(
    (s) => s.publishedLast7Days <= 1 && s.pendingInDiscovery > 0
  );

  function buildFilterHref(overrides: Record<string, string | undefined>) {
    const params = new URLSearchParams();
    const state: Record<string, string | undefined> = {
      durum: statusFilter,
      tip: selectedTipParam,
      kategori,
      sehir,
      kaynak,
      q,
      sirala: sortBy !== "gap_priority" ? sortBy : undefined,
      ...overrides,
    };
    for (const [k, v] of Object.entries(state)) {
      if (v) params.set(k, v);
    }
    return `/yonetim/kesif?${params.toString()}`;
  }

  return (
    <div className="space-y-4">
      {headerBlock}
      {tabsStrip}

      {/* Slim 1-Line Gap Alert with collapsible full balance drawer */}
      {gapStats.length > 0 && (
        <details className="rounded-xl border border-border/70 bg-card/60 px-3.5 py-2 text-xs">
          <summary className="flex flex-wrap items-center justify-between gap-2 cursor-pointer list-none select-none">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 font-semibold text-foreground shrink-0">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                Son 7 Gün Yayın Dengesi:
              </span>
              {lowGapStats.length > 0 ? (
                <span className="text-muted-foreground truncate">
                  Az yayın:{" "}
                  {lowGapStats.slice(0, 4).map((s, idx) => (
                    <span key={`${s.targetType}-${s.category}`}>
                      {idx > 0 && " · "}
                      <strong className="text-foreground">
                        {s.shortLabel}
                      </strong>{" "}
                      ({s.publishedLast7Days} yayın / {s.pendingInDiscovery} hazır)
                    </span>
                  ))}
                </span>
              ) : (
                <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                  Tüm ana kategorilerde bu hafta aktif yayın bulunuyor.
                </span>
              )}
            </div>
            <span className="text-[11px] font-medium text-primary shrink-0">
              Tüm Dengeyi Gör ▾
            </span>
          </summary>

          <div className="flex flex-wrap gap-1.5 pt-2.5 mt-2 border-t border-border/60">
            {gapStats.map((stat) => {
              const isLow = stat.publishedLast7Days === 0;
              const isActive =
                kategori === stat.category && contentType === stat.targetType;
              return (
                <Link
                  key={`${stat.targetType}-${stat.category}`}
                  href={`/yonetim/kesif?durum=pending_review&tip=${stat.targetType}&kategori=${stat.category}`}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] transition-colors ${
                    isActive
                      ? "border-primary bg-primary/10 text-foreground font-semibold"
                      : isLow
                      ? "border-amber-500/35 bg-amber-500/8 hover:bg-amber-500/15"
                      : "border-border/70 bg-background hover:bg-muted"
                  }`}
                >
                  <span className="font-medium">{stat.shortLabel}</span>
                  <span className="text-muted-foreground">
                    {stat.publishedLast7Days} yayın
                  </span>
                  <span className="text-primary font-semibold">
                    {stat.pendingInDiscovery} hazır
                  </span>
                </Link>
              );
            })}
          </div>
        </details>
      )}

      {/* Layer 2: 1:1 Subcategory Chips (ONLY shown for news or event queues) */}
      {categoryOptions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border/60 bg-muted/20 p-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground px-1">
            <Layers className="h-3 w-3" />
            Kategori:
          </span>
          <Link
            href={buildFilterHref({ kategori: undefined, sayfa: undefined })}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
              !kategori
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            }`}
          >
            <span>Tümü</span>
            <span className="text-[10px] opacity-80">
              ({facets.total.toLocaleString("tr-TR")})
            </span>
          </Link>

          {categoryOptions.map((cat) => {
            const count = facets.byCategory[cat.value] || 0;
            const active = kategori === cat.value;
            return (
              <Link
                key={cat.value}
                href={buildFilterHref({ kategori: cat.value, sayfa: undefined })}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-primary bg-primary text-primary-foreground font-semibold"
                    : count > 0
                    ? "border-border bg-background text-foreground hover:bg-muted"
                    : "border-border/50 bg-background/50 text-muted-foreground/70 hover:text-foreground"
                }`}
              >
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
      )}

      {/* Layer 3: Compact Operations Bar + Discovery Table */}
      <DiscoveryList
        items={paginated.items}
        filter={statusFilter}
        typeFilter={selectedTipParam}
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
