"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Link2, Plus, RotateCw, UserPlus } from "lucide-react";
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
import { EditorialActionBar } from "@/components/admin/editorial-action-bar";
import { EditorialMarkdownEditor } from "@/components/admin/editorial-markdown-editor";
import { MetaFields } from "@/components/admin/meta-fields";
import { ReactionKeysPicker } from "@/components/admin/reaction-keys-picker";
import { DisclosureSection } from "@/components/admin/editorial/disclosure-section";
import { EditorialShell } from "@/components/admin/editorial/editorial-shell";
import {
  PromoteGuestAuthorModal,
  type PromotedAuthorSummary,
} from "@/components/admin/promote-guest-author-modal";
import { COLUMN_CATEGORIES } from "@/lib/columns/categories";
import { buildColumnSlugBase } from "@/lib/columns/slug";
import {
  normalizeReactionKeys,
  type ReactionKey,
} from "@/lib/reading/reactions-config";
import type { ColumnActionResult } from "@/lib/actions/columns";
import type { AdminAuthorItem } from "@/lib/data/admin-columns";
import { slugify } from "@/lib/slugify";
import { toast } from "@/lib/toast";

type ColumnFormProps = {
  action: (formData: FormData) => Promise<ColumnActionResult>;
  deleteAction?: () => Promise<void>;
  authors: AdminAuthorItem[];
  currentSlug?: string;
  defaultValues?: {
    id?: string;
    title?: string;
    slug?: string;
    subtitle?: string | null;
    summary?: string | null;
    content?: string;
    category?: string;
    author_id?: string | null;
    guest_author_name?: string | null;
    guest_author_role?: string | null;
    guest_author_bio?: string | null;
    cover_image?: string | null;
    reaction_keys?: string[];
    meta_title?: string | null;
    meta_description?: string | null;
    is_published?: boolean;
    is_featured?: boolean;
  };
};

