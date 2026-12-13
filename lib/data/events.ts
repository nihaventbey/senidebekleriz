import { cache } from "react";
import { getCityName } from "@/lib/cities/lookup";
import {
  getAuthorSummaryById,
  type PublicAuthorSummary,
} from "@/lib/data/authors";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  normalizeArtistInfoCard,
  type ArtistInfoCard,
} from "@/lib/events/artist-info-card";
import type { CulturalEventRow, EventType } from "@/lib/events/types";

export type PublicEvent = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string | null;
  eventType: EventType;
  sourceName: string | null;
  sourceUrl: string | null;
  ticketUrl: string | null;
  citySlug: string | null;
  cityName: string | null;
  venueName: string | null;
  startsAt: string | null;
  endsAt: string | null;
  coverImage: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  isFeatured: boolean;
  isFree: boolean;
  authorId?: string | null;
  author?: PublicAuthorSummary | null;
  publishedAt: string | null;
  artistInfoCard?: ArtistInfoCard | null;
};

const EVENT_PUBLIC_FIELDS =
  "id, title, slug, summary, description, event_type, status, source_name, source_url, ticket_url, city_slug, venue_name, starts_at, ends_at, cover_image, meta_title, meta_description, is_featured, is_free, sort_order, published_at, expires_at, created_at, updated_at" as const;
const EVENT_DETAIL_FIELDS =
  "id, title, slug, summary, description, event_type, status, source_name, source_url, ticket_url, city_slug, venue_name, starts_at, ends_at, cover_image, meta_title, meta_description, is_featured, is_free, sort_order, published_at, expires_at, created_at, updated_at, raw_payload" as const;

const TURKEY_OFFSET_MS = 3 * 60 * 60 * 1000;

/** Returns UTC epoch ms for 00:00:00 in Turkey (UTC+3) for the given Date. */
function getTurkeyDayStartMs(refDate = new Date()): number {
  const trWall = new Date(refDate.getTime() + TURKEY_OFFSET_MS);
  return (
    Date.UTC(trWall.getUTCFullYear(), trWall.getUTCMonth(), trWall.getUTCDate()) -
    TURKEY_OFFSET_MS
  );
}

function mapEvent(row: CulturalEventRow): PublicEvent {
  const isFree =
    row.is_free === true ||
    row.raw_payload?.is_free === true ||
    row.raw_payload?.price_type === "free" ||
    /\b(ücretsiz|halka açık|katılım serbest|bilet gerekmez|ücretsizdir)\b/i.test(
      `${row.title} ${row.summary || ""} ${row.description || ""}`
    );

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    summary: row.summary || row.title,
    description: row.description,
    eventType: row.event_type,
    sourceName: row.source_name,
    sourceUrl: row.source_url,
    ticketUrl: row.ticket_url,
    citySlug: row.city_slug,
    cityName: getCityName(row.city_slug),
    venueName: row.venue_name,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    coverImage: row.cover_image,
    metaTitle: row.meta_title,
    metaDescription: row.meta_description,
    isFeatured: row.is_featured,
    isFree,
    authorId: row.author_id ?? null,
    publishedAt: row.published_at,
    artistInfoCard: normalizeArtistInfoCard(row.raw_payload?.artist_info_card),
  };
}

function isMissingEventAuthorIdColumnError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  const msg = err.message || "";
  return err.code === "42703" || msg.includes("author_id");
}

export function sortEventsByClosestUpcoming(events: PublicEvent[]): PublicEvent[] {
  const todayStartMs = getTurkeyDayStartMs();

  return [...events].sort((a, b) => {
    const timeA = a.startsAt ? new Date(a.startsAt).getTime() : null;
    const timeB = b.startsAt ? new Date(b.startsAt).getTime() : null;

    const isUpcomingA = timeA !== null && timeA >= todayStartMs;
    const isUpcomingB = timeB !== null && timeB >= todayStartMs;

    // 1. Both are upcoming: closest future date first (ascending)
    if (isUpcomingA && isUpcomingB) {
      return (timeA as number) - (timeB as number);
    }
    // 2. Upcoming event comes before past/null event
    if (isUpcomingA && !isUpcomingB) return -1;
    if (!isUpcomingA && isUpcomingB) return 1;

    // 3. If neither is upcoming: most recent past event first
    if (timeA !== null && timeB !== null) {
      return timeB - timeA;
    }
    if (timeA !== null) return -1;
    if (timeB !== null) return 1;

    return 0;
  });
}

export function isEventExpired(event: {
  startsAt: string | null;
  endsAt: string | null;
  eventType?: string | null;
}): boolean {
  const now = new Date();
  if (event.endsAt) {
    return new Date(event.endsAt).getTime() < now.getTime();
  }
  if (event.startsAt) {
    const start = new Date(event.startsAt);
    // Exhibitions (sergi / muze_sergi) are ongoing and remain open for at least 45 days after opening!
    const isExhibition =
      event.eventType === "sergi" ||
      event.eventType === "muze_sergi";
    if (isExhibition) {
      const exhibitionEnd = new Date(start);
      exhibitionEnd.setDate(exhibitionEnd.getDate() + 45);
      exhibitionEnd.setHours(23, 59, 59, 999);
      return exhibitionEnd.getTime() < now.getTime();
    }
    const endOfDay = new Date(start);
    endOfDay.setHours(23, 59, 59, 999);
    return endOfDay.getTime() < now.getTime();
  }
  return false;
}

