"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Globe, Link2, RotateCw } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SwitchControl } from "@/components/ui/switch-control";
import { CoverImageInput } from "@/components/admin/cover-image-input";
import { EditorialActionBar } from "@/components/admin/editorial-action-bar";
import { DisclosureSection } from "@/components/admin/editorial/disclosure-section";
import { EditorialShell } from "@/components/admin/editorial/editorial-shell";
import { slugify } from "@/lib/slugify";
import { toast } from "@/lib/toast";
import type { AuthorActionResult } from "@/lib/actions/authors";

type AuthorFormProps = {
  action: (formData: FormData) => Promise<AuthorActionResult>;
  deleteAction?: () => Promise<void>;
  currentId?: string;
  defaultValues?: {
    name?: string;
    slug?: string;
    role_title?: string;
    bio?: string | null;
    avatar_url?: string | null;
    specialty?: string | null;
    website_url?: string | null;
    instagram_handle?: string | null;
    x_handle?: string | null;
    is_active?: boolean;
    show_in_directory?: boolean;
    sort_order?: number;
  };
};

export function AuthorForm({
  action,
  deleteAction,
  currentId,
  defaultValues = {},
}: AuthorFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  const [name, setName] = useState(defaultValues.name || "");
  const [slug, setSlug] = useState(defaultValues.slug || "");
  const [roleTitle, setRoleTitle] = useState(
    defaultValues.role_title || "Kültür & Sanat Yazarı"
  );
  const [specialty, setSpecialty] = useState(defaultValues.specialty || "");
  const [bio, setBio] = useState(defaultValues.bio || "");
  const [avatarUrl, setAvatarUrl] = useState(defaultValues.avatar_url || "");
  const [websiteUrl, setWebsiteUrl] = useState(defaultValues.website_url || "");
  const [instagramHandle, setInstagramHandle] = useState(
    defaultValues.instagram_handle || ""
  );
  const [xHandle, setXHandle] = useState(defaultValues.x_handle || "");
  const [sortOrder, setSortOrder] = useState(
    String(defaultValues.sort_order ?? 0)
  );
  const [isActive, setIsActive] = useState(defaultValues.is_active ?? true);
  const [showInDirectory, setShowInDirectory] = useState(
    defaultValues.show_in_directory ?? true
  );

  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [savePending, startSaveTransition] = useTransition();
  const [deletePending, startDeleteTransition] = useTransition();

  function handleNameChange(nextName: string) {
    setName(nextName);
    if (!currentId && !defaultValues.slug) {
      setSlug(slugify(nextName));
    }
  }

  async function saveWithStatus(activeState: boolean) {
    setAttemptedSubmit(true);

    if (formRef.current && !formRef.current.checkValidity()) {
      const firstInvalid =
        formRef.current.querySelector<HTMLElement>(":invalid");
      const enclosingDetails = firstInvalid?.closest("details");
      if (enclosingDetails && !enclosingDetails.open) {
        enclosingDetails.open = true;
      }
      formRef.current.reportValidity();
      firstInvalid?.focus();
      return;
    }

    const cleanName = name.trim();
    if (cleanName.length < 2) {
      toast.error("Eksik Alan", "Yazar adı en az 2 karakter olmalıdır.");
      document.getElementById("name")?.focus();
      return;
    }

    setIsActive(activeState);
    const finalSlug = slugify(slug.trim() || cleanName) || "yazar";

    const formData = new FormData();
    formData.set("name", cleanName);
    formData.set("slug", finalSlug);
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
    formData.set("sort_order", sortOrder.trim() || "0");
    formData.set("is_active", activeState ? "true" : "false");
    formData.set("show_in_directory", showInDirectory ? "true" : "false");

    startSaveTransition(async () => {
      try {
        setStatusMessage("Yazar kaydediliyor...");
        const result = await action(formData);
        if (!result.success) {
          setStatusMessage(result.error || "Kaydedilemedi");
          toast.error("Kaydedilemedi", result.error);
          return;
        }

        const msg = activeState
          ? "Yazar profili kaydedildi ve aktifleştirildi"
          : "Yazar profili pasif olarak kaydedildi";
        setStatusMessage(msg);
        toast.success(msg);
        router.push("/yonetim/yazarlar");
        router.refresh();
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Bilinmeyen hata";
        setStatusMessage(msg);
        toast.error("Kaydetme Hatası", msg);
      }
    });
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    saveWithStatus(isActive);
  }

  function handleDelete() {
    if (!deleteAction) return;
    if (
      !window.confirm(
        "Bu yazarı silmek istediğinize emin misiniz? Yazara ait yazılar silinmez, yazar bilgisi boş kalır."
      )
    ) {
      return;
    }
    startDeleteTransition(async () => {
      try {
        await deleteAction();
        toast.success("Yazar silindi");
        router.push("/yonetim/yazarlar");
        router.refresh();
      } catch (err) {
        toast.error(
          "Silinemedi",
          err instanceof Error ? err.message : undefined
        );
      }
    });
  }

  const slugPreview = slug
    ? `/${slug.slice(0, 20)}${slug.length > 20 ? "…" : ""}`
    : "Otomatik";

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate>
      <EditorialShell
        header={
          <EditorialActionBar
            heading={currentId ? "Yazarı Düzenle" : "Yeni Köşe Yazarı"}
            backHref="/yonetim/yazarlar"
            backLabel="Yazarlar"
            publicHref={
              currentId && defaultValues.slug && isActive
                ? `/kose/yazar/${defaultValues.slug}`
                : undefined
            }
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
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-xs font-semibold">
                    Ad Soyad <span aria-hidden="true">*</span>
                  </Label>
                  <Input
                    id="name"
                    name="name"
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="Örn: Selin Karahan"
                    className="h-10 text-sm font-semibold"
                    required
                    aria-invalid={
                      attemptedSubmit && name.trim().length < 2 ? true : undefined
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="role_title" className="text-xs font-semibold">
                    Unvan / Rol
                  </Label>
                  <Input
                    id="role_title"
                    name="role_title"
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    placeholder="Örn: Sinema Eleştirmeni"
                    className="h-10 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="specialty" className="text-xs font-semibold">
                  Uzmanlık Alanları
                </Label>
                <Input
                  id="specialty"
                  name="specialty"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  placeholder="Örn: Çağdaş Türk Edebiyatı, Dünya Sineması, Tiyatro"
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="bio" className="text-xs font-semibold">
                    Kısa Biyografi
                  </Label>
                  <span className="text-[11px] text-muted-foreground">
                    {bio.trim().length} / 300 kr
                  </span>
                </div>
                <Textarea
                  id="bio"
                  name="bio"
                  rows={4}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Okurlara yazarı tanıtan kısa özgeçmiş ve ilgi alanları..."
                  maxLength={600}
                  className="text-sm leading-relaxed"
                />
              </div>
            </section>

            <section className="space-y-4 rounded-2xl border border-border/70 bg-card p-5 shadow-xs sm:p-6">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>İletişim &amp; Sosyal Medya (İsteğe Bağlı)</span>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="website_url" className="text-xs font-semibold">
                    Kişisel Web Sitesi
                  </Label>
                  <Input
                    id="website_url"
                    name="website_url"
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://..."
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="instagram_handle"
                    className="text-xs font-semibold"
                  >
                    Instagram
                  </Label>
                  <Input
                    id="instagram_handle"
                    name="instagram_handle"
                    value={instagramHandle}
                    onChange={(e) => setInstagramHandle(e.target.value)}
                    placeholder="@kullaniciadi"
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="x_handle" className="text-xs font-semibold">
                    X (Twitter)
                  </Label>
                  <Input
                    id="x_handle"
                    name="x_handle"
                    value={xHandle}
                    onChange={(e) => setXHandle(e.target.value)}
                    placeholder="@kullaniciadi"
                    className="h-9 text-xs"
                  />
                </div>
              </div>
            </section>
          </>
        }
        aside={
          <>
            <section className="space-y-4 rounded-2xl border border-border/70 bg-card p-4 shadow-xs sm:p-5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Yazar Durumu
              </h2>

              <SwitchControl
                id="is_active"
                name="is_active"
                checked={isActive}
                onCheckedChange={setIsActive}
                label="Aktif Yazar Profili"
                description="Açıkken profil sayfası (/kose/yazar/...) yayında ve erişilebilir olur"
              />

              <SwitchControl
                id="show_in_directory"
                name="show_in_directory"
                checked={showInDirectory}
                onCheckedChange={setShowInDirectory}
                label="Köşe Yazar Vitrininde Listele"
                description="Kapatıldığında yazar Künye'de, /kose yazar şeridinde ve haber dağıtımında listelenmez; ancak yazılarında ve kendi profil sayfasında doğal yazar imzasıyla görünür."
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
              </div>
            </section>

            <section className="rounded-2xl border border-border/70 bg-card p-4 shadow-xs sm:p-5">
              <CoverImageInput
                value={avatarUrl}
                onChange={setAvatarUrl}
                folder="authors"
                slugHint={slug || name || "yazar"}
                label="Profil Fotoğrafı"
                name="avatar_url"
                variant="avatar"
                compact
              />
            </section>

            <DisclosureSection
              title="URL Bağlantısı"
              description="Yazar profil sayfası adresi"
              icon={<Link2 className="h-4 w-4 text-primary" aria-hidden="true" />}
              badge={slugPreview}
              defaultOpen={false}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="slug" className="text-xs font-semibold">
                    URL Slug
                  </Label>
                  <button
                    type="button"
                    onClick={() => setSlug(slugify(name))}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                  >
                    <RotateCw className="h-3 w-3" aria-hidden="true" />
                    Yenile
                  </button>
                </div>
                <Input
                  id="slug"
                  name="slug"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="yazar-adi"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="h-9 font-mono text-xs"
                />
              </div>
            </DisclosureSection>
          </>
        }
      />
    </form>
  );
}
