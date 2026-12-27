import { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  ChevronLeft,
  Clock,
  Hash,
  MapPin,
  Newspaper,
} from "lucide-react";
import { getIndexableTopicSlugs, getTopicHubBySlug } from "@/lib/data/topics";
import {
  NewsCard,
  NEWS_CATEGORY_COLORS,
  NEWS_CATEGORY_LABELS,
} from "@/components/news/news-card";
import { BreadcrumbsJsonLd } from "@/components/seo/breadcrumbs-jsonld";
import { CulturalCoverPlaceholder } from "@/components/ui/cultural-cover-placeholder";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getSiteUrl } from "@/lib/agents/site";
import { parseCoverImage } from "@/lib/media/cover-position";
import { serializeJsonLd } from "@/lib/security/html";
import { EVENT_TYPE_LABELS } from "@/lib/taxonomy/event-types";
import {
  getTopicHref,
  resolveCitySlugFromTopic,
} from "@/lib/taxonomy/tags";

export const revalidate = 7200;

export async function generateStaticParams() {
  const topics = await getIndexableTopicSlugs();
  return topics.map((t) => ({ slug: t.slug }));
}

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const matchedCity = resolveCitySlugFromTopic(slug);
  if (matchedCity) {
    return {
      alternates: { canonical: `/sehir/${matchedCity}` },
      robots: { index: false, follow: true },
    };
  }

  const hub = await getTopicHubBySlug(slug);

  if (!hub) {
    return {
      title: "Konu Bulunamadı",
      robots: { index: false, follow: true },
    };
  }

  const title = `${hub.label} Haberleri, Etkinlikleri ve Dosyaları`;
  const description = `${hub.label} ile ilgili güncel kültür-sanat haberleri (${hub.news.length}), yaklaşan etkinlikler (${hub.events.length}) ve gezi rehberleri (${hub.articles.length}).`;

  return {
    title,
    description,
    alternates: {
      canonical: `/konu/${hub.slug}`,
    },
    robots: {
      index: hub.isIndexable,
      follow: true,
    },
    openGraph: {
      title: `${title} | Seni de Bekleriz`,
      description,
      type: "website",
      url: `${getSiteUrl()}/konu/${hub.slug}`,
    },
  };
}

function formatDate(iso: string | null) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function estimateReadingTime(content?: string): number {
  if (!content) return 2;
  const words = content.trim().split(/\s+/).length;
  return Math.max(1, Math.ceil(words / 200));
}

