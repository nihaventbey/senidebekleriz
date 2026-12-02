import { Metadata } from "next";
import { getAdminAuthorsList } from "@/lib/data/admin-columns";
import { AdminAuthorsList } from "@/components/admin/authors-list";

export const metadata: Metadata = {
  title: "Yazar Ekibi",
};

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function AdminAuthorsPage() {
  const { authors, missingTable } = await getAdminAuthorsList();
  return <AdminAuthorsList authors={authors} missingTable={missingTable} />;
}
