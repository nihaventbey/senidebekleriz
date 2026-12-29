export type ExternalMarkdownImage = {
  alt: string;
  url: string;
};

export type MarkdownImageOccurrence = {
  index: number;
  alt: string;
  url: string;
  title?: string;
  raw: string;
  start: number;
  end: number;
};

const MARKDOWN_IMAGE_MATCH_REGEX =
  /!\[([^\]]*)\]\(([^)\s]+)(\s+"([^"]*)")?\)/g;

function unwrapAngleBracketUrl(rawTarget: string): string {
  const trimmed = rawTarget.trim();
  if (trimmed.startsWith("<") && trimmed.endsWith(">")) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function cleanupBlankLines(markdown: string): string {
  return markdown
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\n+/, "")
    .replace(/\n+$/, "");
}

/**
 * Extracts all Markdown images (`![alt](url "title?")`) in document order with offsets.
 */
export function extractMarkdownImages(
  markdown: string
): MarkdownImageOccurrence[] {
  if (!markdown) return [];

  const results: MarkdownImageOccurrence[] = [];
  const regex = new RegExp(MARKDOWN_IMAGE_MATCH_REGEX.source, "g");
  let index = 0;

  for (const match of markdown.matchAll(regex)) {
    const start = match.index ?? -1;
    if (start < 0) continue;
    const raw = match[0];
    const alt = (match[1] || "").trim();
    const url = unwrapAngleBracketUrl(match[2] || "");
    const title = match[4];

    results.push({
      index,
      alt,
      url,
      ...(title !== undefined ? { title } : {}),
      raw,
      start,
      end: start + raw.length,
    });
    index++;
  }

  return results;
}

/**
 * Removes the Markdown image at the given 0-based index and collapses extra blank lines.
 */
export function removeMarkdownImageAtIndex(
  markdown: string,
  index: number
): string {
  if (!markdown || !Number.isInteger(index) || index < 0) return markdown;

  const images = extractMarkdownImages(markdown);
  const target = images[index];
  if (!target) return markdown;

  const before = markdown.slice(0, target.start);
  const after = markdown.slice(target.end);

  const isStandaloneLine =
    (before === "" || /\n[ \t]*$/.test(before)) &&
    (after === "" || /^[ \t]*\r?\n/.test(after));

  let combined: string;
  if (isStandaloneLine) {
    const trimmedBefore = before.replace(/[ \t]*$/, "");
    const trimmedAfter = after.replace(/^[ \t]*\r?\n/, "");
    combined = `${trimmedBefore}${trimmedAfter}`;
  } else {
    combined = `${before}${after}`;
  }

  return cleanupBlankLines(combined);
}

/**
 * Replaces the URL (and optionally alt text) of the Markdown image at the given 0-based index.
 */
export function replaceMarkdownImageAtIndex(
  markdown: string,
  index: number,
  newUrl: string,
  newAlt?: string
): string {
  if (!markdown || !Number.isInteger(index) || index < 0 || !newUrl.trim()) {
    return markdown;
  }

  const images = extractMarkdownImages(markdown);
  const target = images[index];
  if (!target) return markdown;

  const alt = newAlt !== undefined ? newAlt : target.alt;
  const titleSuffix = target.title !== undefined ? ` "${target.title}"` : "";
  const replacement = `![${alt}](${newUrl.trim()}${titleSuffix})`;

  return `${markdown.slice(0, target.start)}${replacement}${markdown.slice(target.end)}`;
}

/**
 * Removes all Markdown images from the document and cleans up adjacent blank lines.
 */
export function removeAllMarkdownImages(markdown: string): string {
  if (!markdown) return markdown;

  const images = extractMarkdownImages(markdown);
  if (images.length === 0) return markdown;

  let current = markdown;
  for (let i = images.length - 1; i >= 0; i--) {
    current = removeMarkdownImageAtIndex(current, i);
  }
  return cleanupBlankLines(current);
}

export function isStoredSupabaseWebpUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  const baseUrl = trimmed.split("#")[0]?.split("?")[0]?.toLowerCase() || "";
  if (!baseUrl.endsWith(".webp")) return false;

  const supabaseHost = (process.env.NEXT_PUBLIC_SUPABASE_URL || "")
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "")
    .toLowerCase();

  if (supabaseHost && trimmed.toLowerCase().includes(supabaseHost)) {
    return trimmed.includes("/storage/v1/object/public/media/");
  }

  return trimmed.includes(".supabase.co/storage/v1/object/public/media/");
}

/**
 * Extracts unique external HTTP(S) image URLs referenced via Markdown `![alt](url)` syntax
 * that are not yet stored as WebP in Supabase Storage `media`.
 */
export function extractExternalMarkdownImageUrls(
  markdown: string
): ExternalMarkdownImage[] {
  if (!markdown) return [];

  const regex = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  const seen = new Set<string>();
  const results: ExternalMarkdownImage[] = [];

  for (const match of markdown.matchAll(regex)) {
    const alt = (match[1] || "").trim();
    let url = (match[2] || "").trim();
    if (url.startsWith("<") && url.endsWith(">")) {
      url = url.slice(1, -1).trim();
    }
    if (!/^https?:\/\//i.test(url)) continue;
    if (isStoredSupabaseWebpUrl(url)) continue;
    if (seen.has(url)) continue;

    seen.add(url);
    results.push({ alt, url });
  }

  return results;
}

export function replaceMarkdownImageUrl(
  markdown: string,
  oldUrl: string,
  newUrl: string
): string {
  if (!markdown || !oldUrl || !newUrl) return markdown;

  return markdown.replace(
    /!\[([^\]]*)\]\(([^)\s]+)(\s+"[^"]*")?\)/g,
    (full, alt: string, rawTarget: string, optionalTitle?: string) => {
      const cleanTarget =
        rawTarget.startsWith("<") && rawTarget.endsWith(">")
          ? rawTarget.slice(1, -1).trim()
          : rawTarget.trim();

      if (cleanTarget !== oldUrl) {
        return full;
      }

      return `![${alt}](${newUrl}${optionalTitle || ""})`;
    }
  );
}

export function insertTextAtCursor(
  text: string,
  snippet: string,
  selectionStart?: number | null,
  selectionEnd?: number | null
): { value: string; nextCursor: number } {
  const source = text || "";

  if (
    typeof selectionStart === "number" &&
    Number.isFinite(selectionStart) &&
    selectionStart >= 0
  ) {
    const start = Math.min(Math.max(0, Math.floor(selectionStart)), source.length);
    const rawEnd =
      typeof selectionEnd === "number" && Number.isFinite(selectionEnd)
        ? Math.floor(selectionEnd)
        : start;
    const end = Math.min(Math.max(start, rawEnd), source.length);

    const before = source.slice(0, start);
    const after = source.slice(end);
    const nextValue = `${before}${snippet}${after}`;
    return {
      value: nextValue,
      nextCursor: start + snippet.length,
    };
  }

  const trimmedBase = source.replace(/\s+$/, "");
  const trimmedSnippet = snippet.trim();
  const nextValue = trimmedBase
    ? `${trimmedBase}\n\n${trimmedSnippet}\n`
    : `${trimmedSnippet}\n`;

  return {
    value: nextValue,
    nextCursor: nextValue.length,
  };
}