export default async function TopicHubPage({ params }: Props) {
  const { slug } = await params;
  const matchedCity = resolveCitySlugFromTopic(slug);
  if (matchedCity) {
    permanentRedirect(`/sehir/${matchedCity}`);
  }

  const hub = await getTopicHubBySlug(slug);

  if (!hub) {
    notFound();
  }

  const baseUrl = getSiteUrl();
  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${hub.label} | Seni de Bekleriz`,
    url: `${baseUrl}/konu/${hub.slug}`,
    inLanguage: "tr-TR",
    mainEntity: {
      "@type": "ItemList",
      itemListElement: hub.news.slice(0, 20).map((item, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: `${baseUrl}/haber/${item.slug}`,
        name: item.title,
      })),
    },
  };

  const heroCover = parseCoverImage(hub.news[0]?.coverImage ?? null);
  const showLeadSplit = hub.news.length >= 2;
  const leadArticle = showLeadSplit ? hub.news[0] : null;
  const leadCover = leadArticle ? parseCoverImage(leadArticle.coverImage) : null;
  const gridNews = showLeadSplit ? hub.news.slice(1) : hub.news;
  const sectionCount =
    (hub.news.length > 0 ? 1 : 0) +
    (hub.events.length > 0 ? 1 : 0) +
    (hub.articles.length > 0 ? 1 : 0);

  return (
    <div className="container mx-auto space-y-12 px-4 py-8 md:py-12">
      <BreadcrumbsJsonLd
        items={[
          { name: "Ana Sayfa", path: "/" },
          { name: "Haberler", path: "/haberler" },
          { name: hub.label, path: `/konu/${hub.slug}` },
        ]}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(collectionSchema) }}
      />

      <div className="space-y-4">
        <Button
          variant="ghost"
          size="sm"
          asChild
          className="-ml-2 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <Link href="/haberler">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Haberlere Dön
          </Link>
        </Button>

        {/* Editorial Topic Hero */}
        <header className="relative overflow-hidden rounded-3xl border border-border/75 bg-gradient-to-br from-primary/[0.08] via-card to-muted/45 p-6 shadow-sm sm:p-8 lg:p-10">
          {heroCover.src && (
            <div className="pointer-events-none absolute inset-0 opacity-[0.12] dark:opacity-[0.16]">
              <img
                src={heroCover.src}
                alt=""
                className="h-full w-full scale-105 object-cover blur-2xl"
                aria-hidden="true"
              />
            </div>
          )}

          <div className="relative z-10 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/14 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-primary">
                <Hash className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Konu Dosyası</span>
              </span>
              {hub.news.length > 0 && (
                <Badge variant="secondary" className="gap-1 bg-background/80 backdrop-blur-xs">
                  <Newspaper className="h-3 w-3 text-primary" aria-hidden="true" />
                  {hub.news.length} Haber
                </Badge>
              )}
              {hub.events.length > 0 && (
                <Badge variant="secondary" className="gap-1 bg-background/80 backdrop-blur-xs">
                  <Calendar className="h-3 w-3 text-primary" aria-hidden="true" />
                  {hub.events.length} Etkinlik
                </Badge>
              )}
              {hub.articles.length > 0 && (
                <Badge variant="secondary" className="gap-1 bg-background/80 backdrop-blur-xs">
                  <BookOpen className="h-3 w-3 text-primary" aria-hidden="true" />
                  {hub.articles.length} Rehber
                </Badge>
              )}
            </div>

            <h1 className="font-serif text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              {hub.label}
            </h1>

            <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              <strong>{hub.label}</strong> başlığı altında yayınlanan kültür-sanat haberleri,
              yaklaşan etkinlikler ve ilgili gezi dosyalarını bu sayfada bir arada takip edebilirsiniz.
            </p>

            {/* Quick Section Anchors */}
            {sectionCount >= 2 && (
              <nav
                aria-label="Konu bölümleri"
                className="flex flex-wrap items-center gap-2 pt-1"
              >
                {hub.news.length > 0 && (
                  <a
                    href="#haberler"
                    className="rounded-full border border-border/80 bg-background/90 px-3 py-1 text-xs font-semibold text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                  >
                    Haberler ({hub.news.length})
                  </a>
                )}
                {hub.events.length > 0 && (
                  <a
                    href="#etkinlikler"
                    className="rounded-full border border-border/80 bg-background/90 px-3 py-1 text-xs font-semibold text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                  >
                    Yaklaşan Etkinlikler ({hub.events.length})
                  </a>
                )}
                {hub.articles.length > 0 && (
                  <a
                    href="#rehberler"
                    className="rounded-full border border-border/80 bg-background/90 px-3 py-1 text-xs font-semibold text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                  >
                    Gezi Dosyaları ({hub.articles.length})
                  </a>
                )}
              </nav>
            )}

            {/* Co-occurring Related Topics */}
            {hub.relatedTopics.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-4">
                <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  İlgili Konular:
                </span>
                {hub.relatedTopics.map((topic) => (
                  <Link
                    key={topic.slug}
                    href={getTopicHref(topic.slug)}
                    className="inline-flex items-center gap-1 rounded-full border border-border/75 bg-background/80 px-2.5 py-0.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-primary/8 hover:text-primary"
                  >
                    <span>#{topic.label}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </header>
      </div>

      {/* News Section with Lead Split Card */}
      {hub.news.length > 0 && (
        <section id="haberler" className="scroll-mt-24 space-y-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              {hub.label} Haberleri
            </h2>
          </div>

          {leadArticle && leadCover && (
            <article className="group overflow-hidden rounded-3xl border border-border/70 bg-card shadow-sm transition-all hover:border-primary/40 hover:shadow-md lg:grid lg:grid-cols-12">
              <Link
                href={`/haber/${leadArticle.slug}`}
                className="relative block aspect-[16/10] w-full overflow-hidden bg-muted lg:col-span-7 lg:aspect-auto lg:min-h-[320px]"
                aria-label={leadArticle.title}
              >
                {leadCover.src ? (
                  <img
                    src={leadCover.src}
                    alt={leadArticle.title}
                    style={{ objectPosition: leadCover.objectPosition }}
                    fetchPriority="high"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <CulturalCoverPlaceholder
                    title={leadArticle.title}
                    category={NEWS_CATEGORY_LABELS[leadArticle.category] || "Kültür"}
                    cityName={leadArticle.cityName || undefined}
                    iconSize="lg"
                  />
                )}
              </Link>

              <div className="flex flex-col justify-between space-y-4 p-5 sm:p-7 lg:col-span-5 lg:p-8">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      className={`border-0 text-[11px] font-semibold ${
                        NEWS_CATEGORY_COLORS[leadArticle.category] || "bg-primary text-white"
                      }`}
                    >
                      {NEWS_CATEGORY_LABELS[leadArticle.category] || "Kültür"}
                    </Badge>
                    {leadArticle.cityName && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                        <MapPin className="h-3 w-3 text-primary" aria-hidden="true" />
                        {leadArticle.cityName}
                      </span>
                    )}
                  </div>

                  <h3 className="text-xl font-extrabold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary sm:text-2xl">
                    <Link href={`/haber/${leadArticle.slug}`} className="hover:underline">
                      {leadArticle.title}
                    </Link>
                  </h3>

                  <p className="text-sm leading-relaxed text-muted-foreground line-clamp-3">
                    {leadArticle.summary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3.5 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-2">
                    <span>{formatDate(leadArticle.publishedAt)}</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {estimateReadingTime(leadArticle.content)} dk
                    </span>
                  </span>
                  <Link
                    href={`/haber/${leadArticle.slug}`}
                    className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                  >
                    <span>Haberi Oku</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          )}

          {gridNews.length > 0 && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {gridNews.map((item) => (
                <NewsCard key={item.id} news={item} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Related Upcoming Events */}
      {hub.events.length > 0 && (
        <section id="etkinlikler" className="scroll-mt-24 space-y-5 border-t border-border/60 pt-10">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              İlgili Yaklaşan Etkinlikler
            </h2>
            <Button variant="ghost" size="sm" asChild className="text-xs font-semibold">
              <Link href="/etkinlikler">Tüm Takvim →</Link>
            </Button>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {hub.events.map((ev) => {
              const evCover = parseCoverImage(ev.coverImage);
              const evLabel = EVENT_TYPE_LABELS[ev.eventType] || "Etkinlik";
              return (
                <Link key={ev.id} href={`/etkinlik/${ev.slug}`} className="group block">
                  <Card className="h-full overflow-hidden rounded-2xl border-border/70 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
                      {evCover.src ? (
                        <img
                          src={evCover.src}
                          alt={ev.title}
                          style={{ objectPosition: evCover.objectPosition }}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <CulturalCoverPlaceholder
                          title={ev.title}
                          category={evLabel}
                          cityName={ev.cityName || undefined}
                          iconSize="sm"
                        />
                      )}
                    </div>
                    <div className="space-y-2 p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-[10px] font-semibold">
                          {evLabel}
                        </Badge>
                        {ev.cityName && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                            <MapPin className="h-3 w-3 text-primary" aria-hidden="true" />
                            {ev.cityName}
                          </span>
                        )}
                      </div>
                      <h3 className="line-clamp-2 text-sm font-bold leading-snug text-foreground group-hover:text-primary">
                        {ev.title}
                      </h3>
                      {ev.startsAt && (
                        <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Calendar className="h-3 w-3" aria-hidden="true" />
                          {formatDate(ev.startsAt)}
                        </p>
                      )}
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Related Guides */}
      {hub.articles.length > 0 && (
        <section id="rehberler" className="scroll-mt-24 space-y-5 border-t border-border/60 pt-10">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              İlgili Gezi ve Kültür Dosyaları
            </h2>
            <Button variant="ghost" size="sm" asChild className="text-xs font-semibold">
              <Link href="/blog">Tüm Dosyalar →</Link>
            </Button>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {hub.articles.map((art) => {
              const artCover = parseCoverImage(art.coverImage);
              return (
                <Link key={art.id} href={`/blog/${art.slug}`} className="group block">
                  <Card className="h-full overflow-hidden rounded-2xl border-border/70 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md sm:grid sm:grid-cols-12">
                    <div className="relative aspect-[16/10] overflow-hidden bg-muted sm:col-span-5 sm:aspect-auto sm:min-h-[150px]">
                      {artCover.src ? (
                        <img
                          src={artCover.src}
                          alt={art.title}
                          style={{ objectPosition: artCover.objectPosition }}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <CulturalCoverPlaceholder
                          title={art.title}
                          category="Gezi & Rehber"
                          cityName={art.cityName || undefined}
                          iconSize="sm"
                        />
                      )}
                    </div>
                    <div className="flex flex-col justify-center space-y-2 p-4 sm:col-span-7 sm:p-5">
                      {art.cityName && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                          <MapPin className="h-3 w-3" aria-hidden="true" />
                          {art.cityName}
                        </span>
                      )}
                      <h3 className="text-sm font-bold leading-snug text-foreground group-hover:text-primary sm:text-base">
                        {art.title}
                      </h3>
                      {art.summary && (
                        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {art.summary}
                        </p>
                      )}
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
