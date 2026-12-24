import { parseInlineImageLayout } from "@/lib/media/inline-image-layout";

const FORBIDDEN_TYPOGRAPHY_TAGS = new Set([
  "code",
  "pre",
  "script",
  "style",
  "kbd",
  "samp",
  "textarea",
]);

const BLOCK_RESET_TAGS = new Set([
  "p",
  "li",
  "blockquote",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "td",
  "th",
  "figcaption",
  "div",
  "section",
  "article",
]);

const VOID_TAGS = new Set(["br", "hr", "img", "meta", "link", "input", "source"]);

function isWordLikeBefore(char: string | undefined): boolean {
  if (!char) return false;
  return /[\p{L}\p{N}.,!?;:…)\]]/u.test(char);
}

function buildLayoutClasses(size: string, align: string): string {
  return `editorial-figure editorial-img-size-${size} editorial-img-align-${align}`;
}

function stripLayoutHashFromImgTag(imgTag: string): {
  tag: string;
  size: string;
  align: string;
  hasCustomLayout: boolean;
} {
  const srcMatch = imgTag.match(/\bsrc=(["'])([^"']+)\1/i);
  if (!srcMatch) {
    return { tag: imgTag, size: "full", align: "center", hasCustomLayout: false };
  }
  const parsed = parseInlineImageLayout(srcMatch[2]);
  if (!parsed.hasCustomLayout) {
    return { tag: imgTag, size: "full", align: "center", hasCustomLayout: false };
  }
  const cleanedTag = imgTag.replace(srcMatch[0], `src=${srcMatch[1]}${parsed.src}${srcMatch[1]}`);
  return {
    tag: cleanedTag,
    size: parsed.size,
    align: parsed.align,
    hasCustomLayout: true,
  };
}

/**
 * Promotes standalone Markdown images immediately followed by a single-line italic
 * paragraph caption into a semantic `<figure>` / `<figcaption>` block, and applies
 * non-destructive `#size=sm|md|lg|full&align=left|center|right` layout classes while
 * stripping layout hashes from `<img src>` so SEO/CDN/Lightbox get clean URLs.
 */
export function promoteMarkdownImageCaptions(html: string): string {
  if (!html || !html.includes("<img")) return html;

  // 1. Standalone image followed immediately by italic caption paragraph
  let next = html.replace(
    /<p>\s*(<img\b[^>]*>)\s*<\/p>\s*<p>\s*<em>([^<\n]{2,220})<\/em>\s*<\/p>/gi,
    (_, imgTag: string, caption: string) => {
      const processed = stripLayoutHashFromImgTag(imgTag);
      const cls = processed.hasCustomLayout
        ? buildLayoutClasses(processed.size, processed.align)
        : "editorial-figure";
      return `<figure class="${cls}">${processed.tag}<figcaption>${caption}</figcaption></figure>`;
    }
  );

  // 2. Standalone image without caption that carries `#size=...` or `#align=...`
  next = next.replace(
    /<p>\s*(<img\b[^>]*>)\s*<\/p>/gi,
    (full, imgTag: string) => {
      const processed = stripLayoutHashFromImgTag(imgTag);
      if (!processed.hasCustomLayout) return full;
      const cls = buildLayoutClasses(processed.size, processed.align);
      return `<figure class="${cls}">${processed.tag}</figure>`;
    }
  );

  return next;
}

/**
 * Converts straight quotes, triple dots, double hyphens, and intra-word apostrophes
 * inside safe HTML text nodes into Turkish typographic equivalents (`“...”`, `…`, `—`, `’`).
 * Leaves all HTML tag attributes and `code`/`pre`/`script`/`style` blocks untouched.
 */
export function applyTurkishSmartTypography(html: string): string {
  if (!html) return "";

  const withFigures = promoteMarkdownImageCaptions(html);
  const tokens = withFigures.split(/(<[^>]+>)/g);

  let forbiddenDepth = 0;
  let inDoubleQuote = false;
  let prevChar = "";

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token) continue;

    if (token.startsWith("<")) {
      const match = token.match(/^<\s*(\/?)\s*([a-zA-Z0-9]+)/);
      if (match) {
        const isClosing = match[1] === "/";
        const tagName = match[2].toLowerCase();
        const isSelfClosing = token.endsWith("/>") || VOID_TAGS.has(tagName);

        if (FORBIDDEN_TYPOGRAPHY_TAGS.has(tagName) && !isSelfClosing) {
          forbiddenDepth = isClosing
            ? Math.max(0, forbiddenDepth - 1)
            : forbiddenDepth + 1;
        }

        if (BLOCK_RESET_TAGS.has(tagName)) {
          inDoubleQuote = false;
          prevChar = "";
        }
      }
      continue;
    }

    if (forbiddenDepth > 0) continue;

    // 1. Convert ASCII ellipsis and spaced double hyphens in text nodes
    let next = token
      .replace(/\.{3,}/g, "…")
      .replace(/(^|\s)--(\s|$)/g, "$1—$2");

    // 2. Normalize Turkish intra-word apostrophes (both raw ' and &#39; / &apos;)
    next = next.replace(/&#39;|&apos;/gi, "'");
    next = next.replace(/([\p{L}\p{N}])'(?=[\p{L}\p{N}])/gu, "$1’");

    // 3. Pair straight double quotes (both raw " and &quot;) across inline tags in the same block
    next = next.replace(/&quot;/gi, '"');
    if (next.includes('"')) {
      let rebuilt = "";
      for (let idx = 0; idx < next.length; idx += 1) {
        const ch = next[idx];
        const nextChar = next[idx + 1];
        if (ch === '"') {
          if (!inDoubleQuote) {
            // Open curly quote unless it clearly closes a preceding word with no opening yet
            const startsQuote =
              !prevChar || /[\s([{\-–—>\/«]/u.test(prevChar) || !isWordLikeBefore(prevChar);
            if (startsQuote || (nextChar && /[\p{L}\p{N}]/u.test(nextChar))) {
              rebuilt += "“";
              inDoubleQuote = true;
              prevChar = "“";
              continue;
            }
            rebuilt += "”";
            prevChar = "”";
          } else {
            rebuilt += "”";
            inDoubleQuote = false;
            prevChar = "”";
          }
        } else {
          rebuilt += ch;
          prevChar = ch;
        }
      }
      next = rebuilt;
    } else if (next.length > 0) {
      prevChar = next[next.length - 1];
    }

    tokens[i] = next;
  }

  return tokens.join("");
}
