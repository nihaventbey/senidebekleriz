import { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { SubmissionsList } from "@/components/admin/submissions-list";
import { getAdminSubmissions } from "@/lib/data/admin-submissions";

export const metadata: Metadata = {
  title: "Başvurular & KVKK",
};

export const dynamic = "force-dynamic";

export default async function AdminSubmissionsPage() {
  const { items, counts } = await getAdminSubmissions();

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      <AdminPageHeader
        title="Başvurular, İçerik Kaldırma & KVKK"
        description="Ziyaretçilerden gelen iletişim, basın bülteni, düzeltme, 5651/5846 uyar-kaldır ve 6698 sayılı KVKK taleplerini tek merkezden yönetin."
        actions={
          <Button asChild variant="outline" size="sm" className="gap-1.5 text-xs">
            <Link href="/sayfa/iletisim#basvuru-formu" target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ziyaretçi Formu</span>
            </Link>
          </Button>
        }
      />

      <SubmissionsList items={items} counts={counts} />
    </div>
  );
}
