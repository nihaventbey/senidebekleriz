"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckSquare,
  Link2,
  Loader2,
  RotateCw,
  Square,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SwitchControl } from "@/components/ui/switch-control";
import { CoverImageInput } from "@/components/admin/cover-image-input";
import {
  linkGuestAuthorToExisting,
  promoteGuestAuthorToNew,
} from "@/lib/actions/authors";
import { normalizeGuestAuthorKey } from "@/lib/columns/guest-authors";
import type { AdminAuthorItem } from "@/lib/data/admin-columns";
import { slugify } from "@/lib/slugify";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export type GuestAuthorModalGroup = {
  displayName: string;
  sampleRole?: string | null;
  sampleBio?: string | null;
  columns: Array<{
    id: string;
    title: string;
    slug: string;
    is_published: boolean;
  }>;
  matchedExistingAuthor?: {
    id: string;
    name: string;
    slug: string;
  } | null;
};

export type PromotedAuthorSummary = {
  id: string;
  name: string;
  slug: string;
  role_title: string;
  is_active: boolean;
  show_in_directory: boolean;
};

type Props = {
  open: boolean;
  onClose: () => void;
  guestGroup: GuestAuthorModalGroup | null;
  existingAuthors: AdminAuthorItem[];
  onPromoted?: (author: PromotedAuthorSummary, updatedColumnCount: number) => void;
};

export function PromoteGuestAuthorModal({
  open,
  onClose,
  guestGroup,
  existingAuthors,
  onPromoted,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && guestGroup) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, guestGroup]);

  const formKey = guestGroup
    ? `${guestGroup.displayName}|${guestGroup.columns.map((c) => c.id).join(",")}`
    : "empty";

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      aria-labelledby="promote-guest-author-title"
      className="fixed inset-0 m-auto max-h-[92dvh] w-[min(calc(100vw-1rem),42rem)] overflow-hidden rounded-3xl border border-border/80 bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-xs"
    >
      {guestGroup && open && (
        <PromoteGuestAuthorFormContent
          key={formKey}
          guestGroup={guestGroup}
          existingAuthors={existingAuthors}
          onClose={onClose}
          onPromoted={onPromoted}
        />
      )}
    </dialog>
  );
}

