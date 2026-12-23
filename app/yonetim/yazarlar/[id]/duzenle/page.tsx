import { Metadata } from "next";
import { notFound } from "next/navigation";
import { AuthorForm } from "@/components/admin/author-form";
import { deleteAuthor, updateAuthor } from "@/lib/actions/authors";
import { getAdminAuthorById } from "@/lib/data/admin-columns";

export const metadata: Metadata = {
  title: "Yazarı Düzenle",
};

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditAuthorPage({ params }: Props) {
  const { id } = await params;
  const author = await getAdminAuthorById(id);
  if (!author) notFound();

  const updateAction = updateAuthor.bind(null, id);
  const removeAction = deleteAuthor.bind(null, id);

  return (
    <AuthorForm
      action={updateAction}
      deleteAction={removeAction}
      currentId={author.id}
      defaultValues={{
        name: author.name,
        slug: author.slug,
        role_title: author.role_title,
        bio: author.bio,
        avatar_url: author.avatar_url,
        specialty: author.specialty,
        website_url: author.website_url,
        instagram_handle: author.instagram_handle,
        x_handle: author.x_handle,
        is_active: author.is_active,
        show_in_directory: author.show_in_directory,
        sort_order: author.sort_order,
      }}
    />
  );
}
