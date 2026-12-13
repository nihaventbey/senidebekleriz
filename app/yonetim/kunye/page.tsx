import { Metadata } from "next";
import { getAdminMastheadList } from "@/lib/data/masthead";
import { AdminMastheadList } from "@/components/admin/masthead-list";

export const metadata: Metadata = {
  title: "Künye Yönetimi",
};

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function AdminMastheadPage() {
  const { members, missingTable } = await getAdminMastheadList();
  return <AdminMastheadList members={members} missingTable={missingTable} />;
}
