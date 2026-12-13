import { Metadata } from "next";
import { getAdminAuthorsList } from "@/lib/data/admin-columns";
import { createMastheadMember } from "@/lib/actions/masthead";
import { MastheadForm } from "@/components/admin/masthead-form";

export const metadata: Metadata = {
  title: "Künyeye Kişi Ekle",
};

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function NewMastheadMemberPage() {
  const { authors } = await getAdminAuthorsList();

  return <MastheadForm action={createMastheadMember} authors={authors} />;
}
