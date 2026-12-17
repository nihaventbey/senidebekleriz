import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getNewsBySlug,
  getRelatedNews,
  getNewsSlugs,
} from "@/lib/data/news";
import { MarkdownContent } from "@/components/markdown/markdown-content";
import { renderMarkdown } from "@/lib/markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Calendar,
  Clock,
  MapPin,
  ExternalLink,
  ChevronLeft,
  Newspaper,
} from "lucide-react";
import { BreadcrumbsJsonLd } from "@/components/seo/breadcrumbs-jsonld";
import { NewsArticleJsonLd } from "@/components/seo/news-jsonld";
import { AuthorAvatar } from "@/components/columns/author-avatar";
import {
  ContentShareSection,
  ContentShareToolbar,
} from "@/components/shared/content-share-controls";
import { getSiteUrl } from "@/lib/agents/site";
import {
  buildPageMetadataTitle,
  formatSeoDescription,
} from "@/lib/seo/metadata";
import {
  NewsCard,
  NEWS_CATEGORY_LABELS,
  NEWS_CATEGORY_COLORS,
} from "@/components/news/news-card";
import { parseCoverImage } from "@/lib/media/cover-position";

// 24 hours Edge CDN caching (revalidated on-demand when edited)
export const revalidate = 86400;

export async function generateStaticParams() {
  const slugs = await getNewsSlugs();
  return slugs.map((item) => ({ slug: item.slug }));
}

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const news = await getNewsBySlug(slug);

  if (!news) {
    return { title: "Haber Bulunamadı" };
  }

  const cover = parseCoverImage(news.coverImage);
  const seoTitle = buildPageMetadataTitle(news.title);
  const seoDescription = formatSeoDescription(news.summary, 155);

  return {
    title: seoTitle,
    description: seoDescription,
    alternates: {
      canonical: `/haber/${news.slug}`,
    },
    openGraph: {
      title: seoTitle,
      description: seoDescription,
      type: "article",
      publishedTime: news.publishedAt,
      modifiedTime: news.updatedAt,
      url: `${getSiteUrl()}/haber/${news.slug}`,
      images: cover.src
        ? [{ url: cover.src, alt: news.title }]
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

function formatNewsDate(iso: string) {
  return new Date(iso).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function estimateReadingTime(content: string): number {
  const words = content.trim().split(/\s+/).length;
  return Math.max(1, Math.ceil(words / 200));
}

function isNewsOlderThanDays(publishedAt: string | null | undefined, days = 60): boolean {
  if (!publishedAt) return false;
  const publishedMs = new Date(publishedAt).getTime();
  if (Number.isNaN(publishedMs)) return false;
  return Date.now() - publishedMs > days * 24 * 60 * 60 * 1000;
}

export default async function NewsDetailPage({ params }: Props) {
  const { slug } = await params;
  const news = await getNewsBySlug(slug);

  if (!news) {
    notFound();
  }

  const relatedNews = await getRelatedNews(news.slug, news.category, 3);
  const categoryLabel = NEWS_CATEGORY_LABELS[news.category] || "Kültür";
  const categoryColor = NEWS_CATEGORY_COLORS[news.category] || "bg-primary text-white";
  const dateStr = formatNewsDate(news.publishedAt);
  const readingTime = estimateReadingTime(news.content);

  // Only show archive banner if the article itself was published more than 90 days ago
  const isOldNews = isNewsOlderThanDays(news.publishedAt, 90);

  return (
    <div className="container mx-auto px-4 py-8 md:py-12">
      {/* Schema.org Structured Data */}
      <BreadcrumbsJsonLd
        items={[
          { name: "Ana Sayfa", path: "/" },
          { name: "Haberler", path: "/haberler" },
          { name: news.title, path: `/haber/${news.slug}` },
        ]}
      />
      <NewsArticleJsonLd news={news} />

      {/* Top Bar: Back Button + Save/Share Toolbar */}
      <div className="site-reading-measure mb-6 flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" asChild className="gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <Link href="/haberler">
            <ChevronLeft className="h-4 w-4" />
            Tüm Haberlere Dön
          </Link>
        </Button>

        <ContentShareToolbar
          id={news.id}
          title={news.title}
          slug={news.slug}
          path={`/haber/${news.slug}`}
          type="news"
          coverImage={news.coverImage}
          cityName={news.cityName}
          subtitleText={news.cityName || categoryLabel}
          entityLabel="Haberi"
        />
      </div>

      <article className="site-reading-measure space-y-8">
        {/* Header Area */}
        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={`text-xs font-semibold px-3 py-1 shadow-xs border-0 ${categoryColor}`}>
              {categoryLabel}
            </Badge>
            {news.cityName && (
              <Badge variant="outline" className="text-xs">
                <MapPin className="h-3 w-3 mr-1 text-primary" />
                {news.cityName}
              </Badge>
            )}
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {dateStr}
            </span>
            <span className="text-xs text-muted-foreground">•</span>
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {readingTime} dk okuma
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight text-foreground">
            {news.title}
          </h1>

          {news.summary && (
            <p className="text-base sm:text-lg md:text-xl font-medium leading-relaxed text-muted-foreground border-l-4 border-primary pl-4 py-1">
              {news.summary}
            </p>
          )}

          {news.author && (
            <div className="flex items-center gap-3 pt-1">
              <AuthorAvatar
                name={news.author.name}
                avatarUrl={news.author.avatarUrl}
                size="sm"
              />
              <div className="text-xs leading-snug">
                <span className="text-muted-foreground">Editör: </span>
                <Link
                  href={`/kose/yazar/${news.author.slug}`}
                  className="font-semibold text-foreground hover:text-primary hover:underline"
                >
                  {news.author.name}
                </Link>
              </div>
            </div>
          )}
        </header>

        {/* Cover Photo */}
        {news.coverImage && (() => {
          const cover = parseCoverImage(news.coverImage);
          return (
            <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-muted shadow-md aspect-video sm:aspect-[21/9]">
              <img
                src={cover.src}
                alt={news.title}
                fetchPriority="high"
                decoding="async"
                style={{ objectPosition: cover.objectPosition }}
                className="h-full w-full object-cover"
              />
            </div>
          );
        })()}

        {/* Old / Archive News Notice */}
        {isOldNews && (
          <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 text-xs font-medium text-amber-800 dark:text-amber-300 flex items-center gap-3">
            <Clock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Arşiv İçeriği: Bu kültür haberi {dateStr} tarihinde yayınlanmıştır. Sergi takvimi, biletler veya program detayları güncelliğini yitirmiş olabilir.
            </span>
          </div>
        )}

        {/* Markdown Content */}
        <div className="prose prose-lg dark:prose-invert max-w-none pt-2">
          <MarkdownContent html={renderMarkdown(news.content)} />
        </div>

        <ContentShareSection
          id={news.id}
          title={news.title}
          slug={news.slug}
          path={`/haber/${news.slug}`}
          type="news"
          coverImage={news.coverImage}
          cityName={news.cityName}
          subtitleText={news.cityName || categoryLabel}
          entityLabel="Haberi"
        />


        {/* Source Box */}
        {(news.sourceName || news.sourceUrl) && (
          <Card className="rounded-2xl border-border/60 bg-muted/30 p-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <Newspaper className="h-4 w-4" />
                  Haber Kaynağı
                </div>
                <p className="text-xs text-muted-foreground">
                  Bu haber <strong>{news.sourceName || "Resmi Basın Bülteni"}</strong> verileri esas alınarak editoryal olarak hazırlanmıştır.
                </p>
              </div>

              {news.sourceUrl && (
                <Button variant="outline" size="sm" asChild className="gap-1.5 text-xs font-medium shrink-0">
                  <a href={news.sourceUrl} target="_blank" rel="noopener noreferrer">
                    Orijinal Kaynağı Gör
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
              )}
            </div>
          </Card>
        )}
      </article>

      {/* Related News Section */}
      {relatedNews.length > 0 && (
        <section className="mt-16 border-t border-border/60 pt-12 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              Benzer Kültür & Sanat Haberleri
            </h2>
            <Button variant="ghost" size="sm" asChild className="text-xs font-semibold">
              <Link href="/haberler">Tümünü Gör →</Link>
            </Button>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {relatedNews.map((item) => (
              <NewsCard key={item.id} news={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