export function ColumnForm({
  action,
  deleteAction,
  authors,
  currentSlug,
  defaultValues = {},
}: ColumnFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  const [authorOptions, setAuthorOptions] = useState<AdminAuthorItem[]>(authors);
  const [promoteOpen, setPromoteOpen] = useState(false);

  const [title, setTitle] = useState(defaultValues.title || "");
  const [slug, setSlug] = useState(defaultValues.slug || "");
  const [subtitle, setSubtitle] = useState(defaultValues.subtitle || "");
  const [summary, setSummary] = useState(defaultValues.summary || "");
  const [content, setContent] = useState(defaultValues.content || "");
  const [category, setCategory] = useState(
    defaultValues.category || "edebiyat"
  );
  const [authorId, setAuthorId] = useState(
    defaultValues.author_id
      ? defaultValues.author_id
      : defaultValues.guest_author_name
        ? "__guest__"
        : "none"
  );
  const [guestAuthorName, setGuestAuthorName] = useState(
    defaultValues.guest_author_name || ""
  );
  const [guestAuthorRole, setGuestAuthorRole] = useState(
    defaultValues.guest_author_role || ""
  );
  const [guestAuthorBio, setGuestAuthorBio] = useState(
    defaultValues.guest_author_bio || ""
  );
  const [coverImage, setCoverImage] = useState(defaultValues.cover_image || "");
  const [reactionKeys, setReactionKeys] = useState<ReactionKey[]>(() =>
    normalizeReactionKeys(defaultValues.reaction_keys)
  );
  const [isPublished, setIsPublished] = useState(
    defaultValues.is_published ?? false
  );
  const [isFeatured, setIsFeatured] = useState(
    defaultValues.is_featured ?? false
  );

  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(
    Boolean(currentSlug || defaultValues.slug)
  );
  const [savePending, startSaveTransition] = useTransition();
  const [deletePending, startDeleteTransition] = useTransition();

  function computeRichSlug(
    nextTitle: string,
    nextAuthorId: string,
    nextGuestName = guestAuthorName
  ): string {
    const resolvedAuthorName =
      nextAuthorId === "__guest__"
        ? nextGuestName.trim() || null
        : nextAuthorId && nextAuthorId !== "none"
          ? authorOptions.find((a) => a.id === nextAuthorId)?.name || null
          : null;
    return buildColumnSlugBase({
      title: nextTitle,
      authorName: resolvedAuthorName,
      date: new Date(),
    });
  }

  function handleTitleChange(nextTitle: string) {
    setTitle(nextTitle);
    if (!currentSlug && !defaultValues.slug && !slugManuallyEdited) {
      setSlug(computeRichSlug(nextTitle, authorId));
    }
  }

  async function saveWithStatus(publishState: boolean) {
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

    const cleanTitle = title.trim();
    const cleanContent = content.trim();
    if (!cleanTitle) {
      toast.error("Eksik Alan", "Lütfen köşe yazısı başlığını girin.");
      document.getElementById("title")?.focus();
      return;
    }
    if (!cleanContent) {
      toast.error("Eksik Alan", "Lütfen yazı metnini girin.");
      document.getElementById("content-editor")?.focus();
      return;
    }
    if (authorId === "__guest__" && !guestAuthorName.trim()) {
      toast.error("Eksik Alan", "Profilsiz yazar seçiliyse ad soyad zorunludur.");
      document.getElementById("guest_author_name")?.focus();
      return;
    }

    setIsPublished(publishState);
    const finalSlug =
      slugify(slug.trim()) || computeRichSlug(cleanTitle, authorId);
    const formData = formRef.current
      ? new FormData(formRef.current)
      : new FormData();

    formData.set("title", cleanTitle);
    formData.set("slug", finalSlug);
    formData.set("subtitle", subtitle.trim());
    formData.set("summary", summary.trim());
    formData.set("content", cleanContent);
    formData.set("category", category);
    formData.set("author_id", authorId);
    formData.set("guest_author_name", guestAuthorName.trim());
    formData.set("guest_author_role", guestAuthorRole.trim());
    formData.set("guest_author_bio", guestAuthorBio.trim());
    formData.set("cover_image", coverImage.trim());
    formData.set("reaction_keys", JSON.stringify(reactionKeys));
    formData.set("is_published", publishState ? "true" : "false");
    formData.set("is_featured", isFeatured ? "true" : "false");

    startSaveTransition(async () => {
      try {
        setStatusMessage("Köşe yazısı kaydediliyor...");
        const result = await action(formData);
        if (!result.success) {
          setStatusMessage(result.error || "Kaydedilemedi");
          toast.error("Kaydedilemedi", result.error);
          return;
        }

        const msg = publishState
          ? "Köşe yazısı yayınlandı"
          : "Köşe yazısı taslak olarak kaydedildi";
        setStatusMessage(msg);
        toast.success(msg);
        router.push("/yonetim/kose");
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
    saveWithStatus(isPublished);
  }

  function handleDelete() {
    if (!deleteAction) return;
    if (
      !window.confirm(
        "Bu köşe yazısını kalıcı olarak silmek istediğinize emin misiniz?"
      )
    ) {
      return;
    }
    startDeleteTransition(async () => {
      try {
        await deleteAction();
        toast.success("Köşe yazısı silindi");
        router.push("/yonetim/kose");
        router.refresh();
      } catch (err) {
        toast.error(
          "Silinemedi",
          err instanceof Error ? err.message : undefined
        );
      }
    });
  }

  const titleCharTone =
    title.trim().length >= 40 && title.trim().length <= 68
      ? "text-emerald-600 dark:text-emerald-400"
      : title.trim().length === 0
      ? "text-muted-foreground"
      : "text-amber-600 dark:text-amber-400";

  const summaryCharTone =
    summary.trim().length >= 120 && summary.trim().length <= 195
      ? "text-emerald-600 dark:text-emerald-400"
      : summary.trim().length === 0
      ? "text-muted-foreground"
      : "text-amber-600 dark:text-amber-400";

  const activeSlug = currentSlug || defaultValues.slug;
  const slugPreview = slug
    ? `/${slug.slice(0, 18)}${slug.length > 18 ? "…" : ""}`
    : "Otomatik";

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate>
      <EditorialShell
        header={
          <EditorialActionBar
            heading={activeSlug ? "Köşe Yazısını Düzenle" : "Yeni Köşe Yazısı"}
            backHref="/yonetim/kose"
            backLabel="Köşe Yazıları"
            publicHref={activeSlug ? `/kose/${activeSlug}` : undefined}
            isPublished={isPublished}
            isEdit={Boolean(activeSlug)}
            isFeatured={isFeatured}
            savePending={savePending}
            deletePending={deletePending}
            hasDelete={Boolean(deleteAction)}
            statusAnnouncement={statusMessage}
            onSaveDraft={() => saveWithStatus(false)}
            onSavePublish={() => saveWithStatus(true)}
            onDelete={handleDelete}
          />
        }
        main={
          <section className="space-y-5 rounded-2xl border border-border/70 bg-card p-5 shadow-xs sm:p-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="title" className="text-xs font-semibold">
                  Yazı Başlığı <span aria-hidden="true">*</span>
                </Label>
                <span className={`text-[11px] font-medium ${titleCharTone}`}>
                  {title.trim().length} / 40–65 kr
                </span>
              </div>
              <Input
                id="title"
                name="title"
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Örn: Zamana Direnen Taşra Sineması ve Sessizlik"
                className="h-10 text-sm font-semibold"
                required
                aria-invalid={
                  attemptedSubmit && !title.trim() ? true : undefined
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="subtitle" className="text-xs font-semibold">
                Alt Başlık / Spot (İsteğe Bağlı)
              </Label>
              <Input
                id="subtitle"
                name="subtitle"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Okuru yazının içine çeken editoryal alt başlık..."
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="summary" className="text-xs font-semibold">
                  Kısa Özet (Liste Kartı &amp; SEO)
                </Label>
                <span className={`text-[11px] font-medium ${summaryCharTone}`}>
                  {summary.trim().length} / 130–190 kr
                </span>
              </div>
              <Textarea
                id="summary"
                name="summary"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Köşe yazısının ana fikrini özetleyen 1-2 akıcı cümle..."
                rows={2}
                maxLength={240}
                className="min-h-[3.5lh] max-h-[8lh] w-full text-xs leading-relaxed"
              />
            </div>

            <input type="hidden" name="content" value={content} />
            <div className="border-t border-border/60 pt-4">
              <EditorialMarkdownEditor
                id="content-editor"
                label="Yazı Metni"
                value={content}
                onChange={setContent}
                title={title}
                onCleanTitle={setTitle}
                uploadFolder="columns"
                slugHint={slug || title || "kose-yazisi"}
                targetMinChars={2000}
                targetMaxChars={6000}
                required
                invalid={attemptedSubmit && !content.trim()}
                placeholder="Şiirinizi, öykünüzü, makalenizi, eleştirinizi veya düşüncelerinizi yazın. Uzun metinlerde ## Alt Başlıklar kullanabilirsiniz..."
              />
            </div>
          </section>
        }
        aside={
          <>
            <section className="space-y-4 rounded-2xl border border-border/70 bg-card p-4 shadow-xs sm:p-5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Yazar &amp; Yayın Ayarları
              </h2>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="author_id" className="text-xs font-semibold">
                    Yazar
                  </Label>
                  <Link
                    href="/yonetim/yazarlar/yeni"
                    className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-primary hover:underline"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    Yeni Yazar Ekle
                  </Link>
                </div>
                <Select
                  value={authorId}
                  onValueChange={(val) => {
                    const nextAuthor = val || "none";
                    setAuthorId(nextAuthor);
                    if (
                      !currentSlug &&
                      !defaultValues.slug &&
                      !slugManuallyEdited
                    ) {
                      setSlug(computeRichSlug(title, nextAuthor));
                    }
                  }}
                >
                  <SelectTrigger id="author_id" className="h-9 text-xs">
                    <SelectValue placeholder="Yazar seçin">
                      {authorId === "none"
                        ? "Seni de Bekleriz Editörü"
                        : authorId === "__guest__"
                          ? guestAuthorName.trim()
                            ? `${guestAuthorName.trim()} (Profilsiz)`
                            : "Profilsiz Yazar Bilgisi Gir"
                          : (() => {
                              const selected = authorOptions.find((a) => a.id === authorId);
                              if (!selected) return "Yazar seçin";
                              return `${selected.name}${!selected.is_active ? " (Pasif)" : ""}`;
                            })()}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none" className="text-xs">
                      Seni de Bekleriz Editörü
                    </SelectItem>
                    <SelectItem value="__guest__" className="text-xs font-medium text-primary">
                      + Profilsiz Yazar Bilgisi Gir (Künyesiz)
                    </SelectItem>
                    {authorOptions.map((a) => (
                      <SelectItem key={a.id} value={a.id} className="text-xs">
                        {a.name}
                        {!a.is_active ? " (Pasif)" : ""}
                        {a.is_active && !a.show_in_directory ? " (Vitrinde Gizli)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {authorId === "__guest__" && (
                  <div className="mt-2.5 space-y-2.5 rounded-xl border border-border/75 bg-muted/25 p-3">
                    <p className="text-[11px] leading-snug text-muted-foreground">
                      Okuyucuya herhangi bir &ldquo;Konuk Yazar&rdquo; etiketi gösterilmeden, doğal yazar imzasıyla yayınlanır; Künye&apos;ye eklenmez.
                    </p>
                    <div className="space-y-1">
                      <Label htmlFor="guest_author_name" className="text-[11px] font-semibold">
                        Yazar Adı Soyadı *
                      </Label>
                      <Input
                        id="guest_author_name"
                        name="guest_author_name"
                        value={guestAuthorName}
                        onChange={(e) => {
                          const next = e.target.value;
                          setGuestAuthorName(next);
                          if (!currentSlug && !defaultValues.slug && !slugManuallyEdited) {
                            setSlug(computeRichSlug(title, "__guest__", next));
                          }
                        }}
                        placeholder="Örn: Deniz Karahan"
                        className="h-8.5 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="guest_author_role" className="text-[11px] font-semibold">
                        Unvan / Meslek (opsiyonel)
                      </Label>
                      <Input
                        id="guest_author_role"
                        name="guest_author_role"
                        value={guestAuthorRole}
                        onChange={(e) => setGuestAuthorRole(e.target.value)}
                        placeholder="Örn: Şair, Öykücü, Mimar (boş bırakılabilir)"
                        className="h-8.5 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="guest_author_bio" className="text-[11px] font-semibold">
                        Kısa Biyografi Notu (opsiyonel)
                      </Label>
                      <Textarea
                        id="guest_author_bio"
                        name="guest_author_bio"
                        value={guestAuthorBio}
                        onChange={(e) => setGuestAuthorBio(e.target.value)}
                        rows={2}
                        placeholder="Yazı sonunda yazar kartında gösterilecek 1-2 cümlelik not..."
                        className="text-xs leading-relaxed"
                      />
                    </div>
                    {currentSlug && defaultValues.id && guestAuthorName.trim() && (
                      <button
                        type="button"
                        onClick={() => setPromoteOpen(true)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-primary/35 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/15"
                      >
                        <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        Bu Yazarı Kalıcı Profile Dönüştür
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="category" className="text-xs font-semibold">
                  Köşe Kategorisi
                </Label>
                <Select
                  value={category}
                  onValueChange={(val) => setCategory(val || "edebiyat")}
                >
                  <SelectTrigger id="category" className="h-9 text-xs">
                    <SelectValue placeholder="Kategori seçin">
                      {COLUMN_CATEGORIES.find((cat) => cat.key === category)
                        ?.label || "Kategori seçin"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {COLUMN_CATEGORIES.map((cat) => (
                      <SelectItem
                        key={cat.key}
                        value={cat.key}
                        className="text-xs"
                      >
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <SwitchControl
                id="is_featured"
                name="is_featured"
                checked={isFeatured}
                onCheckedChange={setIsFeatured}
                label="Vitrinde Öne Çıkar"
                description="Ana sayfa ve /kose başyazı vitrininde öncelikli gösterir"
              />
            </section>

            <section className="rounded-2xl border border-border/70 bg-card p-4 shadow-xs sm:p-5">
              <CoverImageInput
                value={coverImage}
                onChange={setCoverImage}
                folder="columns"
                slugHint={slug || title || "kose-yazisi"}
                label="Kapak Görseli (İsteğe Bağlı)"
                name="cover_image"
                compact
              />
            </section>

            <section className="space-y-3 rounded-2xl border border-border/70 bg-card p-4 shadow-xs sm:p-5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Okuyucu Etkileşimi
              </h2>
              <ReactionKeysPicker
                value={reactionKeys}
                onChange={setReactionKeys}
                contentType="column"
                category={category}
                title={title}
                summary={summary || subtitle}
              />
            </section>

            <DisclosureSection
              title="URL Bağlantısı"
              description="Kalıcı /kose/ adresi"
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
                    onClick={() => {
                      setSlug(computeRichSlug(title, authorId));
                      setSlugManuallyEdited(false);
                    }}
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
                  onChange={(e) => {
                    setSlug(e.target.value);
                    setSlugManuallyEdited(true);
                  }}
                  placeholder="yazar-adi-10-12-2026-yazi-basligi"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="h-9 font-mono text-xs"
                />
              </div>
            </DisclosureSection>

            <MetaFields
              key={`${defaultValues.meta_title || ""}-${defaultValues.meta_description || ""}`}
              type="article"
              entityName={title || "Köşe Yazısı"}
              description={summary || subtitle || content.slice(0, 600)}
              defaultMetaTitle={defaultValues.meta_title}
              defaultMetaDescription={defaultValues.meta_description}
            />
          </>
        }
      />
      {currentSlug && defaultValues.id && guestAuthorName.trim() && (
        <PromoteGuestAuthorModal
          open={promoteOpen}
          onClose={() => setPromoteOpen(false)}
          guestGroup={{
            displayName: guestAuthorName.trim(),
            sampleRole: guestAuthorRole.trim() || null,
            sampleBio: guestAuthorBio.trim() || null,
            columns: [
              {
                id: defaultValues.id,
                title: title.trim() || defaultValues.title || "Köşe Yazısı",
                slug: currentSlug,
                is_published: isPublished,
              },
            ],
          }}
          existingAuthors={authorOptions}
          onPromoted={(promoted: PromotedAuthorSummary) => {
            setAuthorOptions((prev) => {
              if (prev.some((item) => item.id === promoted.id)) return prev;
              return [
                ...prev,
                {
                  id: promoted.id,
                  name: promoted.name,
                  slug: promoted.slug,
                  role_title: promoted.role_title,
                  bio: guestAuthorBio.trim() || null,
                  avatar_url: null,
                  specialty: null,
                  website_url: null,
                  instagram_handle: null,
                  x_handle: null,
                  is_active: promoted.is_active,
                  show_in_directory: promoted.show_in_directory,
                  sort_order: 0,
                  total_columns: 1,
                  published_columns: isPublished ? 1 : 0,
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                },
              ];
            });
            setAuthorId(promoted.id);
            setGuestAuthorName("");
            setGuestAuthorRole("");
            setGuestAuthorBio("");
          }}
        />
      )}
    </form>
  );
}
