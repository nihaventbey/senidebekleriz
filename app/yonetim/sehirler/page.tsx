import { Suspense } from "react";
import { getAdminCities } from "@/lib/data/admin";
import { AdminCitiesList } from "@/components/admin/cities-list";

export const dynamic = "force-dynamic";

export default async function AdminCitiesPage() {
  const cities = await getAdminCities();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">81 İl Ajandası</h1>
        </div>
      </div>

      <Suspense fallback={<div className="text-sm text-muted-foreground py-8 text-center">Şehir listesi yükleniyor…</div>}>
        <AdminCitiesList cities={cities} />
      </Suspense>
    </div>
  );
}
