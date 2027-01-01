import "server-only";

import { revalidatePath } from "next/cache";
import {
  evaluateDiscoveryExpiration,
  evaluateNewsTextExpiration,
  extractTurkishDatesFromText,
} from "@/lib/dates/extract-turkish-dates";
import { isEventExpired } from "@/lib/events/date-utils";
import type { ContentExpiryInfo } from "@/lib/discovery/types";
import { supabaseAdmin } from "@/lib/supabase/admin";

const MAX_DISCOVERY_SCAN = 1000;
const BATCH_SIZE = 250;

export type ExpireContentResult = {
  ranAt: string;
  discoveriesScanned: number;
  discoveriesExpired: number;
  discoveryConstraintMissing: boolean;
  eventsScanned: number;
  eventsExpired: number;
  newsScanned: number;
  newsExpired: number;
  newsColumnsMissing: boolean;
  revalidatedPaths: string[];
  errors: string[];
};

type DiscoveryCandidateRow = {
  id: string;
  title: string;
  snippet: string | null;
  content_type: string | null;
  published_at_source: string | null;
  discovered_at: string | null;
  raw_payload: Record<string, unknown> | null;
};

type EventCandidateRow = {
  id: string;
  title: string;
  summary: string | null;
  description: string | null;
  event_type: string | null;
  starts_at: string | null;
  ends_at: string | null;
  published_at: string | null;
  created_at: string | null;
  raw_payload: Record<string, unknown> | null;
};

type NewsCandidateRow = {
  id: string;
  title: string;
  summary: string | null;
  content: string | null;
  published_at: string | null;
  created_at: string | null;
};

function isMissingColumnError(
  err: { code?: string; message?: string } | null | undefined,
  columnHints: string[]
): boolean {
  if (!err) return false;
  if (err.code === "42703") return true;
  const msg = (err.message || "").toLowerCase();
  return (
    msg.includes("schema cache") &&
    columnHints.some((hint) => msg.includes(hint.toLowerCase()))
  );
}

function isCheckConstraintError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (err.code === "23514") return true;
  return (err.message || "").includes("discovered_content_status_check");
}

function safeRevalidate(path: string, recorded: string[]) {
  try {
    revalidatePath(path);
    recorded.push(path);
  } catch (err) {
    console.warn(`runExpireContent revalidatePath(${path}) skipped:`, err);
  }
}

/**
 * Zero-token expiration pass over:
 * 1) `discovered_content` (pending_review & unlocked)
 * 2) `cultural_events` (published & pending_review)
 * 3) `cultural_news` (published & time_expired_at IS NULL — keeps is_published = true for SEO)
 *
 * Vercel ISR protection: only calls `revalidatePath` when rows actually change.
 */
