import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminUser, unauthorizedResponse } from "@/lib/auth/admin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getCityName } from "@/lib/cities/lookup";
import { absoluteUrl } from "@/lib/agents/site";
import {
  buildSourcePublicPath,
  type SocialPostRecord,
} from "@/lib/social/brand-kit";
import { generateSocialPack } from "@/lib/social/generate-social-pack";
import { getSocialSourceById } from "@/lib/social/sources";

export const runtime = "nodejs";
export const maxDuration = 90;

const generateSchema = z.object({
  sourceType: z.enum(["news", "event", "article", "column"]),
  sourceId: z.string().uuid(),
  themeOverride: z.enum(["light", "dark_seal", "sepia"]).optional(),
  platforms: z
    .array(z.enum(["instagram", "x", "youtube"]))
    .min(1)
    .default(["instagram", "x", "youtube"]),
  save: z.boolean().default(true),
});

function formatEventDate(iso?: string | null): string | null {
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

export async function POST(req: NextRequest) {
  const user = await getAdminUser();
  if (!user) return unauthorizedResponse();

  const raw = await req.json().catch(() => null);
  const parsed = generateSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Geçersiz istek", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { sourceType, sourceId, themeOverride, platforms, save } = parsed.data;
  const source = await getSocialSourceById(sourceType, sourceId);
  if (!source) {
    return NextResponse.json({ error: "Kaynak içerik bulunamadı" }, { status: 404 });
  }

  const cityName = source.citySlug ? getCityName(source.citySlug) || source.citySlug : null;
  const url = absoluteUrl(buildSourcePublicPath(sourceType, source.slug));
  const dateLabel = formatEventDate(source.startsAt || source.publishedAt);

  const pack = await generateSocialPack({
    sourceType,
    title: source.title,
    summary: source.summary,
    content: source.content,
    category: source.category,
    cityName,
    url,
    dateLabel,
    venueName: source.venueName,
    isFree: source.isFree,
  });

  const theme = themeOverride || pack.recommendedTheme;
  const rowsToInsert = platforms.map((platform) => {
    if (platform === "instagram") {
      return {
        source_type: sourceType,
        source_id: source.id,
        source_slug: source.slug,
        source_title: source.title,
        platform: "instagram" as const,
        format: "ig_carousel" as const,
        theme_variant: theme,
        status: "draft" as const,
        headline: pack.instagram.hookHeadline,
        caption: pack.instagram.caption,
        hashtags: pack.instagram.hashtags,
        slides_json: pack.instagram.carouselSlides,
        voiceover_script: pack.youtube.voiceoverScript,
        cover_image_url: source.coverImage,
        media_urls: [],
      };
    }

    if (platform === "x") {
      return {
        source_type: sourceType,
        source_id: source.id,
        source_slug: source.slug,
        source_title: source.title,
        platform: "x" as const,
        format: "x_thread" as const,
        theme_variant: theme,
        status: "draft" as const,
        headline: pack.x.singleTweet.slice(0, 120),
        caption: pack.x.threadTweets.join("\n\n"),
        hashtags: pack.x.hashtags,
        slides_json: pack.x.threadTweets.map((tweet, idx) => ({
          badge: `${idx + 1}/${pack.x.threadTweets.length}`,
          title: tweet,
        })),
        voiceover_script: null,
        cover_image_url: source.coverImage,
        media_urls: [],
      };
    }

    return {
      source_type: sourceType,
      source_id: source.id,
      source_slug: source.slug,
      source_title: source.title,
      platform: "youtube" as const,
      format: "yt_short" as const,
      theme_variant: theme === "light" ? "dark_seal" : theme,
      status: "draft" as const,
      headline: pack.youtube.thumbnailHeadline,
      caption: `${pack.youtube.shortsTitle}\n\n${pack.youtube.shortsDescription}`,
      hashtags: pack.youtube.tags.map((t) => (t.startsWith("#") ? t : `#${t}`)),
      slides_json: pack.instagram.carouselSlides,
      voiceover_script: pack.youtube.voiceoverScript,
      cover_image_url: source.coverImage,
      media_urls: [],
    };
  });

  if (!save) {
    return NextResponse.json({
      pack,
      theme,
      source,
      saved: false,
      posts: rowsToInsert,
    });
  }

  const { data, error } = await supabaseAdmin
    .from("social_posts")
    .insert(rowsToInsert)
    .select("*");

  if (error) {
    // Still return the generated pack so the user can preview/copy even before running migration 033.
    const migrationPending =
      error.code === "42P01" ||
      error.code === "PGRST205" ||
      /does not exist|schema cache/i.test(error.message || "");

    return NextResponse.json({
      pack,
      theme,
      source,
      saved: false,
      migrationPending,
      warning: error.message,
      posts: rowsToInsert,
    });
  }

  return NextResponse.json({
    pack,
    theme,
    source,
    saved: true,
    posts: (data || []) as SocialPostRecord[],
  });
}
