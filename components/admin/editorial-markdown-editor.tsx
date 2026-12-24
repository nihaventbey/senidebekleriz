"use client";

import { useId, useMemo, useRef, useState, useTransition } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eraser,
  Eye,
  ImagePlus,
  Loader2,
  Pencil,
  RefreshCw,
  Sparkles,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MarkdownContent } from "@/components/markdown/markdown-content";
import { EditorialInlineImagePanel } from "@/components/admin/editorial-inline-image-panel";
import {
  extractExternalMarkdownImageUrls,
  insertTextAtCursor,
  replaceMarkdownImageUrl,
} from "@/lib/media/markdown-images";
import {
  INLINE_IMAGE_ALIGN_OPTIONS,
  INLINE_IMAGE_SIZE_OPTIONS,
  applyInlineImageLayout,
  extractMarkdownImages,
  updateMarkdownImageLayoutAtIndex,
  type InlineImageAlign,
  type InlineImageSize,
} from "@/lib/media/inline-image-layout";
import { renderMarkdown } from "@/lib/markdown";
import { slugify } from "@/lib/slugify";
import { toast } from "@/lib/toast";
import { polishMarkdown, TEMPLATE_HEADING_PATTERNS } from "@/lib/ai/editorial";
import { cleanPublisherText, stripTrailingSourceAttribution } from "@/lib/ai/clean-publisher";

type EditorialMarkdownEditorProps = {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  title: string;
  sourceName?: string;
  onCleanTitle?: (cleanedTitle: string) => void;
  uploadFolder: "news" | "events" | "articles" | "columns";
  slugHint: string;
  targetMinChars: number;
  targetMaxChars: number;
  required?: boolean;
  placeholder?: string;
  invalid?: boolean;
};

/**
 * Standardized Markdown editor with AI heading formatter, deterministic
 * source/template cleanup, inline WebP image uploader, live preview,
 * auto-fitting textarea, and SEO character/structure meter.
 */
