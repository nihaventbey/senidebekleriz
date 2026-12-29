import {
  getCurrentQuarterInfo,
  isDateInActiveQuarter,
  hasPastYearInTitle,
  hasPastDateInText,
  type QuarterInfo,
} from "@/lib/discovery/quarter";
import {
  getCategoryFilterAliases,
  inferDiscoveryCategory,
  inferSourceDefaultCategory,
  TARGETED_SCAN_CATEGORIES,
} from "@/lib/discovery/categories";
import {
  classifyDiscoveryBatch,
  isRejectedNonTurkishOrCommercialContent,
  type BatchClassifyInput,
} from "@/lib/discovery/classify-content";
import {
  discoverySourceUrlExists,
  getExistingSourceUrlsBatch,
  rejectedDiscoveryUrlExists,
  isTitleAlreadyDiscovered,
} from "@/lib/discovery/dedupe";
import {
  cleanGoogleNewsTitle,
  isGoogleNewsArticleUrl,
  resolvePublisherUrl,
} from "@/lib/discovery/resolve-google-news-url";
import { fetchGoogleNewsItems } from "@/lib/discovery/sources/google-news-rss";
import { fetchKtbRssItems, stripHtmlTags } from "@/lib/events/sources/ktb-rss";
import type { RawFeedItem } from "@/lib/events/types";
import type {
  DiscoverContentResult,
  DiscoverySourceRow,
} from "@/lib/discovery/types";
import { eventSourceUrlExists } from "@/lib/events/dedupe";
import { supabaseAdmin } from "@/lib/supabase/admin";

const MAX_NEW_ITEMS_PER_RUN = 35;
const MAX_TARGETED_ITEMS_PER_RUN = 25;
const MAX_PER_CATEGORY_PER_RUN = 8;
const MIN_CONFIDENCE = 0.55;
const ITEMS_PER_SOURCE = 8;
const MAX_CLASSIFY_BATCH = 6;

async function getActiveDiscoverySources(): Promise<DiscoverySourceRow[]> {
  const { data, error } = await supabaseAdmin
    .from("discovery_sources")
    .select("*")
    .eq("is_active", true)
    .order("last_synced_at", { ascending: true, nullsFirst: true }); // Round-robin: least recently synced first

  if (error) {
    console.error("getActiveDiscoverySources error:", error.message);
    return [];
  }

  return (data || []) as DiscoverySourceRow[];
}

function interleaveSourcesByCategory(
  sources: DiscoverySourceRow[]
): DiscoverySourceRow[] {
  const buckets = new Map<string, DiscoverySourceRow[]>();
  for (const s of sources) {
    const cat = inferSourceDefaultCategory(s) || "genel";
    const list = buckets.get(cat) || [];
    list.push(s);
    buckets.set(cat, list);
  }

  const ordered: DiscoverySourceRow[] = [];
  let added = true;
  while (added) {
    added = false;
    for (const list of buckets.values()) {
      const next = list.shift();
      if (next) {
        ordered.push(next);
        added = true;
      }
    }
  }
  return ordered;
}

