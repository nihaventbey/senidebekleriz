import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Clock,
  ExternalLink,
  Feather,
  Globe,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MarkdownContent } from "@/components/markdown/markdown-content";
import { renderMarkdown } from "@/lib/markdown";
import { BreadcrumbsJsonLd } from "@/components/seo/breadcrumbs-jsonld";
import { ColumnArticleJsonLd } from "@/components/seo/column-jsonld";
import { AuthorAvatar } from "@/components/columns/author-avatar";
import { ColumnCard } from "@/components/columns/column-card";
import { ColumnReaderShell } from "@/components/columns/column-reader-shell";
import {
  COLUMN_CATEGORY_BADGE_STYLES,
  COLUMN_CATEGORY_LABELS,
  normalizeSocialHandle,
} from "@/lib/columns/categories";
import {
  getAdjacentColumns,
  getColumnBySlug,
  getColumnSlugs,
  getRelatedColumns,
} from "@/lib/data/columns";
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

  const cover = parseCoverImage(column.coverImage);
  const seoTitle = buildPageMetadataTitle(column.metaTitle || column.title);
  const seoDescription = formatSeoDescription(
    column.metaDescription || column.summary || column.subtitle,
    155
  );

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
      publishedTime: column.publishedAt,
      modifiedTime: column.updatedAt,
      url: `${getSiteUrl()}/kose/${column.slug}`,
      images: cover.src
        ? [{ url: cover.src, alt: column.title }]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: seoTitle,
      description: seoDescription,
      images: cover.src ? [cover.src] : undefined,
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

  const [relatedColumns, adjacent] = await Promise.all([
    getRelatedColumns(column.slug, column.category, 3),
    getAdjacentColumns(column.publishedAt, column.slug),
  ]);
  const categoryLabel = COLUMN_CATEGORY_LABELS[column.category] || "Köşe";
  const badgeStyle = COLUMN_CATEGORY_BADGE_STYLES[column.category];
  const dateStr = formatDate(column.publishedAt);
  const cover = parseCoverImage(column.coverImage);
  const articleHtml = renderMarkdown(column.content);

  const ig = column.author
    ? normalizeSocialHandle(column.author.instagramHandle, "instagram")
    : null;
  const xSoc = column.author
    ? normalizeSocialHandle(column.author.xHandle, "x")
    : null;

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
          coverImage: column.coverImage,
          readingMinutes: column.readingMinutes,
          publishedAt: column.publishedAt,
          authorName: column.author?.name || null,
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
              Köşe &amp; Dergi Sayfasına Dön
            </Link>
          </Button>
        }
        headerSlot={
          <header className="space-y-5">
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
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {column.readingMinutes} dk okuma
              </span>
            </div>

            <h1 className="font-serif text-3xl font-bold tracking-tight leading-[1.14] sm:text-4xl md:text-[2.75rem]">
              {column.title}
            </h1>

            {(column.subtitle || column.summary) && (
              <p
                className="border-l-4 pl-4 py-1 font-serif text-base italic leading-relaxed sm:text-lg md:text-xl"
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
                className="flex items-center gap-3 border-y py-3.5"
                style={{ borderColor: "var(--reader-border)" }}
              >
                <AuthorAvatar
                  name={column.author.name}
                  avatarUrl={column.author.avatarUrl}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  {column.author.isActive ? (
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
                  <p
                    className="truncate text-xs"
                    style={{ color: "var(--reader-muted)" }}
                  >
                    {column.author.roleTitle}
                    {column.author.specialty ? ` · ${column.author.specialty}` : ""}
                  </p>
                </div>
                {column.author.isActive && (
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
          ) : undefined
        }
        footerSlot={
          column.author ? (
            <aside
              className="rounded-3xl border p-5 sm:p-6"
              style={{
                borderColor: "var(--reader-border)",
                backgroundColor: "var(--reader-surface)",
              }}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                <AuthorAvatar
                  name={column.author.name}
                  avatarUrl={column.author.avatarUrl}
                  size="lg"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <p
                      className="text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: "var(--reader-accent)" }}
                    >
                      Yazar Hakkında
                    </p>
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h2 className="font-serif text-xl font-bold">
                        {column.author.isActive ? (
                          <Link
                            href={`/kose/yazar/${column.author.slug}`}
                            className="hover:underline"
                          >
                            {column.author.name}
                          </Link>
                        ) : (
                          column.author.name
                        )}
                      </h2>
                      <span
                        className="text-xs"
                        style={{ color: "var(--reader-muted)" }}
                      >
                        {column.author.roleTitle}
                      </span>
                    </div>
                  </div>

                  {column.author.bio && (
                    <p
                      className="text-sm leading-relaxed"
                      style={{ color: "var(--reader-muted)" }}
                    >
                      {column.author.bio}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {column.author.isActive && (
                      <Button variant="secondary" size="sm" asChild className="h-8 text-xs">
                        <Link href={`/kose/yazar/${column.author.slug}`}>
                          Yazarın Tüm Yazıları
                        </Link>
                      </Button>
                    )}
                    {column.author.websiteUrl && (
                      <Button variant="outline" size="sm" asChild className="h-8 gap-1 text-xs">
                        <a
                          href={column.author.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                          Web Sitesi
                        </a>
                      </Button>
                    )}
                    {ig && (
                      <Button variant="outline" size="sm" asChild className="h-8 gap-1 text-xs">
                        <a href={ig.url} target="_blank" rel="noopener noreferrer">
                          Instagram
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </Button>
                    )}
                    {xSoc && (
                      <Button variant="outline" size="sm" asChild className="h-8 gap-1 text-xs">
                        <a href={xSoc.url} target="_blank" rel="noopener noreferrer">
                          X
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </aside>
          ) : null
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
