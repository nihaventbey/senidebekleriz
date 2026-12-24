"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Inbox,
  Loader2,
  Mail,
  Phone,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type {
  AdminSubmissionCounts,
  AdminSubmissionItem,
} from "@/lib/data/admin-submissions";
import {
  deleteSubmissionAction,
  updateSubmissionAction,
} from "@/lib/actions/submissions";
import {
  SUBMISSION_STATUSES,
  SUBMISSION_STATUS_META,
  SUBMISSION_TYPES,
  SUBMISSION_TYPE_META,
  resolveAdminEditLinkFromUrl,
  type SubmissionStatus,
  type SubmissionType,
} from "@/lib/submissions/config";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type Props = {
  items: AdminSubmissionItem[];
  counts: AdminSubmissionCounts;
};

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("tr-TR", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function SubmissionsList({ items, counts }: Props) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<"all" | SubmissionStatus>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | SubmissionType>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [draftStatuses, setDraftStatuses] = useState<Record<string, SubmissionStatus>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase("tr-TR");
    return items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (typeFilter !== "all" && item.request_type !== typeFilter) return false;
      if (!q) return true;
      return (
        item.reference_code.toLocaleLowerCase("tr-TR").includes(q) ||
        item.full_name.toLocaleLowerCase("tr-TR").includes(q) ||
        item.email.toLocaleLowerCase("tr-TR").includes(q) ||
        item.subject.toLocaleLowerCase("tr-TR").includes(q) ||
        (item.target_url || "").toLocaleLowerCase("tr-TR").includes(q)
      );
    });
  }, [items, statusFilter, typeFilter, searchQuery]);

  function handleSave(item: AdminSubmissionItem) {
    const nextStatus = draftStatuses[item.id] ?? item.status;
    const nextNotes = draftNotes[item.id] ?? (item.admin_notes || "");

    setBusyId(item.id);
    startTransition(async () => {
      const res = await updateSubmissionAction(item.id, {
        status: nextStatus,
        admin_notes: nextNotes,
      });
      setBusyId(null);
      if (!res.success) {
        toast.error("Güncellenemedi", res.error);
        return;
      }
      toast.success("Başvuru güncellendi", `${item.reference_code} kaydedildi.`);
      router.refresh();
    });
  }

  function handleDelete(item: AdminSubmissionItem) {
    const confirmed = window.confirm(
      `${item.reference_code} kodlu başvuruyu kalıcı olarak silmek istediğinize emin misiniz?`
    );
    if (!confirmed) return;

    setBusyId(item.id);
    startTransition(async () => {
      const res = await deleteSubmissionAction(item.id);
      setBusyId(null);
      if (!res.success) {
        toast.error("Silinemedi", res.error);
        return;
      }
      toast.success("Başvuru silindi");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {counts.tableMissing && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-bold">Veritabanı tablosu henüz oluşturulmadı</p>
            <p className="text-xs leading-relaxed">
              Ziyaretçi iletişim, içerik kaldırma ve KVKK başvurularını aktif etmek için{" "}
              <code className="rounded bg-black/10 px-1.5 py-0.5 font-mono text-[11px] dark:bg-white/10">
                supabase/migrations/032_contact_and_takedown_requests.sql
              </code>{" "}
              dosyasını Supabase SQL Editor üzerinde çalıştırın.
            </p>
          </div>
        </div>
      )}

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card className="border-border/70">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Yeni Başvurular</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-primary">
              {counts.newCount}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">
              Acil · KVKK &amp; Telif
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
              {counts.urgentOpenCount}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">İnceleniyor</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
              {counts.inReviewCount}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Çözüldü</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
              {counts.resolvedCount}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="space-y-3 rounded-2xl border border-border/70 bg-card p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant={statusFilter === "all" ? "default" : "outline"}
            onClick={() => setStatusFilter("all")}
            className="h-8 text-xs tabular-nums"
          >
            Tümü ({counts.total})
          </Button>
          {SUBMISSION_STATUSES.map((st) => (
            <Button
              key={st}
              size="sm"
              variant={statusFilter === st ? "default" : "outline"}
              onClick={() => setStatusFilter(st)}
              className="h-8 text-xs"
            >
              {SUBMISSION_STATUS_META[st].label}
            </Button>
          ))}
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Takip kodu, ad, e-posta, konu veya URL ara..."
              className="h-9 pl-9 text-xs"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as "all" | SubmissionType)}
            aria-label="Talep türüne göre filtrele"
            className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="all">Tüm Talep Türleri</option>
            {SUBMISSION_TYPES.map((t) => (
              <option key={t} value={t}>
                {SUBMISSION_TYPE_META[t].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Submission Cards */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/80 bg-muted/15 py-14 text-center">
          <Inbox className="mx-auto mb-3 h-9 w-9 text-muted-foreground/50" aria-hidden="true" />
          <p className="text-sm font-semibold text-foreground">
            {items.length === 0
              ? "Henüz gelen başvuru yok"
              : "Filtreye uygun başvuru bulunamadı"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Ziyaretçiler /sayfa/iletisim üzerinden form gönderdiğinde burada listelenir.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((item) => {
            const typeMeta = SUBMISSION_TYPE_META[item.request_type] || SUBMISSION_TYPE_META.genel;
            const statusMeta = SUBMISSION_STATUS_META[item.status] || SUBMISSION_STATUS_META.new;
            const editLink = resolveAdminEditLinkFromUrl(item.target_url);
            const currentStatus = draftStatuses[item.id] ?? item.status;
            const currentNotes = draftNotes[item.id] ?? (item.admin_notes || "");
            const isBusy = isPending && busyId === item.id;
            const mailtoHref = `mailto:${encodeURIComponent(
              item.email
            )}?subject=${encodeURIComponent(
              `[${item.reference_code}] Re: ${item.subject}`
            )}`;

            return (
              <Card
                key={item.id}
                className={cn(
                  "overflow-hidden border-border/75 transition-colors",
                  item.priority === "urgent" &&
                    (item.status === "new" || item.status === "in_review") &&
                    "border-l-4 border-l-rose-500"
                )}
              >
                <CardContent className="space-y-4 p-4 sm:p-5">
                  {/* Top Badges & Timestamp */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs font-bold text-foreground">
                        {item.reference_code}
                      </span>
                      <Badge variant="outline" className={cn("text-[11px] font-semibold", typeMeta.badgeClass)}>
                        {typeMeta.shortLabel}
                      </Badge>
                      <Badge variant="outline" className={cn("text-[11px] font-semibold", statusMeta.badgeClass)}>
                        {statusMeta.label}
                      </Badge>
                      {item.priority === "urgent" && (
                        <Badge className="bg-rose-600 text-[10px] font-bold text-white hover:bg-rose-600">
                          Acil
                        </Badge>
                      )}
                      {item.kvkk_consent && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          KVKK Onaylı
                        </span>
                      )}
                    </div>

                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatDateTime(item.created_at)}
                    </span>
                  </div>

                  {/* Subject & Sender Meta */}
                  <div className="space-y-1.5">
                    <h2 className="text-base font-bold text-foreground sm:text-lg">
                      {item.subject}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">{item.full_name}</span>
                      <a
                        href={mailtoHref}
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        {item.email}
                      </a>
                      {item.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                          {item.phone}
                        </span>
                      )}
                      {item.organization && (
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {item.organization}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Target URL + Direct Admin Edit Link */}
                  {item.target_url && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-muted/35 px-3 py-2">
                      <a
                        href={item.target_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-w-0 items-center gap-1.5 truncate text-xs font-medium text-primary hover:underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.target_url}</span>
                      </a>

                      {editLink && (
                        <Button asChild size="sm" variant="default" className="h-7 shrink-0 gap-1 text-xs font-semibold">
                          <Link href={editLink.href}>
                            <span>{editLink.label}</span>
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        </Button>
                      )}
                    </div>
                  )}

                  {/* Full Message */}
                  <div className="whitespace-pre-wrap rounded-xl border border-border/60 bg-background/80 p-3.5 text-sm leading-relaxed text-foreground">
                    {item.message}
                  </div>

                  {/* Admin Controls */}
                  <div className="grid gap-3 border-t border-border/60 pt-4 md:grid-cols-[200px_1fr]">
                    <div className="space-y-1.5">
                      <Label htmlFor={`status-${item.id}`} className="text-xs font-semibold">
                        Başvuru Durumu
                      </Label>
                      <select
                        id={`status-${item.id}`}
                        value={currentStatus}
                        onChange={(e) =>
                          setDraftStatuses((prev) => ({
                            ...prev,
                            [item.id]: e.target.value as SubmissionStatus,
                          }))
                        }
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      >
                        {SUBMISSION_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {SUBMISSION_STATUS_META[st].label}
                          </option>
                        ))}
                      </select>

                      {item.resolved_at && (
                        <p className="inline-flex items-center gap-1 pt-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Kapatıldı: {formatDateTime(item.resolved_at)}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor={`notes-${item.id}`} className="text-xs font-semibold">
                        Editör / Hukuk Notu (Yalnızca Panelde Görünür)
                      </Label>
                      <Textarea
                        id={`notes-${item.id}`}
                        value={currentNotes}
                        onChange={(e) =>
                          setDraftNotes((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        rows={2}
                        placeholder="Alınan aksiyon, kaldırma/düzeltme tarihi, yanıt özeti..."
                        className="text-xs"
                      />
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleSave(item)}
                        className="h-8 gap-1.5 text-xs font-semibold"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>Değişiklikleri Kaydet</span>
                      </Button>

                      <Button asChild size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
                        <a href={mailtoHref}>
                          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>E-posta ile Yanıtla</span>
                        </a>
                      </Button>
                    </div>

                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={isBusy}
                      onClick={() => handleDelete(item)}
                      className="h-8 gap-1.5 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sil</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
