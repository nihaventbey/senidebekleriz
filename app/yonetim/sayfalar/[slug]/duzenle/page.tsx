import { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageForm } from "@/components/admin/page-form";
import { updatePage, deletePage } from "@/lib/actions/admin";
import { getAdminPageBySlug } from "@/lib/data/admin";

export const metadata: Metadata = {
  title: "Sayfa Düzenle",
};

export default async function EditPagePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await getAdminPageBySlug(slug);

  if (!page) notFound();

  return (
    <PageForm
      currentSlug={page.slug}
      action={updatePage.bind(null, slug)}
      deleteAction={deletePage.bind(null, page.id)}
      defaultValues={{
        title: page.title,
        slug: page.slug,
        content: page.content,
        meta_title: page.meta_title,
        meta_description: page.meta_description,
        is_published: page.is_published,
      }}
    />
  );
}