export async function runExpireContent(options?: {
  now?: Date;
}): Promise<ExpireContentResult> {
  const nowDate = options?.now ? new Date(options.now) : new Date();
  const nowIso = nowDate.toISOString();

  const result: ExpireContentResult = {
    ranAt: nowIso,
    discoveriesScanned: 0,
    discoveriesExpired: 0,
    discoveryConstraintMissing: false,
    eventsScanned: 0,
    eventsExpired: 0,
    newsScanned: 0,
    newsExpired: 0,
    newsColumnsMissing: false,
    revalidatedPaths: [],
    errors: [],
  };

  // 1) Pending discovered_content rows (up to 1000, read in batches before updating)
  try {
    const discoveryRows: DiscoveryCandidateRow[] = [];
    for (let offset = 0; offset < MAX_DISCOVERY_SCAN; offset += BATCH_SIZE) {
      const end = Math.min(offset + BATCH_SIZE, MAX_DISCOVERY_SCAN) - 1;
      const { data, error } = await supabaseAdmin
        .from("discovered_content")
        .select(
          "id, title, snippet, content_type, published_at_source, discovered_at, raw_payload"
        )
        .eq("status", "pending_review")
        .is("target_id", null)
        .order("discovered_at", { ascending: true })
        .order("id", { ascending: true })
        .range(offset, end);

      if (error) {
        result.errors.push(`discovery_fetch: ${error.message}`);
        break;
      }

      const batch = (data || []) as DiscoveryCandidateRow[];
      discoveryRows.push(...batch);
      if (batch.length < BATCH_SIZE) break;
    }

    result.discoveriesScanned = discoveryRows.length;

    for (const row of discoveryRows) {
      const expiryInfo = evaluateDiscoveryExpiration(row, { now: nowDate });
      if (!expiryInfo) continue;

      const { error: updateErr } = await supabaseAdmin
        .from("discovered_content")
        .update({
          status: "expired",
          raw_payload: {
            ...(row.raw_payload || {}),
            expiry_info: expiryInfo,
          },
          updated_at: nowIso,
        })
        .eq("id", row.id)
        .eq("status", "pending_review")
        .is("target_id", null);

      if (updateErr) {
        if (isCheckConstraintError(updateErr)) {
          result.discoveryConstraintMissing = true;
          break;
        }
        result.errors.push(`discovery_update(${row.id}): ${updateErr.message}`);
        continue;
      }

      result.discoveriesExpired += 1;
    }
  } catch (err) {
    result.errors.push(
      `discovery: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  // 2) Active cultural_events (published or pending_review)
  try {
    const eventRows: EventCandidateRow[] = [];
    for (let offset = 0; offset < MAX_DISCOVERY_SCAN; offset += BATCH_SIZE) {
      const end = Math.min(offset + BATCH_SIZE, MAX_DISCOVERY_SCAN) - 1;
      const { data, error } = await supabaseAdmin
        .from("cultural_events")
        .select(
          "id, title, summary, description, event_type, starts_at, ends_at, published_at, created_at, raw_payload"
        )
        .in("status", ["published", "pending_review"])
        .order("starts_at", { ascending: true, nullsFirst: false })
        .order("id", { ascending: true })
        .range(offset, end);

      if (error) {
        result.errors.push(`events_fetch: ${error.message}`);
        break;
      }

      const batch = (data || []) as EventCandidateRow[];
      eventRows.push(...batch);
      if (batch.length < BATCH_SIZE) break;
    }

    result.eventsScanned = eventRows.length;

    for (const row of eventRows) {
      const expired = isEventExpired({
        startsAt: row.starts_at,
        endsAt: row.ends_at,
        eventType: row.event_type,
      });
      if (!expired) continue;

      const combinedText = `${row.title || ""}\n${row.summary || ""}\n${
        row.description || ""
      }`;
      const extractedDates = extractTurkishDatesFromText(combinedText, {
        referenceDate: row.starts_at || row.published_at || row.created_at,
        now: nowDate,
      });

      const expiryInfo: ContentExpiryInfo = {
        expired_at: nowIso,
        reason: "event_date_past",
        latest_date_iso: row.ends_at || row.starts_at || null,
        extracted_dates: extractedDates.slice(0, 6),
      };

      const { error: updateErr } = await supabaseAdmin
        .from("cultural_events")
        .update({
          status: "expired",
          is_featured: false,
          raw_payload: {
            ...(row.raw_payload || {}),
            expiry_info: expiryInfo,
          },
          updated_at: nowIso,
        })
        .eq("id", row.id)
        .in("status", ["published", "pending_review"]);

      if (updateErr) {
        result.errors.push(`event_update(${row.id}): ${updateErr.message}`);
        continue;
      }

      result.eventsExpired += 1;
    }
  } catch (err) {
    result.errors.push(
      `events: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  // 3) Published cultural_news audit (SEO safe: NEVER flips is_published to false)
  try {
    const newsRows: NewsCandidateRow[] = [];
    for (let offset = 0; offset < MAX_DISCOVERY_SCAN; offset += BATCH_SIZE) {
      const end = Math.min(offset + BATCH_SIZE, MAX_DISCOVERY_SCAN) - 1;
      const { data, error } = await supabaseAdmin
        .from("cultural_news")
        .select("id, title, summary, content, published_at, created_at")
        .eq("is_published", true)
        .is("time_expired_at", null)
        .order("published_at", { ascending: true, nullsFirst: false })
        .order("id", { ascending: true })
        .range(offset, end);

      if (error) {
        if (isMissingColumnError(error, ["time_expired_at", "detected_dates"])) {
          result.newsColumnsMissing = true;
          break;
        }
        result.errors.push(`news_fetch: ${error.message}`);
        break;
      }

      const batch = (data || []) as NewsCandidateRow[];
      newsRows.push(...batch);
      if (batch.length < BATCH_SIZE) break;
    }

    if (!result.newsColumnsMissing) {
      result.newsScanned = newsRows.length;

      for (const row of newsRows) {
        const evaluated = evaluateNewsTextExpiration(row, { now: nowDate });
        if (!evaluated) continue;

        const { error: updateErr } = await supabaseAdmin
          .from("cultural_news")
          .update({
            time_expired_at: nowIso,
            detected_dates: evaluated.dates,
          })
          .eq("id", row.id)
          .is("time_expired_at", null);

        if (updateErr) {
          if (
            isMissingColumnError(updateErr, ["time_expired_at", "detected_dates"])
          ) {
            result.newsColumnsMissing = true;
            break;
          }
          result.errors.push(`news_update(${row.id}): ${updateErr.message}`);
          continue;
        }

        result.newsExpired += 1;
      }
    }
  } catch (err) {
    result.errors.push(
      `news: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  // Selective ISR revalidation: zero changes -> zero revalidatePath calls
  if (result.eventsExpired > 0) {
    safeRevalidate("/etkinlikler", result.revalidatedPaths);
    safeRevalidate("/", result.revalidatedPaths);
    safeRevalidate("/yonetim/etkinlikler", result.revalidatedPaths);
  }
  if (result.discoveriesExpired > 0) {
    safeRevalidate("/yonetim/kesif", result.revalidatedPaths);
  }
  if (result.newsExpired > 0) {
    safeRevalidate("/yonetim/haberler", result.revalidatedPaths);
  }

  return result;
}
