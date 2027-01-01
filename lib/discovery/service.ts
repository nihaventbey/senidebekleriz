import "server-only";

import { revalidatePath } from "next/cache";
import { importEventFromUrl } from "@/lib/ai/import-event-from-url";
import {
  cleanEventTitle,
  resolveExhibitionDates,
  sanitizeEventType,
} from "@/lib/ai/normalize-event";
import { generateNewsDraft } from "@/lib/ai/generate-news";
import { generateArticleDraft } from "@/lib/ai/generate-article";
import { resolveFallbackCulturalImage } from "@/lib/ai/extract-page-images";
import { getCityName, normalizeCitySlug } from "@/lib/cities/lookup";
import {
  getDiscoveredContentById,
  hasDiscoveryCategoryColumn,
} from "@/lib/data/admin-discovery";
import {
  getCategoryFilterAliases,
  mapDiscoveryCategoryToEventType,
  mapDiscoveryCategoryToNewsCategory,
  normalizeDiscoveryCategory,
} from "@/lib/discovery/categories";
import {
  buildTargetUrls,
  DiscoveryDuplicateError,
  findExistingSiteMatch,
} from "@/lib/discovery/duplicate-guard";
import { discoverContent } from "@/lib/discovery/sync";
import type { DiscoveryCategory, DiscoverySourceType } from "@/lib/discovery/types";
import {
  isGoogleNewsArticleUrl,
  resolvePublisherUrl,
} from "@/lib/discovery/resolve-google-news-url";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { slugify } from "@/lib/slugify";
import { ensureStoredCoverImage } from "@/lib/storage/upload-image-from-url";
import { cleanPublisherText } from "@/lib/ai/clean-publisher";
import { normalizeKeyPoints, normalizeTags } from "@/lib/taxonomy/tags";
import { normalizeReactionKeys } from "@/lib/reading/reactions-config";
import {
  allocateUniqueEventSlug,
  allocateUniqueNewsSlug,
} from "@/lib/slug/unique-slug";
import { extractEventsFromBulletin } from "@/lib/ai/extract-multi-events";
import {
  isEventTypeCheckError,
  withEventTypeCheckFallback,
} from "@/lib/events/event-payload";
import { isNonEventTitle } from "@/lib/events/artist-matcher";
import { resolveArtistOrEventCover } from "@/lib/events/artist-image-resolver";
import {
  formatSeoDescription,
  formatSeoTitle,
  SEO_LIMITS,
  stripHtmlAndBoilerplate,
} from "@/lib/seo/metadata";
import { formatSeoSummary } from "@/lib/utils";

function revalidateDiscoveryPaths(options?: { includePublic?: boolean }) {
  try {
    revalidatePath("/yonetim/kesif");
    revalidatePath("/yonetim/etkinlikler");
    revalidatePath("/yonetim/yazilar");
    revalidatePath("/yonetim/haberler");
    if (options?.includePublic === true) {
      revalidatePath("/haberler");
      revalidatePath("/etkinlikler");
      revalidatePath("/sitemap.xml");
      revalidatePath("/");
    }
  } catch (err) {
    console.warn("revalidateDiscoveryPaths skipped:", err);
  }
}

