"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Mic,
  Palette,
  Play,
  Save,
  Send,
  Sparkles,
  Trash2,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import {
  ACCOUNT_HANDLE_CANDIDATES,
  BRAND_FONTS,
  BRAND_THEMES,
  FORMAT_DIMENSIONS,
  PLATFORM_LABELS,
  PLATFORM_LAUNCH_CHECKLIST,
  SOURCE_TYPE_LABELS,
  STATUS_LABELS,
  pickRecommendedTheme,
  type SocialFormat,
  type SocialPlatform,
  type SocialPostRecord,
  type SocialPostStatus,
  type SocialSlide,
  type SocialSourceSummary,
  type SocialSourceType,
  type SocialThemeVariant,
} from "@/lib/social/brand-kit";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type ElevenLabsVoiceOption = {
  voice_id: string;
  name: string;
  category: string;
};

type StudioTab = "generate" | "queue" | "brand";

type Props = {
  initialPosts: SocialPostRecord[];
  sources: Record<Exclude<SocialSourceType, "custom">, SocialSourceSummary[]>;
  migrationPending: boolean;
  geminiConfigured: boolean;
  elevenLabsConfigured: boolean;
  publisherConfigured: boolean;
  publisherLabel: string;
  initialSourceType?: string;
  initialSourceId?: string;
};

const MIGRATION_SQL_HINT = "supabase/migrations/033_social_media_studio.sql";

function InlineCopyButton({
  value,
  label,
  className,
}: {
  value: string;
  label: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const lastMsgRef = useRef("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleCopy = useCallback(async () => {
    if (!value) return;
    let ok = false;
    try {
      await navigator.clipboard.writeText(value);
      ok = true;
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = value;
        ta.setAttribute("readonly", "");
        ta.style.cssText = "position:fixed;inset-block-start:0;opacity:0";
        document.body.append(ta);
        ta.select();
        ok = document.execCommand("copy");
        ta.remove();
      } catch {
        ok = false;
      }
    }

    if (timerRef.current) clearTimeout(timerRef.current);
    setCopied(ok);
    let msg = ok ? "Kopyalandı" : "Kopyalanamadı";
    if (msg === lastMsgRef.current) msg += "\u00A0";
    lastMsgRef.current = msg;
    setStatusMsg(msg);
    if (ok) toast.success(`${label} panoya kopyalandı`);
    else toast.error("Pano erişimi başarısız oldu");

    timerRef.current = setTimeout(() => {
      setCopied(false);
      setStatusMsg("");
    }, 2000);
  }, [label, value]);

  return (
    <span className="relative inline-flex items-center gap-1.5">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleCopy}
        aria-label={label}
        className={cn("min-h-8 gap-1.5 text-xs", className)}
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>{copied ? "Kopyalandı" : label}</span>
      </Button>
      <span
        role="status"
        className="sr-only"
      >
        {statusMsg}
      </span>
    </span>
  );
}

function PlatformIcon({ platform, className }: { platform: SocialPlatform; className?: string }) {
  if (platform === "instagram") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
      >
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>
    );
  }
  if (platform === "youtube") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
      >
        <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
        <path d="m10 15 5-3-5-3z" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M4 4l11.733 16h4.267l-11.733-16z" />
      <path d="M4 20l6.768-6.768m2.46-2.46L20 4" />
    </svg>
  );
}

