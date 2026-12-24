"use client";

import Link from "next/link";
import { Compass, History } from "lucide-react";
import {
  rankPersonalizedNews,
  useReadingHistory,
} from "@/lib/hooks/use-reading-history";
import {
  NEWS_CATEGORY_LABELS,
} from "@/components/news/news-card";
import type { PublicNewsArticle } from "@/lib/data/news";
import { parseCoverImage } from "@/lib/media/cover-position";
import { CulturalCoverPlaceholder } from "@/components/ui/cultural-cover-placeholder";
import { cn } from "@/lib/utils";

type PersonalizedReadingRailProps = {
  newsPool: PublicNewsArticle[];
  className?: string;
};

export function PersonalizedReadingRail({
  newsPool,
  className,
}: PersonalizedReadingRailProps) {
  const { history, isLoaded } = useReadingHistory();

  if (!isLoaded || history.length === 0) return null;

  const { items, topLabels } = rankPersonalizedNews(newsPool, history, 3);
  if (items.length < 2) return null;

  const recentRead = history.slice(0, 3);

  return (
    <section
      aria-label="Okuma geçmişine göre öneriler"
      className={cn("container mx-auto px-4 py-6", className)}
    >
      <div className="space-y-4 rounded-3xl border border-border/70 bg-muted/20 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Compass className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-base font-extrabold tracking-tight text-foreground sm:text-lg">
              Okuma Zevkine Göre Seçtiklerimiz
            </h2>
            {topLabels.map((lbl) => (
              <span
                key={lbl}
                className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary"
              >
                {lbl}
              </span>
            ))}
          </div>
          <span className="text-[11px] text-muted-foreground">
            Yalnızca tarayıcınızda saklanır
          </span>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0">
          {items.map((item) => {
            const cover = parseCoverImage(item.coverImage);
            const catLabel = NEWS_CATEGORY_LABELS[item.category] || "Kültür";
            return (
              <Link
                key={item.id}
                href={`/haber/${item.slug}`}
                className="group flex w-[76vw] max-w-[280px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-border/70 bg-card transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm sm:w-auto sm:max-w-none"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
                  {cover.src ? (
                    <img
                      src={cover.src}
                      alt={item.title}
                      style={{ objectPosition: cover.objectPosition }}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <CulturalCoverPlaceholder
                      title={item.title}
                      category={catLabel}
                      cityName={item.cityName || undefined}
                      iconSize="sm"
                    />
                  )}
                </div>
                <div className="space-y-1 p-3.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                    {catLabel}
                    {item.cityName ? ` · ${item.cityName}` : ""}
                  </span>
                  <h3 className="line-clamp-2 text-sm font-bold leading-snug text-foreground group-hover:text-primary">
                    {item.title}
                  </h3>
                </div>
              </Link>
            );
          })}
        </div>

        {recentRead.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-3">
            <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
              <History className="h-3 w-3" aria-hidden="true" />
              Son Okudukların:
            </span>
            {recentRead.map((r) => (
              <Link
                key={r.path}
                href={r.path}
                className="max-w-[220px] truncate rounded-full border border-border/70 bg-background px-2.5 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
              >
                {r.title}
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
