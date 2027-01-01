import { Metadata } from "next";
import { getAllCities } from "@/lib/data/cities";
import { CitiesExplorer } from "@/components/cities/cities-explorer";
import { BreadcrumbsJsonLd } from "@/components/seo/breadcrumbs-jsonld";

export const metadata: Metadata = {
  title: "81 İl Kültür Ajandası",
  description:
    "Türkiye'nin 81 ilinde güncel etkinlik ajandası, kültür haberleri ve gezi rehberleri.",
  alternates: {
    canonical: "/sehirler",
  },
  openGraph: {
    title: "81 İl Kültür Ajandası | Seni de Bekleriz",
    description:
      "Türkiye'nin 81 ilinde güncel etkinlik ajandası, kültür haberleri ve gezi rehberleri.",
    type: "website",
  },
};

export const revalidate = 604800;

export default async function CitiesPage() {
  const cities = await getAllCities();

  const cityItems = cities.map((city) => ({
    slug: city.slug,
    name: city.name,
    region: city.region,
    description: city.description,
    coverImage: city.coverImage,
  }));

  return (
    <>
      <BreadcrumbsJsonLd
        items={[
          { name: "Ana Sayfa", path: "/" },
          { name: "Şehirler", path: "/sehirler" },
        ]}
      />
      <CitiesExplorer cities={cityItems} />
    </>
  );
}