export function EditorialMarkdownEditor({
  id,
  label,
  value,
  onChange,
  title,
  sourceName,
  onCleanTitle,
  uploadFolder,
  slugHint,
  targetMinChars,
  targetMaxChars,
  required = false,
  placeholder,
  invalid = false,
}: EditorialMarkdownEditorProps) {
  const uploadInputId = useId();
  const helperId = useId();
  const selectionRef = useRef<{ start: number; end: number } | null>(null);
  const [preview, setPreview] = useState(false);
  const [imagePanelOpen, setImagePanelOpen] = useState(false);
  const [uploadingInlineImage, setUploadingInlineImage] = useState(false);
  const [convertingExternal, setConvertingExternal] = useState(false);
  const [formattingPending, startFormattingTransition] = useTransition();

  const externalImages = useMemo(
    () => extractExternalMarkdownImageUrls(value),
    [value]
  );

  const inlineImages = useMemo(
    () => extractMarkdownImages(value),
    [value]
  );

  function captureTextareaSelection() {
    const textarea = document.getElementById(id) as HTMLTextAreaElement | null;
    if (!textarea) return;
    selectionRef.current = {
      start: textarea.selectionStart ?? value.length,
      end: textarea.selectionEnd ?? value.length,
    };
  }

  function insertMarkdownImageAtSelection(
    url: string,
    alt: string,
    layout?: { size?: InlineImageSize; align?: InlineImageAlign; caption?: string }
  ) {
    const cleanAlt = (alt || title.trim() || "İçerik görseli").replace(/[\[\]]/g, "");
    const sizedUrl = applyInlineImageLayout(url, {
      size: layout?.size || "full",
      align: layout?.align || "center",
    });
    const cleanCaption = (layout?.caption || "").trim();
    const captionBlock = cleanCaption ? `\n\n*${cleanCaption}*` : "";
    const snippet = `\n\n![${cleanAlt}](${sizedUrl})${captionBlock}\n\n`;
    const sel = selectionRef.current;
    const { value: nextContent, nextCursor } = insertTextAtCursor(
      value,
      snippet,
      sel?.start,
      sel?.end
    );
    selectionRef.current = { start: nextCursor, end: nextCursor };
    onChange(nextContent);
  }

  const metrics = useMemo(() => {
    const trimmed = value.trim();
    const charCount = trimmed.length;
    const wordCount = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
    const readingMinutes = Math.max(1, Math.ceil(wordCount / 200));
    const headings = Array.from(trimmed.matchAll(/^#{2,3}\s+(.+)$/gm)).map((m) =>
      m[1].trim()
    );
    const hasLeadParagraph = trimmed.length > 0 && !/^#{1,3}\s+/.test(trimmed);
    const hasTemplateHeading = headings.some((h) =>
      TEMPLATE_HEADING_PATTERNS.some((p) => p.test(h))
    );
    const hasSourceLeak =
      trimmed.length > 0 &&
      stripTrailingSourceAttribution(trimmed, title, sourceName) !== trimmed;

    const strongCount = (trimmed.match(/\*\*[^*\n]{2,120}\*\*/g) || []).length;
    const italicCount = (trimmed.match(/(?<!\*)\*(?!\*)([^*\n]{2,120})\*(?!\*)/g) || []).length;
    const quoteCount = (trimmed.match(/^>\s+/gm) || []).length;
    const emphasisCount = strongCount + italicCount + quoteCount;
    const hasWallParagraph = trimmed
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .some(
        (b) =>
          b.length > 650 &&
          !/^(?:#{1,3}\s|>|[-*+]\s|\d+\.\s|!\[)/.test(b)
      );

    let lengthStatus: "empty" | "short" | "ideal" | "long" = "empty";
    if (charCount === 0) lengthStatus = "empty";
    else if (charCount < Math.round(targetMinChars * 0.85)) lengthStatus = "short";
    else if (charCount <= Math.round(targetMaxChars * 1.25)) lengthStatus = "ideal";
    else lengthStatus = "long";

    const progressPercent = Math.min(
      100,
      Math.round((charCount / targetMaxChars) * 100)
    );

    return {
      charCount,
      wordCount,
      readingMinutes,
      headingsCount: headings.length,
      hasLeadParagraph,
      hasTemplateHeading,
      hasSourceLeak,
      emphasisCount,
      hasWallParagraph,
      lengthStatus,
      progressPercent,
    };
  }, [value, title, sourceName, targetMinChars, targetMaxChars]);

  const previewHtml = useMemo(() => renderMarkdown(value), [value]);

  function handleFormatHeadings() {
    if (!value.trim()) {
      toast.error("Önce metni girin veya üretin");
      return;
    }

    startFormattingTransition(async () => {
      try {
        const res = await fetch("/api/admin/format-news-headings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            content: value.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Başlıklandırma işlemi başarısız oldu");
        }
        if (data.content) {
          onChange(polishMarkdown(data.content, title, sourceName || undefined));
          toast.success("Metin alt başlık, vurgu, paragraf ritmi ve alıntılarla biçimlendirildi ✨");
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Biçimlendirilemedi");
      }
    });
  }

  function handleCleanText() {
    if (!value.trim() && !title.trim()) return;
    const cleanedTitle = title.trim() ? cleanPublisherText(title) : title;
    if (onCleanTitle && cleanedTitle && cleanedTitle !== title) {
      onCleanTitle(cleanedTitle);
    }
    const cleaned = polishMarkdown(
      value,
      cleanedTitle || title,
      sourceName || undefined
    );
    onChange(cleaned);
    toast.success("Kaynak kuyrukları, şablon başlıklar ve yazım kusurları temizlendi.");
  }

  function insertMarkdown(prefix: string, suffix = "", defaultPlaceholder = "Başlık") {
    const textarea = document.getElementById(id) as HTMLTextAreaElement | null;
    if (!textarea) {
      onChange(`${value.trimEnd()}\n\n${prefix}${defaultPlaceholder}${suffix}\n\n`);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = value.slice(start, end);
    const textToWrap = selected || defaultPlaceholder;
    const replacement = `${prefix}${textToWrap}${suffix}`;
    const nextContent = value.slice(0, start) + replacement + value.slice(end);

    onChange(nextContent);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + prefix.length,
        start + prefix.length + textToWrap.length
      );
    }, 50);
  }

  function insertBulletList() {
    const textarea = document.getElementById(id) as HTMLTextAreaElement | null;
    if (!textarea) {
      onChange(`${value.trimEnd()}\n\n- Madde 1\n- Madde 2\n\n`);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = value.slice(start, end);
    const replacement = selected.trim()
      ? selected
          .split(/\n/)
          .map((line) => {
            const trimmed = line.trim();
            if (!trimmed) return "";
            return /^[-*+]\s+/.test(trimmed) ? trimmed : `- ${trimmed}`;
          })
          .filter(Boolean)
          .join("\n")
      : "\n\n- İlk madde\n- İkinci madde\n\n";

    const nextContent = value.slice(0, start) + replacement + value.slice(end);
    onChange(nextContent);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start, start + replacement.length);
    }, 50);
  }

  function handleEditorKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    const mod = e.metaKey || e.ctrlKey;
    if (!mod) return;
    const key = e.key.toLowerCase();
    if (key === "b" && !e.shiftKey) {
      e.preventDefault();
      insertMarkdown("**", "**", "kalın metin");
    } else if (key === "i" && !e.shiftKey) {
      e.preventDefault();
      insertMarkdown("*", "*", "eser veya vurgu");
    } else if (key === "q" && e.shiftKey) {
      e.preventDefault();
      insertMarkdown("\n\n> ", "\n\n", "Önemli açıklama veya alıntı...");
    }
  }

  async function handleInlineImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingInlineImage(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", uploadFolder);
      formData.append(
        "slugHint",
        `${slugHint || slugify(title) || uploadFolder}-detay-${Date.now().toString(36).slice(-4)}`
      );

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Görsel yüklenemedi");

      const altText = title.trim() || file.name.replace(/\.[^/.]+$/, "");
      insertMarkdownImageAtSelection(data.url, altText);
      toast.success("Görsel WebP formatında yüklendi ve imleç konumuna eklendi.");
    } catch (err) {
      toast.error(
        "Görsel eklenemedi",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setUploadingInlineImage(false);
      e.target.value = "";
    }
  }

  async function handleConvertExternalImagesToWebp() {
    if (externalImages.length === 0 || convertingExternal) return;
    setConvertingExternal(true);
    let updatedMarkdown = value;
    let convertedCount = 0;
    let failedCount = 0;
    const baseSlug = slugHint || slugify(title) || uploadFolder;

    try {
      for (let i = 0; i < externalImages.length; i += 1) {
        const item = externalImages[i];
        try {
          const res = await fetch("/api/admin/upload", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              imageUrl: item.url,
              folder: uploadFolder,
              slugHint: `${baseSlug}-ic-${Date.now().toString(36).slice(-4)}-${i + 1}`,
            }),
          });
          const data = await res.json();
          if (!res.ok || !data?.url) {
            failedCount += 1;
            continue;
          }
          updatedMarkdown = replaceMarkdownImageUrl(updatedMarkdown, item.url, data.url);
          convertedCount += 1;
        } catch {
          failedCount += 1;
        }
      }

      if (convertedCount > 0) {
        onChange(updatedMarkdown);
        toast.success(
          `${convertedCount} harici görsel WebP formatında sunucuya aktarıldı.`
        );
      }
      if (failedCount > 0) {
        toast.error(
          `${failedCount} harici görsel sunucuya aktarılamadı; bağlantıları kontrol edin.`
        );
      }
    } finally {
      setConvertingExternal(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor={id} className="text-xs font-semibold">
            {label} {required ? <span aria-hidden="true">*</span> : null}
          </Label>
          <span className="text-[11px] text-muted-foreground">
            {metrics.charCount.toLocaleString("tr-TR")} kr · {metrics.wordCount} kelime · ~{metrics.readingMinutes} dk
          </span>
        </div>

        <Button
          type="button"
          variant={preview ? "default" : "outline"}
          size="sm"
          onClick={() => setPreview(!preview)}
          className="h-8 gap-1.5 text-xs"
        >
          {preview ? (
            <>
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Düzenle</span>
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Önizleme</span>
            </>
          )}
        </Button>
      </div>

      {!preview && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/25 px-2.5 py-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => insertMarkdown("\n\n## ", "\n\n", "Alt Başlık")}
              className="h-7 px-2 text-xs font-bold"
              title="H2 Markdown alt başlığı ekle (## Başlık)"
            >
              H2
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => insertMarkdown("\n\n### ", "\n\n", "Ara Başlık")}
              className="h-7 px-2 text-xs font-bold"
              title="H3 Markdown ara başlığı ekle (### Başlık)"
            >
              H3
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => insertMarkdown("**", "**", "kalın metin")}
              className="h-7 px-2 text-xs font-bold"
              title="Seçili metni kalın yap (**metin**) — Ctrl/Cmd+B"
            >
              B
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => insertMarkdown("*", "*", "eser veya vurgu")}
              className="h-7 px-2 font-serif text-xs italic font-semibold"
              title="Seçili metni italik yap (*eser adı*) — Ctrl/Cmd+I"
            >
              I
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => insertMarkdown("“", "”", "alıntı veya kavram")}
              className="h-7 px-2 text-xs font-semibold"
              title="Türkçe tipografik tırnak ekle (“...”)"
            >
              “ ”
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() =>
                insertMarkdown("\n\n> ", "\n\n", "Önemli açıklama veya alıntı...")
              }
              className="h-7 px-2 text-xs font-medium"
              title="Alıntı bloğu ekle (> alıntı) — Ctrl/Cmd+Shift+Q"
            >
              Alıntı
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={insertBulletList}
              className="h-7 px-2 text-xs font-medium"
              title="Madde işaretli liste ekle (- madde)"
            >
              • Liste
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => insertMarkdown("\n\n---\n\n", "", "")}
              className="h-7 px-2 text-xs font-medium"
              title="Editoryal bölüm ayırıcı ekle (---)"
            >
              —
            </Button>

            <label
              htmlFor={uploadInputId}
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium text-foreground hover:bg-accent hover:text-accent-foreground focus-within:ring-2 focus-within:ring-ring"
              title="Bilgisayardan hızlı WebP yükle"
            >
              {uploadingInlineImage ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Hızlı Dosya</span>
              <input
                id={uploadInputId}
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={uploadingInlineImage}
                onChange={handleInlineImageUpload}
              />
            </label>

            <Button
              type="button"
              variant={imagePanelOpen ? "secondary" : "ghost"}
              size="sm"
              onClick={() => {
                captureTextareaSelection();
                setImagePanelOpen((prev) => !prev);
              }}
              className="h-7 gap-1 px-2 text-xs font-medium"
              aria-expanded={imagePanelOpen}
              title="URL veya dosyadan kırpma destekli WebP dönüştürücü ile görsel ekle"
            >
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Görsel / WebP</span>
            </Button>

            {externalImages.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={convertingExternal}
                onClick={handleConvertExternalImagesToWebp}
                className="h-7 gap-1 border-amber-500/40 bg-amber-500/10 px-2 text-xs font-semibold text-amber-700 hover:bg-amber-500/20 dark:text-amber-300"
                title="Metindeki harici görsel linklerini WebP'ye çevirip sunucuya aktarır"
              >
                {convertingExternal ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                )}
                <span>WebP&apos;ye Çevir ({externalImages.length})</span>
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={formattingPending || !value.trim()}
              onClick={handleFormatHeadings}
              className="h-7 gap-1 border border-primary/20 bg-primary/10 px-2.5 text-xs font-semibold text-primary hover:bg-primary/20"
              title="Yapay zeka metni analiz edip alt başlık, vurgu, paragraf ritmi ve alıntıları düzenler"
            >
              {formattingPending ? (
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-3 w-3" aria-hidden="true" />
              )}
              <span>{formattingPending ? "Biçimlendiriliyor..." : "AI Editoryal Biçimlendir"}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!value.trim() && !title.trim()}
              onClick={handleCleanText}
              className="h-7 gap-1 px-2.5 text-xs font-medium"
              title="Kaynak kalıntılarını, şablon başlıkları ve yazım hatalarını temizler"
            >
              <Eraser className="h-3 w-3" aria-hidden="true" />
              <span>Temizle</span>
            </Button>
          </div>
        </div>
      )}

      {!preview && imagePanelOpen && (
        <EditorialInlineImagePanel
          uploadFolder={uploadFolder}
          slugHint={slugHint || slugify(title) || uploadFolder}
          defaultAlt={title}
          onInsert={({ url, alt, size, align, caption }) =>
            insertMarkdownImageAtSelection(url, alt, { size, align, caption })
          }
          onClose={() => setImagePanelOpen(false)}
        />
      )}

      {!preview && inlineImages.length > 0 && (
        <details className="rounded-xl border border-border/60 bg-muted/20 px-3 py-2 text-xs">
          <summary className="cursor-pointer select-none font-semibold text-foreground list-none flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5">
              <ImagePlus className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Metindeki Görselleri Boyutlandır ({inlineImages.length})</span>
            </span>
            <span className="text-[11px] font-normal text-muted-foreground">
              Aç / Kapat
            </span>
          </summary>

          <div className="mt-2.5 space-y-2 border-t border-border/50 pt-2.5">
            {inlineImages.map((img) => (
              <div
                key={`${img.index}-${img.src}`}
                className="flex flex-col gap-2 rounded-lg border border-border/60 bg-background p-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <img
                    src={img.src}
                    alt=""
                    aria-hidden="true"
                    className="h-10 w-14 shrink-0 rounded-md border border-border/60 bg-muted object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold text-foreground">
                      {img.alt || `Görsel ${img.index + 1}`}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      #{img.index + 1} ·{" "}
                      {INLINE_IMAGE_SIZE_OPTIONS.find((s) => s.key === img.size)?.label} ·{" "}
                      {INLINE_IMAGE_ALIGN_OPTIONS.find((a) => a.key === img.align)?.label}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {INLINE_IMAGE_SIZE_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() =>
                        onChange(
                          updateMarkdownImageLayoutAtIndex(value, img.index, {
                            size: opt.key,
                          })
                        )
                      }
                      className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                        img.size === opt.key
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border/70 bg-muted/40 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  ))}
                  <span className="mx-0.5 h-3.5 w-px bg-border" aria-hidden="true" />
                  {INLINE_IMAGE_ALIGN_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() =>
                        onChange(
                          updateMarkdownImageLayoutAtIndex(value, img.index, {
                            align: opt.key,
                          })
                        )
                      }
                      className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                        img.align === opt.key
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border/70 bg-muted/40 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </details>
      )}

      {preview ? (
        <div className="min-h-[340px] rounded-xl border border-border/60 bg-muted/20 p-5">
          {value.trim() ? (
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <MarkdownContent html={previewHtml} />
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Önizlenecek içerik henüz girilmemiş.</p>
          )}
        </div>
      ) : (
        <Textarea
          id={id}
          value={value}
          onChange={(e) => {
            selectionRef.current = {
              start: e.target.selectionStart ?? e.target.value.length,
              end: e.target.selectionEnd ?? e.target.value.length,
            };
            onChange(e.target.value);
          }}
          onKeyDown={handleEditorKeyDown}
          onSelect={captureTextareaSelection}
          onClick={captureTextareaSelection}
          onKeyUp={captureTextareaSelection}
          onBlur={captureTextareaSelection}
          placeholder={placeholder}
          rows={15}
          required={required}
          aria-invalid={invalid || undefined}
          aria-describedby={helperId}
          className="w-full min-h-[15lh] max-h-[34lh] resize-y text-sm leading-relaxed"
        />
      )}

      {/* Slim Live SEO & Editorial Status Bar */}
      <div
        id={helperId}
        className="space-y-1.5 rounded-xl border border-border/60 bg-muted/20 px-3 py-2.5 text-[11px]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
            <span className="font-semibold text-foreground">
              Hedef: {targetMinChars.toLocaleString("tr-TR")}–{targetMaxChars.toLocaleString("tr-TR")} kr
            </span>
            <span className="inline-flex items-center gap-1">
              {metrics.hasLeadParagraph ? (
                <CheckCircle2 className="h-3 w-3 text-emerald-500" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-3 w-3 text-amber-500" aria-hidden="true" />
              )}
              Giriş
            </span>
            <span className="inline-flex items-center gap-1">
              {metrics.headingsCount >= 2 && !metrics.hasTemplateHeading ? (
                <CheckCircle2 className="h-3 w-3 text-emerald-500" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-3 w-3 text-amber-500" aria-hidden="true" />
              )}
              {metrics.headingsCount} alt başlık{metrics.hasTemplateHeading ? " (şablon)" : ""}
            </span>
            <span className="inline-flex items-center gap-1">
              {!metrics.hasSourceLeak ? (
                <CheckCircle2 className="h-3 w-3 text-emerald-500" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-3 w-3 text-amber-500" aria-hidden="true" />
              )}
              {metrics.hasSourceLeak ? "Kaynak kalıntısı var" : "Temiz"}
            </span>
            <span className="inline-flex items-center gap-1">
              {metrics.emphasisCount >= 2 && !metrics.hasWallParagraph ? (
                <CheckCircle2 className="h-3 w-3 text-emerald-500" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-3 w-3 text-amber-500" aria-hidden="true" />
              )}
              {metrics.hasWallParagraph
                ? "Uzun paragraf"
                : metrics.emphasisCount >= 2
                ? `Vurgu (${metrics.emphasisCount})`
                : "Düz metin"}
            </span>
          </div>

          <span
            className={`font-semibold ${
              metrics.lengthStatus === "ideal"
                ? "text-emerald-600 dark:text-emerald-400"
                : metrics.lengthStatus === "empty"
                ? "text-muted-foreground"
                : "text-amber-600 dark:text-amber-400"
            }`}
          >
            {metrics.lengthStatus === "ideal" && "İdeal Uzunluk"}
            {metrics.lengthStatus === "short" && "Kısa"}
            {metrics.lengthStatus === "long" && "Uzun"}
            {metrics.lengthStatus === "empty" && "Bekleniyor"}
          </span>
        </div>

        <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
          <div
            style={{ width: `${metrics.progressPercent}%` }}
            className={`h-full transition-all duration-300 ${
              metrics.lengthStatus === "ideal"
                ? "bg-emerald-500"
                : metrics.lengthStatus === "empty"
                ? "bg-muted-foreground/30"
                : "bg-amber-500"
            }`}
          />
        </div>
      </div>
    </div>
  );
}
