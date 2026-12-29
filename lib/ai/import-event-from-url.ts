import {
  buildTextFromFallback,
  fetchUrlContent,
  type ExtractedJsonLdEvent,
} from "@/lib/ai/fetch-url-content";
import type { ExtractedBodyImage } from "@/lib/ai/extract-page-images";
import { normalizeUrlContent } from "@/lib/ai/normalize-event";
import {
  buildMediaTriageCandidates,
  type MediaTriageCoverSource,
  type MediaTriageMeta,
} from "@/lib/media/media-triage";
import { slugify } from "@/lib/slugify";
import { uploadEventImagesFromUrls } from "@/lib/storage/upload-image-from-url";
import { cleanTicketUrl } from "@/lib/events/ticket-url";

export type ImportEventFromUrlOptions = {
  fallbackTitle?: string | null;
  fallbackText?: string | null;
};

export async function importEventFromUrl(
  url: string,
  options?: ImportEventFromUrlOptions
) {
  let sourceUrl = url;
  let pageTitle = options?.fallbackTitle || undefined;
  let pageText = "";
  let imageUrls: string[] = [];
  let bodyImages: ExtractedBodyImage[] = [];
  let ogImageUrls: string[] = [];
  let jsonLdImageUrls: string[] = [];
  let publishedAt: string | undefined;
  let jsonLdEvent: ExtractedJsonLdEvent | undefined;

  const fallbackText = buildTextFromFallback({
    title: options?.fallbackTitle,
    text: options?.fallbackText,
  });

  try {
    const fetched = await fetchUrlContent(url, {
      maxTextLength: 8000,
      userAgent: "SeniDeBekleriz/1.0 (cultural events aggregator)",
      fallbackText: options?.fallbackText || undefined,
      minTextLength: fallbackText.length >= 40 ? 40 : 80,
    });

    sourceUrl = fetched.url;
    pageTitle = fetched.pageTitle || pageTitle;
    pageText = fetched.pageText;
    imageUrls = fetched.imageUrls;
    bodyImages = fetched.bodyImages || [];
    ogImageUrls = fetched.ogImageUrls || [];
    jsonLdImageUrls = fetched.jsonLdImageUrls || [];
    publishedAt = fetched.publishedAt;
    jsonLdEvent = fetched.jsonLdEvent;
  } catch {
    pageText = fallbackText || options?.fallbackTitle || "Kültür ve sanat etkinliği";
    pageTitle = pageTitle || options?.fallbackTitle || undefined;
  }

  if (!pageText || pageText.trim().length === 0) {
    pageText = pageTitle || "Kültür etkinliği duyurusu ve detayları.";
  }

  const normalized = await normalizeUrlContent({
    url: sourceUrl,
    pageTitle,
    pageText,
    publishedAt,
    jsonLdEvent,
  });

  const eventSlug = slugify(normalized.title || pageTitle || "event");
  const coverCandidate = imageUrls[0] || null;
  const media = coverCandidate
    ? await uploadEventImagesFromUrls([coverCandidate], eventSlug)
    : { coverImage: null, uploadedImages: [] as string[] };

  let coverSource: MediaTriageCoverSource = "none";
  if (media.coverImage && coverCandidate) {
    if (ogImageUrls.includes(coverCandidate)) {
      coverSource = "og";
    } else if (jsonLdImageUrls.includes(coverCandidate)) {
      coverSource = "jsonld";
    } else {
      coverSource = "body";
    }
  }

  const isConcert =
    normalized.event_type === "konser" ||
    (normalized.title || pageTitle || "").toLowerCase().includes("konser");

  const candidates = buildMediaTriageCandidates({
    ogUrls: ogImageUrls,
    jsonLdUrls: jsonLdImageUrls,
    bodyImages,
    extraUrls: isConcert ? [] : imageUrls,
    coverUrl: coverCandidate,
  });

  const mediaTriage: MediaTriageMeta = {
    reviewed_at: null,
    cover_source: coverSource,
    ...(candidates.length > 0 ? { candidates } : {}),
  };

  // Never auto-inject unverified inline images into event drafts; expose verified candidates via mediaTriage.
  const finalDescription = normalized.description || "";

  return {
    ...normalized,
    description: finalDescription,
    source_url: sourceUrl,
    ticket_url: cleanTicketUrl(normalized.ticket_url, sourceUrl),
    cover_image: media.coverImage,
    image_urls: media.uploadedImages,
    inline_images: [] as string[],
    inline_image_count: 0,
    mediaTriage,
  };
}
