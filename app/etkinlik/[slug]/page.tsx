import Link from "next/link";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { JsonLd } from "@/components/seo/json-ld";
import { AdBanner } from "@/components/ads/ad-banner";
import { getEventBySlug, getPublishedEventSlugs, isEventExpired } from "@/lib/data/events";
import { getArtistCardSettings } from "@/lib/data/site-settings";
import { hasArtistInfoCardContent } from "@/lib/events/artist-info-card";
import { ArtistInfoCard } from "@/components/events/artist-info-card";
import { buildBreadcrumbsJsonLd } from "@/components/seo/breadcrumbs-jsonld";
import { EventVenueMap } from "@/components/maps/event-venue-map";
import { CulturalCoverPlaceholder } from "@/components/ui/cultural-cover-placeholder";
import { MarkdownContent } from "@/components/markdown/markdown-content";
import { EditorialImageLightbox } from "@/components/reading/editorial-image-lightbox";
import {
  ContentShareSection,
  ContentShareToolbar,
} from "@/components/shared/content-share-controls";
import { renderMarkdown } from "@/lib/markdown";
import { polishMarkdown } from "@/lib/ai/editorial";
import { parseCoverImage } from "@/lib/media/cover-position";
import {
  buildPageMetadataTitle,
  formatSeoDescription,
  stripHtmlAndBoilerplate,
} from "@/lib/seo/metadata";
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  MapPin,
  Ticket,
  Clock,
} from "lucide-react";

export const revalidate = 86400;

export async function generateStaticParams() {
  const events = await getPublishedEventSlugs();
  return events.map((e) => ({ slug: e.slug }));
}

