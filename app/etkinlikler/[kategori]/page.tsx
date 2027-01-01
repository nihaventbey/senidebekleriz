import { Suspense } from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedEvents } from "@/lib/data/events";
import type { EventType } from "@/lib/events/types";
import {
  CANONICAL_EVENT_HUB_SLUGS,
  EVENT_TYPES,
} from "@/lib/taxonomy/event-types";
import { getAllCities } from "@/lib/data/cities";
import { EventsExplorer } from "@/components/events/events-explorer";
import { BreadcrumbsJsonLd } from "@/components/seo/breadcrumbs-jsonld";
import { EventsJsonLd } from "@/components/seo/events-jsonld";
import { getCityName, isValidCitySlug } from "@/lib/cities/lookup";
import { getSiteUrl } from "@/lib/agents/site";
import { turkeyCities } from "@/data/turkey-cities";

// 6 hours ISR caching with on-demand revalidation on publish
export const revalidate = 21600;

export const EVENT_CATEGORY_META: Record<
  string,
  {
    title: string;
    description: string;
    typeSlug: string;
    heading: string;
    badge: string;
  }
> = Object.fromEntries(
  EVENT_TYPES.flatMap((t) =>
    t.aliases.map((alias) => [
      alias,
      {
        title: t.seoTitle,
        description: t.seoDescription,
        typeSlug: t.value,
        heading: t.heading,
        badge: `${t.emoji} ${t.shortLabel}`,
      },
    ])
  )
);

type Props = {
  params: Promise<{ kategori: string }>;
};

const CANONICAL_EVENT_CATEGORY_SLUGS = CANONICAL_EVENT_HUB_SLUGS;

export async function generateStaticParams() {
  const categorySlugs = CANONICAL_EVENT_CATEGORY_SLUGS.map((kategori) => ({
    kategori,
  }));
  const citySlugs = turkeyCities.map((c) => ({
    kategori: c.slug,
  }));
  return [...categorySlugs, ...citySlugs];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kategori } = await params;
  const lower = kategori.toLowerCase();
  const siteUrl = getSiteUrl();

  // 1. Check if category
  if (EVENT_CATEGORY_META[lower]) {
    const meta = EVENT_CATEGORY_META[lower];
    const canonicalPath = `/etkinlikler/${meta.typeSlug}`;
    const categoryEvents = await getPublishedEvents({
      eventType: meta.typeSlug as EventType,
      limit: 1,
    });
    const hasEvents = categoryEvents.length > 0;
    return {
      title: meta.title,
      description: meta.description,
      ...(hasEvents ? {} : { robots: { index: false, follow: true } }),
      alternates: {
        canonical: canonicalPath,
      },
      openGraph: {
        title: `${meta.title} | Seni de Bekleriz`,
        description: meta.description,
        type: "website",
        url: `${siteUrl}${canonicalPath}`,
      },
    };
  }

  // 2. Check if city
  if (isValidCitySlug(lower)) {
    const cityName = getCityName(lower) || lower;
    const cityEvents = await getPublishedEvents({ citySlug: lower, limit: 1 });
    const hasEvents = cityEvents.length > 0;
    const title = `${cityName} Etkinlikleri & Kültür Ajandası`;
    const description = `${cityName} ilindeki güncel tiyatro, sergi, konser, festival ve kültür-sanat etkinlikleri takvimi.`;
    const canonicalPath = `/etkinlikler/${lower}`;
    return {
      title,
      description,
      ...(hasEvents ? {} : { robots: { index: false, follow: true } }),
      alternates: {
        canonical: canonicalPath,
      },
      openGraph: {
        title: `${title} | Seni de Bekleriz`,
        description,
        type: "website",
        url: `${siteUrl}${canonicalPath}`,
      },
    };
  }

  return {
    title: "Kültür & Sanat Etkinlikleri Takvimi",
  };
}

export default async function EventCategoryOrCityPage({
  params,
}: Props) {
  const { kategori } = await params;
  const lower = kategori.toLowerCase();

  const categoryMeta = EVENT_CATEGORY_META[lower];
  const isCity = isValidCitySlug(lower);
  const cityName = isCity ? getCityName(lower) : null;

  if (!categoryMeta && !isCity) {
    notFound();
  }

  const effectiveType = categoryMeta ? categoryMeta.typeSlug : "all";
  const effectiveCity = isCity ? lower : "all";

  const [events, cities] = await Promise.all([
    getPublishedEvents({
      limit: 120,
      eventType: effectiveType !== "all" ? (effectiveType as EventType) : undefined,
      citySlug: effectiveCity !== "all" ? effectiveCity : undefined,
    }),
    getAllCities(),
  ]);

  const pageTitle = categoryMeta
    ? categoryMeta.heading
    : `${cityName} Etkinlik Ajandası`;
  const pageDescription = categoryMeta
    ? categoryMeta.description
    : `${cityName} genelinde sahnelenen tiyatro oyunları, güncel sergiler, konserler ve festivaller.`;

  return (
    <div className="space-y-8 pb-16">
      <BreadcrumbsJsonLd
        items={[
          { name: "Ana Sayfa", path: "/" },
          { name: "Etkinlikler", path: "/etkinlikler" },
          { name: pageTitle, path: `/etkinlikler/${lower}` },
        ]}
      />
      <EventsJsonLd events={events} />

      <div className="container mx-auto px-4 pt-8">
        <div className="space-y-2 mb-8">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
            {categoryMeta ? categoryMeta.badge : `📍 ${cityName}`}
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            {pageTitle}
          </h1>
          <p className="max-w-2xl text-sm sm:text-base text-muted-foreground leading-relaxed">
            {pageDescription}
          </p>
        </div>

        <Suspense fallback={null}>
          <EventsExplorer
            initialEvents={events}
            cities={cities}
            initialCity={effectiveCity}
            initialType={effectiveType}
          />
        </Suspense>
      </div>
    </div>
  );
}
