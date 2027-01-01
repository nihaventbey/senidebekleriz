import { Suspense } from "react";
import { Metadata } from "next";
import Link from "next/link";
import { Hash } from "lucide-react";
import { getPublishedNews, getFeaturedNews } from "@/lib/data/news";
import { getPopularNewsTags } from "@/lib/data/topics";
import { getTopicHref } from "@/lib/taxonomy/tags";
import { getAllCities } from "@/lib/data/cities";
import { NewsExplorer } from "@/components/news/news-explorer";
import { ContinueReadingBanner } from "@/components/reading/continue-reading-banner";
import { PersonalizedReadingRail } from "@/components/reading/personalized-reading-rail";
import { BreadcrumbsJsonLd } from "@/components/seo/breadcrumbs-jsonld";
import { NewsListJsonLd } from "@/components/seo/news-jsonld";
import { getSiteUrl } from "@/lib/agents/site";

export const metadata: Metadata = {
  title: "Kültür & Sanat Haberleri",
  description:
    "Türkiye genelinde arkeolojik kazılar, tarihi restorasyonlar, müze açılışları, festival gelişmeleri ve güncel kültür-sanat haberleri.",
  alternates: {
    canonical: "/haberler",
  },
  openGraph: {
    title: "Kültür & Sanat Haberleri | Seni de Bekleriz",
    description:
      "Türkiye genelinde arkeoloji, tarih, restorasyon, müze ve kültür-sanat haberleri.",
    type: "website",
    url: `${getSiteUrl()}/haberler`,
  },
};

// 6 hours Edge CDN caching (revalidated on-demand on news publish)
export const revalidate = 21600;

export default async function NewsPage() {
  const [allNews, featuredNews, cities, popularTags] = await Promise.all([
    getPublishedNews({ limit: 60 }),
    getFeaturedNews(4),
    getAllCities(),
    getPopularNewsTags(14),
  ]);

  const activeTopics = popularTags.filter((t) => t.count >= 2).slice(0, 10);

  return (
    <div className="container mx-auto px-4 py-8 md:py-12">
      <BreadcrumbsJsonLd
        items={[
          { name: "Ana Sayfa", path: "/" },
          { name: "Haberler", path: "/haberler" },
        ]}
      />
      <NewsListJsonLd articles={allNews} />

      <div className="mb-8 space-y-2">
        <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl lg:text-5xl">
          Kültür & Sanat Haberleri
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Türkiye&apos;nin dört bir yanından arkeolojik keşifler, tarihi miras restorasyonları, müze ve sergi açılışları ile festival gündemini takip edin.
        </p>

        {activeTopics.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2">
            <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <Hash className="h-3 w-3 text-primary" aria-hidden="true" />
              Gündemdeki Konular
            </span>
            {activeTopics.map((topic) => (
              <Link
                key={topic.slug}
                href={getTopicHref(topic.slug)}
                className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-muted/40 px-2.5 py-0.5 text-xs font-medium text-foreground transition-colors hover:border-primary/45 hover:bg-primary/8 hover:text-primary"
              >
                <span>#{topic.label}</span>
                <span className="text-[10px] text-muted-foreground">{topic.count}</span>
              </Link>
            ))}
          </div>
        )}
      </div>

      <ContinueReadingBanner className="px-0 pt-0 pb-6" />
      <PersonalizedReadingRail newsPool={allNews} className="px-0 pt-0 pb-6" />

      <Suspense fallback={<div className="py-8 text-muted-foreground animate-pulse">Haberler yükleniyor...</div>}>
        <NewsExplorer
          initialNews={allNews}
          featuredNews={featuredNews}
          cities={cities}
        />
      </Suspense>
    </div>
  );
}
