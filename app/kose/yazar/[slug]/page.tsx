import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, CalendarDays, ExternalLink, Globe, Newspaper } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AuthorAvatar } from "@/components/columns/author-avatar";
import { AuthorProfileTabs } from "@/components/columns/author-profile-tabs";
import { BreadcrumbsJsonLd } from "@/components/seo/breadcrumbs-jsonld";
import { AuthorProfileJsonLd } from "@/components/seo/column-jsonld";
import { normalizeSocialHandle } from "@/lib/columns/categories";
import {
  getActiveAuthorSlugs,
  getAuthorBySlug,
} from "@/lib/data/authors";
import { getPublishedColumns } from "@/lib/data/columns";
import { getPublishedEventsByAuthor } from "@/lib/data/events";
import { getPublishedNewsByAuthor } from "@/lib/data/news";
import { parseCoverImage } from "@/lib/media/cover-position";
import { getSiteUrl } from "@/lib/agents/site";
import {
  buildPageMetadataTitle,
  formatSeoDescription,
} from "@/lib/seo/metadata";

export const revalidate = 86400;

export async function generateStaticParams() {
  const slugs = await getActiveAuthorSlugs();
  return slugs.map((item) => ({ slug: item.slug }));
}

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const author = await getAuthorBySlug(slug);
  if (!author) {
    return { title: "Yazar Bulunamadı" };
  }

  const seoTitle = buildPageMetadataTitle(
    `${author.name} — ${author.roleTitle}`
  );
  const seoDescription = formatSeoDescription(
    author.bio ||
      `${author.name} (${author.roleTitle}) tarafından Seni de Bekleriz Köşe & Dergi için kaleme alınan öyküler, gezi yazıları, denemeler ve kültür-sanat yazıları.`,
    155
  );
  const avatar = parseCoverImage(author.avatarUrl).src;

  return {
    title: seoTitle,
    description: seoDescription,
    alternates: {
      canonical: `/kose/yazar/${author.slug}`,
    },
    openGraph: {
      title: seoTitle,
      description: seoDescription,
      type: "profile",
      siteName: "Seni de Bekleriz",
      locale: "tr_TR",
      url: `${getSiteUrl()}/kose/yazar/${author.slug}`,
      images: avatar ? [{ url: avatar, alt: author.name }] : undefined,
    },
    twitter: {
      card: avatar ? "summary_large_image" : "summary",
      title: seoTitle,
      description: seoDescription,
      images: avatar ? [{ url: avatar, alt: author.name }] : undefined,
    },
  };
}

export default async function AuthorProfilePage({ params }: Props) {
  const { slug } = await params;
  const author = await getAuthorBySlug(slug);
  if (!author) {
    notFound();
  }

  const [columns, authorNews, authorEvents] = await Promise.all([
    getPublishedColumns({ authorId: author.id, limit: 60 }),
    getPublishedNewsByAuthor(author.id, 18),
    getPublishedEventsByAuthor(author.id, 18),
  ]);
  const ig = normalizeSocialHandle(author.instagramHandle, "instagram");
  const xSoc = normalizeSocialHandle(author.xHandle, "x");

  return (
    <div className="container mx-auto px-4 py-8 md:py-12 space-y-10">
      <BreadcrumbsJsonLd
        items={[
          { name: "Ana Sayfa", path: "/" },
          { name: "Köşe & Dergi", path: "/kose" },
          { name: author.name, path: `/kose/yazar/${author.slug}` },
        ]}
      />
      <AuthorProfileJsonLd author={author} />

      <div>
        <Button
          variant="ghost"
          size="sm"
          asChild
          className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <Link href="/kose">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Köşe &amp; Dergi
          </Link>
        </Button>
      </div>

      <header className="rounded-3xl border border-border/70 bg-gradient-to-br from-amber-500/[0.05] via-card to-card p-6 shadow-xs sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
          <AuthorAvatar
            name={author.name}
            avatarUrl={author.avatarUrl}
            size="lg"
          />
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="text-xs font-semibold">
                {author.roleTitle}
              </Badge>
              {author.specialty && (
                <Badge variant="outline" className="text-xs">
                  {author.specialty}
                </Badge>
              )}
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                {columns.length} yayınlanmış yazı
              </span>
              {authorNews.length > 0 && (
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Newspaper className="h-3.5 w-3.5" aria-hidden="true" />
                  {authorNews.length} haber
                </span>
              )}
              {authorEvents.length > 0 && (
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  {authorEvents.length} etkinlik
                </span>
              )}
            </div>

            <h1 className="font-serif text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-[2.5rem]">
              {author.name}
            </h1>

            {author.bio && (
              <p className="max-w-3xl font-serif text-base leading-relaxed text-muted-foreground sm:text-lg">
                {author.bio}
              </p>
            )}

            {(author.websiteUrl || ig || xSoc) && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {author.websiteUrl && (
                  <Button variant="outline" size="sm" asChild className="h-8 gap-1.5 text-xs">
                    <a
                      href={author.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                      Web Sitesi
                    </a>
                  </Button>
                )}
                {ig && (
                  <Button variant="outline" size="sm" asChild className="h-8 gap-1.5 text-xs">
                    <a href={ig.url} target="_blank" rel="noopener noreferrer">
                      Instagram ({ig.handle})
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </Button>
                )}
                {xSoc && (
                  <Button variant="outline" size="sm" asChild className="h-8 gap-1.5 text-xs">
                    <a href={xSoc.url} target="_blank" rel="noopener noreferrer">
                      X ({xSoc.handle})
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <AuthorProfileTabs
        columns={columns}
        news={authorNews}
        events={authorEvents}
      />
    </div>
  );
}
