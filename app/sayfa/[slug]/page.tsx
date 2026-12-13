import { sanitizeContentHtml } from "@/lib/security/html";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllPageSlugs, getPageBySlug } from "@/lib/data/pages";
import { getPublicMastheadEntries } from "@/lib/data/masthead";
import { EditorialMasthead } from "@/components/about/editorial-masthead";
import { ContactEditorialSection } from "@/components/about/contact-editorial-section";
import { BreadcrumbsJsonLd } from "@/components/seo/breadcrumbs-jsonld";
import {
  buildPageMetadataTitle,
  formatSeoDescription,
} from "@/lib/seo/metadata";

export const revalidate = 86400;

export async function generateStaticParams() {
  const slugs = await getAllPageSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPageBySlug(slug);
  if (!page) return {};

  const seoTitle = buildPageMetadataTitle(page.meta_title || page.title);
  const seoDescription = formatSeoDescription(
    page.meta_description || page.title,
    155
  );

  return {
    title: seoTitle,
    description: seoDescription,
    alternates: {
      canonical: `/sayfa/${slug}`,
    },
    openGraph: {
      title: seoTitle,
      description: seoDescription,
      type: "article",
    },
  };
}

export default async function PagePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await getPageBySlug(slug);

  if (!page) {
    notFound();
  }

  const mastheadEntries =
    slug === "hakkimizda" ? await getPublicMastheadEntries() : [];

  return (
    <div className="container mx-auto px-4 py-12">
      <BreadcrumbsJsonLd
        items={[
          { name: "Ana Sayfa", path: "/" },
          { name: page.title, path: `/sayfa/${page.slug}` },
        ]}
      />
      <article className="mx-auto max-w-3xl">
        <h1 className="text-4xl font-bold tracking-tight">{page.title}</h1>
        <div
          className="prose prose-stone mt-8 max-w-none dark:prose-invert"
          dangerouslySetInnerHTML={{ __html: sanitizeContentHtml(page.content || "") }}
        />
        {slug === "hakkimizda" && <EditorialMasthead entries={mastheadEntries} />}
        {slug === "iletisim" && <ContactEditorialSection />}
      </article>
    </div>
  );
}
