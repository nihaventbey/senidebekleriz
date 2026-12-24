import { NextRequest, NextResponse } from "next/server";
import { getAdminUser, unauthorizedResponse } from "@/lib/auth/admin";
import { classifyDiscoveryItem } from "@/lib/discovery/classify-content";
import { findExistingSiteMatch } from "@/lib/discovery/duplicate-guard";
import { isGoogleNewsArticleUrl, resolvePublisherUrl } from "@/lib/discovery/resolve-google-news-url";
import { generateNewsDraft } from "@/lib/ai/generate-news";
import { generateArticleDraft } from "@/lib/ai/generate-article";
import { importEventFromUrl } from "@/lib/ai/import-event-from-url";
import { resolveFallbackCulturalImage } from "@/lib/ai/extract-page-images";
import {
  cleanEventTitle,
  resolveExhibitionDates,
  sanitizeEventType,
} from "@/lib/ai/normalize-event";
import { fetchUrlContent } from "@/lib/ai/fetch-url-content";
import {
  isEventTypeCheckError,
  withEventTypeCheckFallback,
} from "@/lib/events/event-payload";
import { isNonEventTitle } from "@/lib/events/artist-matcher";
import { resolveArtistOrEventCover } from "@/lib/events/artist-image-resolver";
import { slugify } from "@/lib/slugify";
import { getCityName, normalizeCitySlug } from "@/lib/cities/lookup";
import { ensureStoredCoverImage } from "@/lib/storage/upload-image-from-url";
import {
  formatSeoDescription,
  formatSeoTitle,
  SEO_LIMITS,
  stripHtmlAndBoilerplate,
} from "@/lib/seo/metadata";
import { formatSeoSummary } from "@/lib/utils";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { cleanPublisherText } from "@/lib/ai/clean-publisher";
import { normalizeKeyPoints, normalizeTags } from "@/lib/taxonomy/tags";
import { normalizeReactionKeys } from "@/lib/reading/reactions-config";
import {
  allocateUniqueEventSlug,
  allocateUniqueNewsSlug,
} from "@/lib/slug/unique-slug";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(request: NextRequest) {
  const user = await getAdminUser();
  if (!user) return unauthorizedResponse();

  try {
    const body = await request.json();
    const rawUrl = String(body.url || "").trim();
    const targetType = body.targetType || "auto"; // "auto" | "news" | "event" | "article"
    const force = Boolean(body.force);

    if (!rawUrl) {
      return NextResponse.json({ error: "Lütfen geçerli bir URL girin" }, { status: 400 });
    }

    let sourceUrl = rawUrl;
    if (isGoogleNewsArticleUrl(rawUrl)) {
      sourceUrl = await resolvePublisherUrl(rawUrl);
    }

    // 1. Fetch content from the page
    const fetched = await fetchUrlContent(sourceUrl);
    const title = fetched.pageTitle || "Kültür & Sanat İçeriği";
    const snippet = fetched.pageText?.slice(0, 1000) || "";
    const sourceName = new URL(sourceUrl).hostname.replace(/^www\./, "");

    // 2. Classify if auto
    let detectedType = targetType;
    let detectedCitySlug: string | null = null;

    if (targetType === "auto") {
      const classified = await classifyDiscoveryItem({
        title,
        snippet,
        sourceName,
      });
      detectedType = classified.content_type === "skip" ? "news" : classified.content_type;
      if (detectedType === "event" && isNonEventTitle(title)) {
        detectedType = "news";
      }
      detectedCitySlug = classified.city_slug;
    }

    // 2.5. Zero-token pre-AI duplicate check against existing news, events, and guides
    if (!force) {
      const duplicateMatch = await findExistingSiteMatch({
        title,
        sourceUrl,
        citySlug: detectedCitySlug,
      });
      if (duplicateMatch) {
        return NextResponse.json(
          {
            duplicateWarning: true,
            duplicate: duplicateMatch,
            error: `Sitede buna benzer bir içerik zaten bulunuyor: "${duplicateMatch.title}"`,
          },
          { status: 409 }
        );
      }
    }

    // 3. Process according to type
    if (detectedType === "event") {
      // Check if already exists
      const { data: existingEvent } = await supabaseAdmin
        .from("cultural_events")
        .select("slug, title")
        .eq("source_url", sourceUrl)
        .maybeSingle();

      if (existingEvent) {
        return NextResponse.json({
          success: true,
          type: "event",
          title: existingEvent.title,
          slug: existingEvent.slug,
          editUrl: `/yonetim/etkinlikler/${existingEvent.slug}/duzenle`,
        });
      }

      const imported = await importEventFromUrl(sourceUrl, {
        fallbackTitle: title,
        fallbackText: snippet,
      });

      const resolvedCity = normalizeCitySlug(imported.city_slug || detectedCitySlug);
      const safeTitle = cleanEventTitle(imported.title || title);
      const slug = await allocateUniqueEventSlug(safeTitle || "etkinlik", {
        citySlug: resolvedCity,
      });
      const safeEventType = sanitizeEventType(
        imported.event_type,
        `${safeTitle} ${snippet}`,
        safeTitle
      );

      const storedCoverImage = await ensureStoredCoverImage(
        imported.cover_image || null,
        "events",
        slug
      );
      let finalCover = await resolveArtistOrEventCover({
        title: safeTitle,
        summary: imported.summary || snippet,
        event_type: safeEventType,
        sourceCover: storedCoverImage,
        slug,
      });

      if (!finalCover && safeEventType !== "konser") {
        const fallbackCover = await resolveFallbackCulturalImage({
          title: safeTitle,
          cityName: getCityName(resolvedCity),
          category: "kultur_sanat",
        });
        finalCover = await ensureStoredCoverImage(fallbackCover, "events", slug);
      }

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
        status: "pending_review",
        source_name: sourceName,
        source_url: sourceUrl,
        ticket_url: imported.ticket_url || null,
        city_slug: resolvedCity,
        venue_name: imported.venue_name || null,
        starts_at: resolvedDates.starts_at,
        ends_at: resolvedDates.ends_at,
        cover_image: finalCover,
        meta_title: formatSeoTitle(
          imported.meta_title || safeTitle,
          SEO_LIMITS.metaTitle.max
        ),
        meta_description: formatSeoDescription(
          imported.meta_description || cleanSummary || safeTitle,
          SEO_LIMITS.metaDescription.max
        ),
        raw_payload: {
          image_urls: imported.image_urls,
          source_url: sourceUrl,
          is_free: Boolean(imported.is_free),
        },
        updated_at: new Date().toISOString(),
      };

      let { data, error } = await supabaseAdmin
        .from("cultural_events")
        .insert(insertRow)
        .select("slug")
        .single();

      if (error && isEventTypeCheckError(error)) {
        const retryRes = await supabaseAdmin
          .from("cultural_events")
          .insert(withEventTypeCheckFallback(insertRow))
          .select("slug")
          .single();
        data = retryRes.data;
        error = retryRes.error;
      }

      if (error || !data) throw new Error(error?.message || "Etkinlik kaydedilemedi");

      return NextResponse.json({
        success: true,
        type: "event",
        title: imported.title || title,
        slug: data.slug,
        editUrl: `/yonetim/etkinlikler/${data.slug}/duzenle`,
      });
    }

    if (detectedType === "article") {
      const { data: existingArticle } = await supabaseAdmin
        .from("articles")
        .select("slug, title")
        .eq("slug", slugify(title))
        .maybeSingle();

      if (existingArticle) {
        return NextResponse.json({
          success: true,
          type: "article",
          title: existingArticle.title,
          slug: existingArticle.slug,
          editUrl: `/yonetim/yazilar/${existingArticle.slug}/duzenle`,
        });
      }

      const draft = await generateArticleDraft({
        topic: title,
        sourceUrl,
        fallbackText: snippet,
        type: "guide",
      });

      const baseSlug = slugify(draft.title || title || "yazi");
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

      const storedCoverImage = await ensureStoredCoverImage(draft.cover_image, "articles", slug);

      const articleInsertBase = {
        title: draft.title || title,
        slug,
        excerpt: draft.excerpt,
        content: draft.content,
        cover_image: storedCoverImage,
        city_slug: normalizeCitySlug(detectedCitySlug),
        meta_title: draft.meta_title,
        meta_description: draft.meta_description,
        is_published: false,
        updated_at: new Date().toISOString(),
      };

      let { data, error } = await supabaseAdmin
        .from("articles")
        .insert({
          ...articleInsertBase,
          reaction_keys: normalizeReactionKeys(draft.reaction_keys),
        })
        .select("slug")
        .single();

      if (
        error &&
        error.code === "42703" &&
        (error.message || "").includes("reaction_keys")
      ) {
        const retry = await supabaseAdmin
          .from("articles")
          .insert(articleInsertBase)
          .select("slug")
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error || !data) throw new Error(error?.message || "Yazı kaydedilemedi");

      return NextResponse.json({
        success: true,
        type: "article",
        title: draft.title || title,
        slug: data.slug,
        editUrl: `/yonetim/yazilar/${data.slug}/duzenle`,
      });
    }

    // Default: Kültür Haberi
    // Check if already exists with this source_url
    const { data: existingNews } = await supabaseAdmin
      .from("cultural_news")
      .select("slug, title")
      .eq("source_url", sourceUrl)
      .maybeSingle();

    if (existingNews) {
      return NextResponse.json({
        success: true,
        type: "news",
        title: existingNews.title,
        slug: existingNews.slug,
        editUrl: `/yonetim/haberler/${existingNews.slug}/duzenle`,
      });
    }

    const draft = await generateNewsDraft({
      topic: title,
      sourceUrl,
      fallbackText: snippet,
    });

    const cleanTitle = cleanPublisherText(draft.title || title || "Kültür Haberi");
    const slug = await allocateUniqueNewsSlug(cleanTitle);

    const storedCoverImage = await ensureStoredCoverImage(draft.cover_image, "news", slug);

    const normalizedTags = normalizeTags(draft.tags);
    const normalizedKeyPoints = normalizeKeyPoints(draft.key_points);
    const normalizedReactionKeys = normalizeReactionKeys(draft.reaction_keys);
    const insertBase = {
      title: cleanTitle,
      slug,
      summary: cleanPublisherText(draft.summary) || cleanTitle,
      content: draft.content,
      cover_image: storedCoverImage,
      category: draft.category || "genel",
      city_slug: normalizeCitySlug(detectedCitySlug),
      source_name: sourceName,
      source_url: sourceUrl,
      is_published: false,
      updated_at: new Date().toISOString(),
    };

    let insertPayload: Record<string, unknown> = {
      ...insertBase,
      tags: normalizedTags.tags,
      tag_slugs: normalizedTags.tagSlugs,
      key_points: normalizedKeyPoints,
      reaction_keys: normalizedReactionKeys,
    };

    let { data, error } = await supabaseAdmin
      .from("cultural_news")
      .insert(insertPayload)
      .select("slug")
      .single();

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
        .select("slug")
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
        .select("slug")
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error || !data) {
      if (error?.message?.includes("cultural_news") || error?.message?.includes("schema cache")) {
        throw new Error(
          "Veritabanında 'cultural_news' tablosu eksik. Lütfen Supabase SQL Editor'da '015_cultural_news.sql' çalıştırın."
        );
      }
      throw new Error(error?.message || "Haber kaydedilemedi");
    }

    return NextResponse.json({
      success: true,
      type: "news",
      title: draft.title || title,
      slug: data.slug,
      editUrl: `/yonetim/haberler/${data.slug}/duzenle`,
    });
  } catch (err: any) {
    console.error("Universal URL import error:", err);
    return NextResponse.json(
      { error: err.message || "URL içe aktarma işlemi başarısız oldu" },
      { status: 500 }
    );
  }
}
