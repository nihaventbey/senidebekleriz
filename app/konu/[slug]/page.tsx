import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BookOpen,
  Calendar,
  ChevronLeft,
  Hash,
  MapPin,
  Newspaper,
} from "lucide-react";
import { getIndexableTopicSlugs, getTopicHubBySlug } from "@/lib/data/topics";
import { NewsCard } from "@/components/news/news-card";
import { BreadcrumbsJsonLd } from "@/components/seo/breadcrumbs-jsonld";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getSiteUrl } from "@/lib/agents/site";
import { serializeJsonLd } from "@/lib/security/html";
import { EVENT_TYPE_LABELS } from "@/lib/taxonomy/event-types";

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

function formatEventDate(iso: string | null) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default async function TopicHubPage({ params }: Props) {
  const { slug } = await params;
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

  return (
    <div className="container mx-auto px-4 py-8 md:py-12 space-y-12">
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
          className="gap-1.5 text-xs text-muted-foreground hover:text-foreground -ml-2"
        >
          <Link href="/haberler">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Haberlere Dön
          </Link>
        </Button>

        <header className="space-y-3 border-b border-border/60 pb-6">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
            <Hash className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Konu Dosyası</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl lg:text-5xl">
            {hub.label}
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            <strong>{hub.label}</strong> başlığı altında yayınlanan kültür-sanat haberleri,
            yaklaşan etkinlikler ve ilgili gezi dosyaları.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
            {hub.news.length > 0 && (
              <Badge variant="secondary" className="gap-1">
                <Newspaper className="h-3 w-3" aria-hidden="true" />
                {hub.news.length} Haber
              </Badge>
            )}
            {hub.events.length > 0 && (
              <Badge variant="secondary" className="gap-1">
                <Calendar className="h-3 w-3" aria-hidden="true" />
                {hub.events.length} Yaklaşan Etkinlik
              </Badge>
            )}
            {hub.articles.length > 0 && (
              <Badge variant="secondary" className="gap-1">
                <BookOpen className="h-3 w-3" aria-hidden="true" />
                {hub.articles.length} Rehber
              </Badge>
            )}
          </div>
        </header>
      </div>

      {/* News Grid */}
      {hub.news.length > 0 && (
        <section className="space-y-5">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            {hub.label} Haberleri
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {hub.news.map((item) => (
              <NewsCard key={item.id} news={item} />
            ))}
          </div>
        </section>
      )}

      {/* Related Upcoming Events */}
      {hub.events.length > 0 && (
        <section className="space-y-5 border-t border-border/60 pt-10">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              İlgili Yaklaşan Etkinlikler
            </h2>
            <Button variant="ghost" size="sm" asChild className="text-xs font-semibold">
              <Link href="/etkinlikler">Tüm Takvim →</Link>
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {hub.events.map((ev) => (
              <Link key={ev.id} href={`/etkinlik/${ev.slug}`} className="group block">
                <Card className="h-full space-y-2 rounded-2xl border-border/70 p-4 transition-all hover:border-primary/40 hover:shadow-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="text-[10px] font-semibold">
                      {EVENT_TYPE_LABELS[ev.eventType] || "Etkinlik"}
                    </Badge>
                    {ev.cityName && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <MapPin className="h-3 w-3 text-primary" aria-hidden="true" />
                        {ev.cityName}
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold leading-snug text-foreground group-hover:text-primary line-clamp-2">
                    {ev.title}
                  </h3>
                  {ev.startsAt && (
                    <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                      {formatEventDate(ev.startsAt)}
                    </p>
                  )}
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Related Guides */}
      {hub.articles.length > 0 && (
        <section className="space-y-5 border-t border-border/60 pt-10">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              İlgili Gezi ve Kültür Dosyaları
            </h2>
            <Button variant="ghost" size="sm" asChild className="text-xs font-semibold">
              <Link href="/blog">Tüm Dosyalar →</Link>
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {hub.articles.map((art) => (
              <Link key={art.id} href={`/blog/${art.slug}`} className="group block">
                <Card className="h-full space-y-2 rounded-2xl border-border/70 p-5 transition-all hover:border-primary/40 hover:shadow-sm">
                  {art.cityName && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                      <MapPin className="h-3 w-3" aria-hidden="true" />
                      {art.cityName}
                    </span>
                  )}
                  <h3 className="text-base font-bold leading-snug text-foreground group-hover:text-primary">
                    {art.title}
                  </h3>
                  {art.summary && (
                    <p className="text-xs leading-relaxed text-muted-foreground line-clamp-2">
                      {art.summary}
                    </p>
                  )}
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
