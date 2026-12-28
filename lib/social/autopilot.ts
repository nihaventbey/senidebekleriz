import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getCityName } from "@/lib/cities/lookup";
import { absoluteUrl } from "@/lib/agents/site";
import {
  buildSourcePublicPath,
  type SocialFormat,
  type SocialPlatform,
  type SocialPostRecord,
} from "@/lib/social/brand-kit";
import { generateSocialPack } from "@/lib/social/generate-social-pack";
import { renderAndSaveSocialCard } from "@/lib/social/render-card-buffer";
import { isElevenLabsConfigured, synthesizeTurkishVoiceover } from "@/lib/social/elevenlabs";
import { getPublishingCapabilities, publishSocialPost } from "@/lib/social/publishers";
import { parseCoverImage } from "@/lib/media/cover-position";

export type SocialAutopilotOptions = {
  limit?: number;
  platforms?: SocialPlatform[];
  generateVoiceover?: boolean;
  publishScheduled?: boolean;
};

export type SocialAutopilotSummary = {
  skipped?: "migration_pending";
  generatedCount: number;
  publishedCount: number;
  failedCount: number;
  items: Array<{
    sourceType: "news" | "event";
    sourceId: string;
    title: string;
    platforms: SocialPlatform[];
    cardUrls: string[];
    voiceoverUrl: string | null;
  }>;
  publishErrors: string[];
};

type CandidateItem = {
  sourceType: "news" | "event";
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  content: string | null;
  category: string | null;
  citySlug: string | null;
  coverImage: string | null;
  dateIso: string | null;
  venueName?: string | null;
  isFree?: boolean | null;
};

