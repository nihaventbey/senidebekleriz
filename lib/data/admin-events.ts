import { supabaseAdmin } from "@/lib/supabase/admin";
import type { ContentExpiryInfo } from "@/lib/discovery/types";
import type { CulturalEventRow, EventStatus } from "@/lib/events/types";

export type AdminEventListItem = {
  id: string;
  title: string;
  slug: string;
  event_type: string;
  status: EventStatus;
  city_slug: string | null;
  source_name: string | null;
  cover_image: string | null;
  starts_at: string | null;
  ends_at?: string | null;
  is_featured: boolean;
  published_at: string | null;
  created_at: string;
  expiry_info?: ContentExpiryInfo | null;
};

function extractExpiryInfo(rawPayload: unknown): ContentExpiryInfo | null {
  if (!rawPayload || typeof rawPayload !== "object" || Array.isArray(rawPayload)) {
    return null;
  }
  const info = (rawPayload as Record<string, unknown>).expiry_info;
  if (!info || typeof info !== "object" || Array.isArray(info)) {
    return null;
  }
  const record = info as Record<string, unknown>;
  if (typeof record.expired_at !== "string") {
    return null;
  }
  const extractedDates = Array.isArray(record.extracted_dates)
    ? (record.extracted_dates as ContentExpiryInfo["extracted_dates"])
    : [];
  return {
    expired_at: record.expired_at,
    reason:
      record.reason === "text_date_past" ||
      record.reason === "event_date_past" ||
      record.reason === "stale_age"
        ? record.reason
        : "event_date_past",
    latest_date_iso:
      typeof record.latest_date_iso === "string" ? record.latest_date_iso : null,
    extracted_dates: extractedDates,
  };
}

export async function getAdminEvents(
  status?: EventStatus
): Promise<AdminEventListItem[]> {
  let query = supabaseAdmin
    .from("cultural_events")
    .select(
      "id, title, slug, event_type, status, city_slug, source_name, cover_image, starts_at, ends_at, is_featured, published_at, created_at, raw_payload"
    )
    .order("created_at", { ascending: false });

  if (status) {
    query = query.eq("status", status);
  }

  const { data, error } = await query;

  if (error) {
    console.error("getAdminEvents error:", error.message);
    return [];
  }

  return (data || []).map((row) => {
    const { raw_payload, ...rest } = row as AdminEventListItem & {
      raw_payload?: unknown;
    };
    return {
      ...rest,
      expiry_info: extractExpiryInfo(raw_payload),
    };
  });
}

export async function getAdminEventBySlug(
  slug: string
): Promise<CulturalEventRow | undefined> {
  const { data, error } = await supabaseAdmin
    .from("cultural_events")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  if (error || !data) return undefined;
  return data as CulturalEventRow;
}

export async function getAdminEventById(
  id: string
): Promise<CulturalEventRow | undefined> {
  const { data, error } = await supabaseAdmin
    .from("cultural_events")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return undefined;
  return data as CulturalEventRow;
}

export async function countPendingEvents(): Promise<number> {
  const { count, error } = await supabaseAdmin
    .from("cultural_events")
    .select("*", { count: "exact", head: true })
    .eq("status", "pending_review");

  if (error) return 0;
  return count || 0;
}
