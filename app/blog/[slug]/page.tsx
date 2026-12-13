import { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getAllArticleSlugs,
  getArticleBySlug,
} from "@/lib/data/articles";
import { renderMarkdown } from "@/lib/markdown";
import { MarkdownContent } from "@/components/markdown/markdown-content";
import { JsonLd } from "@/components/seo/json-ld";
import { ArticleHero } from "@/components/blog/article-hero";
import { AdBanner } from "@/components/ads/ad-banner";
import { resolveArticleCoverImage } from "@/lib/articles/cover-from-content";
import { parseCoverImage } from "@/lib/media/cover-position";

import { ReadingProgressBar } from "@/components/blog/reading-progress-bar";
import { getSiteUrl } from "@/lib/agents/site";
import { buildBreadcrumbsJsonLd } from "@/components/seo/breadcrumbs-jsonld";
import {
  buildPageMetadataTitle,
  formatSeoDescription,
} from "@/lib/seo/metadata";

export const revalidate = 604800;

export async function generateStaticParams() {
  const slugs = await getAllArticleSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) return {};
  const cover = parseCoverImage(article.coverImage);
  const seoTitle = buildPageMetadataTitle(article.metaTitle || article.title);
  const seoDescription = formatSeoDescription(
    article.metaDescription || article.excerpt,
    155
  );

  return {
    title: seoTitle,
    description: seoDescription,
    alternates: {
      canonical: `/blog/${slug}`,
    },
    openGraph: {
      title: seoTitle,
      description: seoDescription,
      type: "article",
      images: cover.src ? [{ url: cover.src }] : [],
    },
  };
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) notFound();

  const siteUrl = getSiteUrl();
  const coverUrl = resolveArticleCoverImage(
    article.coverImage,
    article.content
  );
  const cover = parseCoverImage(coverUrl);
  const html = renderMarkdown(article.content);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: article.title,
      description: article.excerpt,
      datePublished: article.publishedAt,
      dateModified: article.updatedAt,
      image: cover.src || undefined,
      author: {
        "@type": "Organization",
        name: "Seni de Bekleriz Kültür & Sanat Masası",
        url: siteUrl,
      },
      publisher: {
        "@type": "Organization",
        name: "Seni de Bekleriz",
        logo: {
          "@type": "ImageObject",
          url: `${siteUrl}/icon.svg`,
        },
      },
    },
    buildBreadcrumbsJsonLd([
      { name: "Ana Sayfa", path: "/" },
      { name: "Gezi Rehberi", path: "/blog" },
      { name: article.title, path: `/blog/${article.slug}` },
    ]),
  ];

  return (
    <div>
      <ReadingProgressBar />
      <JsonLd data={jsonLd} />

      <ArticleHero
        id={article.id}
        slug={article.slug}
        title={article.title}
        excerpt={article.excerpt}
        publishedAt={article.publishedAt}
        coverUrl={coverUrl}
        citySlug={article.citySlug}
        contentLength={article.content.length}
      />

      <div className="container mx-auto px-4 py-10 md:py-12">
        <div className="site-reading-measure">
          <div className="mb-8">
            <AdBanner
              slot="article-content-top"
              className="min-h-[90px] w-full"
              style={{ display: "block", minHeight: "90px", width: "100%" }}
            />
          </div>

          {cover.src && (
            <div className="mb-8 overflow-hidden rounded-2xl border border-border/60 shadow-sm">
              <img
                src={cover.src}
                alt={article.title}
                style={{ objectPosition: cover.objectPosition }}
                className="h-auto w-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          )}

          <MarkdownContent html={html} className="max-w-none" />

          <div className="mt-10">
            <AdBanner
              slot="article-content-bottom"
              className="min-h-[90px] w-full"
              style={{ display: "block", minHeight: "90px", width: "100%" }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
