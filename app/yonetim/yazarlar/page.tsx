import { Metadata } from "next";
import {
  getAdminAuthorsList,
  getAdminGuestAuthorsList,
} from "@/lib/data/admin-columns";
import { AdminAuthorsList } from "@/components/admin/authors-list";

export const metadata: Metadata = {
  title: "Yazar Ekibi",
};

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function AdminAuthorsPage() {
  const { authors, missingTable } = await getAdminAuthorsList();
  const guestAuthors = missingTable
    ? []
    : await getAdminGuestAuthorsList(authors);

  return (
    <AdminAuthorsList
      authors={authors}
      guestAuthors={guestAuthors}
      missingTable={missingTable}
    />
  );
}
