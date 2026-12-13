import {
  filterImageCandidatesBySize,
  normalizeImageIdentityKey,
  type ExtractedBodyImage,
} from "@/lib/ai/extract-page-images";
import {
  safePathSegment,
  uploadImageFromUrl,
} from "@/lib/storage/upload-image-from-url";

export type InlineImageSpec = {
  url: string;
  alt?: string;
};

/**
 * Replaces source image URLs found directly in markdown with their uploaded Supabase WebP URLs.
 */
export function replaceSourceImageUrls(
  content: string,
  sourceUrls: string[],
  uploadedUrls: string[]
): string {
  let result = content;

  for (let i = 0; i < sourceUrls.length && i < uploadedUrls.length; i++) {
    const from = sourceUrls[i];
    const to = uploadedUrls[i];
    if (!from || !to || from === to) continue;
    result = result.split(from).join(to);
  }

  return result;
}

function normalizeImageInputList(
  images: Array<string | InlineImageSpec>
): InlineImageSpec[] {
  return images
    .map((item) => (typeof item === "string" ? { url: item } : item))
    .filter((item) => Boolean(item.url && item.url.trim()));
}

function buildInlineAltText(
  alt: string | undefined,
  title: string,
  index: number
): string {
  const cleanedAlt = alt?.replace(/[\[\]]/g, " ").replace(/\s+/g, " ").trim();
  if (
    cleanedAlt &&
    cleanedAlt.length >= 6 &&
    cleanedAlt.length <= 140 &&
    !/^(?:img[-_]?\d+|dsc[-_]?\d+|image\d*|foto(?:ğraf)?|photo\d*)$/i.test(
      cleanedAlt
    )
  ) {
    return cleanedAlt;
  }

  const safeTitle =
    title.replace(/[\[\]]/g, " ").replace(/\s+/g, " ").trim() || "Kültür İçeriği";
  return `${safeTitle} — Görsel ${index + 1}`;
}

/**
 * Injects inline Markdown images cleanly between ## sections (or balanced paragraphs)
 * without repeating already-present URLs or crowding thin/short drafts.
 */
