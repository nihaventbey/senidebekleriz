import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  Feather,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { renderMarkdown } from "@/lib/markdown";
import { BreadcrumbsJsonLd } from "@/components/seo/breadcrumbs-jsonld";
import { ColumnArticleJsonLd } from "@/components/seo/column-jsonld";
import { AuthorAvatar } from "@/components/columns/author-avatar";
import { ColumnCard } from "@/components/columns/column-card";
import { ColumnReaderShell } from "@/components/columns/column-reader-shell";
import {
  COLUMN_CATEGORY_BADGE_STYLES,
  COLUMN_CATEGORY_LABELS,
} from "@/lib/columns/categories";
import {
  COLUMN_OG_HEIGHT,
  COLUMN_OG_WIDTH,
  buildColumnOgImageUrl,
  buildColumnOgVersion,
  resolveColumnOgSourceImage,
} from "@/lib/columns/og-image";
import {
  getAdjacentColumns,
  getColumnBySlug,
  getColumnSlugs,
  getRelatedColumns,
} from "@/lib/data/columns";
import { getContentReactionCounts } from "@/lib/data/reactions";
import { ContentReactionsBar } from "@/components/reading/content-reactions";
import { resolveContentReactionKeys } from "@/lib/reading/reactions-config";
import { getSiteUrl } from "@/lib/agents/site";
import { parseCoverImage } from "@/lib/media/cover-position";
import {
  buildPageMetadataTitle,
  formatSeoDescription,
} from "@/lib/seo/metadata";
import { cn } from "@/lib/utils";

export const revalidate = 86400;

