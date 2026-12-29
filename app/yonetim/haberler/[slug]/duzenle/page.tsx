import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllCities } from "@/lib/data/cities";
import { getAdminAuthorsList } from "@/lib/data/admin-columns";
import { getAdminNewsBySlug } from "@/lib/data/admin-news";
import { getPopularNewsTags } from "@/lib/data/topics";
import { updateNews, deleteNews } from "@/lib/actions/news";
import { NewsForm } from "@/components/admin/news-form";

export const metadata: Metadata = {
  title: "Haberi Düzenle",
};

export const maxDuration = 60;

type Props = {
  params: Promise<{ slug: string }>;
};

export default async function EditNewsPage({ params }: Props) {
  const { slug } = await params;
  const [news, cities, { authors }, popularTags] = await Promise.all([
    getAdminNewsBySlug(slug),
    getAllCities(),
    getAdminAuthorsList(),
    getPopularNewsTags(20),
  ]);

  if (!news) {
    notFound();
  }

  const boundUpdate = updateNews.bind(null, news.slug);
  const boundDelete = deleteNews.bind(null, news.id);

  return (
    <NewsForm
      action={boundUpdate}
      deleteAction={boundDelete}
      cities={cities.map((c) => ({ slug: c.slug, name: c.name }))}
      authors={authors}
      popularTags={popularTags}
      currentSlug={news.slug}
      defaultValues={{
        title: news.title,
        slug: news.slug,
        summary: news.summary || "",
        content: news.content,
        category: news.category,
        tags: news.tags || [],
        key_points: news.key_points || [],
        reaction_keys: news.reaction_keys || [],
        media_triage: news.media_triage ?? null,
        cover_image: news.cover_image,
        city_slug: news.city_slug,
        source_name: news.source_name,
        source_url: news.source_url,
        author_id: news.author_id,
        is_published: news.is_published,
        is_featured: news.is_featured,
      }}
    />
  );
}