export function injectInlineImages(
  content: string,
  images: Array<string | InlineImageSpec>,
  title: string,
  options?: { maxImages?: number }
): string {
  const trimmedContent = content.trim();
  if (!trimmedContent) return content;

  const specs = normalizeImageInputList(images);
  if (specs.length === 0) return content;

  const existingUrls = new Set(
    [...trimmedContent.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((m) =>
      normalizeImageIdentityKey(m[1])
    )
  );

  const uniqueNewImages = specs.filter((img) => {
    const key = normalizeImageIdentityKey(img.url);
    if (!key || existingUrls.has(key)) return false;
    existingUrls.add(key);
    return true;
  });

  const maxImages = options?.maxImages ?? uniqueNewImages.length;
  const toInject = uniqueNewImages.slice(0, maxImages);
  if (toInject.length === 0) return content;

  const blocks = trimmedContent
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const proseBlocks = blocks.filter(
    (b) => !/^#{1,6}\s+/.test(b) && !/^!\[/.test(b)
  );
  const proseLength = proseBlocks.join(" ").length;

  // Guard against crowding thin 1-paragraph / short blurbs with inline images
  if (proseBlocks.length < 2 || proseLength < 280) {
    return content;
  }

  // Find candidate insertion slots (block indices AFTER which an image looks natural):
  // 1. Prefer the block immediately after each ## heading (excluding top-of-document)
  const headingSlots: number[] = [];
  for (let i = 1; i < blocks.length; i++) {
    if (/^##\s+/.test(blocks[i])) {
      const targetSlot =
        i + 1 < blocks.length && !/^#{1,6}\s+/.test(blocks[i + 1]) ? i + 1 : i;
      headingSlots.push(targetSlot);
    }
  }

  // 2. Fallback/supplement with evenly spaced prose slots after the lead paragraph (never before block 0)
  const fallbackSlots: number[] = [];
  const step = Math.max(2, Math.floor(blocks.length / (toInject.length + 1)));
  for (let i = Math.max(1, step - 1); i < blocks.length - 1; i += step) {
    fallbackSlots.push(i);
  }
  if (fallbackSlots.length === 0 && blocks.length >= 2) {
    fallbackSlots.push(1);
  }

  const chosenSlots: number[] = [];
  const usedSlots = new Set<number>();

  const tryAddSlot = (slot: number) => {
    if (chosenSlots.length >= toInject.length) return;
    if (slot < 0 || slot >= blocks.length) return;
    // Avoid placing right next to another image slot or right before a heading if avoidable
    if (usedSlots.has(slot) || usedSlots.has(slot - 1)) return;
    if (/^!\[/.test(blocks[slot])) return;
    usedSlots.add(slot);
    chosenSlots.push(slot);
  };

  for (const slot of headingSlots) tryAddSlot(slot);
  for (const slot of fallbackSlots) tryAddSlot(slot);

  // If still short (e.g. only 2-3 blocks), place after the penultimate/middle non-image block
  if (chosenSlots.length < toInject.length) {
    for (let i = 1; i < blocks.length; i++) {
      if (chosenSlots.length >= toInject.length) break;
      if (!usedSlots.has(i) && !/^#{1,6}\s+/.test(blocks[i]) && !/^!\[/.test(blocks[i])) {
        usedSlots.add(i);
        chosenSlots.push(i);
      }
    }
  }

  if (chosenSlots.length === 0) return content;

  chosenSlots.sort((a, b) => a - b);

  const slotToMarkdown = new Map<number, string>();
  chosenSlots.forEach((slotIdx, imgIdx) => {
    const img = toInject[imgIdx];
    if (!img) return;
    const alt = buildInlineAltText(img.alt, title, imgIdx);
    slotToMarkdown.set(slotIdx, `![${alt}](${img.url})`);
  });

  const rebuilt: string[] = [];
  blocks.forEach((block, idx) => {
    rebuilt.push(block);
    const mdImage = slotToMarkdown.get(idx);
    if (mdImage) {
      rebuilt.push(mdImage);
    }
  });

  return rebuilt.join("\n\n");
}

export type UploadAndInjectInlineImagesOptions = {
  content: string;
  title: string;
  folder: "news" | "events" | "articles";
  slug: string;
  bodyImages?: ExtractedBodyImage[];
  fallbackImageUrls?: string[];
  excludeUrls?: Array<string | null | undefined>;
  maxImages: number;
};

export type UploadAndInjectInlineImagesResult = {
  content: string;
  uploadedInlineImages: string[];
  injectedCount: number;
};

/**
 * Filters, converts to clean WebP (via Supabase Storage media bucket), deduplicates against cover,
 * and injects in-body images into generated Markdown content.
 */
export async function uploadAndInjectInlineImages(
  options: UploadAndInjectInlineImagesOptions
): Promise<UploadAndInjectInlineImagesResult> {
  const {
    content,
    title,
    folder,
    slug,
    bodyImages = [],
    fallbackImageUrls = [],
    excludeUrls = [],
    maxImages,
  } = options;

  if (!content.trim() || maxImages <= 0) {
    return { content, uploadedInlineImages: [], injectedCount: 0 };
  }

  const proseBlocks = content
    .trim()
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter((b) => b && !/^#{1,6}\s+/.test(b) && !/^!\[/.test(b));
  if (proseBlocks.length < 2 || proseBlocks.join(" ").length < 280) {
    return { content, uploadedInlineImages: [], injectedCount: 0 };
  }

  const excludedKeys = new Set(
    excludeUrls
      .filter((u): u is string => Boolean(u && u.trim()))
      .map((u) => normalizeImageIdentityKey(u))
      .filter(Boolean)
  );

  // Build candidate pool: prioritize article/event body images, keep alt text paired
  const candidateMap = new Map<string, InlineImageSpec>();
  for (const img of bodyImages) {
    const key = normalizeImageIdentityKey(img.url);
    if (!key || excludedKeys.has(key) || candidateMap.has(key)) continue;
    candidateMap.set(key, { url: img.url, alt: img.alt });
  }

  // Only consider fallbackImageUrls beyond index 0 when bodyImages yielded nothing
  if (candidateMap.size === 0 && fallbackImageUrls.length > 1) {
    for (const url of fallbackImageUrls.slice(1)) {
      const key = normalizeImageIdentityKey(url);
      if (!key || excludedKeys.has(key) || candidateMap.has(key)) continue;
      candidateMap.set(key, { url });
    }
  }

  const rawCandidates = [...candidateMap.values()];
  if (rawCandidates.length === 0) {
    return { content, uploadedInlineImages: [], injectedCount: 0 };
  }

  const filteredUrls = await filterImageCandidatesBySize(
    rawCandidates.map((c) => c.url)
  );
  const altByKey = new Map(
    rawCandidates.map((c) => [normalizeImageIdentityKey(c.url), c.alt])
  );

  const safeSlug = safePathSegment(slug) || "icerik";
  const sourceUrls: string[] = [];
  const uploadedSpecs: InlineImageSpec[] = [];

  for (const url of filteredUrls.slice(0, maxImages + 2)) {
    if (uploadedSpecs.length >= maxImages) break;
    const fileIndex = uploadedSpecs.length + 1;
    const publicUrl = await uploadImageFromUrl(
      url,
      `${folder}/${safeSlug}-inline-${fileIndex}`
    );
    if (!publicUrl) continue;

    const uploadedKey = normalizeImageIdentityKey(publicUrl);
    if (excludedKeys.has(uploadedKey)) continue;

    sourceUrls.push(url);
    uploadedSpecs.push({
      url: publicUrl,
      alt: altByKey.get(normalizeImageIdentityKey(url)),
    });
  }

  if (uploadedSpecs.length === 0) {
    return { content, uploadedInlineImages: [], injectedCount: 0 };
  }

  const uploadedUrls = uploadedSpecs.map((s) => s.url);
  const mappedContent = replaceSourceImageUrls(content, sourceUrls, uploadedUrls);
  const finalContent = injectInlineImages(mappedContent, uploadedSpecs, title, {
    maxImages,
  });

  const injectedCount = uploadedUrls.filter((u) =>
    finalContent.includes(u)
  ).length;

  return {
    content: finalContent,
    uploadedInlineImages: uploadedUrls,
    injectedCount,
  };
}
