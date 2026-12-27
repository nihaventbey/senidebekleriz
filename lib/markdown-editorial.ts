import { slugify } from "@/lib/slugify";
import { getTopicHref } from "@/lib/taxonomy/tags";

export type EditorialSection = {
  id: string;
  title: string;
};

export type InlineRelatedItem = {
  title: string;
  href: string;
  badge: string;
  imageUrl?: string | null;
  imagePosition?: string | null;
};

export type TopicLinkCandidate = {
  label: string;
  slug: string;
};

const FORBIDDEN_AUTO_LINK_TAGS = new Set([
  "a",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "code",
  "pre",
  "aside",
  "blockquote",
  "figcaption",
  "script",
  "style",
  "button",
]);

const VOID_TAGS = new Set(["br", "hr", "img", "meta", "link", "input", "source"]);

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripTagsAndDecodeEntities(html: string): string {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Automatically links the first occurrence of known topic terms inside allowed HTML
 * text nodes to `/konu/[slug]`, preserving surface casing and avoiding forbidden tags.
 */
export function autoLinkTopicsInHtml(
  html: string,
  candidates: TopicLinkCandidate[],
  maxLinks = 5
): string {
  if (!html || !candidates.length || maxLinks <= 0) return html;

  // Deduplicate by slug and match longest phrases first
  const seenSlugs = new Set<string>();
  const ordered = candidates
    .map((c) => ({
      label: (c.label || "").trim(),
      slug: (c.slug || slugify(c.label || "")).trim(),
    }))
    .filter((c) => {
      if (c.label.length < 3 || !c.slug) return false;
      if (seenSlugs.has(c.slug)) return false;
      seenSlugs.add(c.slug);
      return true;
    })
    .sort((a, b) => b.label.length - a.label.length);

  if (ordered.length === 0) return html;

const TURKISH_CHAR_CLASSES: Record<string, string> = {
  i: "[iİ]",
  "İ": "[iİ]",
  "ı": "[ıI]",
  I: "[ıI]",
  "ğ": "[ğĞ]",
  "Ğ": "[ğĞ]",
  "ü": "[üÜ]",
  "Ü": "[üÜ]",
  "ş": "[şŞ]",
  "Ş": "[şŞ]",
  "ö": "[öÖ]",
  "Ö": "[öÖ]",
  "ç": "[çÇ]",
  "Ç": "[çÇ]",
};

/**
 * Builds a Turkish-aware case-insensitive regex matching exact entity/topic terms
 * (handling İ/i, I/ı, Ğ/ğ, Ü/ü, Ş/ş, Ö/ö, Ç/ç) plus apostrophe or common Turkish
 * inflectional endings so e.g. "İstanbul Film Festivali" links cleanly in
 * "istanbul film festivali'nde" or "İstanbul Film Festivalinde".
 */
function buildTurkishTermRegex(label: string): RegExp {
  const normalized = label.trim().replace(/\s+/g, " ");
  let pattern = "";
  for (const ch of normalized) {
    if (ch === " ") {
      pattern += "\\s+";
    } else if (TURKISH_CHAR_CLASSES[ch]) {
      pattern += TURKISH_CHAR_CLASSES[ch];
    } else if (/[a-zA-Z]/.test(ch)) {
      pattern += `[${ch.toLowerCase()}${ch.toUpperCase()}]`;
    } else {
      pattern += escapeRegExp(ch);
    }
  }

  const endBoundary =
    normalized.length >= 5
      ? "(?=['’]|(?:l[ae]r)?(?:n[ıiİIuü]n|n[ıiİIuü]m|[ıiİIuü]n|[ıiİIuü]m|n[dt][ae]n?|d[ae]n?|t[ae]n?|y[ae]|y[ıiİIuü]|[ae]|[ıiİIuü])?(?![\\p{L}\\p{N}]))"
      : "(?![\\p{L}\\p{N}])";

  return new RegExp(`(?<![\\p{L}\\p{N}])(${pattern})${endBoundary}`, "u");
}

  const regexBySlug = new Map<string, RegExp>();
  for (const cand of ordered) {
    regexBySlug.set(cand.slug, buildTurkishTermRegex(cand.label));
  }

  const tokens = html.split(/(<[^>]+>)/g);
  const usedSlugs = new Set<string>();
  let totalLinks = 0;
  let forbiddenDepth = 0;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token) continue;

    if (token.startsWith("<")) {
      const tagMatch = token.match(/^<\s*(\/?)\s*([a-zA-Z0-9]+)/);
      if (tagMatch) {
        const isClosing = tagMatch[1] === "/";
        const tagName = tagMatch[2].toLowerCase();
        const isSelfClosing = token.endsWith("/>") || VOID_TAGS.has(tagName);
        if (FORBIDDEN_AUTO_LINK_TAGS.has(tagName) && !isSelfClosing) {
          if (isClosing) {
            forbiddenDepth = Math.max(0, forbiddenDepth - 1);
          } else {
            forbiddenDepth += 1;
          }
        }
      }
      continue;
    }

    if (forbiddenDepth > 0 || totalLinks >= maxLinks) continue;

    // Replace using temporary placeholders so shorter labels cannot nest inside newly created <a> tags
    const placeholders: string[] = [];
    let nextText = token;

    for (const cand of ordered) {
      if (totalLinks >= maxLinks) break;
      if (usedSlugs.has(cand.slug)) continue;

      const re = regexBySlug.get(cand.slug);
      if (!re) continue;

      if (re.test(nextText)) {
        nextText = nextText.replace(re, (match) => {
          const placeholder = `\u0000TOPIC_LINK_${placeholders.length}\u0000`;
          const safeHref = getTopicHref(cand.slug);
          placeholders.push(
            `<a href="${safeHref}" class="editorial-topic-link" data-topic-slug="${escapeHtml(
              cand.slug
            )}">${match}</a>`
          );
          usedSlugs.add(cand.slug);
          totalLinks += 1;
          return placeholder;
        });
      }
    }

    if (placeholders.length > 0) {
      nextText = nextText.replace(/\u0000TOPIC_LINK_(\d+)\u0000/g, (_, idx) => {
        return placeholders[Number(idx)] ?? "";
      });
      tokens[i] = nextText;
    }
  }

  return tokens.join("");
}

