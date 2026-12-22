import { Metadata } from "next";
import { getAllCities } from "@/lib/data/cities";
import { getAdminAuthorsList } from "@/lib/data/admin-columns";
import { getPopularNewsTags } from "@/lib/data/topics";
import { createNews } from "@/lib/actions/news";
import { NewsForm } from "@/components/admin/news-form";

export const metadata: Metadata = {
  title: "Yeni Kültür Haberi Ekle",
};

export const maxDuration = 60;

type Props = {
  searchParams: Promise<{ sourceUrl?: string }>;
};

export default async function NewNewsPage({ searchParams }: Props) {
  const { sourceUrl } = await searchParams;
  const [cities, { authors }, popularTags] = await Promise.all([
    getAllCities(),
    getAdminAuthorsList(),
    getPopularNewsTags(20),
  ]);

  return (
    <NewsForm
      action={createNews}
      cities={cities.map((c) => ({ slug: c.slug, name: c.name }))}
      authors={authors}
      popularTags={popularTags}
      initialSourceUrl={sourceUrl}
    />
  );
}
