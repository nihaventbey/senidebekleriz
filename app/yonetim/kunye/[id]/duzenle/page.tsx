import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAdminAuthorsList } from "@/lib/data/admin-columns";
import { getAdminMastheadById } from "@/lib/data/masthead";
import {
  deleteMastheadMember,
  updateMastheadMember,
} from "@/lib/actions/masthead";
import { MastheadForm } from "@/components/admin/masthead-form";

export const metadata: Metadata = {
  title: "Künye Üyesini Düzenle",
};

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditMastheadMemberPage({ params }: Props) {
  const { id } = await params;
  const [member, { authors }] = await Promise.all([
    getAdminMastheadById(id),
    getAdminAuthorsList(),
  ]);

  if (!member) {
    notFound();
  }

  const boundUpdate = updateMastheadMember.bind(null, member.id);
  const boundDelete = deleteMastheadMember.bind(null, member.id);

  return (
    <MastheadForm
      action={boundUpdate}
      deleteAction={boundDelete}
      authors={authors}
      currentId={member.id}
      defaultValues={{
        author_id: member.author_id,
        display_name: member.display_name,
        role_title: member.role_title,
        group_title: member.group_title,
        bio: member.bio,
        avatar_url: member.avatar_url,
        external_url: member.external_url,
        sort_order: member.sort_order,
        is_active: member.is_active,
      }}
    />
  );
}
