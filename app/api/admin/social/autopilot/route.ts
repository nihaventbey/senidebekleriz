import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminUser, unauthorizedResponse } from "@/lib/auth/admin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { runSocialAutopilot } from "@/lib/social/autopilot";
import { getPublishingCapabilities, publishSocialPost } from "@/lib/social/publishers";
import type { SocialPostRecord } from "@/lib/social/brand-kit";

export const runtime = "nodejs";
export const maxDuration = 120;

const requestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("run"),
    limit: z.number().int().min(1).max(3).default(1),
    generateVoiceover: z.boolean().default(true),
  }),
  z.object({
    action: z.literal("publish"),
    postId: z.string().uuid(),
  }),
]);

export async function GET() {
  const user = await getAdminUser();
  if (!user) return unauthorizedResponse();
  return NextResponse.json({ capabilities: getPublishingCapabilities() });
}

export async function POST(req: NextRequest) {
  const user = await getAdminUser();
  if (!user) return unauthorizedResponse();

  const raw = await req.json().catch(() => null);
  const parsed = requestSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Geçersiz istek", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (parsed.data.action === "run") {
    try {
      const summary = await runSocialAutopilot({
        limit: parsed.data.limit,
        generateVoiceover: parsed.data.generateVoiceover,
        publishScheduled: true,
      });
      return NextResponse.json(summary);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Otomasyon çalıştırılamadı" },
        { status: 500 }
      );
    }
  }

  // action === "publish"
  const { data: post, error: fetchErr } = await supabaseAdmin
    .from("social_posts")
    .select("*")
    .eq("id", parsed.data.postId)
    .maybeSingle();

  if (fetchErr || !post) {
    return NextResponse.json({ error: "Gönderi bulunamadı" }, { status: 404 });
  }

  const result = await publishSocialPost(post as SocialPostRecord);
  if (!result.ok) {
    await supabaseAdmin
      .from("social_posts")
      .update({
        status: "failed",
        error_message: result.error || "Yayın hatası",
        updated_at: new Date().toISOString(),
      })
      .eq("id", post.id);
    return NextResponse.json(result, { status: 400 });
  }

  const { data: updated } = await supabaseAdmin
    .from("social_posts")
    .update({
      status: "published",
      published_at: new Date().toISOString(),
      external_post_id: result.externalPostId || null,
      error_message: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", post.id)
    .select("*")
    .single();

  return NextResponse.json({ ok: true, result, post: updated });
}
