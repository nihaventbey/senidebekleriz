"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BadgeCheck,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AuthorAvatar } from "@/components/columns/author-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  deleteMastheadMember,
  toggleMastheadMemberActive,
} from "@/lib/actions/masthead";
import type { AdminMastheadItem } from "@/lib/data/masthead";
import { toast } from "@/lib/toast";

type Props = {
  members: AdminMastheadItem[];
  missingTable?: boolean;
};

export function AdminMastheadList({ members, missingTable = false }: Props) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const activeCount = members.filter((m) => m.is_active).length;

  function handleToggleActive(id: string, current: boolean) {
    setPendingId(id);
    startTransition(async () => {
      try {
        await toggleMastheadMemberActive(id, !current);
        toast.success(
          !current
            ? "Künye kaydı yayınlandı"
            : "Künye kaydı pasif duruma alındı"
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
        `"${name}" kişisini künyeden kaldırmak istediğinize emin misiniz? Bağlı yazar profili ve yazıları korunur.`
      )
    ) {
      return;
    }

    setPendingId(id);
    startTransition(async () => {
      try {
        await deleteMastheadMember(id);
        toast.success("Künye kaydı silindi");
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
        title="Künye Yönetimi"
        description="Hakkımızda sayfasındaki Künye bölümünde yer alacak kişileri, görevlerini ve isteğe bağlı grup başlıklarını yönetin."
        badge={
          <Badge variant="secondary" className="text-xs font-semibold">
            {activeCount} Aktif Üye
          </Badge>
        }
        actions={
          <>
            <Button variant="outline" size="sm" asChild className="text-xs">
              <Link href="/sayfa/hakkimizda#kunye" target="_blank">
                Künyeyi Görüntüle
              </Link>
            </Button>
            <Button size="sm" asChild className="gap-1.5 text-xs font-semibold">
              <Link href="/yonetim/kunye/yeni">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Künyeye Kişi Ekle
              </Link>
            </Button>
          </>
        }
      />

      {missingTable && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
          <AlertTriangle
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="font-bold">Veritabanı Migration Gerekli</p>
            <p className="text-xs leading-relaxed">
              Supabase projenizde{" "}
              <code className="font-mono">masthead_members</code> tablosu henüz
              oluşturulmamış. Lütfen{" "}
              <code className="font-mono">
                supabase/migrations/023_masthead_and_content_authors.sql
              </code>{" "}
              dosyasını Supabase SQL Editor&apos;da çalıştırın.
            </p>
          </div>
        </div>
      )}

      {!missingTable && members.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-muted/20 p-12 text-center">
          <BadgeCheck
            className="mb-3 h-10 w-10 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold">Künye henüz boş</p>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">
            Ekibinizi yazar profilleriyle eşleştirerek veya bağımsız görevlerle
            künyeye ekleyebilirsiniz.
          </p>
          <Button size="sm" asChild className="mt-4 gap-1.5 text-xs">
            <Link href="/yonetim/kunye/yeni">
              <Plus className="h-4 w-4" aria-hidden="true" />
              İlk Kişiyi Ekle
            </Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {members.map((member) => {
            const busy = isPending && pendingId === member.id;
            return (
              <div
                key={member.id}
                className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-card p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <AuthorAvatar
                    name={member.display_name}
                    avatarUrl={member.avatar_url}
                    size="md"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif text-base font-bold text-foreground">
                        {member.display_name}
                      </span>
                      <Badge variant="secondary" className="text-[11px]">
                        {member.role_title}
                      </Badge>
                      {member.group_title && (
                        <Badge variant="outline" className="text-[11px]">
                          {member.group_title}
                        </Badge>
                      )}
                      {!member.is_active && (
                        <Badge variant="destructive" className="text-[11px]">
                          Pasif
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>Sıra: {member.sort_order}</span>
                      {member.author_slug ? (
                        <Link
                          href={`/kose/yazar/${member.author_slug}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                        >
                          Yazar: {member.author_name || member.author_slug}
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      ) : (
                        <span>Bağımsız ekip üyesi</span>
                      )}
                    </div>

                    {member.bio && (
                      <p className="line-clamp-1 text-xs text-muted-foreground">
                        {member.bio}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      handleToggleActive(member.id, member.is_active)
                    }
                    className="h-8 gap-1.5 text-xs"
                  >
                    {busy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : member.is_active ? (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {member.is_active ? "Gizle" : "Göster"}
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="h-8 gap-1.5 text-xs"
                  >
                    <Link href={`/yonetim/kunye/${member.id}/duzenle`}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Düzenle
                    </Link>
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => handleDelete(member.id, member.display_name)}
                    className="h-8 w-8 p-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    aria-label={`${member.display_name} kaydını sil`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
