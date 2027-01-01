import { Metadata } from "next";
import { getPublishedColumns } from "@/lib/data/columns";
import { getActiveAuthors } from "@/lib/data/authors";
import { ColumnsExplorer } from "@/components/columns/columns-explorer";
import { BreadcrumbsJsonLd } from "@/components/seo/breadcrumbs-jsonld";
import { ColumnListJsonLd } from "@/components/seo/column-jsonld";
import { getSiteUrl } from "@/lib/agents/site";

export const revalidate = 21600;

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
    siteName: "Seni de Bekleriz",
    locale: "tr_TR",
    url: `${getSiteUrl()}/kose`,
  },
  twitter: {
    card: "summary_large_image",
    title: "Köşe & Dergi | Seni de Bekleriz",
    description:
      "Özgün öyküler, kişisel gezi yazıları, denemeler, edebiyat, sinema ve kültür-sanat yazıları.",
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

      <header className="mb-8 space-y-2 border-b border-border/60 pb-6">
        <h1 className="font-serif text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Köşe
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Öykü, şiir, deneme, gezi ve kültür yazıları.
        </p>
      </header>

      <ColumnsExplorer initialColumns={columns} authors={authors} />
    </div>
  );
}
