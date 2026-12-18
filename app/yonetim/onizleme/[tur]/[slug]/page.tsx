import Link from "next/link";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  Eye,
  MapPin,
  Pencil,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MarkdownContent } from "@/components/markdown/markdown-content";
import {
  getAdminContentPreview,
  type AdminPreviewKind,
} from "@/lib/actions/admin-preview";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Yönetici Taslak Önizleme",
  robots: { index: false, follow: false },
};

const ROUTE_KIND_MAP: Record<string, AdminPreviewKind> = {
  haber: "news",
  etkinlik: "event",
  yazi: "article",
  kose: "column",
};

type Props = {
  params: Promise<{ tur: string; slug: string }>;
};

export default async function AdminDraftPreviewPage({ params }: Props) {
  const { tur, slug } = await params;
  const kind = ROUTE_KIND_MAP[tur];
  if (!kind) notFound();

  const item = await getAdminContentPreview(kind, slug, true);
  if (!item) notFound();

  return (
    <div className="space-y-6 pb-16">
      {/* Admin Draft Notice Bar */}
      <div className="sticky top-2 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Eye className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span className="font-bold text-foreground">YÖNETİCİ ÖNİZLEMESİ</span>
          <Badge
            variant={item.isPublished ? "default" : "secondary"}
            className="text-[11px]"
          >
            {item.statusLabel}
          </Badge>
          {!item.isPublished && (
            <span className="text-muted-foreground hidden sm:inline">
              · Bu içerik henüz yayında değil; yalnızca giriş yapmış yöneticiler görebilir.
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild className="h-8 text-xs gap-1">
            <Link href={item.listHref}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Listeye Dön
            </Link>
          </Button>
          <Button size="sm" asChild className="h-8 text-xs gap-1.5">
            <Link href={item.editHref}>
              <Pencil className="h-3.5 w-3.5" />
              Düzenle
            </Link>
          </Button>
          {item.isPublished && (
            <Button variant="secondary" size="sm" asChild className="h-8 text-xs gap-1">
              <a href={item.publicHref} target="_blank" rel="noopener noreferrer">
                Canlı Sayfa
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </Button>
          )}
        </div>
      </div>

      {/* Rendered Reading Surface */}
      <article className="site-reading-measure rounded-3xl border bg-card p-6 sm:p-10 shadow-xs space-y-6">
        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {item.categoryLabel && (
              <Badge variant="outline" className="font-semibold">
                {item.categoryLabel}
              </Badge>
            )}
            {item.cityName && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-primary" />
                {item.cityName}
              </span>
            )}
            {item.dateLabel && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {item.dateLabel}
              </span>
            )}
            {item.authorName && (
              <span className="inline-flex items-center gap-1">
                <User className="h-3.5 w-3.5" />
                {item.authorName}
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight text-foreground">
            {item.title}
          </h1>

          {item.subtitle && (
            <p className="text-lg italic text-muted-foreground">{item.subtitle}</p>
          )}

          {item.summary && (
            <p className="border-l-4 border-primary pl-4 py-1 text-base sm:text-lg font-medium text-muted-foreground">
              {item.summary}
            </p>
          )}

          {item.venueName && (
            <p className="text-xs font-semibold text-foreground">
              Mekân: {item.venueName}
            </p>
          )}
        </header>

        {item.coverImage && (
          <div className="overflow-hidden rounded-2xl border bg-muted aspect-video sm:aspect-[21/9]">
            <img
              src={item.coverImage}
              alt={item.title}
              style={{ objectPosition: item.coverObjectPosition || "center" }}
              className="h-full w-full object-cover"
            />
          </div>
        )}

        <div className="prose prose-lg dark:prose-invert max-w-none pt-2">
          <MarkdownContent html={item.contentHtml} />
        </div>

        {(item.sourceName || item.sourceUrl) && (
          <div className="rounded-xl border bg-muted/30 p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground">
              Kaynak: <strong>{item.sourceName || "Belirtilmemiş"}</strong>
            </span>
            {item.sourceUrl && (
              <a
                href={item.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                Orijinal Link
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}
      </article>
    </div>
  );
}
