import { Metadata } from "next";
import { getAdminNewsList } from "@/lib/data/admin-news";
import { AdminNewsList } from "@/components/admin/news-list";

export const metadata: Metadata = {
  title: "Kültür Haberleri Yönetimi",
};

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Props = {
  searchParams: Promise<{ durum?: string }>;
};

export default async function AdminNewsPage({ searchParams }: Props) {
  const { durum } = await searchParams;
  const newsList = await getAdminNewsList();
  const initialStatusFilter =
    durum === "published" ||
    durum === "draft" ||
    durum === "featured" ||
    durum === "expired"
      ? durum
      : "all";

  return (
    <AdminNewsList
      newsList={newsList}
      initialStatusFilter={initialStatusFilter}
    />
  );
}
