import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin } from "lucide-react";
import type { PublicNewsArticle } from "@/lib/data/news";
import { CulturalCoverPlaceholder } from "@/components/ui/cultural-cover-placeholder";
import { parseCoverImage } from "@/lib/media/cover-position";

import {
  NEWS_CATEGORY_COLORS,
  NEWS_CATEGORY_LABELS,
} from "@/lib/taxonomy/news-categories";

export { NEWS_CATEGORY_LABELS, NEWS_CATEGORY_COLORS };

function formatNewsDate(iso: string) {
  return new Date(iso).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function NewsCard({ news }: { news: PublicNewsArticle }) {
  const categoryLabel = NEWS_CATEGORY_LABELS[news.category] || "Kültür";
  const categoryColor = NEWS_CATEGORY_COLORS[news.category] || "bg-primary text-primary-foreground";
  const dateStr = formatNewsDate(news.publishedAt);
  const cover = parseCoverImage(news.coverImage);

  const newsHref = `/haber/${news.slug}`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-card transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg">
      {/* Cover Image Header (Clickable, max 1 overlay badge) */}
      <Link
        href={newsHref}
        className="relative aspect-video w-full overflow-hidden bg-muted block"
        aria-label={news.title}
      >
        {cover.src ? (
          <img
            src={cover.src}
            alt={news.title}
            style={{ objectPosition: cover.objectPosition }}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <CulturalCoverPlaceholder
            title={news.title}
            category={categoryLabel}
            cityName={news.cityName || undefined}
            iconSize="sm"
          />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-60 group-hover:opacity-40 transition-opacity" />

        <Badge
          className={`absolute left-3 top-3 text-[11px] font-semibold px-2.5 py-0.5 shadow-xs border-0 ${categoryColor}`}
        >
          {categoryLabel}
        </Badge>
      </Link>

      {/* Content */}
      <div className="flex flex-1 flex-col p-5 space-y-2.5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{dateStr}</span>
          </span>
          {news.cityName && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
                <span>{news.cityName}</span>
              </span>
            </>
          )}
        </div>

        <h2 className="text-base font-bold leading-snug tracking-tight line-clamp-2 group-hover:text-primary transition-colors">
          <Link href={newsHref} className="hover:underline block">
            {news.title}
          </Link>
        </h2>

        <p className="text-xs leading-relaxed text-muted-foreground line-clamp-3">
          <Link href={newsHref} className="hover:text-foreground block">
            {news.summary}
          </Link>
        </p>
      </div>
    </article>
  );
}

export function FeaturedNewsHero({ newsList }: { newsList: PublicNewsArticle[] }) {
  if (!newsList || newsList.length === 0) return null;
  const main = newsList[0];
  const mainCover = parseCoverImage(main.coverImage);
  const mainHref = `/haber/${main.slug}`;
  const side = newsList.slice(1, 4);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Main Big Headline (Mobil: split kart, Masaüstü: tam alan overlay) */}
      <div className="relative group flex flex-col overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm lg:col-span-8 sm:min-h-[460px] sm:justify-end">
        <Link
          href={mainHref}
          className="relative z-10 block aspect-[16/10] w-full shrink-0 overflow-hidden bg-muted sm:absolute sm:inset-0 sm:aspect-auto sm:h-full"
          aria-label={main.title}
        >
          {mainCover.src ? (
            <img
              src={mainCover.src}
              alt={main.title}
              style={{ objectPosition: mainCover.objectPosition }}
              fetchPriority="high"
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
          ) : (
            <CulturalCoverPlaceholder
              title={main.title}
              category={NEWS_CATEGORY_LABELS[main.category] || "Kültür"}
              cityName={main.cityName || undefined}
              iconSize="lg"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent sm:from-black/90 sm:via-black/40 sm:to-transparent" />
          {/* Max 1 overlay pill on image */}
          <Badge className="absolute left-3 top-3 border-0 bg-primary text-[10px] font-bold uppercase tracking-wider text-primary-foreground shadow-xs sm:left-8 sm:top-6 sm:text-xs">
            Öne Çıkan
          </Badge>
        </Link>

        <div className="relative z-20 space-y-2.5 p-4 sm:space-y-3 sm:p-8 sm:text-white sm:pointer-events-none md:p-10">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-muted-foreground sm:text-xs sm:text-white/85">
            <span className="font-bold text-primary sm:text-amber-300">
              {NEWS_CATEGORY_LABELS[main.category] || "Kültür"}
            </span>
            {main.cityName && (
              <>
                <span aria-hidden="true">·</span>
                <span>{main.cityName}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{formatNewsDate(main.publishedAt)}</span>
          </div>

          <h2 className="text-lg font-black leading-snug tracking-tight text-foreground sm:text-2xl sm:leading-tight sm:text-white md:text-3xl lg:text-4xl">
            <Link href={mainHref} className="block hover:underline sm:pointer-events-auto">
              {main.title}
            </Link>
          </h2>

          <p className="line-clamp-2 max-w-2xl text-xs leading-relaxed text-muted-foreground sm:text-sm sm:text-white/85 md:text-base">
            <Link href={mainHref} className="block hover:text-foreground sm:pointer-events-auto sm:hover:text-white">
              {main.summary}
            </Link>
          </p>
        </div>
      </div>

      {/* Side Headlines */}
      <div className="flex flex-col divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/60 bg-card lg:col-span-4 justify-between">
        {side.map((item) => {
          const itemCover = parseCoverImage(item.coverImage);
          const itemHref = `/haber/${item.slug}`;
          return (
            <article
              key={item.id}
              className="group flex flex-1 items-center gap-4 p-4 transition-colors hover:bg-muted/35"
            >
              <Link
                href={itemHref}
                className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-muted block"
                aria-label={item.title}
              >
                {itemCover.src ? (
                  <img
                    src={itemCover.src}
                    alt={item.title}
                    style={{ objectPosition: itemCover.objectPosition }}
                    className="h-full w-full object-cover transition-transform group-hover:scale-105"
                  />
                ) : (
                  <CulturalCoverPlaceholder
                    title={item.title}
                    category={NEWS_CATEGORY_LABELS[item.category] || "Haber"}
                    cityName={item.cityName || undefined}
                    iconSize="sm"
                  />
                )}
              </Link>
              <div className="flex flex-1 flex-col justify-between min-w-0 space-y-1">
                <Link
                  href={itemHref}
                  className="text-[10px] font-semibold text-primary uppercase tracking-wider hover:underline"
                >
                  {NEWS_CATEGORY_LABELS[item.category] || "Haber"}
                </Link>
                <h3 className="text-xs sm:text-sm font-bold leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                  <Link href={itemHref} className="hover:underline block">
                    {item.title}
                  </Link>
                </h3>
                <p className="text-[11px] text-muted-foreground truncate">
                  {formatNewsDate(item.publishedAt)}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
