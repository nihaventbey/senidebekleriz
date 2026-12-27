import { serializeJsonLd } from "@/lib/security/html";
import type { PublicNewsArticle } from "@/lib/data/news";
import { getSiteUrl } from "@/lib/agents/site";
import { parseCoverImage } from "@/lib/media/cover-position";
import { slugify } from "@/lib/slugify";
import { getTopicHref } from "@/lib/taxonomy/tags";

export function NewsArticleJsonLd({
  news,
  baseUrl,
}: {
  news: PublicNewsArticle;
  baseUrl?: string;
}) {
  const effectiveBaseUrl = baseUrl || getSiteUrl();
  const cover = parseCoverImage(news.coverImage);
  const schema = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: news.title,
    description: news.summary || news.title,
    image: cover.src
      ? [
          {
            "@type": "ImageObject",
            url: cover.src,
            caption: news.title,
            representativeOfPage: true,
          },
        ]
      : undefined,
    datePublished: news.publishedAt,
    dateModified: news.updatedAt || news.publishedAt,
    isAccessibleForFree: true,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${effectiveBaseUrl}/haber/${news.slug}`,
    },
    ...(news.cityName
      ? {
          contentLocation: {
            "@type": "Place",
            name: news.cityName,
            address: {
              "@type": "PostalAddress",
              addressLocality: news.cityName,
              addressCountry: "TR",
            },
          },
        }
      : {}),
    author: news.author
      ? {
          "@type": "Person",
          name: news.author.name,
          url: `${effectiveBaseUrl}/kose/yazar/${news.author.slug}`,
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
    articleSection: news.category,
    ...(news.tags && news.tags.length > 0
      ? {
          keywords: news.tags.join(", "),
          about: news.tags.map((tag, i) => ({
            "@type": "Thing",
            name: tag,
            url: `${effectiveBaseUrl}${getTopicHref(
              news.tagSlugs?.[i] || slugify(tag)
            )}`,
          })),
        }
      : {}),
    inLanguage: "tr-TR",
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
    />
  );
}

export function NewsListJsonLd({
  articles,
  baseUrl,
}: {
  articles: PublicNewsArticle[];
  baseUrl?: string;
}) {
  if (!articles || articles.length === 0) return null;
  const effectiveBaseUrl = baseUrl || getSiteUrl();

  const schema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: articles.slice(0, 20).map((article, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: `${effectiveBaseUrl}/haber/${article.slug}`,
      name: article.title,
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
    />
  );
}
