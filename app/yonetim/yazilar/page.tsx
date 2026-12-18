import Link from "next/link";
import { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { getAdminArticles } from "@/lib/data/admin-articles";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { ArticlesList } from "@/components/admin/articles-list";
import { ArrowRight, Plus } from "lucide-react";

export const metadata: Metadata = {
  title: "Gezi Rehberi & Blog Yazıları",
};

export const dynamic = "force-dynamic";

export default async function AdminArticlesPage() {
  const articles = await getAdminArticles();

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Gezi Rehberi & Blog Yazıları"
        description="Özgün Markdown içerikler — şehir rehberleri ve editoryal dosyalar."
        actions={
          <>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 text-xs font-semibold text-primary border-primary/30 hover:bg-primary/5"
            >
              <Link href="/yonetim/kesif?tip=article">
                <span>Keşiften Çek</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="sm" className="h-9 gap-1.5 text-xs font-semibold shadow-xs">
              <Link href="/yonetim/yazilar/yeni">
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Yeni Yazı</span>
              </Link>
            </Button>
          </>
        }
      />

      <ArticlesList articles={articles} />
    </div>
  );
}
