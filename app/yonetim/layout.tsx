import { AdminShell } from "@/components/admin/admin-shell";
import { getBrandSettings } from "@/lib/data/site-settings";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const brand = await getBrandSettings();

  return (
    <AdminShell brand={{ logoUrl: brand.logoUrl, darkLogoUrl: brand.darkLogoUrl }}>
      {children}
    </AdminShell>
  );
}
