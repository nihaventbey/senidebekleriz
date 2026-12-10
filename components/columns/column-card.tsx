import Link from "next/link";
import { Clock, ArrowRight, Feather } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AuthorAvatar } from "@/components/columns/author-avatar";
import {
  COLUMN_CATEGORY_BADGE_STYLES,
  COLUMN_CATEGORY_LABELS,
} from "@/lib/columns/categories";
import type { PublicColumn } from "@/lib/data/columns";
import { parseCoverImage } from "@/lib/media/cover-position";
import { cn } from "@/lib/utils";

type ColumnCardProps = {
  column: PublicColumn;
  variant?: "default" | "featured";
};

function formatTurkishDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function ColumnCard({ column, variant = "default" }: ColumnCardProps) {
  const cover = parseCoverImage(column.coverImage);
  const categoryLabel = COLUMN_CATEGORY_LABELS[column.category] || "Köşe";
  const badgeStyle = COLUMN_CATEGORY_BADGE_STYLES[column.category];
  const dateLabel = formatTurkishDate(column.publishedAt);
  const href = `/kose/${column.slug}`;
  const isFeatured = variant === "featured";

  return (
    <article
      className={cn(
        "column-card group flex flex-col overflow-hidden rounded-3xl border border-border/70 bg-card shadow-xs transition-all duration-300 hover:border-amber-600/40 dark:hover:border-amber-400/40 hover:shadow-lg",
        isFeatured &&
          "bg-gradient-to-br from-amber-500/[0.05] via-card to-card",
        isFeatured &&
          cover.src &&
          "lg:grid lg:grid-cols-12 lg:items-stretch"
      )}
    >
      {cover.src && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={cover.src}
          alt={column.title}
          style={{ objectPosition: cover.objectPosition }}
          className={cn(
            "aspect-[16/9] w-full bg-muted object-cover transition-transform duration-500 group-hover:scale-[1.02]",
            isFeatured && "lg:col-span-6 lg:aspect-auto lg:h-full lg:min-h-[280px]"
          )}
          loading={isFeatured ? "eager" : "lazy"}
          fetchPriority={isFeatured ? "high" : undefined}
        />
      )}

      <div
        className={cn(
          "flex flex-1 flex-col justify-between gap-4 p-5 sm:p-6",
          isFeatured && cover.src && "lg:col-span-6 lg:p-8"
        )}
      >
        <div className="space-y-3">
          <header className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {isFeatured && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                <Feather className="h-3 w-3" aria-hidden="true" />
                Başyazı
              </span>
            )}
            <Badge
              variant="outline"
              className={cn(
                "px-2.5 py-0.5 text-[11px] font-semibold",
                badgeStyle
              )}
            >
              {categoryLabel}
            </Badge>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {column.readingMinutes} dk okuma
            </span>
          </header>

          <h3
            className={cn(
              "font-serif font-bold tracking-tight text-foreground transition-colors group-hover:text-primary leading-snug",
              isFeatured
                ? "text-2xl sm:text-3xl md:text-[2rem] leading-[1.16]"
                : "text-lg sm:text-xl line-clamp-2"
            )}
          >
            <Link href={href} className="card-link">
              {column.title}
            </Link>
          </h3>

          <p
            className={cn(
              "text-sm leading-relaxed text-muted-foreground",
              isFeatured
                ? "line-clamp-3 border-l-2 border-amber-600/40 pl-3 font-serif italic sm:text-base"
                : "line-clamp-3"
            )}
          >
            {column.summary}
          </p>
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-border/50 pt-4 text-xs">
          {column.author ? (
            column.author.isActive ? (
              <Link
                href={`/kose/yazar/${column.author.slug}`}
                className="flex min-w-0 items-center gap-2.5 transition-opacity hover:opacity-80"
              >
                <AuthorAvatar
                  name={column.author.name}
                  avatarUrl={column.author.avatarUrl}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">
                    {column.author.name}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {dateLabel || column.author.roleTitle}
                  </p>
                </div>
              </Link>
            ) : (
              <div className="flex min-w-0 items-center gap-2.5">
                <AuthorAvatar
                  name={column.author.name}
                  avatarUrl={column.author.avatarUrl}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">
                    {column.author.name}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {dateLabel || column.author.roleTitle}
                  </p>
                </div>
              </div>
            )
          ) : (
            <div className="text-muted-foreground">
              <span className="font-semibold text-foreground">
                Seni de Bekleriz Editörü
              </span>
              {dateLabel ? ` · ${dateLabel}` : ""}
            </div>
          )}

          <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-primary">
            Oku
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </footer>
      </div>
    </article>
  );
}