function PromoteGuestAuthorFormContent({
  guestGroup,
  existingAuthors,
  onClose,
  onPromoted,
}: {
  guestGroup: GuestAuthorModalGroup;
  existingAuthors: AdminAuthorItem[];
  onClose: () => void;
  onPromoted?: Props["onPromoted"];
}) {
  const router = useRouter();
  const cleanInitialName = guestGroup.displayName.trim();
  const initialMatch =
    guestGroup.matchedExistingAuthor ||
    existingAuthors.find(
      (a) =>
        normalizeGuestAuthorKey(a.name) ===
        normalizeGuestAuthorKey(cleanInitialName)
    ) ||
    null;

  const [mode, setMode] = useState<"new" | "existing">(
    initialMatch ? "existing" : "new"
  );
  const [name, setName] = useState(cleanInitialName);
  const [slug, setSlug] = useState(() => slugify(cleanInitialName));
  const [slugManual, setSlugManual] = useState(false);
  const [roleTitle, setRoleTitle] = useState(
    guestGroup.sampleRole?.trim() || "Kültür & Sanat Yazarı"
  );
  const [specialty, setSpecialty] = useState("");
  const [bio, setBio] = useState(guestGroup.sampleBio?.trim() || "");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [xHandle, setXHandle] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [showInDirectory, setShowInDirectory] = useState(true);
  const [targetAuthorId, setTargetAuthorId] = useState(
    initialMatch?.id || existingAuthors[0]?.id || ""
  );
  const [selectedColumnIds, setSelectedColumnIds] = useState<string[]>(() =>
    guestGroup.columns.map((c) => c.id)
  );
  const [isPending, startTransition] = useTransition();

  function toggleColumn(id: string) {
    setSelectedColumnIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!guestGroup) return;

    if (selectedColumnIds.length === 0) {
      toast.error("Yazı seçilmedi", "En az bir köşe yazısı seçmelisiniz.");
      return;
    }

    startTransition(async () => {
      try {
        if (mode === "existing") {
          if (!targetAuthorId) {
            toast.error("Yazar seçilmedi", "Lütfen bağlanacak kalıcı yazarı seçin.");
            return;
          }
          const result = await linkGuestAuthorToExisting({
            guestName: guestGroup.displayName,
            targetAuthorId,
            columnIds: selectedColumnIds,
          });
          if (!result.success || !result.authorId || !result.authorSlug) {
            toast.error("Bağlama başarısız", result.error);
            return;
          }
          toast.success(
            `${result.updatedColumnCount ?? selectedColumnIds.length} yazı "${result.authorName}" profiline bağlandı.`
          );
          const selectedExisting = existingAuthors.find(
            (a) => a.id === result.authorId
          );
          onPromoted?.(
            {
              id: result.authorId,
              name: result.authorName || selectedExisting?.name || guestGroup.displayName,
              slug: result.authorSlug,
              role_title: selectedExisting?.role_title || "Kültür & Sanat Yazarı",
              is_active: result.isActive ?? true,
              show_in_directory: result.showInDirectory ?? true,
            },
            result.updatedColumnCount ?? selectedColumnIds.length
          );
          onClose();
          router.refresh();
          return;
        }

        const cleanName = name.trim();
        if (cleanName.length < 2) {
          toast.error("Eksik Alan", "Yazar adı en az 2 karakter olmalıdır.");
          return;
        }

        const formData = new FormData();
        formData.set("guest_name", guestGroup.displayName);
        formData.set("name", cleanName);
        formData.set("slug", slugify(slug.trim() || cleanName) || "yazar");
        formData.set(
          "role_title",
          roleTitle.trim() || "Kültür & Sanat Yazarı"
        );
        formData.set("specialty", specialty.trim());
        formData.set("bio", bio.trim());
        formData.set("avatar_url", avatarUrl.trim());
        formData.set("website_url", websiteUrl.trim());
        formData.set("instagram_handle", instagramHandle.trim());
        formData.set("x_handle", xHandle.trim());
        formData.set("is_active", isActive ? "true" : "false");
        formData.set("show_in_directory", showInDirectory ? "true" : "false");
        formData.set("column_ids", JSON.stringify(selectedColumnIds));

        const result = await promoteGuestAuthorToNew(formData);
        if (!result.success || !result.authorId || !result.authorSlug) {
          toast.error("Dönüştürme başarısız", result.error);
          return;
        }

        toast.success(
          `"${result.authorName}" kalıcı yazar yapıldı`,
          `${result.updatedColumnCount ?? selectedColumnIds.length} yazı yeni profile bağlandı.`
        );
        onPromoted?.(
          {
            id: result.authorId,
            name: result.authorName || cleanName,
            slug: result.authorSlug,
            role_title: roleTitle.trim() || "Kültür & Sanat Yazarı",
            is_active: result.isActive ?? isActive,
            show_in_directory: result.showInDirectory ?? showInDirectory,
          },
          result.updatedColumnCount ?? selectedColumnIds.length
        );
        onClose();
        router.refresh();
      } catch (err) {
        toast.error(
          "İşlem başarısız",
          err instanceof Error ? err.message : undefined
        );
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-h-[92dvh] flex-col">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-border/70 bg-muted/25 px-5 py-4 sm:px-6">
            <div className="min-w-0 space-y-0.5">
              <h2
                id="promote-guest-author-title"
                className="text-base font-bold text-foreground sm:text-lg"
              >
                Profilsiz Yazarı Kalıcı Profile Dönüştür
              </h2>
              <p className="text-xs text-muted-foreground">
                <strong>{guestGroup.displayName}</strong> için kalıcı yazar kaydı
                oluşturun veya mevcut bir yazara bağlayın.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              disabled={isPending}
              className="h-9 w-9 shrink-0 rounded-full"
              aria-label="Kapat"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>

          {/* Body */}
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 sm:px-6">
            {/* Mode Tabs */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border/70 bg-muted/35 p-1">
              <button
                type="button"
                onClick={() => setMode("new")}
                className={cn(
                  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                  mode === "new"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Yeni Kalıcı Yazar</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("existing")}
                disabled={existingAuthors.length === 0}
                className={cn(
                  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-45",
                  mode === "existing"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mevcut Yazara Bağla</span>
              </button>
            </div>

            {mode === "new" ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="promote-name" className="text-xs font-semibold">
                      Ad Soyad <span aria-hidden="true">*</span>
                    </Label>
                    <Input
                      id="promote-name"
                      value={name}
                      onChange={(e) => {
                        const next = e.target.value;
                        setName(next);
                        if (!slugManual) setSlug(slugify(next));
                      }}
                      className="h-9 text-xs font-semibold"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="promote-role" className="text-xs font-semibold">
                      Unvan / Rol
                    </Label>
                    <Input
                      id="promote-role"
                      value={roleTitle}
                      onChange={(e) => setRoleTitle(e.target.value)}
                      placeholder="Örn: Kültür & Sanat Yazarı"
                      className="h-9 text-xs"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="promote-slug" className="text-xs font-semibold">
                        URL Slug
                      </Label>
                      <button
                        type="button"
                        onClick={() => {
                          setSlug(slugify(name));
                          setSlugManual(false);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                      >
                        <RotateCw className="h-3 w-3" aria-hidden="true" />
                        Yenile
                      </button>
                    </div>
                    <Input
                      id="promote-slug"
                      value={slug}
                      onChange={(e) => {
                        setSlug(e.target.value);
                        setSlugManual(true);
                      }}
                      className="h-9 font-mono text-xs"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="promote-specialty" className="text-xs font-semibold">
                      Uzmanlık Alanları
                    </Label>
                    <Input
                      id="promote-specialty"
                      value={specialty}
                      onChange={(e) => setSpecialty(e.target.value)}
                      placeholder="Örn: Öykü, Deneme, Edebiyat"
                      className="h-9 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="promote-bio" className="text-xs font-semibold">
                    Kısa Biyografi
                  </Label>
                  <Textarea
                    id="promote-bio"
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Yazar profil sayfasında gösterilecek kısa özgeçmiş..."
                    className="text-xs leading-relaxed"
                  />
                </div>

                <div className="rounded-2xl border border-border/70 bg-muted/20 p-3.5">
                  <CoverImageInput
                    value={avatarUrl}
                    onChange={setAvatarUrl}
                    folder="authors"
                    slugHint={slug || name || "yazar"}
                    label="Profil Fotoğrafı (İsteğe Bağlı)"
                    name="promote_avatar_url"
                    variant="avatar"
                    compact
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label htmlFor="promote-website" className="text-[11px] font-semibold">
                      Web Sitesi
                    </Label>
                    <Input
                      id="promote-website"
                      type="url"
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      placeholder="https://..."
                      className="h-8.5 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="promote-ig" className="text-[11px] font-semibold">
                      Instagram
                    </Label>
                    <Input
                      id="promote-ig"
                      value={instagramHandle}
                      onChange={(e) => setInstagramHandle(e.target.value)}
                      placeholder="@kullaniciadi"
                      className="h-8.5 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="promote-x" className="text-[11px] font-semibold">
                      X (Twitter)
                    </Label>
                    <Input
                      id="promote-x"
                      value={xHandle}
                      onChange={(e) => setXHandle(e.target.value)}
                      placeholder="@kullaniciadi"
                      className="h-8.5 text-xs"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <SwitchControl
                    id="promote-is-active"
                    checked={isActive}
                    onCheckedChange={setIsActive}
                    label="Aktif Yazar Profili"
                    description="Profil sayfası (/kose/yazar/...) yayında olur"
                  />
                  <SwitchControl
                    id="promote-show-in-directory"
                    checked={showInDirectory}
                    onCheckedChange={setShowInDirectory}
                    label="Köşe Yazar Vitrininde Listele"
                    description="/kose yazar şeridi ve künyede görünür"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl border border-border/70 bg-muted/20 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Link2 className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Bağlanacak Kalıcı Yazarı Seçin</span>
                </div>
                <Select
                  value={targetAuthorId}
                  onValueChange={(val) => setTargetAuthorId(val || "")}
                >
                  <SelectTrigger className="h-10 text-xs">
                    <SelectValue placeholder="Yazar seçin">
                      {existingAuthors.find((a) => a.id === targetAuthorId)?.name ||
                        "Yazar seçin"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {existingAuthors.map((author) => (
                      <SelectItem
                        key={author.id}
                        value={author.id}
                        className="text-xs"
                      >
                        {author.name}
                        {!author.is_active ? " (Pasif)" : ""}
                        {author.is_active && !author.show_in_directory
                          ? " (Vitrinde Gizli)"
                          : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  Seçili yazılardaki geçici (profilsiz) yazar alanları temizlenir ve
                  tüm yazılar seçtiğiniz kalıcı yazar profiline bağlanır.
                </p>
              </div>
            )}

            {/* Affected Columns Selection */}
            <div className="space-y-2 rounded-2xl border border-border/70 bg-background p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-foreground">
                  Bağlanacak Köşe Yazıları ({selectedColumnIds.length}/
                  {guestGroup.columns.length})
                </p>
                {guestGroup.columns.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedColumnIds(
                        selectedColumnIds.length === guestGroup.columns.length
                          ? []
                          : guestGroup.columns.map((c) => c.id)
                      )
                    }
                    className="text-[11px] font-semibold text-primary hover:underline"
                  >
                    {selectedColumnIds.length === guestGroup.columns.length
                      ? "Seçimi Temizle"
                      : "Tümünü Seç"}
                  </button>
                )}
              </div>
              <ul className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                {guestGroup.columns.map((col) => {
                  const checked = selectedColumnIds.includes(col.id);
                  return (
                    <li key={col.id}>
                      <button
                        type="button"
                        onClick={() => toggleColumn(col.id)}
                        className="flex w-full items-center gap-2.5 rounded-xl border border-border/60 bg-muted/20 px-3 py-2 text-left text-xs transition-colors hover:bg-muted/45"
                      >
                        {checked ? (
                          <CheckSquare className="h-4 w-4 shrink-0 text-primary" />
                        ) : (
                          <Square className="h-4 w-4 shrink-0 text-muted-foreground" />
                        )}
                        <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                          {col.title}
                        </span>
                        <span className="shrink-0 text-[10px] font-semibold text-muted-foreground">
                          {col.is_published ? "Yayında" : "Taslak"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          {/* Footer */}
          <div className="flex flex-col-reverse gap-2 border-t border-border/70 bg-muted/25 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-end sm:px-6">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isPending}
              className="h-10 text-xs sm:h-9"
            >
              Vazgeç
            </Button>
            <Button
              type="submit"
              disabled={isPending || selectedColumnIds.length === 0}
              className="h-10 gap-1.5 text-xs font-semibold sm:h-9"
            >
              {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {mode === "existing"
                  ? `Seçili ${selectedColumnIds.length} Yazıyı Bağla`
                  : `Kalıcı Yazar Oluştur ve Bağla (${selectedColumnIds.length})`}
              </span>
            </Button>
          </div>
        </form>
  );
}
