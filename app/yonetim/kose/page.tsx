import { Metadata } from "next";
import {
  getAdminAuthorsList,
  getAdminColumnsList,
} from "@/lib/data/admin-columns";
import { AdminColumnsList } from "@/components/admin/columns-list";

export const metadata: Metadata = {
  title: "Köşe Yazıları",
};

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Props = {
  searchParams: Promise<{ durum?: string }>;
};

export default async function AdminColumnsPage({ searchParams }: Props) {
  const { durum } = await searchParams;
  const [{ columns, missingTable }, { authors }] = await Promise.all([
    getAdminColumnsList(),
    getAdminAuthorsList(),
  ]);
  const initialStatusFilter =
    durum === "published" || durum === "draft" || durum === "featured"
      ? durum
      : "all";

  return (
    <AdminColumnsList
      columns={columns}
      authors={authors}
      missingTable={missingTable}
      initialStatusFilter={initialStatusFilter}
    />
  );
}
