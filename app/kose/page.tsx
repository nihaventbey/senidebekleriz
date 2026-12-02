import { Metadata } from "next";
import { Feather } from "lucide-react";
import { getPublishedColumns } from "@/lib/data/columns";
import { getActiveAuthors } from "@/lib/data/authors";
import { ColumnsExplorer } from "@/components/columns/columns-explorer";
import { BreadcrumbsJsonLd } from "@/components/seo/breadcrumbs-jsonld";
import { ColumnListJsonLd } from "@/components/seo/column-jsonld";
import { getSiteUrl } from "@/lib/agents/site";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Köşe & İnceleme",
  description:
    "Edebiyat, sinema, tiyatro, sergi ve kültür dünyasından özgün köşe yazıları, eleştiriler ve denemeler.",
  alternates: {
    canonical: "/kose",
  },
  openGraph: {
    title: "Köşe & İnceleme | Seni de Bekleriz",
    description:
      "Edebiyat, sinema, sahne sanatları ve kültür dünyasından seçkin köşe yazıları ve derinlikli incelemeler.",
    type: "website",
    url: `${getSiteUrl()}/kose`,
  },
};

export default async function ColumnsPage() {
  const [columns, authors] = await Promise.all([
    getPublishedColumns({ limit: 60 }),
    getActiveAuthors(),
  ]);

  return (
    <div className="container mx-auto px-4 py-8 md:py-12">
      <BreadcrumbsJsonLd
        items={[
          { name: "Ana Sayfa", path: "/" },
          { name: "Köşe & İnceleme", path: "/kose" },
        ]}
      />
      <ColumnListJsonLd columns={columns} />

      <header className="mb-10 space-y-3 border-b border-border/60 pb-8">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
          <Feather className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Dergi &amp; Eleştiri Masası</span>
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
          Köşe &amp; İnceleme
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Edebiyat okumaları, sinema eleştirileri, sahne ve sergi değerlendirmeleri ile kültür hayatına yön veren denemeler.
        </p>
      </header>

      <ColumnsExplorer initialColumns={columns} authors={authors} />
    </div>
  );
}
