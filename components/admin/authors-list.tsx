"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AuthorAvatar } from "@/components/columns/author-avatar";
import { deleteAuthor, toggleAuthorActive } from "@/lib/actions/authors";
import type { AdminAuthorItem } from "@/lib/data/admin-columns";
import { toast } from "@/lib/toast";

type Props = {
  authors: AdminAuthorItem[];
  missingTable?: boolean;
};

export function AdminAuthorsList({ authors, missingTable = false }: Props) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const activeCount = authors.filter((a) => a.is_active).length;

  function handleToggleActive(id: string, current: boolean) {
    setPendingId(id);
    startTransition(async () => {
      try {
        await toggleAuthorActive(id, !current);
        toast.success(
          !current ? "Yazar aktifleştirildi" : "Yazar pasif duruma alındı"
        );
        router.refresh();
      } catch (err) {
        toast.error(
          "İşlem başarısız",
          err instanceof Error ? err.message : undefined
        );
      } finally {
        setPendingId(null);
      }
    });
  }

  function handleDelete(id: string, name: string) {
    if (
      !confirm(
        `"${name}" yazarını silmek istediğinize emin misiniz? Bu yazara ait yazılar korunur ancak yazar bağlantısı kaldırılır.`
      )
    ) {
      return;
    }

    setPendingId(id);
    startTransition(async () => {
      try {
        await deleteAuthor(id);
        toast.success("Yazar silindi");
        router.refresh();
      } catch (err) {
        toast.error(
          "Silinemedi",
          err instanceof Error ? err.message : undefined
        );
      } finally {
        setPendingId(null);
      }
    });
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Yazar Ekibi"
        description="Köşe & Dergi alanında öykü, gezi yazısı, deneme ve inceleme yazan yazarları yönetin."
        badge={
          <Badge variant="secondary" className="text-xs font-semibold">
            {activeCount} / 10 Aktif Yazar
          </Badge>
        }
        actions={
          <>
            <Button variant="outline" size="sm" asChild className="text-xs">
              <Link href="/yonetim/kose">Köşe Yazılarına Dön</Link>
            </Button>
            <Button size="sm" asChild className="gap-1.5 text-xs font-semibold">
              <Link href="/yonetim/yazarlar/yeni">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Yeni Yazar Ekle
              </Link>
            </Button>
          </>
        }
      />

      {missingTable && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-bold">Veritabanı Migration Gerekli</p>
            <p className="text-xs leading-relaxed">
              Supabase projenizde <code className="font-mono">authors</code> ve{" "}
              <code className="font-mono">editorial_columns</code> tabloları henüz
              oluşturulmamış. Lütfen{" "}
              <code className="font-mono">
                supabase/migrations/019_columns_and_authors.sql
              </code>{" "}
              dosyasını Supabase SQL Editor&apos;da çalıştırın.
            </p>
          </div>
        </div>
      )}

      {authors.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border/80 bg-card px-6 py-16 text-center space-y-4">
          <Users className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-foreground">
              Henüz yazar profili eklenmemiş
            </h2>
            <p className="mx-auto max-w-md text-xs text-muted-foreground sm:text-sm">
              Öykü, kişisel gezi yazısı, deneme veya kültür-sanat incelemeleri yazacak ilk
              yazar profilini oluşturun.
            </p>
          </div>
          <Button asChild size="sm" className="gap-1.5">
            <Link href="/yonetim/yazarlar/yeni">
              <Plus className="h-4 w-4" aria-hidden="true" />
              İlk Yazarı Oluştur
            </Link>
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {authors.map((author) => {
            const busy = isPending && pendingId === author.id;
            return (
              <div
                key={author.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-border/70 bg-card p-5 shadow-xs"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <AuthorAvatar
                        name={author.name}
                        avatarUrl={author.avatar_url}
                        size="md"
                      />
                      <div className="min-w-0">
                        <h2 className="truncate text-base font-bold text-foreground">
                          {author.name}
                        </h2>
                        <p className="truncate text-xs text-muted-foreground">
                          {author.role_title}
                        </p>
                      </div>
                    </div>

                    <Badge
                      variant={author.is_active ? "default" : "secondary"}
                      className="shrink-0 text-[10px]"
                    >
                      {author.is_active ? "Aktif" : "Pasif"}
                    </Badge>
                  </div>

                  {author.specialty && (
                    <p className="text-xs font-medium text-primary">
                      {author.specialty}
                    </p>
                  )}

                  {author.bio && (
                    <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {author.bio}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border/50 pt-3">
                  <span className="text-xs text-muted-foreground">
                    <strong>{author.published_columns}</strong> yayında /{" "}
                    {author.total_columns} yazı
                  </span>

                  <div className="flex items-center gap-1">
                    {author.is_active && (
                      <Button
                        variant="ghost"
                        size="icon"
                        asChild
                        className="h-8 w-8"
                        title="Profili Sitede Gör"
                      >
                        <Link
                          href={`/kose/yazar/${author.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    )}

                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      disabled={busy}
                      onClick={() =>
                        handleToggleActive(author.id, author.is_active)
                      }
                      title={author.is_active ? "Pasife Al" : "Aktif Et"}
                    >
                      {busy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : author.is_active ? (
                        <Eye className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
                      )}
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      asChild
                      className="h-8 w-8"
                      title="Düzenle"
                    >
                      <Link href={`/yonetim/yazarlar/${author.id}/duzenle`}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Link>
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      disabled={busy}
                      onClick={() => handleDelete(author.id, author.name)}
                      title="Sil"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
