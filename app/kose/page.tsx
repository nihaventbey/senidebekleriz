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
  title: "Köşe & Dergi",
  description:
    "Özgün öyküler, kişisel gezi yazıları, denemeler, edebiyat, sinema ve kültür-sanat yazıları.",
  alternates: {
    canonical: "/kose",
  },
  openGraph: {
    title: "Köşe & Dergi | Seni de Bekleriz",
    description:
      "Yazarlarımızın kaleminden özgün öyküler, kişisel gezi yazıları, denemeler, edebiyat ve kültür-sanat yazıları.",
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
          { name: "Köşe & Dergi", path: "/kose" },
        ]}
      />
      <ColumnListJsonLd columns={columns} />

      <header className="mb-10 rounded-3xl border border-border/70 bg-gradient-to-br from-amber-500/[0.06] via-card to-background px-6 py-8 shadow-xs sm:px-10 sm:py-11">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-600/25 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-300">
              <Feather className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Yazarlar Masası · Öykü, Gezi &amp; Kültür</span>
            </div>
            <span className="text-xs font-serif italic text-muted-foreground" aria-hidden="true">
              ✦ Öyküler, yolculuk notları, denemeler ve kültür yazıları ✦
            </span>
          </div>
          <h1 className="font-serif text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            Köşe &amp; Dergi
          </h1>
          <p className="max-w-3xl font-serif text-base leading-relaxed text-muted-foreground sm:text-lg">
            Yazarlarımızın kaleminden özgün öyküler, kişisel gezi yazıları, denemeler ile edebiyat, sinema ve sahne dünyasına dair seçkin yazılar.
          </p>
        </div>
      </header>

      <ColumnsExplorer initialColumns={columns} authors={authors} />
    </div>
  );
}