export async function generateStaticParams() {
  const slugs = await getColumnSlugs();
  return slugs.map((item) => ({ slug: item.slug }));
}

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const column = await getColumnBySlug(slug);
  if (!column) {
    return { title: "Yazı Bulunamadı" };
  }

  const seoTitle = buildPageMetadataTitle(column.metaTitle || column.title);
  const seoDescription = formatSeoDescription(
    column.metaDescription || column.summary || column.subtitle,
    155
  );
  const categoryLabel = COLUMN_CATEGORY_LABELS[column.category] || "Köşe";
  const ogSourceImage = resolveColumnOgSourceImage(
    column.coverImage,
    column.content
  );
  const ogVersion = buildColumnOgVersion(ogSourceImage, column.updatedAt);
  const ogImageUrl = buildColumnOgImageUrl(column.slug, ogVersion);
  const pageUrl = `${getSiteUrl()}/kose/${column.slug}`;

  return {
    title: seoTitle,
    description: seoDescription,
    alternates: {
      canonical: `/kose/${column.slug}`,
    },
    authors: column.author ? [{ name: column.author.name }] : undefined,
    openGraph: {
      title: seoTitle,
      description: seoDescription,
      type: "article",
      siteName: "Seni de Bekleriz",
      locale: "tr_TR",
      section: categoryLabel,
      authors: column.author ? [column.author.name] : undefined,
      publishedTime: column.publishedAt,
      modifiedTime: column.updatedAt,
      url: pageUrl,
      images: [
        {
          url: ogImageUrl,
          secureUrl: ogImageUrl,
          width: COLUMN_OG_WIDTH,
          height: COLUMN_OG_HEIGHT,
          type: "image/jpeg",
          alt: column.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: seoTitle,
      description: seoDescription,
      images: [{ url: ogImageUrl, alt: column.title }],
    },
  };
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function ColumnDetailPage({ params }: Props) {
  const { slug } = await params;
  const column = await getColumnBySlug(slug);

  if (!column) {
    notFound();
  }

  const [relatedColumns, adjacent, initialReactions] = await Promise.all([
    getRelatedColumns(column.slug, column.category, 3),
    getAdjacentColumns(column.publishedAt, column.slug),
    getContentReactionCounts("column", column.id),
  ]);
  const categoryLabel = COLUMN_CATEGORY_LABELS[column.category] || "Köşe";
  const badgeStyle = COLUMN_CATEGORY_BADGE_STYLES[column.category];
  const dateStr = formatDate(column.publishedAt);
  const cover = parseCoverImage(column.coverImage);
  const articleHtml = renderMarkdown(column.content);

  return (
    <>
      <BreadcrumbsJsonLd
        items={[
          { name: "Ana Sayfa", path: "/" },
          { name: "Köşe & Dergi", path: "/kose" },
          { name: column.title, path: `/kose/${column.slug}` },
        ]}
      />
      <ColumnArticleJsonLd column={column} />

      <ColumnReaderShell
        column={{
          id: column.id,
          title: column.title,
          slug: column.slug,
          subtitle: column.subtitle,
          summary: column.summary,
          coverImage: column.coverImage,
          readingMinutes: column.readingMinutes,
          publishedAt: column.publishedAt,
          authorName: column.author?.name || null,
          authorRole: column.author?.roleTitle || null,
          authorAvatarUrl: column.author?.avatarUrl || null,
          categoryLabel,
        }}
        articleHtml={articleHtml}
        adjacent={adjacent}
        topBreadcrumbSlot={
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="gap-1.5 px-2 text-xs hover:opacity-80"
          >
            <Link href="/kose">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span className="sm:hidden">Köşe</span>
              <span className="hidden sm:inline">Köşe &amp; Dergi Sayfasına Dön</span>
            </Link>
          </Button>
        }
        headerSlot={
          <header className="space-y-5 pb-2">
            <div
              className="flex flex-wrap items-center gap-2.5 text-xs"
              style={{ color: "var(--reader-muted)" }}
            >
              <Badge
                variant="outline"
                className={cn("px-3 py-1 text-xs font-semibold", badgeStyle)}
              >
                <Feather className="mr-1.5 h-3 w-3" aria-hidden="true" />
                {categoryLabel}
              </Badge>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {dateStr}
              </span>
              {column.category !== "siir" && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {column.readingMinutes} dk okuma
                  </span>
                </>
              )}
            </div>

            <h1
              data-reading-title
              className="font-serif text-3xl font-bold tracking-tight leading-[1.14] sm:text-4xl md:text-[2.75rem]"
            >
              {column.title}
            </h1>

            {(column.subtitle || column.summary) && (
              <p
                className="border-l-2 pl-4 py-1 font-serif text-base italic leading-relaxed sm:text-lg md:text-xl"
                style={{
                  borderColor: "var(--reader-accent)",
                  color: "var(--reader-muted)",
                }}
              >
                {column.subtitle || column.summary}
              </p>
            )}

            {/* Author Byline */}
            {column.author && (
              <div
                className="mt-2 flex items-center gap-3 border-t pt-5"
                style={{ borderColor: "var(--reader-border)" }}
              >
                <AuthorAvatar
                  name={column.author.name}
                  avatarUrl={column.author.avatarUrl}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  {column.author.isActive && column.author.slug ? (
                    <Link
                      href={`/kose/yazar/${column.author.slug}`}
                      className="text-sm font-bold hover:underline"
                      style={{ color: "var(--reader-fg)" }}
                    >
                      {column.author.name}
                    </Link>
                  ) : (
                    <p
                      className="text-sm font-bold"
                      style={{ color: "var(--reader-fg)" }}
                    >
                      {column.author.name}
                    </p>
                  )}
                  {(column.author.roleTitle || column.author.specialty) && (
                    <p
                      className="truncate text-xs"
                      style={{ color: "var(--reader-muted)" }}
                    >
                      {column.author.roleTitle}
                      {column.author.roleTitle && column.author.specialty ? " · " : ""}
                      {column.author.specialty || ""}
                    </p>
                  )}
                </div>
                {column.author.isActive && column.author.slug && (
                  <Button variant="outline" size="sm" asChild className="text-xs shrink-0">
                    <Link href={`/kose/yazar/${column.author.slug}`}>
                      Tüm Yazıları
                    </Link>
                  </Button>
                )}
              </div>
            )}
          </header>
        }
        coverSlot={
          cover.src ? (
            <figure className="my-8">
              <div
                className="relative aspect-[16/9] w-full overflow-hidden rounded-3xl border shadow-md"
                style={{ borderColor: "var(--reader-border)" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cover.src}
                  alt={column.title}
                  style={{ objectPosition: cover.objectPosition }}
                  className="h-full w-full object-cover"
                  fetchPriority="high"
                  decoding="async"
                />
              </div>
            </figure>
          ) : undefined
        }
        reactionsSlot={
          <ContentReactionsBar
            contentType="column"
            contentId={column.id}
            initialCounts={initialReactions}
            reactionKeys={resolveContentReactionKeys(column.reactionKeys, {
              contentType: "column",
              category: column.category,
              title: column.title,
              summary: column.summary,
            })}
          />
        }
        footerSlot={
          column.author ? (
            <aside aria-label="Yazar bilgisi">
              {column.author.isActive && column.author.slug ? (
                <Link
                  href={`/kose/yazar/${column.author.slug}`}
                  className="group flex flex-col gap-4 rounded-3xl border p-5 transition-all hover:-translate-y-0.5 hover:shadow-md sm:flex-row sm:items-center sm:justify-between sm:p-6"
                  style={{
                    borderColor: "var(--reader-border)",
                    backgroundColor: "var(--reader-surface)",
                  }}
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <AuthorAvatar
                      name={column.author.name}
                      avatarUrl={column.author.avatarUrl}
                      size="lg"
                    />
                    <div className="min-w-0 space-y-1">
                      <p
                        className="text-[11px] font-bold uppercase tracking-wider"
                        style={{ color: "var(--reader-accent)" }}
                      >
                        Yazar
                      </p>
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <h2 className="font-serif text-lg font-bold group-hover:underline sm:text-xl">
                          {column.author.name}
                        </h2>
                        <span
                          className="text-xs"
                          style={{ color: "var(--reader-muted)" }}
                        >
                          {column.author.roleTitle}
                          {column.author.specialty
                            ? ` · ${column.author.specialty}`
                            : ""}
                        </span>
                      </div>
                      {column.author.bio && (
                        <p
                          className="line-clamp-2 text-xs leading-relaxed sm:text-sm"
                          style={{ color: "var(--reader-muted)" }}
                        >
                          {column.author.bio}
                        </p>
                      )}
                    </div>
                  </div>

                  <span
                    className="inline-flex shrink-0 items-center gap-1.5 self-end text-xs font-bold sm:self-center"
                    style={{ color: "var(--reader-accent)" }}
                  >
                    Yazar Profili &amp; Tüm Yazıları
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              ) : (
                <div
                  className="flex items-center gap-4 rounded-3xl border p-5 sm:p-6"
                  style={{
                    borderColor: "var(--reader-border)",
                    backgroundColor: "var(--reader-surface)",
                  }}
                >
                  <AuthorAvatar
                    name={column.author.name}
                    avatarUrl={column.author.avatarUrl}
                    size="md"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <p
                      className="text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: "var(--reader-accent)" }}
                    >
                      Yazar
                    </p>
                    <h2 className="font-serif text-lg font-bold">
                      {column.author.name}
                    </h2>
                    {column.author.roleTitle && (
                      <p
                        className="text-xs"
                        style={{ color: "var(--reader-muted)" }}
                      >
                        {column.author.roleTitle}
                      </p>
                    )}
                    {column.author.bio && (
                      <p
                        className="pt-1 text-xs leading-relaxed sm:text-sm"
                        style={{ color: "var(--reader-muted)" }}
                      >
                        {column.author.bio}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </aside>
          ) : (
            <aside aria-label="Yazar bilgisi">
              <Link
                href="/kose"
                className="group flex flex-wrap items-center justify-between gap-3 rounded-3xl border p-5 transition-all hover:-translate-y-0.5 hover:shadow-md sm:p-6"
                style={{
                  borderColor: "var(--reader-border)",
                  backgroundColor: "var(--reader-surface)",
                }}
              >
                <div className="space-y-1">
                  <p
                    className="text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: "var(--reader-accent)" }}
                  >
                    Yazar Masası
                  </p>
                  <h2 className="font-serif text-lg font-bold group-hover:underline">
                    Seni de Bekleriz Yayın Kurulu
                  </h2>
                </div>
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-bold"
                  style={{ color: "var(--reader-accent)" }}
                >
                  Tüm Yazarlar ve Yazılar
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            </aside>
          )
        }
        relatedSlot={
          relatedColumns.length > 0 ? (
            <section
              className="mx-auto mt-16 max-w-6xl border-t pt-12 space-y-6"
              style={{ borderColor: "var(--reader-border)" }}
            >
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-serif text-2xl font-bold tracking-tight sm:text-3xl">
                  Diğer Köşe &amp; Dergi Yazıları
                </h2>
                <Button variant="ghost" size="sm" asChild className="text-xs font-semibold">
                  <Link href="/kose">Tümünü Gör →</Link>
                </Button>
              </div>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {relatedColumns.map((item) => (
                  <ColumnCard key={item.id} column={item} />
                ))}
              </div>
            </section>
          ) : null
        }
      />
    </>
  );
}
