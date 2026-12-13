"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, UserCheck } from "lucide-react";
import { CoverImageInput } from "@/components/admin/cover-image-input";
import { EditorialActionBar } from "@/components/admin/editorial-action-bar";
import { EditorialShell } from "@/components/admin/editorial/editorial-shell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SwitchControl } from "@/components/ui/switch-control";
import { Textarea } from "@/components/ui/textarea";
import { MASTHEAD_GROUP_SUGGESTIONS } from "@/lib/about/masthead";
import type { MastheadActionResult } from "@/lib/actions/masthead";
import type { AdminAuthorItem } from "@/lib/data/admin-columns";
import { toast } from "@/lib/toast";

type MastheadFormProps = {
  action: (formData: FormData) => Promise<MastheadActionResult>;
  deleteAction?: () => Promise<void>;
  authors: AdminAuthorItem[];
  currentId?: string;
  defaultValues?: {
    author_id?: string | null;
    display_name?: string;
    role_title?: string;
    group_title?: string | null;
    bio?: string | null;
    avatar_url?: string | null;
    external_url?: string | null;
    sort_order?: number;
    is_active?: boolean;
  };
};

export function MastheadForm({
  action,
  deleteAction,
  authors,
  currentId,
  defaultValues = {},
}: MastheadFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  const [authorId, setAuthorId] = useState(defaultValues.author_id || "none");
  const [displayName, setDisplayName] = useState(
    defaultValues.display_name || ""
  );
  const [roleTitle, setRoleTitle] = useState(defaultValues.role_title || "");
  const [groupTitle, setGroupTitle] = useState(
    defaultValues.group_title || ""
  );
  const [bio, setBio] = useState(defaultValues.bio || "");
  const [avatarUrl, setAvatarUrl] = useState(defaultValues.avatar_url || "");
  const [externalUrl, setExternalUrl] = useState(
    defaultValues.external_url || ""
  );
  const [sortOrder, setSortOrder] = useState(
    String(defaultValues.sort_order ?? 0)
  );
  const [isActive, setIsActive] = useState(defaultValues.is_active ?? true);

  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [savePending, startSaveTransition] = useTransition();
  const [deletePending, startDeleteTransition] = useTransition();

  function handleAuthorChange(nextValue: string | null) {
    const val = nextValue || "none";
    setAuthorId(val);
    if (val === "none") return;

    const picked = authors.find((a) => a.id === val);
    if (!picked) return;

    if (!displayName.trim()) {
      setDisplayName(picked.name);
    }
    if (!roleTitle.trim()) {
      setRoleTitle(picked.role_title || "Kültür & Sanat Yazarı");
    }
    if (!bio.trim() && picked.bio) {
      setBio(picked.bio);
    }
    if (!avatarUrl.trim() && picked.avatar_url) {
      setAvatarUrl(picked.avatar_url);
    }
  }

  async function saveWithStatus(activeState: boolean) {
    setAttemptedSubmit(true);

    if (formRef.current && !formRef.current.checkValidity()) {
      const firstInvalid =
        formRef.current.querySelector<HTMLElement>(":invalid");
      formRef.current.reportValidity();
      firstInvalid?.focus();
      return;
    }

    const cleanName = displayName.trim();
    const cleanRole = roleTitle.trim();
    if (cleanName.length < 2) {
      toast.error("Eksik Alan", "Ad soyad en az 2 karakter olmalıdır.");
      document.getElementById("display_name")?.focus();
      return;
    }
    if (!cleanRole) {
      toast.error("Eksik Alan", "Görev / unvan alanı zorunludur.");
      document.getElementById("role_title")?.focus();
      return;
    }

    setIsActive(activeState);

    const formData = new FormData();
    formData.set("author_id", authorId);
    formData.set("display_name", cleanName);
    formData.set("role_title", cleanRole);
    formData.set("group_title", groupTitle.trim());
    formData.set("bio", bio.trim());
    formData.set("avatar_url", avatarUrl.trim());
    formData.set("external_url", authorId === "none" ? externalUrl.trim() : "");
    formData.set("sort_order", sortOrder.trim() || "0");
    formData.set("is_active", activeState ? "true" : "false");

    startSaveTransition(async () => {
      try {
        setStatusMessage("Künye kaydı kaydediliyor...");
        const result = await action(formData);
        if (!result.success) {
          setStatusMessage(result.error || "Kaydedilemedi");
          toast.error("Kaydedilemedi", result.error);
          return;
        }

        const msg = activeState
          ? "Künye kaydı yayınlandı"
          : "Künye kaydı taslak olarak kaydedildi";
        setStatusMessage(msg);
        toast.success(msg);
        router.push("/yonetim/kunye");
        router.refresh();
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Bilinmeyen hata";
        setStatusMessage(msg);
        toast.error("Kaydetme Hatası", msg);
      }
    });
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent)
      .submitter as HTMLButtonElement | null;
    const targetActive =
      submitter?.value === "publish"
        ? true
        : submitter?.value === "draft"
          ? false
          : isActive;
    await saveWithStatus(targetActive);
  }

  function handleDelete() {
    if (!deleteAction) return;
    if (
      !confirm("Bu kişiyi künyeden kaldırmak istediğinize emin misiniz?")
    ) {
      return;
    }
    startDeleteTransition(async () => {
      try {
        await deleteAction();
        toast.success("Künye kaydı silindi");
        router.push("/yonetim/kunye");
        router.refresh();
      } catch (err) {
        toast.error(
          "Silinemedi",
          err instanceof Error ? err.message : "Bilinmeyen hata"
        );
      }
    });
  }

  const selectedAuthor = authors.find((a) => a.id === authorId);

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate>
      <EditorialShell
        header={
          <EditorialActionBar
            heading={
              currentId ? "Künye Üyesini Düzenle" : "Künyeye Kişi Ekle"
            }
            backHref="/yonetim/kunye"
            backLabel="Künye"
            publicHref="/sayfa/hakkimizda#kunye"
            isPublished={isActive}
            isEdit={Boolean(currentId)}
            savePending={savePending}
            deletePending={deletePending}
            hasDelete={Boolean(deleteAction)}
            statusAnnouncement={statusMessage}
            draftLabel="Pasif"
            onSaveDraft={() => saveWithStatus(false)}
            onSavePublish={() => saveWithStatus(true)}
            onDelete={handleDelete}
          />
        }
        main={
          <>
            <section className="space-y-5 rounded-2xl border border-border/70 bg-card p-5 shadow-xs sm:p-6">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="author_id"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold"
                  >
                    <UserCheck
                      className="h-3.5 w-3.5 text-primary"
                      aria-hidden="true"
                    />
                    Yazar Profili Bağlantısı (İsteğe Bağlı)
                  </Label>
                  <Link
                    href="/yonetim/yazarlar/yeni"
                    className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-primary hover:underline"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    Yeni Yazar Ekle
                  </Link>
                </div>

                <Select value={authorId} onValueChange={handleAuthorChange}>
                  <SelectTrigger id="author_id" className="h-10 text-xs">
                    <SelectValue placeholder="Bağımsız ekip üyesi">
                      {authorId === "none"
                        ? "Bağımsız ekip üyesi (yazar profili yok)"
                        : selectedAuthor
                          ? `${selectedAuthor.name}${!selectedAuthor.is_active ? " (Pasif)" : ""}`
                          : "Bağımsız ekip üyesi (yazar profili yok)"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none" className="text-xs">
                      Bağımsız ekip üyesi (yazar profili yok)
                    </SelectItem>
                    {authors.map((a) => (
                      <SelectItem key={a.id} value={a.id} className="text-xs">
                        {a.name}
                        {!a.is_active ? " (Pasif)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">
                  Bir yazar seçtiğinizde künye kartı otomatik olarak yazar
                  sayfasına (/kose/yazar/…) bağlantı verir ve yazı sayısını
                  gösterir.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="display_name" className="text-xs font-semibold">
                    Ad Soyad <span aria-hidden="true">*</span>
                  </Label>
                  <Input
                    id="display_name"
                    name="display_name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Örn: Melike Yılmaz"
                    className="h-10 text-sm font-semibold"
                    required
                    aria-invalid={
                      attemptedSubmit && displayName.trim().length < 2
                        ? true
                        : undefined
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="role_title" className="text-xs font-semibold">
                    Görev / Unvan <span aria-hidden="true">*</span>
                  </Label>
                  <Input
                    id="role_title"
                    name="role_title"
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    placeholder="Örn: Haber ve Etkinlik Editörü"
                    className="h-10 text-sm"
                    required
                    aria-invalid={
                      attemptedSubmit && !roleTitle.trim() ? true : undefined
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="group_title" className="text-xs font-semibold">
                  Grup / Bölüm Adı (İsteğe Bağlı)
                </Label>
                <Input
                  id="group_title"
                  name="group_title"
                  list="masthead-group-suggestions"
                  value={groupTitle}
                  onChange={(e) => setGroupTitle(e.target.value)}
                  placeholder="Boş bırakılabilir veya serbestçe yazılabilir (Örn: Görsel Editörlük)"
                  className="h-10 text-sm"
                />
                <datalist id="masthead-group-suggestions">
                  {MASTHEAD_GROUP_SUGGESTIONS.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
                <p className="text-[11px] text-muted-foreground">
                  Aynı grup adını taşıyan kişiler künyede tek başlık altında
                  toplanır. İsterseniz tamamen boş bırakabilirsiniz.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="bio" className="text-xs font-semibold">
                  Kısa Tanıtım / Görev Notu (İsteğe Bağlı)
                </Label>
                <Textarea
                  id="bio"
                  name="bio"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Künye kartında görünecek kısa tanıtım..."
                  maxLength={400}
                  className="text-sm leading-relaxed"
                />
              </div>

              {authorId === "none" && (
                <div className="space-y-2">
                  <Label
                    htmlFor="external_url"
                    className="text-xs font-semibold"
                  >
                    Dış Profil / Web Bağlantısı (İsteğe Bağlı)
                  </Label>
                  <Input
                    id="external_url"
                    name="external_url"
                    type="url"
                    value={externalUrl}
                    onChange={(e) => setExternalUrl(e.target.value)}
                    placeholder="https://..."
                    className="h-9 text-xs"
                  />
                </div>
              )}
            </section>
          </>
        }
        aside={
          <>
            <section className="space-y-4 rounded-2xl border border-border/70 bg-card p-4 shadow-xs sm:p-5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Yayın &amp; Sıralama
              </h2>

              <SwitchControl
                id="is_active"
                name="is_active"
                checked={isActive}
                onCheckedChange={setIsActive}
                label="Künyede Göster"
                description="Açıkken /sayfa/hakkimizda künyesinde yer alır."
              />

              <div className="space-y-1.5">
                <Label htmlFor="sort_order" className="text-xs font-semibold">
                  Sıralama Önceliği
                </Label>
                <Input
                  id="sort_order"
                  name="sort_order"
                  type="number"
                  min={0}
                  max={999}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="h-9 text-xs"
                />
                <p className="text-[11px] text-muted-foreground">
                  Küçük sayılar (0, 1, 2…) künyede üstte yer alır.
                </p>
              </div>
            </section>

            <section className="rounded-2xl border border-border/70 bg-card p-4 shadow-xs sm:p-5">
              <CoverImageInput
                compact
                value={avatarUrl}
                onChange={setAvatarUrl}
                folder="authors"
                slugHint={displayName || "kunye-uyesi"}
                label="Fotoğraf / Avatar (İsteğe Bağlı)"
                name="avatar_url"
              />
            </section>
          </>
        }
      />
    </form>
  );
}
