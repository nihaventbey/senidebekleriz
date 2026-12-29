import { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AuthForm } from "@/components/auth/auth-form";
import {
  AccessibilityMenu,
  QuickThemeToggle,
} from "@/components/layout/accessibility-menu";
import { Logo } from "@/components/layout/logo";
import { getBrandSettings } from "@/lib/data/site-settings";

export const metadata: Metadata = {
  title: "Yönetim Girişi",
  description: "Seni de Bekleriz yönetim paneline giriş yapın.",
};

export default async function AdminLoginPage() {
  const brand = await getBrandSettings();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12 bg-muted/20">
      <div className="w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Siteye Geri Dön</span>
          </Link>
          <div className="flex items-center gap-1.5">
            <QuickThemeToggle compact />
            <AccessibilityMenu compact showMeasure={false} />
          </div>
        </div>

        <div className="rounded-2xl border border-border/80 bg-background p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col items-center text-center mb-6 gap-4">
            <Logo
              href="/"
              brand={{ logoUrl: brand.logoUrl, darkLogoUrl: brand.darkLogoUrl }}
              className="justify-center"
            />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Yönetim Paneli
            </h1>
          </div>

          <AuthForm />
        </div>
      </div>
    </div>
  );
}
