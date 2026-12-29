import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getMostReadNews,
  getNewsBySlug,
  getNewsCityCrossLinks,
  getRelatedNews,
  getNewsSlugs,
} from "@/lib/data/news";
import { getPublishedEvents } from "@/lib/data/events";
import { getContentReactionCounts } from "@/lib/data/reactions";
import { getPopularNewsTags } from "@/lib/data/topics";
import {
  enhanceEditorialHtml,
  type InlineRelatedItem,
  type TopicLinkCandidate,
} from "@/lib/markdown-editorial";
import { NewsBriefCard } from "@/components/news/news-brief-card";
import { MarkdownContent } from "@/components/markdown/markdown-content";
import { renderMarkdown } from "@/lib/markdown";
import { slugify } from "@/lib/slugify";
import { getTopicHref } from "@/lib/taxonomy/tags";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Calendar,
  Clock,
  Hash,
  MapPin,
  ExternalLink,
  ChevronRight,
  Compass,
  Newspaper,
} from "lucide-react";
import { BreadcrumbsJsonLd } from "@/components/seo/breadcrumbs-jsonld";
import { NewsArticleJsonLd } from "@/components/seo/news-jsonld";
import { AuthorAvatar } from "@/components/columns/author-avatar";
import {
  ContentShareSection,
  ContentShareToolbar,
} from "@/components/shared/content-share-controls";
import { StickyReadingBar } from "@/components/reading/sticky-reading-bar";
import { NextArticlePill } from "@/components/reading/next-article-pill";
import { SelectionQuoteToolbar } from "@/components/reading/selection-quote-toolbar";
import { ContentReactionsBar } from "@/components/reading/content-reactions";
import { resolveContentReactionKeys } from "@/lib/reading/reactions-config";
import { ReadingHistoryTracker } from "@/components/reading/reading-history-tracker";
import { EditorialImageLightbox } from "@/components/reading/editorial-image-lightbox";
import { MostReadRail } from "@/components/news/most-read-rail";
import { NewsViewTracker } from "@/components/news/news-view-tracker";
import { getSiteUrl } from "@/lib/agents/site";
import { estimateReadingMinutes } from "@/lib/reading/reading-time";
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
import {
  cleanSourceDisplayName,
  isPrimaryOfficialSourceUrl,
} from "@/lib/news/source-attribution";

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

  const [
    relatedPool,
    popularTopics,
    cityCrossLinks,
    mostReadNews,
    initialReactions,
    cityUpcomingEvents,
  ] = await Promise.all([
    getRelatedNews(news.slug, {
      category: news.category,
      citySlug: news.citySlug,
      tagSlugs: news.tagSlugs,
      limit: 6,
    }),
    getPopularNewsTags(60),
    getNewsCityCrossLinks(news.citySlug),
    getMostReadNews(5, news.slug),
    getContentReactionCounts("news", news.id),
    news.citySlug
      ? getPublishedEvents({ citySlug: news.citySlug, limit: 2 })
      : Promise.resolve([]),
  ]);

  const railEvents =
    cityUpcomingEvents.length > 0
      ? cityUpcomingEvents
      : await getPublishedEvents({ limit: 2 });
  const railEventsHeading =
    cityUpcomingEvents.length > 0 && news.cityName
      ? `${news.cityName} Ajandasından`
      : "Bu Hafta Sonu";

  const categoryLabel = NEWS_CATEGORY_LABELS[news.category] || "Kültür";
  const categoryColor = NEWS_CATEGORY_COLORS[news.category] || "bg-primary text-white";
  const dateStr = formatNewsDate(news.publishedAt);
  const readingTime = estimateReadingMinutes(news.content);

  // Build in-text topic auto-link candidates: article's own tags + active multi-article site topics
  const topicLinkCandidates: TopicLinkCandidate[] = [
    ...news.tags.map((label, idx) => ({
      label,
      slug: news.tagSlugs[idx] || slugify(label),
    })),
    ...popularTopics
      .filter((t) => t.count >= 2)
      .map((t) => ({ label: t.label, slug: t.slug })),
  ];

  // Build BBC Türkçe / T24 inline "Ayrıca Bakınız" items (injected before 2nd H2)
  const inlineRelated: InlineRelatedItem[] = [];
  if (relatedPool[0]) {
    const cover = parseCoverImage(relatedPool[0].coverImage);
    inlineRelated.push({
      title: relatedPool[0].title,
      href: `/haber/${relatedPool[0].slug}`,
      badge: "İlgili Haber",
      imageUrl: cover.src || null,
      imagePosition: cover.objectPosition,
    });
  }
  if (cityCrossLinks.guide) {
    const cover = parseCoverImage(cityCrossLinks.guide.coverImage);
    inlineRelated.push({
      title: cityCrossLinks.guide.title,
      href: `/blog/${cityCrossLinks.guide.slug}`,
      badge: "Gezi Rehberi",
      imageUrl: cover.src || null,
      imagePosition: cover.objectPosition,
    });
  } else if (relatedPool[1]) {
    const cover = parseCoverImage(relatedPool[1].coverImage);
    inlineRelated.push({
      title: relatedPool[1].title,
      href: `/haber/${relatedPool[1].slug}`,
      badge: "Haber",
      imageUrl: cover.src || null,
      imagePosition: cover.objectPosition,
    });
  }

  const enhanced = enhanceEditorialHtml(renderMarkdown(news.content), {
    inlineRelated,
    topicLinks: topicLinkCandidates,
    maxInlineTopicLinks: 5,
  });

  const usedInlineHrefSet = new Set(enhanced.usedInlineHrefs);
  const bottomRelatedNews = relatedPool.filter(
    (item) => !usedInlineHrefSet.has(`/haber/${item.slug}`)
  );
  const relatedNews = (
    bottomRelatedNews.length >= 3 ? bottomRelatedNews : relatedPool
  ).slice(0, 3);

  // Only show archive banner if the article itself was published more than 90 days ago
  const isOldNews = isNewsOlderThanDays(news.publishedAt, 90);
  const cleanSourceName = cleanSourceDisplayName(news.sourceName);
  const showOfficialSourceLink = isPrimaryOfficialSourceUrl(news.sourceUrl);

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

      {/* Interactive Reading Chrome & Trackers */}
      <StickyReadingBar
        id={news.id}
        title={news.title}
        slug={news.slug}
        path={`/haber/${news.slug}`}
        type="news"
        categoryLabel={categoryLabel}
        readingMinutes={readingTime}
        coverImage={news.coverImage}
        cityName={news.cityName}
        authorName={news.author?.name || null}
        subtitleText={news.cityName || categoryLabel}
        entityLabel="Haberi"
      />
      <NewsViewTracker newsId={news.id} />
      <ReadingHistoryTracker
        id={news.id}
        slug={news.slug}
        path={`/haber/${news.slug}`}
        title={news.title}
        type="news"
        category={news.category}
        categoryLabel={categoryLabel}
        citySlug={news.citySlug}
        cityName={news.cityName}
        coverImage={news.coverImage}
        readingMinutes={readingTime}
      />
      <SelectionQuoteToolbar
        title={news.title}
        path={`/haber/${news.slug}`}
        authorName={news.author?.name || null}
        subtitle={categoryLabel}
      />
      <EditorialImageLightbox />
      {relatedNews[0] && (
        <NextArticlePill
          title={relatedNews[0].title}
          href={`/haber/${relatedNews[0].slug}`}
          categoryLabel={NEWS_CATEGORY_LABELS[relatedNews[0].category] || "Kültür"}
          coverImage={relatedNews[0].coverImage}
        />
      )}

      {/* Desktop 2-Column Layout (Reading Column + Sticky Discovery Rail) */}
      <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_312px] xl:items-start xl:gap-10">
        <div className="min-w-0">
          {/* Top Bar: Visual Breadcrumb + Save/Share Toolbar */}
          <div className="site-reading-measure mb-6 flex flex-wrap items-center justify-between gap-3">
            <nav
              aria-label="Sayfa konumu"
              className="flex min-w-0 flex-wrap items-center gap-1 text-xs font-medium text-muted-foreground"
            >
              <Link href="/" className="hover:text-foreground hover:underline">
                Ana Sayfa
              </Link>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
              <Link href="/haberler" className="hover:text-foreground hover:underline">
                Haberler
              </Link>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
              <Link
                href={`/haberler?kategori=${encodeURIComponent(news.category)}`}
                className="truncate font-semibold text-primary hover:underline"
              >
                {categoryLabel}
              </Link>
            </nav>

            <ContentShareToolbar
              id={news.id}
              title={news.title}
              slug={news.slug}
              path={`/haber/${news.slug}`}
              type="news"
              coverImage={news.coverImage}
              cityName={news.cityName}
              authorName={news.author?.name || null}
              categoryLabel={categoryLabel}
              readingMinutes={readingTime}
              subtitleText={news.cityName || categoryLabel}
              entityLabel="Haberi"
            />
          </div>

          <article
            data-reading-article
            data-lightbox-scope
            className="site-reading-measure space-y-8"
          >
        {/* Header Area */}
        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/haberler?kategori=${encodeURIComponent(news.category)}`}
              className="inline-flex rounded-full transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <Badge className={`text-xs font-semibold px-3 py-1 shadow-xs border-0 ${categoryColor}`}>
                {categoryLabel}
              </Badge>
            </Link>
            {news.cityName && news.citySlug ? (
              <Link
                href={`/sehir/${news.citySlug}`}
                className="inline-flex rounded-full transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              >
                <Badge variant="outline" className="text-xs hover:border-primary/50 hover:text-primary">
                  <MapPin className="h-3 w-3 mr-1 text-primary" />
                  {news.cityName}
                </Badge>
              </Link>
            ) : null}
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {dateStr}
            </span>
            {readingTime >= 4 && (
              <>
                <span className="text-xs text-muted-foreground">•</span>
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {readingTime} dk okuma
                </span>
              </>
            )}
          </div>

          <h1
            data-reading-title
            className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight text-foreground"
          >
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

        {/* Brief-First Scroll Summary & Section Jump (BBC Türkçe / T24 style) */}
        <NewsBriefCard
          keyPoints={news.keyPoints}
          sections={enhanced.sections}
          readingTimeMinutes={readingTime}
        />

        {/* Markdown Content with H2 anchors, inline related box & topic auto-links */}
        <div
          data-reading-prose
          className="prose prose-lg dark:prose-invert max-w-none pt-1"
        >
          <MarkdownContent html={enhanced.html} />
        </div>

        {/* Related Topics (Entity Tags -> /konu/[slug]) */}
        {news.tags.length > 0 && (
          <section
            aria-label="İlgili konular"
            className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-6"
          >
            <span className="mr-1 inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <Hash className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              İlgili Konular
            </span>
            {news.tags.map((tag, idx) => {
              const tagSlug = news.tagSlugs[idx] || slugify(tag);
              return (
                <Link
                  key={tagSlug}
                  href={getTopicHref(tagSlug)}
                  className="inline-flex min-h-8 items-center rounded-full border border-border/80 bg-muted/40 px-3 py-1 text-xs font-semibold text-foreground transition-colors hover:border-primary/50 hover:bg-primary/8 hover:text-primary"
                >
                  #{tag}
                </Link>
              );
            })}
          </section>
        )}

        {/* City Culture Agenda & Guide Cross-Link Band */}
        {news.citySlug && news.cityName && (
          <Card className="rounded-2xl border-border/70 bg-muted/25 p-4 shadow-xs sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1 min-w-0">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                  <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{news.cityName} Kültür Ajandası</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {cityCrossLinks.upcomingEventCount > 0
                    ? `${news.cityName} genelinde ${cityCrossLinks.upcomingEventCount} yaklaşan etkinlik ve güncel kültür gündemi sizi bekliyor.`
                    : `${news.cityName} şehrinin kültür haberlerini, etkinlik takvimini ve müze rehberini inceleyin.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button variant="default" size="sm" asChild className="h-8 text-xs font-semibold">
                  <Link href={`/sehir/${news.citySlug}`}>
                    {news.cityName} Ajandası →
                  </Link>
                </Button>
                {cityCrossLinks.guide && (
                  <Button variant="outline" size="sm" asChild className="h-8 text-xs font-semibold">
                    <Link href={`/blog/${cityCrossLinks.guide.slug}`}>
                      Gezi Rehberi
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          </Card>
        )}

        <ContentReactionsBar
          contentType="news"
          contentId={news.id}
          initialCounts={initialReactions}
          reactionKeys={resolveContentReactionKeys(news.reactionKeys, {
            contentType: "news",
            category: news.category,
            title: news.title,
            summary: news.summary,
          })}
        />

        <ContentShareSection
          id={news.id}
          title={news.title}
          slug={news.slug}
          path={`/haber/${news.slug}`}
          type="news"
          coverImage={news.coverImage}
          cityName={news.cityName}
          authorName={news.author?.name || null}
          categoryLabel={categoryLabel}
          readingMinutes={readingTime}
          subtitleText={news.cityName || categoryLabel}
          entityLabel="Haberi"
        />


        {/* Editorial Attribution & Primary Official Source Box (AdSense & E-E-A-T friendly) */}
        <Card className="rounded-2xl border-border/60 bg-muted/25 p-4 shadow-xs sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Newspaper className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Editoryal Not &amp; Kaynak</span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {cleanSourceName ? (
                  <>
                    Bu haber, <strong>{cleanSourceName}</strong> verileri esas alınarak{" "}
                  </>
                ) : (
                  <>Bu haber, </>
                )}
                {news.author ? (
                  <Link
                    href={`/kose/yazar/${news.author.slug}`}
                    className="font-semibold text-foreground hover:text-primary hover:underline"
                  >
                    {news.author.name}
                  </Link>
                ) : (
                  <span className="font-semibold text-foreground">
                    Seni de Bekleriz Editör Masası
                  </span>
                )}
                {" "}tarafından Seni de Bekleriz için özgün olarak hazırlanmıştır.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {showOfficialSourceLink && news.sourceUrl && (
                <Button
                  variant="outline"
                  size="sm"
                  asChild
                  className="w-fit shrink-0 gap-1.5 text-xs font-medium"
                >
                  <a
                    href={news.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>Resmi Kaynak</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </Button>
              )}
              <Link
                href={`/sayfa/iletisim?konu=icerik-kaldirma&url=${encodeURIComponent(
                  `${getSiteUrl()}/haber/${news.slug}`
                )}#basvuru-formu`}
                className="text-[11px] font-medium text-muted-foreground underline-offset-2 transition-colors hover:text-primary hover:underline"
              >
                Düzeltme / Kaldırma Bildir
              </Link>
            </div>
          </div>
        </Card>
      </article>
        </div>

        {/* Sticky Desktop Right Rail: Most Read + Upcoming Events */}
        <aside
          aria-label="Keşfet"
          className="hidden xl:block sticky top-28"
        >
          <MostReadRail
            articles={mostReadNews}
            upcomingEvents={railEvents}
            eventsHeading={railEventsHeading}
            variant="sidebar"
          />
        </aside>
      </div>

      {/* Mobile / Tablet Horizontal Most Read Strip */}
      <div className="mt-12 xl:hidden">
        <MostReadRail articles={mostReadNews} variant="strip" />
      </div>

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