function isSafeImageUrl(url?: string | null): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    (trimmed.startsWith("/") && !trimmed.startsWith("//"))
  );
}

function buildInlineRelatedAside(items: InlineRelatedItem[]): string {
  const safeItems = items.slice(0, 2);
  if (safeItems.length === 0) return "";

  const linksHtml = safeItems
    .map((item) => {
      const safeHref = escapeHtml(item.href);
      const safeBadge = escapeHtml(item.badge);
      const safeTitle = escapeHtml(item.title);
      const safePos =
        item.imagePosition && /^[0-9.%a-zA-Z\s-]+$/.test(item.imagePosition)
          ? item.imagePosition.trim()
          : "";
      const thumbHtml = isSafeImageUrl(item.imageUrl)
        ? `<span class="editorial-inline-related-thumb"><img src="${escapeHtml(
            item.imageUrl.trim()
          )}" alt="" loading="lazy" decoding="async"${
            safePos ? ` style="object-position:${escapeHtml(safePos)}"` : ""
          } /></span>`
        : "";
      return `<li class="editorial-inline-related-item"><a href="${safeHref}" class="editorial-inline-related-link">${thumbHtml}<span class="editorial-inline-related-body"><span class="editorial-inline-related-badge">${safeBadge}</span><span class="editorial-inline-related-title">${safeTitle}</span></span><span class="editorial-inline-related-arrow" aria-hidden="true">→</span></a></li>`;
    })
    .join("");

  return `<aside class="editorial-inline-related not-prose" aria-label="Ayrıca bakınız"><p class="editorial-inline-related-heading">Ayrıca Bakınız</p><ul class="editorial-inline-related-list">${linksHtml}</ul></aside>`;
}

/**
 * Enhances sanitized article HTML with:
 * 1. Deterministic `id` and `scroll-mt-24` attributes on every `<h2>` (plus extracted TOC list)
 * 2. A BBC Türkçe / T24-style inline "Ayrıca Bakınız" block before the 2nd `<h2>`
 * 3. Safe first-occurrence topic auto-links (`/konu/[slug]`) in article text
 */
export function enhanceEditorialHtml(
  sanitizedHtml: string,
  options?: {
    inlineRelated?: InlineRelatedItem[];
    topicLinks?: TopicLinkCandidate[];
    maxInlineTopicLinks?: number;
  }
): {
  html: string;
  sections: EditorialSection[];
  usedInlineHrefs: string[];
} {
  if (!sanitizedHtml) {
    return { html: "", sections: [], usedInlineHrefs: [] };
  }

  const sections: EditorialSection[] = [];
  const usedIds = new Set<string>();
  const inlineRelated = (options?.inlineRelated || []).filter(
    (item) => item.title && item.href
  );
  const usedInlineHrefs: string[] = [];

  let h2Index = 0;
  let processedHtml = sanitizedHtml.replace(
    /<h2([^>]*)>([\s\S]*?)<\/h2>/gi,
    (fullMatch, rawAttrs: string, innerHtml: string) => {
      h2Index += 1;
      const titleText = stripTagsAndDecodeEntities(innerHtml);
      const baseSlug = slugify(titleText) || `bolum-${h2Index}`;
      let sectionId = `bolum-${baseSlug}`;
      let suffix = 2;
      while (usedIds.has(sectionId)) {
        sectionId = `bolum-${baseSlug}-${suffix}`;
        suffix += 1;
      }
      usedIds.add(sectionId);
      sections.push({ id: sectionId, title: titleText });

      const hasId = /\bid\s*=/i.test(rawAttrs);
      const hasClass = /\bclass\s*=/i.test(rawAttrs);
      let nextAttrs = rawAttrs;
      if (!hasId) {
        nextAttrs += ` id="${sectionId}"`;
      }
      if (hasClass) {
        nextAttrs = nextAttrs.replace(/\bclass=(["'])(.*?)\1/i, (_, q, cls) => {
          return `class=${q}${cls} scroll-mt-24${q}`;
        });
      } else {
        nextAttrs += ' class="scroll-mt-24"';
      }

      const headingTag = `<h2${nextAttrs}>${innerHtml}</h2>`;

      // Inject BBC/T24 inline related box before the 2nd H2 when available
      if (h2Index === 2 && inlineRelated.length > 0) {
        const chosen = inlineRelated.slice(0, 2);
        for (const item of chosen) {
          usedInlineHrefs.push(item.href);
        }
        return `${buildInlineRelatedAside(chosen)}\n${headingTag}`;
      }

      return headingTag;
    }
  );

  if (options?.topicLinks && options.topicLinks.length > 0) {
    processedHtml = autoLinkTopicsInHtml(
      processedHtml,
      options.topicLinks,
      options.maxInlineTopicLinks ?? 5
    );
  }

  return {
    html: processedHtml,
    sections,
    usedInlineHrefs,
  };
}
