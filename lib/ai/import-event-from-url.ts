import {
  buildTextFromFallback,
  fetchUrlContent,
  type ExtractedJsonLdEvent,
} from "@/lib/ai/fetch-url-content";
import type { ExtractedBodyImage } from "@/lib/ai/extract-page-images";
import { uploadAndInjectInlineImages } from "@/lib/ai/inline-media";
import { normalizeUrlContent } from "@/lib/ai/normalize-event";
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
  const media = await uploadEventImagesFromUrls(imageUrls, eventSlug);

  // Inject genuine in-body WebP images (only bodyImages for concerts per AGENTS.md)
  const isConcert =
    normalized.event_type === "konser" ||
    (normalized.title || pageTitle || "").toLowerCase().includes("konser");

  let finalDescription = normalized.description || "";
  let uploadedInlineImages: string[] = [];
  let injectedCount = 0;

  if (
    finalDescription.trim() &&
    (bodyImages.length > 0 || (!isConcert && imageUrls.length > 1))
  ) {
    const inlineMedia = await uploadAndInjectInlineImages({
      content: finalDescription,
      title: normalized.title || pageTitle || "Kültür Etkinliği",
      folder: "events",
      slug: eventSlug,
      bodyImages,
      fallbackImageUrls: isConcert ? [] : imageUrls,
      excludeUrls: [imageUrls[0], media.coverImage],
      maxImages: 2,
    });
    finalDescription = inlineMedia.content;
    uploadedInlineImages = inlineMedia.uploadedInlineImages;
    injectedCount = inlineMedia.injectedCount;
  }

  return {
    ...normalized,
    description: finalDescription,
    source_url: sourceUrl,
    ticket_url: cleanTicketUrl(normalized.ticket_url, sourceUrl),
    cover_image: media.coverImage,
    image_urls: media.uploadedImages,
    inline_images: uploadedInlineImages,
    inline_image_count: injectedCount,
  };
}
