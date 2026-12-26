import { Metadata } from "next";
import { notFound } from "next/navigation";
import { ColumnForm } from "@/components/admin/column-form";
import { deleteColumn, updateColumn } from "@/lib/actions/columns";
import {
  getAdminAuthorsList,
  getAdminColumnBySlug,
} from "@/lib/data/admin-columns";

export const metadata: Metadata = {
  title: "Köşe Yazısını Düzenle",
};

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
};

export default async function EditColumnPage({ params }: Props) {
  const { slug } = await params;
  const [column, { authors }] = await Promise.all([
    getAdminColumnBySlug(slug),
    getAdminAuthorsList(),
  ]);

  if (!column) notFound();

  const updateAction = updateColumn.bind(null, slug);
  const removeAction = deleteColumn.bind(null, column.id);

  return (
    <ColumnForm
      action={updateAction}
      deleteAction={removeAction}
      authors={authors}
      currentSlug={column.slug}
      defaultValues={{
        id: column.id,
        title: column.title,
        slug: column.slug,
        subtitle: column.subtitle,
        summary: column.summary,
        content: column.content,
        category: column.category,
        author_id: column.author_id,
        guest_author_name: column.guest_author_name,
        guest_author_role: column.guest_author_role,
        guest_author_bio: column.guest_author_bio,
        cover_image: column.cover_image,
        reaction_keys: column.reaction_keys || [],
        meta_title: column.meta_title,
        meta_description: column.meta_description,
        is_published: column.is_published,
        is_featured: column.is_featured,
      }}
    />
  );
}
