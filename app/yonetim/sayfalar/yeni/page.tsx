import { Metadata } from "next";
import { PageForm } from "@/components/admin/page-form";
import { createPage } from "@/lib/actions/admin";

export const metadata: Metadata = {
  title: "Yeni Sayfa",
};

export default function NewPagePage() {
  return <PageForm action={createPage} />;
}
