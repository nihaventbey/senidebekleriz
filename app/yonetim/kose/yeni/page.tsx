import { Metadata } from "next";
import { ColumnForm } from "@/components/admin/column-form";
import { createColumn } from "@/lib/actions/columns";
import { getAdminAuthorsList } from "@/lib/data/admin-columns";

export const metadata: Metadata = {
  title: "Yeni Köşe Yazısı",
};

export const dynamic = "force-dynamic";

export default async function NewColumnPage() {
  const { authors } = await getAdminAuthorsList();
  return <ColumnForm action={createColumn} authors={authors} />;
}
