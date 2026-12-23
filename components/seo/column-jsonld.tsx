import { serializeJsonLd } from "@/lib/security/html";
import { getSiteUrl } from "@/lib/agents/site";
import { parseCoverImage } from "@/lib/media/cover-position";
import {
  COLUMN_CATEGORY_LABELS,
  normalizeSocialHandle,
} from "@/lib/columns/categories";
import type { PublicAuthor } from "@/lib/data/authors";
import type { PublicColumn } from "@/lib/data/columns";

export function ColumnArticleJsonLd({
  column,
  baseUrl,
}: {
  column: PublicColumn;
  baseUrl?: string;
}) {
  const effectiveBaseUrl = baseUrl || getSiteUrl();
  const cover = parseCoverImage(column.coverImage);
  const authorAvatar = column.author?.avatarUrl
    ? parseCoverImage(column.author.avatarUrl).src
    : "";

  const schema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: column.title,
    description: column.metaDescription || column.summary || column.title,
    image: cover.src ? [cover.src] : undefined,
    datePublished: column.publishedAt,
    dateModified: column.updatedAt || column.publishedAt,
    articleSection: COLUMN_CATEGORY_LABELS[column.category] || "Kültür",
    inLanguage: "tr-TR",
    isAccessibleForFree: true,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${effectiveBaseUrl}/kose/${column.slug}`,
    },
    author: column.author
      ? {
          "@type": "Person",
          name: column.author.name,
          ...(column.author.roleTitle ? { jobTitle: column.author.roleTitle } : {}),
          ...(column.author.isActive && column.author.slug
            ? { url: `${effectiveBaseUrl}/kose/yazar/${column.author.slug}` }
            : {}),
          image: authorAvatar || undefined,
        }
      : {
          "@type": "Organization",
          name: "Seni de Bekleriz",
          url: effectiveBaseUrl,
        },
    publisher: {
      "@type": "Organization",
      name: "Seni de Bekleriz",
      logo: {
        "@type": "ImageObject",
        url: `${effectiveBaseUrl}/icon.png`,
      },
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
    />
  );
}

export function ColumnListJsonLd({
  columns,
  baseUrl,
}: {
  columns: PublicColumn[];
  baseUrl?: string;
}) {
  if (!columns || columns.length === 0) return null;
  const effectiveBaseUrl = baseUrl || getSiteUrl();

  const schema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: columns.slice(0, 20).map((col, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: `${effectiveBaseUrl}/kose/${col.slug}`,
      name: col.title,
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
    />
  );
}

export function AuthorProfileJsonLd({
  author,
  baseUrl,
}: {
  author: PublicAuthor;
  baseUrl?: string;
}) {
  const effectiveBaseUrl = baseUrl || getSiteUrl();
  const avatar = parseCoverImage(author.avatarUrl).src;
  const ig = normalizeSocialHandle(author.instagramHandle, "instagram");
  const xSoc = normalizeSocialHandle(author.xHandle, "x");
  const sameAs = [author.websiteUrl, ig?.url, xSoc?.url].filter(
    (u): u is string => Boolean(u)
  );

  const schema = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: author.name,
      jobTitle: author.roleTitle,
      description: author.bio || undefined,
      image: avatar || undefined,
      url: `${effectiveBaseUrl}/kose/yazar/${author.slug}`,
      sameAs: sameAs.length > 0 ? sameAs : undefined,
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
    />
  );
}