async function markDiscoveryImported(
  id: string,
  targetTable: string,
  targetId: string
) {
  const { error } = await supabaseAdmin
    .from("discovered_content")
    .update({
      status: "imported",
      target_table: targetTable,
      target_id: targetId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) throw new Error(error.message);
}

async function resolveDiscoveryUrl(item: {
  id: string;
  source_url: string;
  raw_payload: Record<string, unknown> | null;
}): Promise<string> {
  if (!isGoogleNewsArticleUrl(item.source_url)) {
    return item.source_url;
  }

  const fromPayload = item.raw_payload?.google_news_url;
  const googleUrl =
    typeof fromPayload === "string" && fromPayload
      ? fromPayload
      : item.source_url;

  const resolved = await resolvePublisherUrl(googleUrl);
  if (resolved !== item.source_url) {
    await supabaseAdmin
      .from("discovered_content")
      .update({
        source_url: resolved,
        updated_at: new Date().toISOString(),
      })
      .eq("id", item.id);
  }

  return resolved;
}

export async function runDiscoverySync() {
  const result = await discoverContent();
  revalidateDiscoveryPaths({ includePublic: false });
  return result;
}

export async function rejectDiscovery(id: string) {
  const existing = await getDiscoveredContentById(id);
  if (existing && (existing.status === "imported" || existing.target_id)) {
    throw new Error(
      "İçeriğe dönüştürülmüş (kilitli) keşif kaydı reddedilemez."
    );
  }

  const { error } = await supabaseAdmin
    .from("discovered_content")
    .update({
      status: "rejected",
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .neq("status", "imported")
    .is("target_id", null);

  if (error) throw new Error(error.message);
  revalidateDiscoveryPaths({ includePublic: false });
}

export type DiscoveryImportResult = {
  entityId: string;
  entityType: "news" | "event" | "article";
  slug: string;
  title: string;
  editUrl: string;
  alreadyImported?: boolean;
};

export async function importDiscoveryAsEvent(
  id: string,
  options?: { publish?: boolean; force?: boolean }
): Promise<DiscoveryImportResult> {
  const publish = options?.publish ?? false;
  const force = options?.force ?? false;
  const item = await getDiscoveredContentById(id);
  if (!item) throw new Error("Keşif kaydı bulunamadı");

  if (!force && item.status === "imported" && item.target_id && item.target_table === "cultural_events") {
    const { data: linked } = await supabaseAdmin
      .from("cultural_events")
      .select("id, slug, title")
      .eq("id", item.target_id)
      .maybeSingle();
    if (linked?.slug) {
      return {
        entityId: linked.id,
        entityType: "event",
        slug: linked.slug,
        title: linked.title || item.title,
        editUrl: buildTargetUrls("cultural_events", linked.slug).editUrl,
        alreadyImported: true,
      };
    }
  }

  const publisherUrl = await resolveDiscoveryUrl(item);

  // Check if an event with this source_url already exists (idx_cultural_events_source_url is unique)
  const { data: existingEvent } = await supabaseAdmin
    .from("cultural_events")
    .select("id, slug, title")
    .eq("source_url", publisherUrl)
    .maybeSingle();

  if (existingEvent) {
    await markDiscoveryImported(id, "cultural_events", existingEvent.id);
    revalidateDiscoveryPaths({ includePublic: false });
    return {
      entityId: existingEvent.id,
      entityType: "event",
      slug: existingEvent.slug,
      title: existingEvent.title || item.title,
      editUrl: buildTargetUrls("cultural_events", existingEvent.slug).editUrl,
      alreadyImported: true,
    };
  }

  // Zero-token pre-AI duplicate warning against existing site content
  if (!force) {
    const duplicate = await findExistingSiteMatch({
      title: item.title,
      sourceUrl: publisherUrl,
      citySlug: item.city_slug,
    });
    if (duplicate) {
      throw new DiscoveryDuplicateError(duplicate);
    }
  }

  const imported = await importEventFromUrl(publisherUrl, {
    fallbackTitle: item.title,
    fallbackText: item.snippet,
  });

  const resolvedCity = normalizeCitySlug(imported.city_slug || item.city_slug);
  const safeTitle = cleanEventTitle(
    imported.title || item.title || "Kültür Etkinliği"
  );
  const slug = await allocateUniqueEventSlug(safeTitle || "etkinlik", {
    citySlug: resolvedCity,
  });

  if (isNonEventTitle(safeTitle)) {
    throw new Error(
      `Bu içerik tekil bir etkinlik değil ("${safeTitle}"). Lütfen haber veya kültür yazısı olarak aktarın.`
    );
  }

  const rawSafeEventType = sanitizeEventType(
    imported.event_type,
    `${safeTitle} ${item.snippet || ""}`,
    safeTitle
  );
  const hintEventType = mapDiscoveryCategoryToEventType(
    item.category || (item.raw_payload?.category as string | undefined)
  );
  const safeEventType =
    hintEventType && hintEventType !== "diger" && hintEventType !== "duyuru"
      ? hintEventType
      : rawSafeEventType;

  const rawCover =
    imported.cover_image ||
    item.cover_image ||
    (item.raw_payload as any)?.image_url ||
    null;

  const storedCoverImage = await ensureStoredCoverImage(rawCover, "events", slug);
  let finalCoverImage = await resolveArtistOrEventCover({
    title: safeTitle,
    summary: imported.summary || item.snippet,
    event_type: safeEventType,
    sourceCover: storedCoverImage,
    slug,
  });

  // Never assign blind Wikipedia/Wikimedia stock covers; leave null for CulturalCoverPlaceholder (AGENTS.md §6).
  const eventMediaTriage = imported.mediaTriage
    ? {
        ...imported.mediaTriage,
        cover_source: finalCoverImage
          ? imported.mediaTriage.cover_source || "og"
          : "none",
      }
    : undefined;

  const resolvedDates = resolveExhibitionDates(
    safeEventType,
    imported.starts_at,
    imported.ends_at
  );

  const cleanSummary = formatSeoSummary(
    cleanPublisherText(
      stripHtmlAndBoilerplate(imported.summary || safeTitle)
    ),
    160
  );

  const insertRow = {
    title: safeTitle,
    slug,
    summary: cleanSummary || safeTitle,
    description: imported.description || null,
    event_type: safeEventType,
    status: publish ? "published" : "pending_review",
    published_at: publish ? new Date().toISOString() : null,
    source_name: item.source_name,
    source_url: publisherUrl,
    ticket_url: imported.ticket_url || null,
    city_slug: resolvedCity,
    venue_name: imported.venue_name || null,
    starts_at: resolvedDates.starts_at,
    ends_at: resolvedDates.ends_at,
    cover_image: finalCoverImage,
    meta_title: formatSeoTitle(
      imported.meta_title || safeTitle,
      SEO_LIMITS.metaTitle.max
    ),
    meta_description: formatSeoDescription(
      imported.meta_description || cleanSummary || safeTitle,
      SEO_LIMITS.metaDescription.max
    ),
    raw_payload: {
      discovery_id: item.id,
      image_urls: imported.image_urls,
      google_news_url: item.raw_payload?.google_news_url,
      is_free: Boolean(imported.is_free),
      ...(eventMediaTriage ? { media_triage: eventMediaTriage } : {}),
    },
    updated_at: new Date().toISOString(),
  };

  let { data, error } = await supabaseAdmin
    .from("cultural_events")
    .insert(insertRow)
    .select("id, slug, title")
    .single();

  if (error && isEventTypeCheckError(error)) {
    const retryRes = await supabaseAdmin
      .from("cultural_events")
      .insert(withEventTypeCheckFallback(insertRow))
      .select("id, slug, title")
      .single();
    data = retryRes.data;
    error = retryRes.error;
  }

  if (error || !data) {
    console.error("importDiscoveryAsEvent insert error:", error);
    throw new Error(`Etkinlik kaydedilemedi: ${error?.message || "Bilinmeyen hata"}`);
  }

  await markDiscoveryImported(id, "cultural_events", data.id);
  revalidateDiscoveryPaths({ includePublic: publish });
  return {
    entityId: data.id,
    entityType: "event",
    slug: data.slug,
    title: data.title || safeTitle,
    editUrl: buildTargetUrls("cultural_events", data.slug).editUrl,
  };
}

export async function importDiscoveryAsArticle(
  id: string,
  options?: { publish?: boolean; force?: boolean }
): Promise<DiscoveryImportResult> {
  const publish = options?.publish ?? false;
  const force = options?.force ?? false;
  const item = await getDiscoveredContentById(id);
  if (!item) throw new Error("Keşif kaydı bulunamadı");

  if (!force && item.status === "imported" && item.target_id && item.target_table === "articles") {
    const { data: linked } = await supabaseAdmin
      .from("articles")
      .select("id, slug, title")
      .eq("id", item.target_id)
      .maybeSingle();
    if (linked?.slug) {
      return {
        entityId: linked.id,
        entityType: "article",
        slug: linked.slug,
        title: linked.title || item.title,
        editUrl: buildTargetUrls("articles", linked.slug).editUrl,
        alreadyImported: true,
      };
    }
  }

  const publisherUrl = await resolveDiscoveryUrl(item);

  // Zero-token pre-AI duplicate warning against existing site content
  if (!force) {
    const duplicate = await findExistingSiteMatch({
      title: item.title,
      sourceUrl: publisherUrl,
      citySlug: item.city_slug,
    });
    if (duplicate) {
      throw new DiscoveryDuplicateError(duplicate);
    }
  }
  const cityName = getCityName(item.city_slug) || undefined;
  const draft = await generateArticleDraft({
    topic: item.title,
    sourceUrl: publisherUrl,
    fallbackText: item.snippet || undefined,
    cityName,
    type: "guide",
  });

  const baseSlug = slugify(draft.title || item.title || "yazi");
  let slug = baseSlug.slice(0, 100);
  let counter = 1;
  while (true) {
    const { data: slugExists } = await supabaseAdmin
      .from("articles")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (!slugExists) break;
    slug = `${baseSlug.slice(0, 90)}-${counter++}`;
  }

  // Never assign blind Wikipedia/Wikimedia stock covers; leave null for CulturalCoverPlaceholder (AGENTS.md §6).
  const rawCover =
    draft.cover_image ||
    item.cover_image ||
    (item.raw_payload as any)?.image_url ||
    null;

  const storedCoverImage = await ensureStoredCoverImage(
    rawCover,
    "articles",
    slug
  );

  const articleMediaTriage = draft.mediaTriage
    ? {
        ...draft.mediaTriage,
        cover_source: storedCoverImage
          ? draft.mediaTriage.cover_source || "og"
          : "none",
      }
    : undefined;

  const articleInsertBase = {
    title: draft.title || item.title,
    slug,
    excerpt: draft.excerpt,
    content: draft.content,
    cover_image: storedCoverImage,
    city_slug: normalizeCitySlug(item.city_slug),
    meta_title: draft.meta_title,
    meta_description: draft.meta_description,
    is_published: publish,
    published_at: publish ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
  };

  let articleInsertPayload: Record<string, unknown> = {
    ...articleInsertBase,
    reaction_keys: normalizeReactionKeys(draft.reaction_keys),
    ...(articleMediaTriage ? { media_triage: articleMediaTriage } : {}),
  };

  let { data, error } = await supabaseAdmin
    .from("articles")
    .insert(articleInsertPayload)
    .select("id, slug, title")
    .single();

  if (
    error &&
    error.code === "42703" &&
    (error.message || "").includes("media_triage")
  ) {
    const { media_triage: _mt, ...withoutTriage } = articleInsertPayload;
    articleInsertPayload = withoutTriage;
    const retry = await supabaseAdmin
      .from("articles")
      .insert(articleInsertPayload)
      .select("id, slug, title")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (
    error &&
    error.code === "42703" &&
    (error.message || "").includes("reaction_keys")
  ) {
    const { reaction_keys: _rk, ...withoutReactions } = articleInsertPayload;
    const retry = await supabaseAdmin
      .from("articles")
      .insert(withoutReactions)
      .select("id, slug, title")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) throw new Error(error?.message || "Yazı kaydedilemedi");

  await markDiscoveryImported(id, "articles", data.id);
  revalidateDiscoveryPaths({ includePublic: publish });
  return {
    entityId: data.id,
    entityType: "article",
    slug: data.slug,
    title: data.title || draft.title || item.title,
    editUrl: buildTargetUrls("articles", data.slug).editUrl,
  };
}

export async function importDiscoveryAsNews(
  id: string,
  options?: { publish?: boolean; force?: boolean }
): Promise<DiscoveryImportResult> {
  const publish = options?.publish ?? false;
  const force = options?.force ?? false;
  const item = await getDiscoveredContentById(id);
  if (!item) throw new Error("Keşif kaydı bulunamadı");

  if (!force && item.status === "imported" && item.target_id && item.target_table === "cultural_news") {
    const { data: linked } = await supabaseAdmin
      .from("cultural_news")
      .select("id, slug, title")
      .eq("id", item.target_id)
      .maybeSingle();
    if (linked?.slug) {
      return {
        entityId: linked.id,
        entityType: "news",
        slug: linked.slug,
        title: linked.title || item.title,
        editUrl: buildTargetUrls("cultural_news", linked.slug).editUrl,
        alreadyImported: true,
      };
    }
  }

  const publisherUrl = await resolveDiscoveryUrl(item);

  // Check if news with this source_url already exists
  const { data: existingNews } = await supabaseAdmin
    .from("cultural_news")
    .select("id, slug, title, content, cover_image")
    .eq("source_url", publisherUrl)
    .maybeSingle();

  const existingWordCount = existingNews?.content
    ? existingNews.content.trim().split(/\s+/).length
    : 0;

  if (existingNews && existingWordCount >= 150 && existingNews.cover_image) {
    await markDiscoveryImported(id, "cultural_news", existingNews.id);
    revalidateDiscoveryPaths({ includePublic: false });
    return {
      entityId: existingNews.id,
      entityType: "news",
      slug: existingNews.slug,
      title: existingNews.title || item.title,
      editUrl: buildTargetUrls("cultural_news", existingNews.slug).editUrl,
      alreadyImported: true,
    };
  }

  // Zero-token pre-AI duplicate warning against existing site content
  if (!force && !existingNews) {
    const duplicate = await findExistingSiteMatch({
      title: item.title,
      sourceUrl: publisherUrl,
      citySlug: item.city_slug,
    });
    if (duplicate) {
      throw new DiscoveryDuplicateError(duplicate);
    }
  }

  const cityName = getCityName(item.city_slug) || undefined;
  const coverImageHint =
    item.cover_image || (item.raw_payload as any)?.image_url || null;

  const hintNewsCategory = mapDiscoveryCategoryToNewsCategory(
    item.category || (item.raw_payload?.category as string | undefined)
  );

  const draft = await generateNewsDraft({
    topic: item.title,
    sourceUrl: publisherUrl,
    fallbackText: item.snippet || undefined,
    cityName,
    coverImageHint,
    preferredCategory: hintNewsCategory,
  });

  const resolvedNewsCategory =
    hintNewsCategory &&
    hintNewsCategory !== "genel" &&
    hintNewsCategory !== "kultur_sanat"
      ? hintNewsCategory
      : draft.category || hintNewsCategory || "genel";

  const normalizedTags = normalizeTags(draft.tags);
  const normalizedKeyPoints = normalizeKeyPoints(draft.key_points);
  const normalizedReactionKeys = normalizeReactionKeys(draft.reaction_keys);

  if (existingNews) {
    const rawCover =
      draft.cover_image || existingNews.cover_image || coverImageHint || null;
    const storedCoverImage = await ensureStoredCoverImage(
      rawCover,
      "news",
      existingNews.slug
    );

    const cleanTitle = cleanPublisherText(draft.title || item.title || "Kültür Haberi");
    const updateBase = {
      title: cleanTitle,
      summary: cleanPublisherText(draft.summary) || cleanTitle,
      content: draft.content,
      cover_image: storedCoverImage,
      category: resolvedNewsCategory,
      city_slug: normalizeCitySlug(item.city_slug || draft.city_slug),
      updated_at: new Date().toISOString(),
    };
    let updatePayload: Record<string, unknown> = {
      ...updateBase,
      tags: normalizedTags.tags,
      tag_slugs: normalizedTags.tagSlugs,
      key_points: normalizedKeyPoints,
      reaction_keys: normalizedReactionKeys,
      ...(draft.mediaTriage
        ? {
            media_triage: {
              ...draft.mediaTriage,
              cover_source: storedCoverImage
                ? draft.mediaTriage.cover_source || "og"
                : "none",
            },
          }
        : {}),
    };
    let { error: updateErr } = await supabaseAdmin
      .from("cultural_news")
      .update(updatePayload)
      .eq("id", existingNews.id);

    if (
      updateErr &&
      updateErr.code === "42703" &&
      (updateErr.message || "").includes("media_triage")
    ) {
      const { media_triage: _mt, ...withoutTriage } = updatePayload;
      updatePayload = withoutTriage;
      const retry = await supabaseAdmin
        .from("cultural_news")
        .update(updatePayload)
        .eq("id", existingNews.id);
      updateErr = retry.error;
    }

    if (
      updateErr &&
      updateErr.code === "42703" &&
      (updateErr.message || "").includes("reaction_keys")
    ) {
      const { reaction_keys: _rk, ...withoutReactions } = updatePayload;
      updatePayload = withoutReactions;
      const retry = await supabaseAdmin
        .from("cultural_news")
        .update(updatePayload)
        .eq("id", existingNews.id);
      updateErr = retry.error;
    }

    if (
      updateErr &&
      updateErr.code === "42703" &&
      /(tags|tag_slugs|key_points)/.test(updateErr.message || "")
    ) {
      const retry = await supabaseAdmin
        .from("cultural_news")
        .update(updateBase)
        .eq("id", existingNews.id);
      updateErr = retry.error;
    }

    if (updateErr) throw new Error(updateErr.message);

    await markDiscoveryImported(id, "cultural_news", existingNews.id);
    revalidateDiscoveryPaths({ includePublic: publish });
    return {
      entityId: existingNews.id,
      entityType: "news",
      slug: existingNews.slug,
      title: cleanTitle,
      editUrl: buildTargetUrls("cultural_news", existingNews.slug).editUrl,
    };
  }

  const cleanTitle = cleanPublisherText(draft.title || item.title || "Kültür Haberi");
  const slug = await allocateUniqueNewsSlug(cleanTitle);

  const rawCover = draft.cover_image || coverImageHint || null;
  const alreadyStoredInMedia =
    typeof rawCover === "string" &&
    rawCover.includes(".supabase.co/storage/v1/object/public/media/");
  const storedCoverImage = alreadyStoredInMedia
    ? rawCover
    : await ensureStoredCoverImage(rawCover, "news", slug);

  const insertBase = {
    title: cleanTitle,
    slug,
    summary: cleanPublisherText(draft.summary) || cleanTitle,
    content: draft.content,
    cover_image: storedCoverImage,
    category: resolvedNewsCategory,
    city_slug: normalizeCitySlug(item.city_slug || draft.city_slug),
    source_name: item.source_name,
    source_url: publisherUrl,
    is_published: publish,
    published_at: publish ? new Date().toISOString() : undefined,
    updated_at: new Date().toISOString(),
  };

  let insertPayload: Record<string, unknown> = {
    ...insertBase,
    tags: normalizedTags.tags,
    tag_slugs: normalizedTags.tagSlugs,
    key_points: normalizedKeyPoints,
    reaction_keys: normalizedReactionKeys,
    ...(draft.mediaTriage
      ? {
          media_triage: {
            ...draft.mediaTriage,
            cover_source: storedCoverImage
              ? draft.mediaTriage.cover_source || "og"
              : "none",
          },
        }
      : {}),
  };

  let { data, error } = await supabaseAdmin
    .from("cultural_news")
    .insert(insertPayload)
    .select("id, slug, title")
    .single();

  if (
    error &&
    error.code === "42703" &&
    (error.message || "").includes("media_triage")
  ) {
    const { media_triage: _mt, ...withoutTriage } = insertPayload;
    insertPayload = withoutTriage;
    const retry = await supabaseAdmin
      .from("cultural_news")
      .insert(insertPayload)
      .select("id, slug, title")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (
    error &&
    error.code === "42703" &&
    (error.message || "").includes("reaction_keys")
  ) {
    const { reaction_keys: _rk, ...withoutReactions } = insertPayload;
    insertPayload = withoutReactions;
    const retry = await supabaseAdmin
      .from("cultural_news")
      .insert(insertPayload)
      .select("id, slug, title")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (
    error &&
    error.code === "42703" &&
    /(tags|tag_slugs|key_points)/.test(error.message || "")
  ) {
    const retry = await supabaseAdmin
      .from("cultural_news")
      .insert(insertBase)
      .select("id, slug, title")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    if (
      error?.message?.includes("cultural_news") ||
      error?.message?.includes("schema cache")
    ) {
      throw new Error(
        "Veritabanında 'cultural_news' tablosu eksik. Lütfen Supabase SQL Editor'da '015_cultural_news.sql' migration dosyasını çalıştırın."
      );
    }
    throw new Error(error?.message || "Haber kaydedilemedi");
  }

  await markDiscoveryImported(id, "cultural_news", data.id);
  revalidateDiscoveryPaths({ includePublic: publish });
  return {
    entityId: data.id,
    entityType: "news",
    slug: data.slug,
    title: data.title || cleanTitle,
    editUrl: buildTargetUrls("cultural_news", data.slug).editUrl,
  };
}

export async function bulkImportDiscovery(
  ids: string[],
  options?: { publish?: boolean }
) {
  if (!ids || ids.length === 0) return { success: true, count: 0, errors: [] };

  const publish = options?.publish ?? false;
  let importedCount = 0;
  const errors: string[] = [];

  for (const id of ids) {
    try {
      const item = await getDiscoveredContentById(id);
      if (!item || item.status !== "pending_review") continue;

      if (item.content_type === "event") {
        await importDiscoveryAsEvent(id, { publish });
        importedCount++;
      } else if (item.content_type === "article") {
        await importDiscoveryAsArticle(id, { publish });
        importedCount++;
      } else {
        await importDiscoveryAsNews(id, { publish });
        importedCount++;
      }
    } catch (err: any) {
      console.error(`bulkImportDiscovery error for ${id}:`, err);
      errors.push(err.message || String(err));
    }
  }

  revalidateDiscoveryPaths({ includePublic: publish && importedCount > 0 });
  return { success: true, count: importedCount, published: publish, errors };
}

export async function bulkRejectDiscovery(ids: string[]) {
  if (!ids || ids.length === 0) return { success: true, count: 0 };

  const { error, count } = await supabaseAdmin
    .from("discovered_content")
    .update({
      status: "rejected",
      updated_at: new Date().toISOString(),
    })
    .in("id", ids)
    .neq("status", "imported")
    .is("target_id", null)
    .select("id");

  if (error) throw new Error(error.message);

  revalidateDiscoveryPaths({ includePublic: false });
  return { success: true, count: count ?? 0 };
}

export async function bulkDeleteDiscovery(ids: string[]) {
  if (!ids || ids.length === 0) {
    return { success: true, count: 0, skippedLockedCount: 0 };
  }

  const { data: lockedRows } = await supabaseAdmin
    .from("discovered_content")
    .select("id")
    .in("id", ids)
    .or("status.eq.imported,target_id.not.is.null");

  const lockedCount = lockedRows?.length || 0;

  const { error, count } = await supabaseAdmin
    .from("discovered_content")
    .delete({ count: "exact" })
    .in("id", ids)
    .neq("status", "imported")
    .is("target_id", null);

  if (error) throw new Error(error.message);

  revalidateDiscoveryPaths({ includePublic: false });
  return {
    success: true,
    count: count ?? 0,
    skippedLockedCount: lockedCount,
  };
}

export async function updateDiscoveryCategory(
  id: string,
  nextCategory: string
) {
  const item = await getDiscoveredContentById(id);
  if (!item) throw new Error("Keşif kaydı bulunamadı");

  const effectiveType =
    item.content_type === "event" || item.content_type === "article"
      ? item.content_type
      : "news";
  const normalizedCategory = normalizeDiscoveryCategory(
    nextCategory,
    effectiveType
  );

  const nextPayload = {
    ...(item.raw_payload || {}),
    category: normalizedCategory,
  };

  const hasCatCol = await hasDiscoveryCategoryColumn();
  const updateBody: Record<string, unknown> = {
    raw_payload: nextPayload,
    updated_at: new Date().toISOString(),
  };
  if (hasCatCol) {
    updateBody.category = normalizedCategory;
  }

  const { error } = await supabaseAdmin
    .from("discovered_content")
    .update(updateBody)
    .eq("id", id);

  if (error) throw new Error(error.message);

  revalidateDiscoveryPaths({ includePublic: false });
  return { success: true, category: normalizedCategory };
}

export type DeleteDiscoveryFilter =
  | string
  | {
      status?: string;
      contentType?: string;
      category?: string;
      olderThanDays?: number;
    };

export async function deleteAllDiscoveredContentByFilter(
  filter?: DeleteDiscoveryFilter
) {
  const normalized =
    typeof filter === "string" ? { status: filter } : filter || {};

  let query = supabaseAdmin
    .from("discovered_content")
    .delete({ count: "exact" })
    .neq("status", "imported")
    .is("target_id", null);

  if (normalized.status && normalized.status !== "all") {
    if (normalized.status === "imported") {
      return { success: true, deletedCount: 0, protectedLocked: true };
    }
    query = query.eq("status", normalized.status);
  } else {
    query = query.neq("id", "00000000-0000-0000-0000-000000000000");
  }

  if (
    normalized.contentType &&
    normalized.contentType !== "unknown" &&
    normalized.contentType !== "skip"
  ) {
    if (normalized.contentType === "news") {
      query = query.or(
        "content_type.eq.news,raw_payload->>inferred_content_type.eq.news"
      );
    } else if (normalized.contentType === "article") {
      query = query
        .eq("content_type", "article")
        .neq("raw_payload->>inferred_content_type", "news");
    } else {
      query = query.eq("content_type", normalized.contentType);
    }
  }

  if (normalized.category) {
    const hasCatCol = await hasDiscoveryCategoryColumn();
    const aliases = normalized.contentType
      ? [normalized.category]
      : getCategoryFilterAliases(normalized.category);

    if (hasCatCol) {
      const orClauses = aliases
        .flatMap((a) => [`category.eq.${a}`, `raw_payload->>category.eq.${a}`])
        .join(",");
      query = query.or(orClauses);
    } else {
      const orClauses = aliases
        .map((a) => `raw_payload->>category.eq.${a}`)
        .join(",");
      query = query.or(orClauses);
    }
  }

  if (normalized.olderThanDays && normalized.olderThanDays > 0) {
    const cutoffIso = new Date(
      Date.now() - normalized.olderThanDays * 86400_000
    ).toISOString();
    query = query.lt("discovered_at", cutoffIso);
  }

  const { error, count } = await query;
  if (error) throw new Error(error.message);

  revalidateDiscoveryPaths({ includePublic: false });
  return { success: true, deletedCount: count || 0, protectedLocked: true };
}

export async function createDiscoverySource(input: {
  name: string;
  source_type: DiscoverySourceType;
  query_or_url: string;
  default_category?: string | null;
}) {
  const name = input.name.trim();
  const queryOrUrl = input.query_or_url.trim();
  const defaultCategory = input.default_category?.trim() || null;

  if (!name || !queryOrUrl) {
    throw new Error("Kaynak adı ve sorgu/RSS URL alanı zorunludur.");
  }

  if (input.source_type === "rss") {
    let parsed: URL;
    try {
      parsed = new URL(queryOrUrl);
    } catch {
      throw new Error("RSS kaynağı için geçerli bir https:// adresi girin.");
    }
    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error("RSS adresi http veya https ile başlamalıdır.");
    }
  }

  const insertPayload: Record<string, unknown> = {
    name,
    source_type: input.source_type,
    query_or_url: queryOrUrl,
    is_active: true,
    ...(defaultCategory ? { default_category: defaultCategory } : {}),
  };

  let { data, error } = await supabaseAdmin
    .from("discovery_sources")
    .insert(insertPayload)
    .select("*")
    .single();

  if (
    error &&
    (error.code === "42703" ||
      error.message?.toLowerCase().includes("default_category"))
  ) {
    const { default_category: _omit, ...withoutDefault } = insertPayload;
    const retry = await supabaseAdmin
      .from("discovery_sources")
      .insert(withoutDefault)
      .select("*")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    if (error.code === "23505") {
      throw new Error("Bu sorgu veya RSS adresi zaten kayıtlı.");
    }
    throw new Error(error.message);
  }

  revalidateDiscoveryPaths({ includePublic: false });
  return data;
}

export async function toggleDiscoverySource(id: string, isActive: boolean) {
  const { error } = await supabaseAdmin
    .from("discovery_sources")
    .update({ is_active: isActive })
    .eq("id", id);

  if (error) throw new Error(error.message);
  revalidateDiscoveryPaths({ includePublic: false });
  return { success: true };
}

export async function updateDiscoverySourceCategory(
  id: string,
  defaultCategory: string | null
) {
  const { error } = await supabaseAdmin
    .from("discovery_sources")
    .update({ default_category: defaultCategory || null })
    .eq("id", id);

  if (error) {
    if (
      error.code === "42703" ||
      error.message?.toLowerCase().includes("default_category")
    ) {
      throw new Error(
        "Varsayılan kategori sütunu henüz eklenmedi. Önce 025_discovery_categories_and_sources.sql dosyasını Supabase'de çalıştırın."
      );
    }
    throw new Error(error.message);
  }

  revalidateDiscoveryPaths({ includePublic: false });
  return { success: true };
}

export async function deleteDiscoverySource(id: string) {
  const { error } = await supabaseAdmin
    .from("discovery_sources")
    .delete()
    .eq("id", id);

  if (error) throw new Error(error.message);
  revalidateDiscoveryPaths({ includePublic: false });
  return { success: true };
}

export async function disaggregateDiscoveryBulletin(id: string) {
  const item = await getDiscoveredContentById(id);
  if (!item) throw new Error("Keşif kaydı bulunamadı");

  const publisherUrl = await resolveDiscoveryUrl(item);
  const coverImageHint =
    item.cover_image || (item.raw_payload as any)?.image_url || null;

  const res = await extractEventsFromBulletin({
    url: publisherUrl,
    fallbackTitle: item.title,
    fallbackText: item.snippet || undefined,
    sourceName: item.source_name || undefined,
    coverImageHint,
  });

  if (res.extractedCount > 0) {
    await markDiscoveryImported(id, "cultural_events", res.events[0].id);
    revalidateDiscoveryPaths({ includePublic: false });
  }

  return res;
}