function formatTrDate(iso?: string | null): string | null {
  if (!iso) return null;
  try {
    return new Intl.DateTimeFormat("tr-TR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return null;
  }
}

export async function runSocialAutopilot(
  options: SocialAutopilotOptions = {}
): Promise<SocialAutopilotSummary> {
  const limit = Math.max(0, Math.min(3, options.limit ?? 1));
  const platforms: SocialPlatform[] =
    options.platforms && options.platforms.length > 0
      ? options.platforms
      : ["instagram", "x", "youtube"];
  const shouldVoiceover = options.generateVoiceover !== false && isElevenLabsConfigured();
  const shouldPublish = options.publishScheduled !== false;

  const summary: SocialAutopilotSummary = {
    generatedCount: 0,
    publishedCount: 0,
    failedCount: 0,
    items: [],
    publishErrors: [],
  };

  // 1. Check existing social_posts pairs (also detects whether migration 033 is applied)
  const { data: existingRows, error: existingErr } = await supabaseAdmin
    .from("social_posts")
    .select("source_type, source_id")
    .not("source_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(500);

  if (existingErr) {
    const isMissing =
      existingErr.code === "42P01" ||
      existingErr.code === "PGRST205" ||
      /does not exist|schema cache/i.test(existingErr.message || "");
    if (isMissing) {
      return { ...summary, skipped: "migration_pending" };
    }
    throw new Error(`social_posts okunamadı: ${existingErr.message}`);
  }

  const seenKeys = new Set<string>(
    (existingRows || []).map((r) => `${r.source_type}:${r.source_id}`)
  );

  // 2. Find newest published news/events not yet converted into social packs
  if (limit > 0) {
    const [newsRes, eventsRes] = await Promise.all([
      supabaseAdmin
        .from("cultural_news")
        .select("id, title, slug, summary, content, category, city_slug, cover_image, published_at")
        .eq("is_published", true)
        .order("published_at", { ascending: false, nullsFirst: false })
        .limit(12),
      supabaseAdmin
        .from("cultural_events")
        .select(
          "id, title, slug, summary, description, event_type, city_slug, venue_name, starts_at, is_free, cover_image, published_at"
        )
        .eq("status", "published")
        .order("published_at", { ascending: false, nullsFirst: false })
        .limit(12),
    ]);

    const candidates: CandidateItem[] = [
      ...(newsRes.data || []).map((n) => ({
        sourceType: "news" as const,
        id: n.id,
        slug: n.slug,
        title: n.title,
        summary: n.summary,
        content: n.content,
        category: n.category,
        citySlug: n.city_slug,
        coverImage: n.cover_image ? parseCoverImage(n.cover_image).src : null,
        dateIso: n.published_at,
      })),
      ...(eventsRes.data || []).map((e) => ({
        sourceType: "event" as const,
        id: e.id,
        slug: e.slug,
        title: e.title,
        summary: e.summary,
        content: e.description,
        category: e.event_type,
        citySlug: e.city_slug,
        coverImage: e.cover_image ? parseCoverImage(e.cover_image).src : null,
        dateIso: e.starts_at || e.published_at,
        venueName: e.venue_name,
        isFree: e.is_free,
      })),
    ]
      .filter((item) => !seenKeys.has(`${item.sourceType}:${item.id}`))
      .sort((a, b) => (b.dateIso || "").localeCompare(a.dateIso || ""))
      .slice(0, limit);

    for (const item of candidates) {
      const cityName = item.citySlug ? getCityName(item.citySlug) || item.citySlug : null;
      const publicUrl = absoluteUrl(buildSourcePublicPath(item.sourceType, item.slug));
      const dateLabel = formatTrDate(item.dateIso);

      const pack = await generateSocialPack({
        sourceType: item.sourceType,
        title: item.title,
        summary: item.summary,
        content: item.content,
        category: item.category,
        cityName,
        url: publicUrl,
        dateLabel,
        venueName: item.venueName,
        isFree: item.isFree,
      });

      const badge = [cityName, item.category].filter(Boolean).join(" · ").toUpperCase() || "KÜLTÜR & SANAT";
      const footerMeta = dateLabel ? `${dateLabel} · senidebekleriz.com` : "senidebekleriz.com";

      let voiceoverUrl: string | null = null;
      if (shouldVoiceover && pack.youtube.voiceoverScript) {
        try {
          const vo = await synthesizeTurkishVoiceover({
            text: pack.youtube.voiceoverScript,
            slugHint: item.slug,
          });
          voiceoverUrl = vo.audioUrl;
        } catch (err) {
          console.warn("social-autopilot voiceover failed:", err);
        }
      }

      const cardUrls: string[] = [];
      const rowsToInsert = [];

      for (const platform of platforms) {
        const format: SocialFormat =
          platform === "instagram"
            ? "ig_carousel"
            : platform === "x"
              ? "x_thread"
              : "yt_short";
        const renderFormat: SocialFormat =
          platform === "instagram"
            ? "ig_carousel"
            : platform === "x"
              ? "x_post"
              : "yt_video";
        const theme =
          platform === "youtube" && pack.recommendedTheme === "light"
            ? "dark_seal"
            : pack.recommendedTheme;
        const headline =
          platform === "instagram"
            ? pack.instagram.hookHeadline
            : platform === "x"
              ? pack.x.singleTweet
              : pack.youtube.thumbnailHeadline;
        const subtitle =
          platform === "instagram"
            ? pack.instagram.carouselSlides[1]?.body || item.summary || ""
            : platform === "x"
              ? ""
              : item.title;

        let mediaUrls: string[] = [];
        try {
          const savedCard = await renderAndSaveSocialCard({
            format: renderFormat,
            theme,
            headline,
            subtitle,
            badge,
            footerMeta,
            coverUrl: item.coverImage,
            slideIndex: platform === "instagram" ? 1 : undefined,
            slideTotal: platform === "instagram" ? pack.instagram.carouselSlides.length : undefined,
            save: true,
          });
          mediaUrls = [savedCard.url];
          cardUrls.push(savedCard.url);
        } catch (err) {
          console.warn("social-autopilot card render failed:", platform, err);
        }

        rowsToInsert.push({
          source_type: item.sourceType,
          source_id: item.id,
          source_slug: item.slug,
          source_title: item.title,
          platform,
          format,
          theme_variant: theme,
          status: mediaUrls.length > 0 ? "ready" : "draft",
          headline: headline.slice(0, 180),
          caption:
            platform === "instagram"
              ? pack.instagram.caption
              : platform === "x"
                ? pack.x.threadTweets.join("\n\n")
                : `${pack.youtube.shortsTitle}\n\n${pack.youtube.shortsDescription}`,
          hashtags:
            platform === "instagram"
              ? pack.instagram.hashtags
              : platform === "x"
                ? pack.x.hashtags
                : pack.youtube.tags.map((t) => (t.startsWith("#") ? t : `#${t}`)),
          slides_json:
            platform === "x"
              ? pack.x.threadTweets.map((tweet, idx) => ({
                  badge: `${idx + 1}/${pack.x.threadTweets.length}`,
                  title: tweet,
                }))
              : pack.instagram.carouselSlides,
          voiceover_script: platform === "x" ? null : pack.youtube.voiceoverScript,
          voiceover_audio_url: platform === "x" ? null : voiceoverUrl,
          cover_image_url: item.coverImage,
          media_urls: mediaUrls,
        });
      }

      if (rowsToInsert.length > 0) {
        const { error: insertErr } = await supabaseAdmin
          .from("social_posts")
          .insert(rowsToInsert);
        if (!insertErr) {
          summary.generatedCount += rowsToInsert.length;
          summary.items.push({
            sourceType: item.sourceType,
            sourceId: item.id,
            title: item.title,
            platforms,
            cardUrls,
            voiceoverUrl,
          });
        } else {
          summary.publishErrors.push(`Kayıt hatası (${item.slug}): ${insertErr.message}`);
        }
      }
    }
  }

  // 3. Publish due scheduled posts if a publisher integration is configured
  if (shouldPublish && getPublishingCapabilities().anyConfigured) {
    const { data: duePosts } = await supabaseAdmin
      .from("social_posts")
      .select("*")
      .eq("status", "scheduled")
      .lte("scheduled_at", new Date().toISOString())
      .order("scheduled_at", { ascending: true })
      .limit(3);

    for (const post of (duePosts || []) as SocialPostRecord[]) {
      const result = await publishSocialPost(post);
      if (result.ok) {
        await supabaseAdmin
          .from("social_posts")
          .update({
            status: "published",
            published_at: new Date().toISOString(),
            external_post_id: result.externalPostId || null,
            error_message: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", post.id);
        summary.publishedCount += 1;
      } else {
        await supabaseAdmin
          .from("social_posts")
          .update({
            status: "failed",
            error_message: result.error || "Yayın hatası",
            updated_at: new Date().toISOString(),
          })
          .eq("id", post.id);
        summary.failedCount += 1;
        if (result.error) summary.publishErrors.push(result.error);
      }
    }
  }

  return summary;
}
