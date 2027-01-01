"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  FileText,
  Megaphone,
  ExternalLink,
  UserCog,
  BookOpen,
  CalendarDays,
  Feather,
  ListChecks,
  Radar,
  Paintbrush,
  Newspaper,
  Users,
  BadgeCheck,
  Inbox,
  Share2,
  Star,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/layout/logo";
import type { BrandSettings } from "@/lib/settings/branding";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

type NavSection = {
  title: string;
  items: NavItem[];
};

export const adminNavSections: NavSection[] = [
  {
    title: "Genel Bakış",
    items: [
      { href: "/yonetim", label: "Yönetim Paneli", icon: LayoutDashboard },
    ],
  },
  {
    title: "Yayın & İçerik Akışı",
    items: [
      { href: "/yonetim/haberler", label: "Kültür Haberleri", icon: Newspaper },
      { href: "/yonetim/vitrin", label: "Vitrin Sıralaması", icon: Star },
      { href: "/yonetim/kose", label: "Köşe Yazıları", icon: Feather },
      { href: "/yonetim/yazarlar", label: "Yazarlar", icon: Users },
      { href: "/yonetim/kunye", label: "Künye Yönetimi", icon: BadgeCheck },
      { href: "/yonetim/etkinlikler", label: "Etkinlik Takvimi", icon: CalendarDays },
      { href: "/yonetim/yazilar", label: "Rehber & Yazılar", icon: BookOpen },
      { href: "/yonetim/sosyal-medya", label: "Sosyal Medya Stüdyosu", icon: Share2 },
    ],
  },
  {
    title: "Keşif & Radar",
    items: [
      { href: "/yonetim/kesif", label: "İçerik Keşfi (AI)", icon: Radar },
      { href: "/yonetim/kuyruk", label: "İçerik Kuyruğu", icon: ListChecks },
    ],
  },
  {
    title: "Şehirler",
    items: [
      { href: "/yonetim/sehirler", label: "81 İl Ajandası", icon: Building2 },
    ],
  },
  {
    title: "Sistem & Ayarlar",
    items: [
      { href: "/yonetim/basvurular", label: "Başvurular & KVKK", icon: Inbox },
      { href: "/yonetim/reklamlar", label: "Reklam & Gelir", icon: Megaphone },
      { href: "/yonetim/sayfalar", label: "Sabit Sayfalar", icon: FileText },
      { href: "/yonetim/gorunum", label: "Site Görünümü", icon: Paintbrush },
      { href: "/yonetim/hesap", label: "Hesap Ayarları", icon: UserCog },
    ],
  },
];

export const adminNavItems = adminNavSections.flatMap((section) => section.items);

function isNavActive(pathname: string, href: string) {
  if (href === "/yonetim") return pathname === "/yonetim";
  return pathname === href || pathname.startsWith(`${href}/`);
}

type AdminSidebarProps = {
  brand?: Pick<BrandSettings, "logoUrl" | "darkLogoUrl">;
};

export function AdminSidebar({ brand }: AdminSidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="hidden w-[min(100%,15rem)] shrink-0 flex-col border-r border-border/60 bg-muted/25 lg:w-60 xl:w-64 md:flex h-screen sticky top-0">
      <div className="border-b border-border/60 px-4 py-4">
        <Logo compact href="/yonetim" brand={brand} />
        <p className="mt-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          Yönetim
        </p>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto p-3">
        {adminNavSections.map((section) => (
          <div key={section.title}>
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
              {section.title}
            </p>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(pathname, item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-background/80 hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-border/60 p-3">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-background/80 hover:text-foreground"
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          Siteyi Görüntüle
        </Link>
      </div>
    </aside>
  );
}
