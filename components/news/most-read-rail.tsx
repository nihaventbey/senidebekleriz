import Link from "next/link";
import { ArrowRight, Calendar, Flame, MapPin } from "lucide-react";
import { NEWS_CATEGORY_LABELS } from "@/components/news/news-card";
import { CulturalCoverPlaceholder } from "@/components/ui/cultural-cover-placeholder";
import { parseCoverImage } from "@/lib/media/cover-position";
import type { PublicNewsArticle } from "@/lib/data/news";
import type { PublicEvent } from "@/lib/data/events";
import { EVENT_TYPE_LABELS } from "@/lib/taxonomy/event-types";

type MostReadRailProps = {
  articles: PublicNewsArticle[];
  upcomingEvents?: PublicEvent[];
  eventsHeading?: string;
  variant: "sidebar" | "strip";
};

function formatShortEventDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "short",
    weekday: "short",
  });
}

export function MostReadRail({
  articles,
  upcomingEvents = [],
  eventsHeading = "Yaklaşan Etkinlikler",
  variant,
}: MostReadRailProps) {
  if (articles.length === 0) return null;

  if (variant === "strip") {
    return (
      <section aria-label="En çok okunan haberler" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="inline-flex items-center gap-2 text-lg font-extrabold tracking-tight">
            <Flame className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>En Çok Okunanlar</span>
          </h2>
          <Link
            href="/haberler"
            className="text-xs font-semibold text-primary hover:underline"
          >
            Tümü →
          </Link>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory">
          {articles.map((item, idx) => {
            const cover = parseCoverImage(item.coverImage);
            const catLabel = NEWS_CATEGORY_LABELS[item.category] || "Kültür";
            return (
              <Link
                key={item.id}
                href={`/haber/${item.slug}`}
                className="group flex w-[72vw] max-w-[260px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xs transition-all hover:border-primary/45"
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
                  <span className="absolute left-2 top-2 rounded-full bg-zinc-950/80 px-2 py-0.5 text-[10px] font-extrabold text-white backdrop-blur-xs tabular-nums">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                </div>
                <div className="space-y-1 p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                    {catLabel}
                  </span>
                  <h3 className="line-clamp-2 text-xs font-bold leading-snug text-foreground group-hover:text-primary">
                    {item.title}
                  </h3>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Numbered 01–05 Most Read Magazine List */}
      <section
        aria-label="En çok okunan haberler"
        className="rounded-3xl border border-border/75 bg-card p-5 shadow-xs"
      >
        <div className="mb-4 flex items-center gap-2 border-b border-border/60 pb-3">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary/12 text-primary">
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-foreground">
            En Çok Okunanlar
          </h2>
        </div>

        <ol className="divide-y divide-border/50">
          {articles.map((item, idx) => {
            const cover = parseCoverImage(item.coverImage);
            const catLabel = NEWS_CATEGORY_LABELS[item.category] || "Kültür";
            return (
              <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                <Link
                  href={`/haber/${item.slug}`}
                  className="group flex items-start gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                >
                  <span className="mt-0.5 w-5 shrink-0 font-serif text-lg font-bold leading-none text-primary/65 tabular-nums transition-colors group-hover:text-primary">
                    {String(idx + 1).padStart(2, "0")}
                  </span>

                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      {catLabel}
                      {item.cityName ? ` · ${item.cityName}` : ""}
                    </span>
                    <h3 className="line-clamp-2 text-[13px] font-bold leading-snug text-foreground transition-colors group-hover:text-primary">
                      {item.title}
                    </h3>
                  </div>

                  <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-border/60 bg-muted">
                    {cover.src ? (
                      <img
                        src={cover.src}
                        alt=""
                        aria-hidden="true"
                        style={{ objectPosition: cover.objectPosition }}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <CulturalCoverPlaceholder
                        title={item.title}
                        category={catLabel}
                        iconSize="sm"
                      />
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Mini Upcoming Events Bridge */}
      {upcomingEvents.length > 0 && (
        <section
          aria-label={eventsHeading}
          className="rounded-3xl border border-border/75 bg-muted/25 p-5"
        >
          <div className="mb-3.5 flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-foreground">
              <Calendar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{eventsHeading}</span>
            </h2>
            <Link
              href="/etkinlikler?zaman=haftasonu"
              className="text-[11px] font-bold text-primary hover:underline"
            >
              Takvim
            </Link>
          </div>

          <div className="space-y-3">
            {upcomingEvents.slice(0, 2).map((ev) => {
              const cover = parseCoverImage(ev.coverImage);
              const evLabel = EVENT_TYPE_LABELS[ev.eventType] || "Etkinlik";
              return (
                <Link
                  key={ev.id}
                  href={`/etkinlik/${ev.slug}`}
                  className="group flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-2.5 transition-all hover:border-primary/40 hover:shadow-xs"
                >
                  <span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-muted">
                    {cover.src ? (
                      <img
                        src={cover.src}
                        alt=""
                        aria-hidden="true"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <CulturalCoverPlaceholder
                        title={ev.title}
                        category={evLabel}
                        iconSize="sm"
                      />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[10px] font-bold uppercase tracking-wider text-primary">
                      {evLabel}
                      {ev.startsAt ? ` · ${formatShortEventDate(ev.startsAt)}` : ""}
                    </p>
                    <p className="line-clamp-2 text-xs font-bold leading-snug text-foreground group-hover:text-primary">
                      {ev.title}
                    </p>
                    {ev.cityName && (
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                        <MapPin className="h-2.5 w-2.5" aria-hidden="true" />
                        {ev.cityName}
                      </p>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>

          <Link
            href="/etkinlikler"
            className="mt-3.5 inline-flex w-full items-center justify-center gap-1 rounded-xl border border-border/70 bg-background py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary"
          >
            <span>Tüm Etkinlik Takvimi</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>
      )}
    </div>
  );
}
