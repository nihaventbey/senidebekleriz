"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Bold,
  Code2,
  Eye,
  FolderOpen,
  Heading2,
  Link2,
  List,
  RotateCw,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EditorialShell } from "@/components/admin/editorial/editorial-shell";
import { EditorialActionBar } from "@/components/admin/editorial-action-bar";
import { DisclosureSection } from "@/components/admin/editorial/disclosure-section";
import { MetaFields } from "@/components/admin/meta-fields";
import {
  MediaLibraryModal,
  type MediaLibraryItem,
} from "@/components/admin/media-library-modal";
import type { PageActionResult } from "@/lib/actions/admin";
import { slugify } from "@/lib/slugify";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type PageFormProps = {
  action: (formData: FormData) => Promise<PageActionResult>;
  deleteAction?: () => Promise<void>;
  currentSlug?: string;
  defaultValues?: {
    title?: string;
    slug?: string;
    content?: string;
    meta_title?: string | null;
    meta_description?: string | null;
    is_published?: boolean;
  };
};

function sanitizePreviewHtml(html: string): string {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function PageForm({
  action,
  deleteAction,
  currentSlug,
  defaultValues = {},
}: PageFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [title, setTitle] = useState(defaultValues.title || "");
  const [slug, setSlug] = useState(defaultValues.slug || "");
  const [content, setContent] = useState(defaultValues.content || "");
  const [isPublished, setIsPublished] = useState(
    defaultValues.is_published ?? true
  );
  const [editorMode, setEditorMode] = useState<"write" | "preview">("write");
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [savePending, startSaveTransition] = useTransition();
  const [deletePending, startDeleteTransition] = useTransition();

  const safePreviewHtml = useMemo(() => sanitizePreviewHtml(content), [content]);

  function handleTitleChange(nextTitle: string) {
    setTitle(nextTitle);
    if (!currentSlug && !defaultValues.slug) {
      setSlug(slugify(nextTitle));
    }
  }

  function insertSnippet(snippet: string) {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}\n${snippet}`);
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const next = content.slice(0, start) + snippet + content.slice(end);
    setContent(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + snippet.length;
      el.setSelectionRange(cursor, cursor);
    });
  }

  function wrapSelection(tag: string) {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const selected = content.slice(start, end) || "metin";
    const replacement = `<${tag}>${selected}</${tag}>`;
    const next = content.slice(0, start) + replacement + content.slice(end);
    setContent(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start, start + replacement.length);
    });
  }

  function handleInsertLibraryImage(item: MediaLibraryItem) {
    const altGuess =
      item.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() ||
      title ||
      "Sayfa görseli";
    const snippet = `\n<figure>\n  <img src="${escapeHtmlAttr(
      item.url
    )}" alt="${escapeHtmlAttr(altGuess)}" />\n</figure>\n`;
    setEditorMode("write");
    insertSnippet(snippet);
    toast.success("Görsel medya kütüphanesinden HTML içine eklendi.");
  }

  function saveWithStatus(publishState: boolean) {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      toast.error("Eksik Alan", "Lütfen sayfa başlığını girin.");
      document.getElementById("title")?.focus();
      return;
    }

    const finalSlug = slugify(slug.trim() || cleanTitle);
    if (!finalSlug) {
      toast.error("Eksik Alan", "Lütfen geçerli bir URL slug girin.");
      return;
    }

    setIsPublished(publishState);
    const formData = formRef.current
      ? new FormData(formRef.current)
      : new FormData();
    formData.set("title", cleanTitle);
    formData.set("slug", finalSlug);
    formData.set("content", content);
    formData.set("is_published", publishState ? "true" : "false");

    startSaveTransition(async () => {
      try {
        setStatusMessage("Sayfa kaydediliyor...");
        const result = await action(formData);
        if (!result.success) {
          setStatusMessage(result.error || "Kaydedilemedi");
          toast.error("Kaydedilemedi", result.error);
          return;
        }
        const msg = publishState
          ? "Sayfa yayına alındı"
          : "Sayfa taslak olarak kaydedildi";
        setStatusMessage(msg);
        toast.success(msg);
        router.push("/yonetim/sayfalar");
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
    if (!window.confirm("Bu sabit sayfayı kalıcı olarak silmek istediğinize emin misiniz?")) {
      return;
    }
    startDeleteTransition(async () => {
      try {
        await deleteAction();
        toast.success("Sayfa silindi");
        router.push("/yonetim/sayfalar");
        router.refresh();
      } catch (err) {
        if (
          err &&
          typeof err === "object" &&
          "digest" in err &&
          String((err as { digest?: unknown }).digest).startsWith("NEXT_REDIRECT")
        ) {
          throw err;
        }
        toast.error("Silinemedi", err instanceof Error ? err.message : undefined);
      }
    });
  }

  const activeSlug = currentSlug || defaultValues.slug;
  const slugPreview = slug ? `/${slug.slice(0, 18)}${slug.length > 18 ? "…" : ""}` : "Otomatik";

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate>
      <EditorialShell
        header={
          <EditorialActionBar
            heading={activeSlug ? "Sayfayı Düzenle" : "Yeni Sabit Sayfa"}
            backHref="/yonetim/sayfalar"
            backLabel="Sabit Sayfalar"
            publicHref={activeSlug ? `/sayfa/${activeSlug}` : undefined}
            isPublished={isPublished}
            isEdit={Boolean(activeSlug)}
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
                  Sayfa Başlığı <span aria-hidden="true">*</span>
                </Label>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {title.trim().length} karakter
                </span>
              </div>
              <Input
                id="title"
                name="title"
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Örn: Hakkımızda, Gizlilik Politikası"
                className="h-10 text-sm font-semibold"
                required
              />
            </div>

            <div className="space-y-2.5 border-t border-border/60 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="content" className="text-xs font-semibold">
                  Sayfa İçeriği (HTML)
                </Label>

                <div className="inline-flex rounded-lg border border-border/70 bg-muted/40 p-0.5">
                  <button
                    type="button"
                    onClick={() => setEditorMode("write")}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors",
                      editorMode === "write"
                        ? "bg-background text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Yaz (HTML)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode("preview")}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors",
                      editorMode === "preview"
                        ? "bg-background text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Önizle</span>
                  </button>
                </div>
              </div>

              {editorMode === "write" && (
                <div className="flex flex-wrap items-center gap-1 rounded-xl border border-border/70 bg-muted/25 p-1.5">
                  <button
                    type="button"
                    onClick={() => wrapSelection("h2")}
                    className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-semibold text-foreground hover:bg-background"
                    title="Başlık (h2)"
                  >
                    <Heading2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>H2</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => wrapSelection("strong")}
                    className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-semibold text-foreground hover:bg-background"
                    title="Kalın"
                  >
                    <Bold className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Kalın</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      insertSnippet("\n<ul>\n  <li>Madde 1</li>\n  <li>Madde 2</li>\n</ul>\n")
                    }
                    className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-semibold text-foreground hover:bg-background"
                    title="Liste ekle"
                  >
                    <List className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Liste</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      insertSnippet('<a href="/sayfa/iletisim">Bağlantı Metni</a>')
                    }
                    className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-semibold text-foreground hover:bg-background"
                    title="Bağlantı ekle"
                  >
                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Bağlantı</span>
                  </button>
                  <span className="mx-1 h-4 w-px bg-border/70" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => setIsLibraryOpen(true)}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-primary/25 bg-primary/8 px-2 text-[11px] font-semibold text-primary hover:bg-primary/15"
                    title="Medya kütüphanesinden görsel ekle"
                  >
                    <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Kütüphaneden Görsel</span>
                  </button>
                </div>
              )}

              <input type="hidden" name="content" value={content} />

              {editorMode === "write" ? (
                <Textarea
                  id="content"
                  ref={textareaRef}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={18}
                  placeholder="<p>Sayfa içeriğini HTML formatında girin...</p>"
                  className="min-h-[380px] font-mono text-xs leading-relaxed"
                />
              ) : (
                <div className="min-h-[380px] rounded-xl border border-border/70 bg-background p-5">
                  {safePreviewHtml.trim() ? (
                    <div
                      className="prose prose-stone max-w-none dark:prose-invert"
                      dangerouslySetInnerHTML={{ __html: safePreviewHtml }}
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Önizlenecek içerik yok.
                    </p>
                  )}
                </div>
              )}
            </div>
          </section>
        }
        aside={
          <>
            <DisclosureSection
              title="URL Bağlantısı"
              description="Kalıcı /sayfa/ adresi"
              icon={<Link2 className="h-4 w-4 text-primary" aria-hidden="true" />}
              badge={slugPreview}
              defaultOpen={!activeSlug}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="slug" className="text-xs font-semibold">
                    URL Slug
                  </Label>
                  <button
                    type="button"
                    onClick={() => setSlug(slugify(title))}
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
                  placeholder="hakkimizda"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="h-9 font-mono text-xs"
                  required
                />
              </div>
            </DisclosureSection>

            <MetaFields
              key={`${defaultValues.meta_title || ""}-${defaultValues.meta_description || ""}`}
              type="article"
              entityName={title || "Sabit Sayfa"}
              description={content.replace(/<[^>]+>/g, " ").slice(0, 500)}
              defaultMetaTitle={defaultValues.meta_title}
              defaultMetaDescription={defaultValues.meta_description}
            />
          </>
        }
      />

      <MediaLibraryModal
        isOpen={isLibraryOpen}
        onClose={() => setIsLibraryOpen(false)}
        defaultFolder="uploads"
        title="Sayfa İçine Görsel Ekle (Medya Kütüphanesi)"
        onSelect={handleInsertLibraryImage}
      />
    </form>
  );
}