function parsePubDate(value?: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

async function insertDiscoveredItem(input: {
  title: string;
  source_url: string;
  source_name: string;
  snippet: string;
  content_type: string;
  category: string | null;
  city_slug: string | null;
  cover_image: string | null;
  published_at_source: string | null;
  raw_payload: Record<string, unknown>;
}): Promise<boolean> {
  const enrichedPayload = {
    ...input.raw_payload,
    category: input.category,
  };

  const payloadToInsert = {
    ...input,
    raw_payload: enrichedPayload,
    status: input.content_type === "skip" ? "rejected" : "pending_review",
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabaseAdmin
    .from("discovered_content")
    .insert(payloadToInsert);

  if (error) {
    if (error.code === "23505") return false; // Duplicate source_url

    const isMissingCategoryCol =
      error.code === "42703" ||
      (error.message?.toLowerCase().includes("category") &&
        error.message?.toLowerCase().includes("schema cache"));

    if (isMissingCategoryCol) {
      const { category: _omitCategory, ...withoutCategory } = payloadToInsert;
      const { error: noColErr } = await supabaseAdmin
        .from("discovered_content")
        .insert(withoutCategory);
      if (!noColErr) return true;
      if (noColErr.code === "23505") return false;
      if (noColErr.code === "23514" && input.content_type === "news") {
        const { error: retryErr2 } = await supabaseAdmin
          .from("discovered_content")
          .insert({
            ...withoutCategory,
            content_type: "article",
            raw_payload: { ...enrichedPayload, inferred_content_type: "news" },
          });
        if (!retryErr2) return true;
        if (retryErr2.code === "23505") return false;
        throw new Error(retryErr2.message);
      }
      throw new Error(noColErr.message);
    }

    if (error.code === "23514" && input.content_type === "news") {
      const fallbackPayload = {
        ...payloadToInsert,
        content_type: "article",
        raw_payload: {
          ...enrichedPayload,
          inferred_content_type: "news",
        },
      };
      const { error: retryError } = await supabaseAdmin
        .from("discovered_content")
        .insert(fallbackPayload);
      if (!retryError) return true;
      if (retryError.code === "23505") return false;
      throw new Error(retryError.message);
    }
    throw new Error(error.message);
  }

  return true;
}

async function isDuplicateUrl(sourceUrl: string, googleNewsUrl?: string) {
  if (await discoverySourceUrlExists(sourceUrl)) return true;
  if (await eventSourceUrlExists(sourceUrl)) return true;
  if (await rejectedDiscoveryUrlExists(sourceUrl)) return true;

  if (googleNewsUrl && googleNewsUrl !== sourceUrl) {
    if (await discoverySourceUrlExists(googleNewsUrl)) return true;
    if (await rejectedDiscoveryUrlExists(googleNewsUrl)) return true;
  }

  return false;
}

async function cleanupOutdatedPendingDiscoveries(quarterInfo: QuarterInfo) {
  try {
    // 1. Mark pending items published before the active quarter start as rejected
    await supabaseAdmin
      .from("discovered_content")
      .update({
        status: "rejected",
        updated_at: new Date().toISOString(),
      })
      .eq("status", "pending_review")
      .lt("published_at_source", quarterInfo.startDateStr);

    // 2. Reject pending items that mention past years or non-Turkish/commercial content
    const { data: pendingItems } = await supabaseAdmin
      .from("discovered_content")
      .select("id, title, snippet, source_url, source_name")
      .eq("status", "pending_review");

    if (pendingItems) {
      const rejectIds = pendingItems
        .filter(
          (it) =>
            hasPastYearInTitle(it.title, quarterInfo.year) ||
            hasPastDateInText(`${it.title} ${it.snippet || ""}`) ||
            isRejectedNonTurkishOrCommercialContent({
              title: it.title,
              snippet: it.snippet || undefined,
              sourceUrl: it.source_url,
              sourceName: it.source_name || undefined,
            })
        )
        .map((it) => it.id);

      if (rejectIds.length > 0) {
        await supabaseAdmin
          .from("discovered_content")
          .update({
            status: "rejected",
            updated_at: new Date().toISOString(),
          })
          .in("id", rejectIds);
      }
    }
  } catch (err) {
    console.warn("cleanupOutdatedPendingDiscoveries skipped:", err);
  }
}

export type DiscoverContentOptions = {
  category?: string | null;
  sourceId?: string | null;
};

export async function discoverContent(
  options?: DiscoverContentOptions
): Promise<DiscoverContentResult> {
  const quarterInfo = getCurrentQuarterInfo();
  await cleanupOutdatedPendingDiscoveries(quarterInfo);

  const requestedCategory = options?.category?.trim() || null;
  const requestedSourceId = options?.sourceId?.trim() || null;

  let sources: DiscoverySourceRow[] = [];
  if (requestedSourceId) {
    const { data } = await supabaseAdmin
      .from("discovery_sources")
      .select("*")
      .eq("id", requestedSourceId)
      .limit(1);
    sources = (data || []) as DiscoverySourceRow[];
  } else {
    const allActive = await getActiveDiscoverySources();
    if (requestedCategory) {
      const aliasSet = new Set(getCategoryFilterAliases(requestedCategory));
      aliasSet.add(requestedCategory);
      sources = allActive.filter((s) => {
        const effCat = inferSourceDefaultCategory(s);
        return effCat ? aliasSet.has(effCat) : false;
      });

      // Synthesize ephemeral targeted queries so category scanning works even before DB migration seeds new rows
      const targetMeta = TARGETED_SCAN_CATEGORIES.find(
        (t) => t.category === requestedCategory || t.aliases.includes(requestedCategory)
      );
      if (targetMeta && sources.length < 2) {
        const existingQueries = new Set(sources.map((s) => s.query_or_url));
        targetMeta.fallbackQueries.forEach((query, idx) => {
          if (!existingQueries.has(query)) {
            sources.push({
              id: `virtual-${targetMeta.category}-${idx}`,
              name: `${targetMeta.label} Hızlı Tarama`,
              source_type: "google_news_rss",
              query_or_url: query,
              is_active: true,
              default_category: targetMeta.category,
              last_synced_at: null,
              created_at: new Date().toISOString(),
            });
          }
        });
      }
    } else {
      sources = interleaveSourcesByCategory(allActive);
    }
  }

  const maxRunItems = requestedCategory
    ? MAX_TARGETED_ITEMS_PER_RUN
    : MAX_NEW_ITEMS_PER_RUN;
  const perCategoryCap = requestedCategory || requestedSourceId
    ? maxRunItems
    : MAX_PER_CATEGORY_PER_RUN;

  const result: DiscoverContentResult = {
    sourcesProcessed: 0,
    itemsFetched: 0,
    itemsInserted: 0,
    itemsSkipped: 0,
    errors: [],
  };

  let insertedThisRun = 0;
  const insertedPerCategory = new Map<string, number>();

  for (const source of sources) {
    if (insertedThisRun >= maxRunItems) break;

    result.sourcesProcessed += 1;
    const sourceDefaultCategory = inferSourceDefaultCategory(source);

    try {
      let rawItems: RawFeedItem[] = [];
      const isDirectRss = source.source_type === "rss";

      if (isDirectRss) {
        rawItems = await fetchKtbRssItems(
          source.query_or_url,
          source.name,
          ITEMS_PER_SOURCE
        );
      } else {
        rawItems = await fetchGoogleNewsItems(
          source.query_or_url,
          source.name,
          ITEMS_PER_SOURCE
        );
      }

      result.itemsFetched += rawItems.length;

      type PreparedCandidate = {
        item: RawFeedItem;
        sourceUrl: string;
        googleNewsUrl?: string;
        displayTitle: string;
        publisherName?: string;
      };

      const rawUrls = rawItems.map((it) => it.link.trim()).filter(Boolean);
      const existingRawUrls = await getExistingSourceUrlsBatch(rawUrls);

      const candidates: PreparedCandidate[] = [];

      for (const item of rawItems) {
        if (insertedThisRun + candidates.length >= maxRunItems) break;

        const rawUrl = item.link.trim();
        if (!rawUrl) {
          result.itemsSkipped += 1;
          continue;
        }

        // Active Quarter check: Skip past years or dates before current quarter
        if (hasPastYearInTitle(item.title, quarterInfo.year)) {
          result.itemsSkipped += 1;
          continue;
        }
        if (hasPastDateInText(`${item.title} ${item.description || ""}`)) {
          result.itemsSkipped += 1;
          continue;
        }
        if (!isDateInActiveQuarter(item.pubDate)) {
          result.itemsSkipped += 1;
          continue;
        }

        // Reject obvious non-Turkish or commercial painting sales pages early
        if (
          isRejectedNonTurkishOrCommercialContent({
            title: item.title,
            snippet: item.description,
            sourceUrl: rawUrl,
            sourceName: item.publisherName || item.sourceName,
          })
        ) {
          result.itemsSkipped += 1;
          continue;
        }

        // Fast batch check before resolving Google News URL
        if (existingRawUrls.has(rawUrl)) {
          result.itemsSkipped += 1;
          continue;
        }

        let sourceUrl = rawUrl;
        const isGNews = !isDirectRss && isGoogleNewsArticleUrl(rawUrl);

        if (isGNews) {
          try {
            sourceUrl = await resolvePublisherUrl(rawUrl);
          } catch {
            sourceUrl = rawUrl;
          }
          if (await isDuplicateUrl(sourceUrl, rawUrl)) {
            result.itemsSkipped += 1;
            continue;
          }
        }

        const publisherName = item.publisherName || undefined;
        const displayTitle = isGNews
          ? cleanGoogleNewsTitle(item.title, publisherName)
          : item.title.trim();

        // Syndicate / wire news duplicate check (AA, DHA, İHA cloned across local sites)
        if (await isTitleAlreadyDiscovered(displayTitle)) {
          result.itemsSkipped += 1;
          continue;
        }

        if (
          isRejectedNonTurkishOrCommercialContent({
            title: displayTitle,
            snippet: item.description,
            sourceUrl,
            sourceName: publisherName || item.sourceName,
          })
        ) {
          result.itemsSkipped += 1;
          continue;
        }

        candidates.push({
          item,
          sourceUrl,
          googleNewsUrl: isGNews ? rawUrl : undefined,
          displayTitle,
          publisherName,
        });

        if (candidates.length >= MAX_CLASSIFY_BATCH) break;
      }

      if (candidates.length === 0) {
        if (!source.id.startsWith("virtual-")) {
          await supabaseAdmin
            .from("discovery_sources")
            .update({ last_synced_at: new Date().toISOString() })
            .eq("id", source.id);
        }
        continue;
      }

      // Batch classify using Gemini in a single prompt
      const batchInput: BatchClassifyInput[] = candidates.map((c, index) => ({
        id: index,
        title: c.displayTitle,
        snippet: stripHtmlTags(c.item.description).slice(0, 500),
        sourceName: c.publisherName || c.item.sourceName,
        sourceUrl: c.sourceUrl,
        defaultCategory: sourceDefaultCategory,
      }));

      const classifications = await classifyDiscoveryBatch(batchInput);
      const targetAliasSet = requestedCategory
        ? new Set([requestedCategory, ...getCategoryFilterAliases(requestedCategory)])
        : null;

      for (let i = 0; i < candidates.length; i++) {
        if (insertedThisRun >= maxRunItems) break;

        const cand = candidates[i];
        const classified = classifications.get(i);

        if (
          !classified ||
          classified.content_type === "skip" ||
          classified.confidence < MIN_CONFIDENCE
        ) {
          result.itemsSkipped += 1;
          continue;
        }

        const itemCategory =
          classified.category ||
          inferDiscoveryCategory({
            title: cand.displayTitle,
            snippet: cand.item.description,
            sourceName: cand.publisherName || cand.item.sourceName,
            contentType: classified.content_type,
            sourceDefaultCategory,
          });

        if (targetAliasSet && (!itemCategory || !targetAliasSet.has(itemCategory))) {
          result.itemsSkipped += 1;
          continue;
        }

        const catKey = itemCategory ?? "article";
        const catCount = insertedPerCategory.get(catKey) || 0;
        if (catCount >= perCategoryCap) {
          result.itemsSkipped += 1;
          continue;
        }

        try {
          const inserted = await insertDiscoveredItem({
            title: cand.displayTitle,
            source_url: cand.sourceUrl,
            source_name: cand.publisherName || cand.item.sourceName,
            snippet: stripHtmlTags(cand.item.description).slice(0, 500),
            content_type: classified.content_type,
            category: itemCategory,
            city_slug: classified.city_slug,
            cover_image: cand.item.imageUrl || null,
            published_at_source: parsePubDate(cand.item.pubDate),
            raw_payload: {
              feed_source_id: source.id,
              query: source.query_or_url,
              category: itemCategory,
              confidence: classified.confidence,
              pubDate: cand.item.pubDate,
              google_news_url: cand.googleNewsUrl,
              publisher_site: cand.item.publisherSite,
              image_url: cand.item.imageUrl || null,
            },
          });

          if (inserted) {
            result.itemsInserted += 1;
            insertedThisRun += 1;
            insertedPerCategory.set(catKey, catCount + 1);
          } else {
            result.itemsSkipped += 1;
          }
        } catch (insertErr) {
          result.errors.push(
            `${cand.displayTitle.slice(0, 35)}: ${
              insertErr instanceof Error ? insertErr.message : "Kayıt hatası"
            }`
          );
          result.itemsSkipped += 1;
        }
      }

      if (!source.id.startsWith("virtual-")) {
        await supabaseAdmin
          .from("discovery_sources")
          .update({ last_synced_at: new Date().toISOString() })
          .eq("id", source.id);
      }
    } catch (sourceError) {
      result.errors.push(
        `${source.name}: ${
          sourceError instanceof Error ? sourceError.message : "kaynak hatası"
        }`
      );
    }
  }

  try {
    await supabaseAdmin.from("sync_logs").insert({
      source: "discovery",
      entity_type: "discovered_content",
      status: result.errors.length > 0 && result.itemsInserted === 0 ? "error" : "success",
      message: `sources=${result.sourcesProcessed}, fetched=${result.itemsFetched}, inserted=${result.itemsInserted}, skipped=${result.itemsSkipped}`,
    });
  } catch (logErr) {
    console.warn("sync_logs insert skipped:", logErr);
  }

  return result;
}
