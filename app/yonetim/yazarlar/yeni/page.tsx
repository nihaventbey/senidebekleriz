import { Metadata } from "next";
import { AuthorForm } from "@/components/admin/author-form";
import { createAuthor } from "@/lib/actions/authors";

export const metadata: Metadata = {
  title: "Yeni Köşe Yazarı",
};

export default function NewAuthorPage() {
  return <AuthorForm action={createAuthor} />;
}
