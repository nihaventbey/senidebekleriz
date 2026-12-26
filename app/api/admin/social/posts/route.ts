import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminUser, unauthorizedResponse } from "@/lib/auth/admin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { listRecentSocialSources, listSocialPostsSafe } from "@/lib/social/sources";

export const runtime = "nodejs";

const slideSchema = z.object({
  badge: z.string().optional(),
  title: z.string().min(1),
  body: z.string().optional(),
});

const createPostSchema = z.object({
  source_type: z.enum(["news", "event", "article", "column", "custom"]).default("custom"),
  source_id: z.string().uuid().nullable().optional(),
  source_slug: z.string().nullable().optional(),
  source_title: z.string().min(1).max(300),
  platform: z.enum(["instagram", "x", "youtube"]),
  format: z.enum([
    "ig_feed",
    "ig_carousel",
    "ig_story",
    "ig_reel",
    "x_post",
    "x_thread",
    "yt_short",
    "yt_video",
  ]),
  theme_variant: z.enum(["light", "dark_seal", "sepia"]).default("light"),
  status: z.enum(["draft", "ready", "scheduled", "published", "failed"]).default("draft"),
  headline: z.string().min(1).max(200),
  caption: z.string().default(""),
  hashtags: z.array(z.string()).default([]),
  slides_json: z.array(slideSchema).default([]),
  voiceover_script: z.string().nullable().optional(),
  voiceover_audio_url: z.string().nullable().optional(),
  cover_image_url: z.string().nullable().optional(),
  media_urls: z.array(z.string()).default([]),
  canva_design_url: z.string().nullable().optional(),
  scheduled_at: z.string().nullable().optional(),
});

const patchPostSchema = z.object({
  id: z.string().uuid(),
  headline: z.string().min(1).max(200).optional(),
  caption: z.string().optional(),
  hashtags: z.array(z.string()).optional(),
  slides_json: z.array(slideSchema).optional(),
  voiceover_script: z.string().nullable().optional(),
  voiceover_audio_url: z.string().nullable().optional(),
  theme_variant: z.enum(["light", "dark_seal", "sepia"]).optional(),
  status: z.enum(["draft", "ready", "scheduled", "published", "failed"]).optional(),
  scheduled_at: z.string().nullable().optional(),
  canva_design_url: z.string().nullable().optional(),
  media_urls: z.array(z.string()).optional(),
});

export async function GET(req: NextRequest) {
  const user = await getAdminUser();
  if (!user) return unauthorizedResponse();

  const platform = req.nextUrl.searchParams.get("platform");
  const status = req.nextUrl.searchParams.get("status");
  const includeSources = req.nextUrl.searchParams.get("sources") !== "0";

  const [postsResult, sources] = await Promise.all([
    listSocialPostsSafe({ platform, status }),
    includeSources ? listRecentSocialSources(20) : Promise.resolve(undefined),
  ]);

  return NextResponse.json({
    posts: postsResult.posts,
    migrationPending: postsResult.migrationPending,
    ...(sources ? { sources } : {}),
  });
}

export async function POST(req: NextRequest) {
  const user = await getAdminUser();
  if (!user) return unauthorizedResponse();

  const raw = await req.json().catch(() => null);
  const parsed = createPostSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Geçersiz veri", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { data, error } = await supabaseAdmin
    .from("social_posts")
    .insert(parsed.data)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ post: data }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getAdminUser();
  if (!user) return unauthorizedResponse();

  const raw = await req.json().catch(() => null);
  const parsed = patchPostSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Geçersiz güncelleme verisi", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { id, ...updates } = parsed.data;
  const { data, error } = await supabaseAdmin
    .from("social_posts")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ post: data });
}

export async function DELETE(req: NextRequest) {
  const user = await getAdminUser();
  if (!user) return unauthorizedResponse();

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id parametresi gerekli" }, { status: 400 });
  }

  const { error } = await supabaseAdmin.from("social_posts").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