function publishedFilter(includeRawPayload = false) {
  const now = new Date().toISOString();
  return supabaseAdmin
    .from("cultural_events")
    .select(includeRawPayload ? EVENT_DETAIL_FIELDS : EVENT_PUBLIC_FIELDS)
    .eq("status", "published")
    .or(`expires_at.is.null,expires_at.gt.${now}`);
}

export async function getFeaturedEvents(limit = 8): Promise<PublicEvent[]> {
  const { data, error } = await publishedFilter()
    .order("is_featured", { ascending: false })
    .order("sort_order", { ascending: true })
    .order("published_at", { ascending: false })
    .limit(limit * 3);

  if (error) {
    console.error("getFeaturedEvents error:", error.message);
    return [];
  }

  const rows = (data || []) as unknown as CulturalEventRow[];
  const mapped = rows.map(mapEvent);

  // Exclude expired events from featured home page
  const activeOnly = mapped.filter((e) => !isEventExpired(e));

  const featured = activeOnly.filter((r) => r.isFeatured);
  const rest = activeOnly.filter((r) => !r.isFeatured);

  const sortedFeatured = sortEventsByClosestUpcoming(featured);
  const sortedRest = sortEventsByClosestUpcoming(rest);

  return [...sortedFeatured, ...sortedRest].slice(0, limit);
}

export async function getPublishedEvents(options?: {
  citySlug?: string;
  citySlugs?: string[];
  eventType?: EventType;
  isFree?: boolean;
  includePast?: boolean;
  limit?: number;
}): Promise<PublicEvent[]> {
  let query = publishedFilter()
    .order("published_at", { ascending: false });

  if (options?.citySlugs && options.citySlugs.length > 0) {
    query = query.in("city_slug", options.citySlugs);
  } else if (options?.citySlug) {
    query = query.eq("city_slug", options.citySlug);
  }

  if (options?.eventType) {
    query = query.eq("event_type", options.eventType);
  }

  if (options?.isFree) {
    query = query.eq("is_free", true);
  }

  if (options?.limit) {
    query = query.limit(Math.max(options.limit * 4, 60));
  }

  const { data, error } = await query;

  if (error) {
    console.error("getPublishedEvents error:", error.message);
    return [];
  }

  const mapped = ((data || []) as unknown as CulturalEventRow[]).map(mapEvent);
  
  // Filter out past events unless explicitly requested
  let filtered = options?.includePast
    ? mapped
    : mapped.filter((e) => !isEventExpired(e));

  if (options?.isFree) {
    filtered = filtered.filter((e) => e.isFree);
  }

  const sorted = sortEventsByClosestUpcoming(filtered);
  return options?.limit ? sorted.slice(0, options.limit) : sorted;
}

export async function getPublishedEventSlugs(options?: { includePast?: boolean }): Promise<
  Array<{ slug: string; updatedAt: string }>
> {
  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin
    .from("cultural_events")
    .select("slug, updated_at, starts_at, ends_at, event_type")
    .eq("status", "published")
    .or(`expires_at.is.null,expires_at.gt.${now}`);

  if (error) {
    console.error("getPublishedEventSlugs error:", error.message);
    return [];
  }

  const rows = (data || []) as CulturalEventRow[];
  const valid = options?.includePast
    ? rows
    : rows.filter((r) => !isEventExpired({ startsAt: r.starts_at, endsAt: r.ends_at, eventType: r.event_type }));

  return valid.map((row) => ({
    slug: row.slug,
    updatedAt: row.updated_at,
  }));
}

export const getEventBySlug = cache(
  async (slug: string): Promise<PublicEvent | undefined> => {
    const now = new Date().toISOString();
    const { data, error } = await supabaseAdmin
      .from("cultural_events")
      .select("*")
      .eq("status", "published")
      .or(`expires_at.is.null,expires_at.gt.${now}`)
      .eq("slug", slug)
      .maybeSingle();

    if (error || !data) return undefined;
    const row = data as unknown as CulturalEventRow;
    const mapped = mapEvent(row);
    if (row.author_id) {
      mapped.author = await getAuthorSummaryById(row.author_id);
    }
    return mapped;
  }
);

export async function getPublishedEventsByAuthor(
  authorId: string,
  limit = 18
): Promise<PublicEvent[]> {
  if (!authorId) return [];
  const { data, error } = await publishedFilter()
    .eq("author_id", authorId)
    .order("starts_at", { ascending: false, nullsFirst: false })
    .order("published_at", { ascending: false })
    .limit(limit);

  if (error) {
    if (!isMissingEventAuthorIdColumnError(error)) {
      console.error("getPublishedEventsByAuthor error:", error.message);
    }
    return [];
  }

  return sortEventsByClosestUpcoming(
    ((data || []) as unknown as CulturalEventRow[]).map(mapEvent)
  ).slice(0, limit);
}