export function SocialMediaStudio({
  initialPosts,
  sources,
  migrationPending: initialMigrationPending,
  geminiConfigured,
  elevenLabsConfigured,
  publisherConfigured,
  publisherLabel,
  initialSourceType,
  initialSourceId,
}: Props) {
  const validInitialType: Exclude<SocialSourceType, "custom"> =
    initialSourceType === "event" ||
    initialSourceType === "article" ||
    initialSourceType === "column" ||
    initialSourceType === "news"
      ? initialSourceType
      : "news";

  const [activeTab, setActiveTab] = useState<StudioTab>("generate");
  const [posts, setPosts] = useState<SocialPostRecord[]>(initialPosts);
  const [migrationPending, setMigrationPending] = useState(initialMigrationPending);

  // Generator state
  const [sourceType, setSourceType] = useState<Exclude<SocialSourceType, "custom">>(validInitialType);
  const [sourceSearch, setSourceSearch] = useState("");
  const [selectedSourceId, setSelectedSourceId] = useState<string>(() => {
    if (initialSourceId) return initialSourceId;
    return sources[validInitialType]?.[0]?.id || "";
  });
  const [themeVariant, setThemeVariant] = useState<SocialThemeVariant>("light");
  const [selectedPlatforms, setSelectedPlatforms] = useState<SocialPlatform[]>([
    "instagram",
    "x",
    "youtube",
  ]);
  const [isGenerating, setIsGenerating] = useState(false);

  // Active editor / preview state
  const [activePost, setActivePost] = useState<Partial<SocialPostRecord> | null>(
    initialPosts[0] || null
  );
  const [previewFormat, setPreviewFormat] = useState<SocialFormat>("ig_carousel");
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);
  const [isSavingCard, setIsSavingCard] = useState(false);
  const [isSavingPost, setIsSavingPost] = useState(false);

  // ElevenLabs state
  const [voices, setVoices] = useState<ElevenLabsVoiceOption[]>([]);
  const [selectedVoiceId, setSelectedVoiceId] = useState("");
  const [isSynthesizing, setIsSynthesizing] = useState(false);

  // Queue filters & autopilot
  const [queuePlatform, setQueuePlatform] = useState<SocialPlatform | "all">("all");
  const [queueStatus, setQueueStatus] = useState<SocialPostStatus | "all">("all");
  const [isRunningAutopilot, setIsRunningAutopilot] = useState(false);
  const [publishingPostId, setPublishingPostId] = useState<string | null>(null);

  const filteredSources = useMemo(() => {
    const list = sources[sourceType] || [];
    if (!sourceSearch.trim()) return list;
    const q = sourceSearch.toLowerCase();
    return list.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        (s.citySlug && s.citySlug.toLowerCase().includes(q)) ||
        (s.category && s.category.toLowerCase().includes(q))
    );
  }, [sourceSearch, sourceType, sources]);

  const selectedSource = useMemo(() => {
    return (
      (sources[sourceType] || []).find((s) => s.id === selectedSourceId) ||
      filteredSources[0] ||
      null
    );
  }, [filteredSources, selectedSourceId, sourceType, sources]);

  useEffect(() => {
    if (!selectedSource) return;
    setThemeVariant(pickRecommendedTheme(selectedSource.sourceType, selectedSource.category));
  }, [selectedSource?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!elevenLabsConfigured) return;
    let active = true;
    fetch("/api/admin/social/voiceover")
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data.voices)) {
          setVoices(data.voices);
          const defaultId = data.defaultVoiceId || data.voices[0]?.voice_id || "";
          setSelectedVoiceId(defaultId);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [elevenLabsConfigured]);

  const activeSlides: SocialSlide[] = useMemo(() => {
    if (activePost?.slides_json && activePost.slides_json.length > 0) {
      return activePost.slides_json;
    }
    if (selectedSource) {
      return [
        {
          badge: [selectedSource.citySlug, selectedSource.category]
            .filter(Boolean)
            .join(" · ")
            .toUpperCase() || "KÜLTÜR & SANAT",
          title: selectedSource.title,
          body: selectedSource.summary || "",
        },
      ];
    }
    return [{ badge: "KÜLTÜR & SANAT", title: "Seni de Bekleriz", body: "" }];
  }, [activePost, selectedSource]);

  const currentSlide = activeSlides[Math.min(previewSlideIdx, activeSlides.length - 1)] || activeSlides[0];

  const previewUrl = useMemo(() => {
    const params = new URLSearchParams({
      format: previewFormat,
      theme: activePost?.theme_variant || themeVariant,
      headline: currentSlide?.title || activePost?.headline || selectedSource?.title || "Seni de Bekleriz",
      subtitle: currentSlide?.body || "",
      badge: currentSlide?.badge || selectedSource?.category || "KÜLTÜR & SANAT",
      footerMeta: "senidebekleriz.com",
    });
    const cover = activePost?.cover_image_url ?? selectedSource?.coverImage;
    if (cover) params.set("coverUrl", cover);
    if (activeSlides.length > 1) {
      params.set("slideIndex", String(previewSlideIdx + 1));
      params.set("slideTotal", String(activeSlides.length));
    }
    return `/api/admin/social/render-card?${params.toString()}`;
  }, [
    activePost?.cover_image_url,
    activePost?.headline,
    activePost?.theme_variant,
    activeSlides.length,
    currentSlide?.badge,
    currentSlide?.body,
    currentSlide?.title,
    previewFormat,
    previewSlideIdx,
    selectedSource?.category,
    selectedSource?.coverImage,
    selectedSource?.title,
    themeVariant,
  ]);

  const filteredQueue = useMemo(() => {
    return posts.filter((p) => {
      if (queuePlatform !== "all" && p.platform !== queuePlatform) return false;
      if (queueStatus !== "all" && p.status !== queueStatus) return false;
      return true;
    });
  }, [posts, queuePlatform, queueStatus]);

  function togglePlatform(p: SocialPlatform) {
    setSelectedPlatforms((prev) => {
      if (prev.includes(p)) {
        return prev.length === 1 ? prev : prev.filter((item) => item !== p);
      }
      return [...prev, p];
    });
  }

  async function handleGeneratePack() {
    if (!selectedSource) {
      toast.error("Önce bir kaynak içerik seçin");
      return;
    }
    setIsGenerating(true);
    try {
      const res = await fetch("/api/admin/social/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceType,
          sourceId: selectedSource.id,
          themeOverride: themeVariant,
          platforms: selectedPlatforms,
          save: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Paket üretilemedi");

      if (data.migrationPending) {
        setMigrationPending(true);
      }

      const generatedPosts = (data.posts || []) as SocialPostRecord[];
      if (data.saved && generatedPosts.length > 0) {
        setPosts((prev) => [...generatedPosts, ...prev]);
        toast.success(
          `${generatedPosts.length} platform paketi üretildi (${data.pack?.usedAi ? "Gemini AI" : "Şablon"})`
        );
      } else {
        toast.success(
          `Paket üretildi (${data.pack?.usedAi ? "Gemini AI" : "Şablon"}) — Veritabanı migrasyonu bekleniyor`
        );
      }

      if (generatedPosts[0]) {
        setActivePost(generatedPosts[0]);
        setPreviewFormat(generatedPosts[0].format);
        setPreviewSlideIdx(0);
      }
    } catch (err) {
      toast.error("Üretim hatası", err instanceof Error ? err.message : undefined);
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleSaveCardToStorage() {
    setIsSavingCard(true);
    try {
      const res = await fetch("/api/admin/social/render-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          format: previewFormat,
          theme: activePost?.theme_variant || themeVariant,
          headline:
            currentSlide?.title || activePost?.headline || selectedSource?.title || "Seni de Bekleriz",
          subtitle: currentSlide?.body || "",
          badge: currentSlide?.badge || selectedSource?.category || "KÜLTÜR & SANAT",
          footerMeta: "senidebekleriz.com",
          coverUrl: activePost?.cover_image_url ?? selectedSource?.coverImage ?? null,
          slideIndex: activeSlides.length > 1 ? previewSlideIdx + 1 : undefined,
          slideTotal: activeSlides.length > 1 ? activeSlides.length : undefined,
          save: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Kart kaydedilemedi");

      const url = data.url as string;
      const nextMedia = Array.from(new Set([...(activePost?.media_urls || []), url]));
      setActivePost((prev) => (prev ? { ...prev, media_urls: nextMedia } : prev));

      if (activePost?.id) {
        await fetch("/api/admin/social/posts", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: activePost.id, media_urls: nextMedia }),
        });
        setPosts((prev) =>
          prev.map((p) => (p.id === activePost.id ? { ...p, media_urls: nextMedia } : p))
        );
      }

      toast.success("Görsel Supabase Storage'a kaydedildi");
    } catch (err) {
      toast.error("Kart kayıt hatası", err instanceof Error ? err.message : undefined);
    } finally {
      setIsSavingCard(false);
    }
  }

  async function handleGenerateVoiceover() {
    const script = activePost?.voiceover_script?.trim();
    if (!script) {
      toast.error("Önce bir seslendirme senaryosu yazın veya paket üretin");
      return;
    }
    setIsSynthesizing(true);
    try {
      const res = await fetch("/api/admin/social/voiceover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postId: activePost?.id,
          text: script,
          voiceId: selectedVoiceId || undefined,
          slugHint: activePost?.source_slug || activePost?.headline || "seslendirme",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Seslendirme üretilemedi");

      setActivePost((prev) =>
        prev ? { ...prev, voiceover_audio_url: data.audioUrl } : prev
      );
      if (activePost?.id) {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === activePost.id ? { ...p, voiceover_audio_url: data.audioUrl } : p
          )
        );
      }
      toast.success("ElevenLabs Türkçe seslendirme hazır!");
    } catch (err) {
      toast.error("Seslendirme hatası", err instanceof Error ? err.message : undefined);
    } finally {
      setIsSynthesizing(false);
    }
  }

  async function handleSaveActivePostChanges() {
    if (!activePost?.id) {
      toast.error("Kaydetmek için önce paketi oluşturun");
      return;
    }
    setIsSavingPost(true);
    try {
      const res = await fetch("/api/admin/social/posts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: activePost.id,
          headline: activePost.headline,
          caption: activePost.caption,
          hashtags: activePost.hashtags,
          voiceover_script: activePost.voiceover_script,
          theme_variant: activePost.theme_variant,
          canva_design_url: activePost.canva_design_url || null,
          status: activePost.status,
          scheduled_at: activePost.scheduled_at || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Güncelleme başarısız");

      setPosts((prev) =>
        prev.map((p) => (p.id === activePost.id ? (data.post as SocialPostRecord) : p))
      );
      toast.success("Değişiklikler kaydedildi");
    } catch (err) {
      toast.error("Kayıt hatası", err instanceof Error ? err.message : undefined);
    } finally {
      setIsSavingPost(false);
    }
  }

  async function handleUpdatePostField(id: string, patch: Record<string, unknown>) {
    try {
      const res = await fetch("/api/admin/social/posts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...patch }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Güncelleme başarısız");
      setPosts((prev) => prev.map((p) => (p.id === id ? (data.post as SocialPostRecord) : p)));
      toast.success("Güncellendi");
    } catch (err) {
      toast.error("Hata", err instanceof Error ? err.message : undefined);
    }
  }

  async function handleRunAutopilot() {
    setIsRunningAutopilot(true);
    try {
      const res = await fetch("/api/admin/social/autopilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "run", limit: 1, generateVoiceover: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Otomasyon çalışmadı");
      if (data.skipped === "migration_pending") {
        setMigrationPending(true);
        toast.error("Önce 033_social_media_studio.sql migration'ını çalıştırın");
        return;
      }

      const listRes = await fetch("/api/admin/social/posts?sources=0");
      if (listRes.ok) {
        const listData = await listRes.json();
        if (Array.isArray(listData.posts)) setPosts(listData.posts);
      }

      toast.success(
        `Otomasyon tamamlandı: ${data.generatedCount || 0} kart üretildi, ${data.publishedCount || 0} yayınlandı.`
      );
      if (data.generatedCount > 0) setActiveTab("queue");
    } catch (err) {
      toast.error("Otomasyon hatası", err instanceof Error ? err.message : undefined);
    } finally {
      setIsRunningAutopilot(false);
    }
  }

  async function handlePublishNow(postId: string) {
    setPublishingPostId(postId);
    try {
      const res = await fetch("/api/admin/social/autopilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "publish", postId }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Yayınlanamadı");
      }
      if (data.post) {
        setPosts((prev) =>
          prev.map((p) => (p.id === postId ? (data.post as SocialPostRecord) : p))
        );
      }
      toast.success("Gönderi yayınlandı");
    } catch (err) {
      toast.error("Yayın hatası", err instanceof Error ? err.message : undefined);
    } finally {
      setPublishingPostId(null);
    }
  }

  async function handleDeletePost(id: string) {
    try {
      const res = await fetch(`/api/admin/social/posts?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Silme başarısız");
      setPosts((prev) => prev.filter((p) => p.id !== id));
      if (activePost?.id === id) setActivePost(null);
      toast.success("Taslak silindi");
    } catch (err) {
      toast.error("Silme hatası", err instanceof Error ? err.message : undefined);
    }
  }

  const canvaPrompt = useMemo(() => {
    const t = BRAND_THEMES[activePost?.theme_variant || themeVariant];
    const title = activePost?.headline || selectedSource?.title || "";
    return `Canva'da Seni de Bekleriz için ${FORMAT_DIMENSIONS[previewFormat].label} tasarım hazırla. Tema: ${t.label} (Zemin ${t.bg}, Kart ${t.card}, Vurgu ${t.primary}, Altın ${t.gold}). Fontlar: Plus Jakarta Sans + Newsreader. Başlık: "${title}". Metin: "${(activePost?.caption || selectedSource?.summary || "").slice(0, 220)}"`;
  }, [activePost?.caption, activePost?.headline, activePost?.theme_variant, previewFormat, selectedSource?.summary, selectedSource?.title, themeVariant]);

  const tabItems: Array<{ id: StudioTab; label: string; count?: number }> = [
    { id: "generate", label: "Paket Üret & Önizle" },
    { id: "queue", label: "Kuyruk & Takvim", count: posts.length },
    { id: "brand", label: "Hesap Kurulum & Marka Kiti" },
  ];

  const aspectClass =
    FORMAT_DIMENSIONS[previewFormat].width > FORMAT_DIMENSIONS[previewFormat].height
      ? "aspect-video"
      : FORMAT_DIMENSIONS[previewFormat].height >= 1800
        ? "aspect-[9/16] max-h-[540px]"
        : "aspect-[4/5] max-h-[500px]";

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Sosyal Medya Stüdyosu"
        description="Instagram, X (Twitter) ve YouTube için tek tıkla marka uyumlu görsel kartlar, metin paketleri, Canva Pro yönlendirmeleri ve ElevenLabs Türkçe seslendirme üretin."
      />

      {/* Integration Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-background p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={geminiConfigured ? "default" : "secondary"}>
            {geminiConfigured ? "Gemini AI: Bağlı" : "Gemini AI: Şablon Modu"}
          </Badge>
          <Badge variant={elevenLabsConfigured ? "default" : "secondary"}>
            {elevenLabsConfigured ? "ElevenLabs TTS: Bağlı" : "ElevenLabs: Anahtar Bekleniyor"}
          </Badge>
          <Badge variant={publisherConfigured ? "default" : "secondary"}>
            Yayınlayıcı: {publisherLabel}
          </Badge>
          <Badge variant="outline" className="border-primary/40 text-primary">
            Canva Pro MCP: Hazır
          </Badge>
          <Badge variant={migrationPending ? "destructive" : "outline"}>
            {migrationPending ? "SQL Migration Bekleniyor (033)" : "Veritabanı: Hazır"}
          </Badge>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={handleRunAutopilot}
          disabled={isRunningAutopilot || migrationPending}
          className="gap-1.5"
        >
          {isRunningAutopilot ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
          Otomasyonu Şimdi Çalıştır
        </Button>
      </div>

      {migrationPending && (
        <div className="flex flex-col gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-foreground">
              `social_posts` tablosu henüz oluşturulmamış
            </p>
            <p className="text-muted-foreground">
              Paket üretimi ve kart önizleme çalışır; kuyrukta saklamak için{" "}
              <code className="rounded bg-background/80 px-1.5 py-0.5 text-xs">
                {MIGRATION_SQL_HINT}
              </code>{" "}
              dosyasını Supabase SQL Editor&apos;da çalıştırın.
            </p>
          </div>
          <InlineCopyButton value={MIGRATION_SQL_HINT} label="Yolu Kopyala" />
        </div>
      )}

      {/* Accessible Tabs (single row, underline shape indicator, ARIA tablist) */}
      <div
        role="tablist"
        aria-label="Sosyal medya stüdyo bölümleri"
        className="flex gap-1 overflow-x-auto border-b border-border/80"
      >
        {tabItems.map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`sdb-social-tab-${tab.id}`}
              aria-selected={selected}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "relative flex shrink-0 items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring",
                selected ? "text-primary" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-foreground">
                  {tab.count}
                </span>
              )}
              {selected && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 border-b-2 border-primary"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Panel 1: Generate & Preview */}
      <div
        role="tabpanel"
        aria-labelledby="sdb-social-tab-generate"
        hidden={activeTab !== "generate"}
      >
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left column: Source & Controls */}
          <div className="space-y-5 xl:col-span-5">
            <div className="space-y-4 rounded-2xl border border-border/70 bg-background p-4 sm:p-5">
              <div className="space-y-2">
                <Label htmlFor="source-type">1. Kaynak İçerik Türü</Label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(["news", "event", "article", "column"] as const).map((t) => (
                    <Button
                      key={t}
                      type="button"
                      size="sm"
                      variant={sourceType === t ? "default" : "outline"}
                      onClick={() => {
                        setSourceType(t);
                        setSelectedSourceId(sources[t]?.[0]?.id || "");
                      }}
                      className="text-xs"
                    >
                      {SOURCE_TYPE_LABELS[t]}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="source-search">2. İçerik Seç</Label>
                <Input
                  id="source-search"
                  placeholder="Başlık, şehir veya kategori ara..."
                  value={sourceSearch}
                  onChange={(e) => setSourceSearch(e.target.value)}
                />
                <select
                  aria-label="Kaynak içerik listesi"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  value={selectedSource?.id || ""}
                  onChange={(e) => setSelectedSourceId(e.target.value)}
                >
                  {filteredSources.length === 0 ? (
                    <option value="">Yayınlanmış kayıt bulunamadı</option>
                  ) : (
                    filteredSources.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                        {s.citySlug ? ` · ${s.citySlug}` : ""}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="space-y-2">
                <Label>3. Marka Teması</Label>
                <div className="grid grid-cols-3 gap-2">
                  {(["light", "dark_seal", "sepia"] as const).map((t) => {
                    const tokens = BRAND_THEMES[t];
                    const active = themeVariant === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setThemeVariant(t);
                          setActivePost((prev) =>
                            prev ? { ...prev, theme_variant: t } : prev
                          );
                        }}
                        className={cn(
                          "flex flex-col items-start gap-1.5 rounded-xl border p-2.5 text-left transition-colors",
                          active
                            ? "border-primary bg-primary/5 ring-1 ring-primary"
                            : "border-border hover:bg-muted/50"
                        )}
                      >
                        <div className="flex items-center gap-1">
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/15"
                            style={{ backgroundColor: tokens.bg }}
                          />
                          <span
                            className="h-3.5 w-3.5 rounded-full"
                            style={{ backgroundColor: tokens.primary }}
                          />
                          <span
                            className="h-3.5 w-3.5 rounded-full"
                            style={{ backgroundColor: tokens.gold }}
                          />
                        </div>
                        <span className="text-xs font-semibold">{tokens.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label>4. Hedef Platformlar</Label>
                <div className="flex flex-wrap gap-2">
                  {(["instagram", "x", "youtube"] as const).map((p) => {
                    const checked = selectedPlatforms.includes(p);
                    return (
                      <Button
                        key={p}
                        type="button"
                        size="sm"
                        variant={checked ? "default" : "outline"}
                        onClick={() => togglePlatform(p)}
                        className="gap-1.5"
                      >
                        <PlatformIcon platform={p} className="h-3.5 w-3.5" />
                        {PLATFORM_LABELS[p]}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <Button
                type="button"
                onClick={handleGeneratePack}
                disabled={isGenerating || !selectedSource}
                className="w-full gap-2"
                size="lg"
              >
                {isGenerating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Instagram + X + YouTube Paketi Üret
              </Button>
            </div>

            {/* Active Post Editor & ElevenLabs */}
            {activePost && (
              <div className="space-y-4 rounded-2xl border border-border/70 bg-background p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge>{PLATFORM_LABELS[activePost.platform || "instagram"]}</Badge>
                    <Badge variant="outline">
                      {FORMAT_DIMENSIONS[activePost.format || "ig_carousel"].label}
                    </Badge>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleSaveActivePostChanges}
                    disabled={isSavingPost || !activePost.id}
                    className="gap-1.5"
                  >
                    {isSavingPost ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    Kaydet
                  </Button>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="post-headline">Başlık</Label>
                  <Input
                    id="post-headline"
                    value={activePost.headline || ""}
                    onChange={(e) =>
                      setActivePost((prev) =>
                        prev ? { ...prev, headline: e.target.value } : prev
                      )
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="post-caption">Açıklama / Thread Metni</Label>
                    <InlineCopyButton
                      value={`${activePost.caption || ""}\n\n${(activePost.hashtags || []).join(" ")}`.trim()}
                      label="Metni Kopyala"
                    />
                  </div>
                  <Textarea
                    id="post-caption"
                    rows={5}
                    value={activePost.caption || ""}
                    onChange={(e) =>
                      setActivePost((prev) =>
                        prev ? { ...prev, caption: e.target.value } : prev
                      )
                    }
                  />
                </div>

                {/* ElevenLabs Turkish Voiceover */}
                <div className="space-y-2.5 rounded-xl border border-primary/20 bg-primary/5 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="vo-script" className="flex items-center gap-1.5 font-semibold">
                      <Mic className="h-4 w-4 text-primary" />
                      ElevenLabs Türkçe Seslendirme (Reels / Shorts)
                    </Label>
                  </div>
                  <Textarea
                    id="vo-script"
                    rows={3}
                    placeholder="45–80 kelimelik doğal Türkçe seslendirme senaryosu..."
                    value={activePost.voiceover_script || ""}
                    onChange={(e) =>
                      setActivePost((prev) =>
                        prev ? { ...prev, voiceover_script: e.target.value } : prev
                      )
                    }
                  />
                  <div className="flex flex-col gap-2 sm:flex-row">
                    {voices.length > 0 && (
                      <select
                        aria-label="ElevenLabs ses seçimi"
                        className="flex-1 rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs"
                        value={selectedVoiceId}
                        onChange={(e) => setSelectedVoiceId(e.target.value)}
                      >
                        {voices.map((v) => (
                          <option key={v.voice_id} value={v.voice_id}>
                            {v.name} ({v.category})
                          </option>
                        ))}
                      </select>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleGenerateVoiceover}
                      disabled={isSynthesizing || !elevenLabsConfigured}
                      className="gap-1.5"
                    >
                      {isSynthesizing ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Mic className="h-3.5 w-3.5" />
                      )}
                      Seslendirme Üret
                    </Button>
                  </div>
                  {!elevenLabsConfigured && (
                    <p className="text-xs text-muted-foreground">
                      Aktifleştirmek için <code>.env.local</code> dosyasına{" "}
                      <code>ELEVENLABS_API_KEY</code> ekleyin.
                    </p>
                  )}
                  {activePost.voiceover_audio_url && (
                    <div className="space-y-1.5 pt-1">
                      <audio
                        controls
                        src={activePost.voiceover_audio_url}
                        className="w-full"
                      />
                      <a
                        href={activePost.voiceover_audio_url}
                        download
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        <Download className="h-3.5 w-3.5" />
                        MP3 İndir
                      </a>
                    </div>
                  )}
                </div>

                {/* Canva Pro link & prompt */}
                <div className="space-y-2">
                  <Label htmlFor="canva-url">Canva Pro Tasarım Linki</Label>
                  <div className="flex gap-2">
                    <Input
                      id="canva-url"
                      placeholder="https://www.canva.com/design/..."
                      value={activePost.canva_design_url || ""}
                      onChange={(e) =>
                        setActivePost((prev) =>
                          prev ? { ...prev, canva_design_url: e.target.value } : prev
                        )
                      }
                    />
                    <InlineCopyButton value={canvaPrompt} label="Canva Prompt" />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right column: Live Card Preview */}
          <div className="space-y-4 xl:col-span-7">
            <div className="space-y-4 rounded-2xl border border-border/70 bg-background p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold">Canlı Marka Kartı Önizlemesi</h2>
                <div className="flex flex-wrap gap-1.5">
                  {(["ig_carousel", "ig_story", "x_post", "yt_video"] as const).map((fmt) => (
                    <Button
                      key={fmt}
                      type="button"
                      size="sm"
                      variant={previewFormat === fmt ? "default" : "outline"}
                      onClick={() => setPreviewFormat(fmt)}
                      className="text-xs"
                    >
                      {FORMAT_DIMENSIONS[fmt].label}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Slide selector if carousel/thread */}
              {activeSlides.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeSlides.map((_, idx) => (
                    <Button
                      key={idx}
                      type="button"
                      size="sm"
                      variant={previewSlideIdx === idx ? "secondary" : "ghost"}
                      onClick={() => setPreviewSlideIdx(idx)}
                      className="h-7 px-2.5 text-xs"
                    >
                      Slayt {idx + 1}
                    </Button>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-center rounded-xl border border-border/60 bg-muted/30 p-4">
                <img
                  src={previewUrl}
                  alt="Sosyal medya kart önizlemesi"
                  className={cn(
                    "w-auto max-w-full rounded-lg border border-border/60 object-contain shadow-md",
                    aspectClass
                  )}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline" size="sm" className="gap-1.5">
                    <a href={previewUrl} download={`sdb-${previewFormat}.png`}>
                      <Download className="h-3.5 w-3.5" />
                      PNG İndir
                    </a>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleSaveCardToStorage}
                    disabled={isSavingCard}
                    className="gap-1.5"
                  >
                    {isSavingCard ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    Storage&apos;a Kaydet
                  </Button>
                </div>

                {activePost?.id && (
                  <InlineCopyButton
                    value={`npm run social:render-video -- --post-id=${activePost.id}`}
                    label="Video Render Komutu"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Panel 2: Queue & Schedule */}
      <div
        role="tabpanel"
        aria-labelledby="sdb-social-tab-queue"
        hidden={activeTab !== "queue"}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-background p-3">
            <select
              aria-label="Platform filtresi"
              className="rounded-lg border border-input bg-background px-3 py-1.5 text-xs"
              value={queuePlatform}
              onChange={(e) => setQueuePlatform(e.target.value as SocialPlatform | "all")}
            >
              <option value="all">Tüm Platformlar</option>
              <option value="instagram">Instagram</option>
              <option value="x">X (Twitter)</option>
              <option value="youtube">YouTube</option>
            </select>
            <select
              aria-label="Durum filtresi"
              className="rounded-lg border border-input bg-background px-3 py-1.5 text-xs"
              value={queueStatus}
              onChange={(e) => setQueueStatus(e.target.value as SocialPostStatus | "all")}
            >
              <option value="all">Tüm Durumlar</option>
              {(["draft", "ready", "scheduled", "published", "failed"] as const).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>

          {filteredQueue.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
              Henüz kuyrukta gönderi yok. &ldquo;Paket Üret &amp; Önizle&rdquo; sekmesinden ilk çok kanallı paketinizi oluşturabilirsiniz.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredQueue.map((item) => (
                <article
                  key={item.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-border/70 bg-background p-4"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="default" className="gap-1">
                          <PlatformIcon platform={item.platform} className="h-3 w-3" />
                          {PLATFORM_LABELS[item.platform]}
                        </Badge>
                        <Badge variant="outline">{FORMAT_DIMENSIONS[item.format].label}</Badge>
                        <Badge variant="secondary">{BRAND_THEMES[item.theme_variant].label}</Badge>
                      </div>
                      <select
                        aria-label="Gönderi durumu"
                        className="rounded-md border border-input bg-background px-2 py-1 text-xs"
                        value={item.status}
                        onChange={(e) =>
                          handleUpdatePostField(item.id, { status: e.target.value })
                        }
                      >
                        {(["draft", "ready", "scheduled", "published", "failed"] as const).map(
                          (s) => (
                            <option key={s} value={s}>
                              {STATUS_LABELS[s]}
                            </option>
                          )
                        )}
                      </select>
                    </div>

                    <h3 className="text-sm font-bold leading-snug">{item.headline}</h3>
                    {item.media_urls?.[0] && /\.(png|jpe?g|webp)(\?|$)/i.test(item.media_urls[0]) && (
                      <img
                        src={item.media_urls[0]}
                        alt={item.headline}
                        className="max-h-44 w-full rounded-lg border border-border/60 bg-muted/30 object-contain"
                      />
                    )}
                    <p className="line-clamp-3 text-xs text-muted-foreground">{item.caption}</p>

                    {item.voiceover_audio_url && (
                      <audio controls src={item.voiceover_audio_url} className="h-9 w-full" />
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <Label htmlFor={`sched-${item.id}`} className="text-xs text-muted-foreground">
                        Plan:
                      </Label>
                      <input
                        id={`sched-${item.id}`}
                        type="datetime-local"
                        className="rounded-md border border-input bg-background px-2 py-1 text-xs"
                        value={item.scheduled_at ? item.scheduled_at.slice(0, 16) : ""}
                        onChange={(e) =>
                          handleUpdatePostField(item.id, {
                            scheduled_at: e.target.value
                              ? new Date(e.target.value).toISOString()
                              : null,
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setActivePost(item);
                          setPreviewFormat(item.format);
                          setPreviewSlideIdx(0);
                          setActiveTab("generate");
                        }}
                      >
                        Düzenle
                      </Button>
                      <InlineCopyButton
                        value={`${item.caption}\n\n${item.hashtags.join(" ")}`.trim()}
                        label="Caption"
                      />
                      <InlineCopyButton
                        value={`npm run social:render-video -- --post-id=${item.id}`}
                        label="Video"
                      />
                      {publisherConfigured && item.status !== "published" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="default"
                          disabled={publishingPostId === item.id}
                          onClick={() => handlePublishNow(item.id)}
                          className="gap-1"
                        >
                          {publishingPostId === item.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Send className="h-3.5 w-3.5" />
                          )}
                          Yayınla
                        </Button>
                      )}
                      {item.canva_design_url && (
                        <Button asChild size="sm" variant="ghost">
                          <a href={item.canva_design_url} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </Button>
                      )}
                    </div>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label="Gönderiyi sil"
                      onClick={() => handleDeletePost(item.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Panel 3: Launch Kit & Brand Kit */}
      <div
        role="tabpanel"
        aria-labelledby="sdb-social-tab-brand"
        hidden={activeTab !== "brand"}
      >
        <div className="space-y-6">
          {/* Handle suggestions */}
          <div className="rounded-2xl border border-border/70 bg-background p-4 sm:p-5 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Palette className="h-4 w-4 text-primary" />
              Önerilen Ortak Kullanıcı Adları (Instagram + X + YouTube)
            </h2>
            <div className="flex flex-wrap gap-2">
              {ACCOUNT_HANDLE_CANDIDATES.map((handle) => (
                <InlineCopyButton key={handle} value={handle} label={handle} />
              ))}
            </div>
          </div>

          {/* 3 Theme Color Palettes */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {(["light", "dark_seal", "sepia"] as const).map((key) => {
              const t = BRAND_THEMES[key];
              const swatches = [
                { name: "Zemin", hex: t.bg },
                { name: "Kart", hex: t.card },
                { name: "Ana Vurgu", hex: t.primary },
                { name: "Altın / Çerçeve", hex: t.gold },
                { name: "Metin", hex: t.text },
              ];
              return (
                <div
                  key={key}
                  className="space-y-3 rounded-2xl border border-border/70 bg-background p-4"
                >
                  <div>
                    <h3 className="text-sm font-bold">{t.label}</h3>
                    <p className="text-xs text-muted-foreground">{t.description}</p>
                  </div>
                  <div className="space-y-2">
                    {swatches.map((s) => (
                      <div key={s.name} className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-6 w-6 rounded-md border border-black/15"
                            style={{ backgroundColor: s.hex }}
                          />
                          <span className="text-xs">{s.name}</span>
                        </div>
                        <InlineCopyButton value={s.hex} label={s.hex} className="h-7 px-2 font-mono" />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Fonts */}
          <div className="rounded-2xl border border-border/70 bg-background p-4 sm:p-5">
            <h2 className="mb-3 text-sm font-bold">Tipografi (Canva Pro Brand Kit)</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {BRAND_FONTS.map((f) => (
                <div key={f.name} className="rounded-xl border border-border/60 bg-muted/30 p-3">
                  <p className="text-sm font-bold">{f.name}</p>
                  <p className="text-xs text-muted-foreground">{f.role}</p>
                  <p className="mt-1 text-[11px] font-mono text-primary">{f.weight}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Platform Checklists */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {PLATFORM_LAUNCH_CHECKLIST.map((ch) => (
              <div
                key={ch.platform}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-border/70 bg-background p-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <PlatformIcon platform={ch.platform} className="h-4 w-4 text-primary" />
                    <h3 className="text-sm font-bold">{ch.name}</h3>
                  </div>
                  <p className="text-xs text-muted-foreground">{ch.accountType}</p>
                  <p className="text-xs">
                    <strong>Profil:</strong> {ch.profileSize}
                  </p>
                  <p className="text-xs">
                    <strong>Kapak / Öne Çıkan:</strong> {ch.bannerSize}
                  </p>
                  <div className="rounded-lg bg-muted/50 p-2.5 text-xs whitespace-pre-line">
                    {ch.bio}
                  </div>
                </div>
                <InlineCopyButton value={ch.bio} label="Bio Kopyala" />
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-border/70 bg-muted/20 p-4 text-xs text-muted-foreground flex items-center gap-2">
            <Video className="h-4 w-4 shrink-0 text-primary" />
            <span>
              Detaylı açılış rehberi ve API adımları:{" "}
              <code className="text-foreground">docs/social-media-launch-kit.md</code> · Proje
              orkestrasyon skilli:{" "}
              <code className="text-foreground">.agents/skills/sdb-social-studio/SKILL.md</code>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
