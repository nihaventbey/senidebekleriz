export type ExternalMarkdownImage = {
  alt: string;
  url: string;
};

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