const TYPE_LABELS: Record<string, string> = {
  tiyatro: "Tiyatro",
  konser: "Konser",
  sergi: "Sergi",
  festival: "Festival",
  edebiyat: "İmza Günü & Söyleşi",
  duyuru: "Duyuru",
  diger: "Kültür",
};

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) return {};

  const seoTitle = buildPageMetadataTitle(event.metaTitle || event.title);
  const cleanSummary = stripHtmlAndBoilerplate(event.summary);
  const seoDescription = formatSeoDescription(
    event.metaDescription || cleanSummary,
    155
  );
  const cover = parseCoverImage(event.coverImage);
  const expired = isEventExpired(event);

  return {
    title: seoTitle,
    description: seoDescription,
    ...(expired ? { robots: { index: false, follow: true } } : {}),
    alternates: {
      canonical: `/etkinlik/${slug}`,
    },
    openGraph: {
      title: seoTitle,
      description: seoDescription,
      type: "article",
      images: cover.src ? [{ url: cover.src, width: 1200 }] : [],
    },
  };
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [event, artistCardSettings] = await Promise.all([
    getEventBySlug(slug),
    getArtistCardSettings(),
  ]);

  if (!event) notFound();

  const dateLabel = formatDate(event.startsAt);
  const ctaUrl = event.ticketUrl || event.sourceUrl;
  const cover = parseCoverImage(event.coverImage);
  const cleanSummary = stripHtmlAndBoilerplate(event.summary);
  const seoDescription = formatSeoDescription(
    event.metaDescription || cleanSummary,
    155
  );
  const showArtistCard = Boolean(
    artistCardSettings.showArtistInfoCards &&
      event.artistInfoCard?.enabled &&
      hasArtistInfoCardContent(event.artistInfoCard)
  );

  const eventJsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Event",
      name: event.title,
      description: seoDescription,
      image: cover.src || undefined,
      startDate: event.startsAt || undefined,
      endDate: event.endsAt || undefined,
      eventStatus: isEventExpired(event)
        ? "https://schema.org/EventCompleted"
        : "https://schema.org/EventScheduled",
      location: event.venueName
        ? {
            "@type": "Place",
            name: event.venueName,
            address: event.cityName || undefined,
          }
        : undefined,
      performer:
        showArtistCard && event.artistInfoCard
          ? {
              "@type": "PerformingGroup",
              name: event.artistInfoCard.entityName,
              sameAs: event.artistInfoCard.officialWebsite || undefined,
            }
          : undefined,
      url: ctaUrl || undefined,
    },
    buildBreadcrumbsJsonLd([
      { name: "Ana Sayfa", path: "/" },
      { name: "Etkinlikler", path: "/etkinlikler" },
      { name: event.title, path: `/etkinlik/${event.slug}` },
    ]),
  ];

  return (
    <div className="container mx-auto px-4 py-10">
      <EditorialImageLightbox />
      <div data-lightbox-scope className="site-reading-measure">
      <JsonLd data={eventJsonLd} />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/etkinlikler">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Tüm Etkinlikler
          </Link>
        </Button>

        <ContentShareToolbar
          id={event.id}
          title={event.title}
          slug={event.slug}
          path={`/etkinlik/${event.slug}`}
          type="event"
          coverImage={event.coverImage}
          cityName={event.cityName}
          venueName={event.venueName}
          startsAt={event.startsAt}
          categoryLabel={TYPE_LABELS[event.eventType] || "Etkinlik"}
          subtitleText={
            [event.cityName, event.venueName].filter(Boolean).join(" · ") ||
            TYPE_LABELS[event.eventType] ||
            "Etkinlik"
          }
          entityLabel="Etkinliği"
        />
      </div>

      {/* Cover Image or Cultural Logo Fallback Header */}
      <div className="mb-6 overflow-hidden rounded-2xl border">
        {cover.src ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={cover.src}
            alt={event.title}
            style={{ objectPosition: cover.objectPosition }}
            className="h-auto max-h-[440px] w-full object-cover"
            referrerPolicy="no-referrer"
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
        ) : (
          <CulturalCoverPlaceholder
            title={event.title}
            category={TYPE_LABELS[event.eventType] || "Kültür Etkinliği"}
            cityName={event.cityName || undefined}
            className="h-[240px] sm:h-[300px] w-full"
            iconSize="lg"
          />
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge>{TYPE_LABELS[event.eventType] || "Kültür"}</Badge>
        {isEventExpired(event) && (
          <Badge variant="outline" className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 font-semibold">
            <Clock className="mr-1 h-3 w-3" />
            Geçmiş Etkinlik
          </Badge>
        )}
        {event.cityName && (
          <Badge variant="outline">
            <MapPin className="mr-1 h-3 w-3" />
            {event.cityName}
          </Badge>
        )}
      </div>

      {isEventExpired(event) && (
        <div className="mb-6 rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 text-xs font-medium text-amber-800 dark:text-amber-300 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Clock className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Bu etkinlik tamamlanmıştır. Güncel kültür ve sanat programlarını
              keşfetmeye devam edebilirsiniz.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0 font-semibold">
            {event.citySlug && event.cityName && (
              <Link
                href={`/sehir/${event.citySlug}`}
                className="underline hover:text-primary"
              >
                {event.cityName} Güncel Ajandası
              </Link>
            )}
            <Link href="/etkinlikler" className="underline hover:text-primary">
              Tüm Etkinlikler
            </Link>
          </div>
        </div>
      )}

      <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
        {event.title}
      </h1>

      <div className="mt-4 flex flex-wrap gap-4 text-sm text-muted-foreground">
        {dateLabel && (
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-4 w-4" />
            {dateLabel}
          </span>
        )}
        {event.venueName && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4" />
            {event.venueName}
          </span>
        )}
        {event.author && (
          <span className="inline-flex items-center gap-1.5">
            <span>Editör:</span>
            <Link
              href={`/kose/yazar/${event.author.slug}`}
              className="font-semibold text-foreground hover:text-primary hover:underline"
            >
              {event.author.name}
            </Link>
          </span>
        )}
      </div>

      <p className="mt-6 text-lg leading-relaxed">{cleanSummary}</p>

      {event.description && (
        <div className="prose prose-neutral dark:prose-invert max-w-none mt-6">
          <MarkdownContent
            html={renderMarkdown(
              polishMarkdown(
                event.description,
                event.title,
                event.sourceName || undefined
              )
            )}
          />
        </div>
      )}

      {ctaUrl && (
        <div className="mt-8">
          <Button size="lg" asChild>
            <a href={ctaUrl} target="_blank" rel="noopener noreferrer">
              {event.ticketUrl ? (
                <>
                  <Ticket className="mr-2 h-4 w-4" />
                  Bilet / Detay
                </>
              ) : (
                <>
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Kaynağı Gör
                </>
              )}
            </a>
          </Button>
        </div>
      )}

      {showArtistCard && event.artistInfoCard && (
        <ArtistInfoCard card={event.artistInfoCard} />
      )}

      {/* Interactive Event Venue & Directions Map (Only shown if venue is a real searchable address) */}
      <EventVenueMap
        venueName={event.venueName}
        cityName={event.cityName}
        eventTitle={event.title}
      />

      <div className="mt-8">
        <ContentShareSection
          id={event.id}
          title={event.title}
          slug={event.slug}
          path={`/etkinlik/${event.slug}`}
          type="event"
          coverImage={event.coverImage}
          cityName={event.cityName}
          venueName={event.venueName}
          startsAt={event.startsAt}
          categoryLabel={TYPE_LABELS[event.eventType] || "Etkinlik"}
          subtitleText={
            [event.cityName, event.venueName].filter(Boolean).join(" · ") ||
            TYPE_LABELS[event.eventType] ||
            "Etkinlik"
          }
          entityLabel="Etkinliği"
        />
      </div>
      </div>

      {event.sourceName && (
        <p className="mt-6 text-xs text-muted-foreground">
          Kaynak: {event.sourceName}
        </p>
      )}

      <div className="mt-10">
        <AdBanner
          slot="event-detail-bottom"
          className="min-h-[90px] w-full"
          style={{ display: "block", minHeight: "90px", width: "100%" }}
        />
      </div>
    </div>
  );
}
