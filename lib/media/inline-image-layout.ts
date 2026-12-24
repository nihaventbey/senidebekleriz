export type InlineImageSize = "sm" | "md" | "lg" | "full";
export type InlineImageAlign = "left" | "center" | "right";

export type InlineImageLayout = {
  size: InlineImageSize;
  align: InlineImageAlign;
};

export const INLINE_IMAGE_SIZE_OPTIONS: Array<{
  key: InlineImageSize;
  label: string;
  shortLabel: string;
  percentLabel: string;
}> = [
  { key: "sm", label: "Küçük (%42)", shortLabel: "Küçük", percentLabel: "%42" },
  { key: "md", label: "Orta (%65)", shortLabel: "Orta", percentLabel: "%65" },
  { key: "lg", label: "Büyük (%85)", shortLabel: "Büyük", percentLabel: "%85" },
  { key: "full", label: "Tam (%100)", shortLabel: "Tam", percentLabel: "%100" },
];

export const INLINE_IMAGE_ALIGN_OPTIONS: Array<{
  key: InlineImageAlign;
  label: string;
}> = [
  { key: "left", label: "Sol" },
  { key: "center", label: "Orta" },
  { key: "right", label: "Sağ" },
];

const VALID_SIZES = new Set<string>(["sm", "md", "lg", "full"]);
const VALID_ALIGNS = new Set<string>(["left", "center", "right"]);

export function parseInlineImageLayout(rawUrl: string | null | undefined): {
  src: string;
  size: InlineImageSize;
  align: InlineImageAlign;
  hasCustomLayout: boolean;
} {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) {
    return { src: "", size: "full", align: "center", hasCustomLayout: false };
  }

  const hashIdx = trimmed.indexOf("#");
  if (hashIdx === -1) {
    return { src: trimmed, size: "full", align: "center", hasCustomLayout: false };
  }

  const baseSrc = trimmed.slice(0, hashIdx);
  // HTML sanitizers encode `&` as `&amp;` inside `src="..."` attributes
  const hashPart = trimmed.slice(hashIdx + 1).replace(/&amp;/gi, "&");
  const params = new URLSearchParams(hashPart);

  const rawSize = params.get("size")?.toLowerCase() || "";
  const rawAlign = params.get("align")?.toLowerCase() || "";
  const hasSize = VALID_SIZES.has(rawSize);
  const hasAlign = VALID_ALIGNS.has(rawAlign);

  if (!hasSize && !hasAlign) {
    return { src: trimmed, size: "full", align: "center", hasCustomLayout: false };
  }

  // Keep any non-layout hash params (e.g. #pos=50,22) if present
  params.delete("size");
  params.delete("align");
  const remainingHash = params.toString();
  const cleanSrc = remainingHash ? `${baseSrc}#${remainingHash}` : baseSrc;

  return {
    src: cleanSrc,
    size: hasSize ? (rawSize as InlineImageSize) : "full",
    align: hasAlign ? (rawAlign as InlineImageAlign) : "center",
    hasCustomLayout: true,
  };
}

export function applyInlineImageLayout(
  rawUrl: string,
  layout: Partial<InlineImageLayout>
): string {
  const parsed = parseInlineImageLayout(rawUrl);
  const size: InlineImageSize =
    layout.size && VALID_SIZES.has(layout.size) ? layout.size : parsed.size;
  const align: InlineImageAlign =
    layout.align && VALID_ALIGNS.has(layout.align) ? layout.align : parsed.align;

  const base = parsed.src;
  if (!base) return "";

  if (size === "full" && align === "center") {
    return base;
  }

  const hashIdx = base.indexOf("#");
  const beforeHash = hashIdx === -1 ? base : base.slice(0, hashIdx);
  const params = new URLSearchParams(hashIdx === -1 ? "" : base.slice(hashIdx + 1));
  if (size !== "full") params.set("size", size);
  if (align !== "center") params.set("align", align);
  const qs = params.toString();
  return qs ? `${beforeHash}#${qs}` : beforeHash;
}

export type MarkdownInlineImageEntry = {
  index: number;
  alt: string;
  rawUrl: string;
  src: string;
  size: InlineImageSize;
  align: InlineImageAlign;
};

export function extractMarkdownImages(markdown: string): MarkdownInlineImageEntry[] {
  if (!markdown) return [];
  const regex = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  const results: MarkdownInlineImageEntry[] = [];
  let idx = 0;

  for (const match of markdown.matchAll(regex)) {
    const alt = (match[1] || "").trim();
    const rawUrl = (match[2] || "").trim();
    const cleanTarget =
      rawUrl.startsWith("<") && rawUrl.endsWith(">")
        ? rawUrl.slice(1, -1).trim()
        : rawUrl;
    const parsed = parseInlineImageLayout(cleanTarget);
    results.push({
      index: idx,
      alt,
      rawUrl: cleanTarget,
      src: parsed.src,
      size: parsed.size,
      align: parsed.align,
    });
    idx += 1;
  }

  return results;
}

export function updateMarkdownImageLayoutAtIndex(
  markdown: string,
  targetIndex: number,
  layout: Partial<InlineImageLayout>
): string {
  if (!markdown || targetIndex < 0) return markdown;
  let currentIndex = 0;

  return markdown.replace(
    /!\[([^\]]*)\]\(([^)\s]+)(\s+"[^"]*")?\)/g,
    (full, alt: string, rawTarget: string, optionalTitle?: string) => {
      const matchIndex = currentIndex;
      currentIndex += 1;
      if (matchIndex !== targetIndex) return full;

      const cleanTarget =
        rawTarget.startsWith("<") && rawTarget.endsWith(">")
          ? rawTarget.slice(1, -1).trim()
          : rawTarget.trim();
      const updatedUrl = applyInlineImageLayout(cleanTarget, layout);
      return `![${alt}](${updatedUrl}${optionalTitle || ""})`;
    }
  );
}
