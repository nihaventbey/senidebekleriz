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
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AuthorAvatar } from "@/components/columns/author-avatar";
import {
  PromoteGuestAuthorModal,
  type GuestAuthorModalGroup,
} from "@/components/admin/promote-guest-author-modal";
import { deleteAuthor, toggleAuthorActive } from "@/lib/actions/authors";
import type {
  AdminAuthorItem,
  AdminGuestAuthorGroup,
} from "@/lib/data/admin-columns";
import { toast } from "@/lib/toast";

type Props = {
  authors: AdminAuthorItem[];
  guestAuthors?: AdminGuestAuthorGroup[];
  missingTable?: boolean;
};

export function AdminAuthorsList({
  authors,
  guestAuthors = [],
  missingTable = false,
}: Props) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [promoteTarget, setPromoteTarget] =
    useState<GuestAuthorModalGroup | null>(null);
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
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary" className="text-xs font-semibold">
              {activeCount} Aktif Yazar
            </Badge>
            {guestAuthors.length > 0 && (
              <Badge
                variant="outline"
                className="border-amber-500/40 bg-amber-500/10 text-xs font-semibold text-amber-800 dark:text-amber-300"
              >
                {guestAuthors.length} Profilsiz
              </Badge>
            )}
          </div>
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

                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Badge
                        variant={author.is_active ? "default" : "secondary"}
                        className="text-[10px]"
                      >
                        {author.is_active ? "Aktif" : "Pasif"}
                      </Badge>
                      {author.is_active && !author.show_in_directory && (
                        <Badge
                          variant="outline"
                          className="border-amber-500/40 bg-amber-500/10 text-[10px] text-amber-700 dark:text-amber-300"
                        >
                          Vitrinde Gizli
                        </Badge>
                      )}
                    </div>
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

      {guestAuthors.length > 0 && (
        <section
          id="profilsiz-yazarlar"
          className="scroll-mt-20 space-y-4 rounded-3xl border border-amber-500/35 bg-amber-500/[0.04] p-5 sm:p-6"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-foreground">
                Profilsiz Eklenen Yazarlar ({guestAuthors.length})
              </h2>
              <p className="text-xs text-muted-foreground">
                Köşe yazılarına geçici olarak eklenen yazarları tek adımda kalıcı
                yazar profiline dönüştürün veya mevcut bir yazara bağlayın.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {guestAuthors.map((guest) => (
              <div
                key={guest.key}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-border/75 bg-card p-5 shadow-xs"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <AuthorAvatar name={guest.displayName} size="md" />
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-bold text-foreground">
                          {guest.displayName}
                        </h3>
                        <p className="truncate text-xs text-muted-foreground">
                          {guest.sampleRole || "Unvan girilmemiş"}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className="shrink-0 border-amber-500/40 bg-amber-500/10 text-[10px] font-semibold text-amber-800 dark:text-amber-300"
                    >
                      Profilsiz
                    </Badge>
                  </div>

                  {guest.matchedExistingAuthor && (
                    <div className="rounded-xl border border-primary/30 bg-primary/8 px-3 py-2 text-[11px] text-foreground">
                      Aynı isimde kayıtlı yazar var:{" "}
                      <strong>{guest.matchedExistingAuthor.name}</strong>
                    </div>
                  )}

                  {guest.sampleBio && (
                    <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {guest.sampleBio}
                    </p>
                  )}

                  <ul className="space-y-1">
                    {guest.columns.slice(0, 3).map((col) => (
                      <li key={col.id} className="truncate text-xs">
                        <Link
                          href={`/yonetim/kose/${col.slug}/duzenle`}
                          className="text-primary hover:underline"
                        >
                          {col.title}
                        </Link>
                        {!col.is_published && (
                          <span className="ml-1.5 text-[10px] text-muted-foreground">
                            (Taslak)
                          </span>
                        )}
                      </li>
                    ))}
                    {guest.columns.length > 3 && (
                      <li className="text-[11px] text-muted-foreground">
                        +{guest.columns.length - 3} yazı daha
                      </li>
                    )}
                  </ul>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border/50 pt-3">
                  <span className="text-xs text-muted-foreground">
                    <strong>{guest.publishedColumns}</strong> yayında /{" "}
                    {guest.totalColumns} yazı
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setPromoteTarget(guest)}
                    className="h-8 gap-1.5 text-xs font-semibold"
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    Kalıcı Yazara Dönüştür
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <PromoteGuestAuthorModal
        open={Boolean(promoteTarget)}
        onClose={() => setPromoteTarget(null)}
        guestGroup={promoteTarget}
        existingAuthors={authors}
      />
    </div>
  );
}
