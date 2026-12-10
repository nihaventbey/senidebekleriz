import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedEvents } from "@/lib/data/events";
import type { EventType } from "@/lib/events/types";
import { getAllCities } from "@/lib/data/cities";
import { EventsExplorer } from "@/components/events/events-explorer";
import { BreadcrumbsJsonLd } from "@/components/seo/breadcrumbs-jsonld";
import { EventsJsonLd } from "@/components/seo/events-jsonld";
import { getCityName, isValidCitySlug } from "@/lib/cities/lookup";
import { getSiteUrl } from "@/lib/agents/site";
import { turkeyCities } from "@/data/turkey-cities";

// 1 hour ISR caching with on-demand revalidation on publish
export const revalidate = 3600;

export const EVENT_CATEGORY_META: Record<
  string,
  {
    title: string;
    description: string;
    typeSlug: string;
    heading: string;
    badge: string;
  }
> = {
  sergi: {
    title: "Güncel Sergi ve Müze Etkinlikleri Takvimi",
    description:
      "Türkiye genelindeki güncel resim, heykel, çağdaş sanat sergileri, müze açılışları ve galeri etkinlikleri takvimi.",
    typeSlug: "sergi",
    heading: "Sergiler & Müze Etkinlikleri",
    badge: "🎨 Sergi & Galeri",
  },
  sergiler: {
    title: "Güncel Sergi ve Müze Etkinlikleri Takvimi",
    description:
      "Türkiye genelindeki güncel resim, heykel, çağdaş sanat sergileri, müze açılışları ve galeri etkinlikleri takvimi.",
    typeSlug: "sergi",
    heading: "Sergiler & Müze Etkinlikleri",
    badge: "🎨 Sergi & Galeri",
  },
  tiyatro: {
    title: "Tiyatro Oyunları & Sahne Sanatları Takvimi",
    description:
      "Devlet Tiyatroları, Şehir Tiyatroları ve özel sahnelerin güncel tiyatro oyunları, prömiyerleri ve bilet bilgileri.",
    typeSlug: "tiyatro",
    heading: "Tiyatro & Sahne Sanatları",
    badge: "🎭 Tiyatro",
  },
  tiyatrolar: {
    title: "Tiyatro Oyunları & Sahne Sanatları Takvimi",
    description:
      "Devlet Tiyatroları, Şehir Tiyatroları ve özel sahnelerin güncel tiyatro oyunları, prömiyerleri ve bilet bilgileri.",
    typeSlug: "tiyatro",
    heading: "Tiyatro & Sahne Sanatları",
    badge: "🎭 Tiyatro",
  },
  konser: {
    title: "Konser ve Canlı Müzik Etkinlikleri Takvimi",
    description:
      "Türkiye genelinde klasik müzik, caz, senfoni ve canlı performans konser takvimi ve biletleri.",
    typeSlug: "konser",
    heading: "Konserler & Canlı Müzik",
    badge: "🎵 Konser",
  },
  konserler: {
    title: "Konser ve Canlı Müzik Etkinlikleri Takvimi",
    description:
      "Türkiye genelinde klasik müzik, caz, senfoni ve canlı performans konser takvimi ve biletleri.",
    typeSlug: "konser",
    heading: "Konserler & Canlı Müzik",
    badge: "🎵 Konser",
  },
  festival: {
    title: "Kültür Yolu & Şehir Festivalleri Takvimi",
    description:
      "Türkiye Kültür Yolu Festivalleri, film festivalleri ve kültür-sanat şenlikleri programı.",
    typeSlug: "festival",
    heading: "Festivaller & Şenlikler",
    badge: "🎪 Festival",
  },
  festivaller: {
    title: "Kültür Yolu & Şehir Festivalleri Takvimi",
    description:
      "Türkiye Kültür Yolu Festivalleri, film festivalleri ve kültür-sanat şenlikleri programı.",
    typeSlug: "festival",
    heading: "Festivaller & Şenlikler",
    badge: "🎪 Festival",
  },
  edebiyat: {
    title: "Yazar İmza Günleri, Söyleşiler & Kitap Fuarları",
    description:
      "Türkiye genelindeki yazar imza günleri, kitap lansmanları, edebiyat söyleşileri ve kitap fuarları takvimi.",
    typeSlug: "edebiyat",
    heading: "İmza Günleri & Edebiyat Buluşmaları",
    badge: "📚 İmza & Söyleşi",
  },
  "imza-gunleri": {
    title: "Yazar İmza Günleri Takvimi",
    description:
      "Türkiye genelindeki güncel yazar imza günleri, kitap fuarı buluşmaları ve okur etkinlikleri.",
    typeSlug: "edebiyat",
    heading: "Yazar İmza Günleri",
    badge: "📚 İmza Günü",
  },
  "imza-gunu": {
    title: "Yazar İmza Günleri Takvimi",
    description:
      "Türkiye genelindeki güncel yazar imza günleri, kitap fuarı buluşmaları ve okur etkinlikleri.",
    typeSlug: "edebiyat",
    heading: "Yazar İmza Günleri",
    badge: "📚 İmza Günü",
  },
  soylesi: {
    title: "Edebiyat Söyleşileri & Kitap Lansmanları",
    description:
      "Yazar söyleşileri, imza etkinlikleri, okuma günleri ve yeni kitap tanıtım buluşmaları.",
    typeSlug: "edebiyat",
    heading: "Edebiyat Söyleşileri & Lansmanlar",
    badge: "📚 Söyleşi",
  },
  "kitap-fuari": {
    title: "Kitap Fuarları & İmza Günleri Takvimi",
    description:
      "Türkiye'deki kitap fuarları, yayınevi stant programları ve yazar imza saatleri.",
    typeSlug: "edebiyat",
    heading: "Kitap Fuarları & İmza Takvimi",
    badge: "📚 Kitap Fuarı",
  },
};

type Props = {
  params: Promise<{ kategori: string }>;
};

const CANONICAL_EVENT_CATEGORY_SLUGS = ["sergi", "tiyatro", "konser", "festival", "edebiyat"] as const;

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
    return {
      title: meta.title,
      description: meta.description,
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

        <EventsExplorer
          initialEvents={events}
          cities={cities}
          initialCity={effectiveCity}
          initialType={effectiveType}
        />
      </div>
    </div>
  );
}
