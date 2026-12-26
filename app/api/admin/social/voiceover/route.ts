import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminUser, unauthorizedResponse } from "@/lib/auth/admin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  isElevenLabsConfigured,
  listElevenLabsVoices,
  synthesizeTurkishVoiceover,
} from "@/lib/social/elevenlabs";

export const runtime = "nodejs";
export const maxDuration = 60;

const synthesizeSchema = z.object({
  postId: z.string().uuid().optional(),
  text: z.string().min(5).max(2500),
  voiceId: z.string().optional(),
  slugHint: z.string().optional(),
});

export async function GET() {
  const user = await getAdminUser();
  if (!user) return unauthorizedResponse();

  if (!isElevenLabsConfigured()) {
    return NextResponse.json({ configured: false, voices: [] });
  }

  try {
    const voices = await listElevenLabsVoices();
    return NextResponse.json({
      configured: true,
      defaultVoiceId: process.env.ELEVENLABS_VOICE_ID || null,
      voices,
    });
  } catch (err) {
    return NextResponse.json(
      {
        configured: true,
        voices: [],
        error: err instanceof Error ? err.message : "ElevenLabs sesleri alınamadı",
      },
      { status: 502 }
    );
  }
}

export async function POST(req: NextRequest) {
  const user = await getAdminUser();
  if (!user) return unauthorizedResponse();

  if (!isElevenLabsConfigured()) {
    return NextResponse.json(
      {
        error:
          "ELEVENLABS_API_KEY tanımlı değil. .env.local dosyasına anahtarınızı ekleyin.",
      },
      { status: 400 }
    );
  }

  const raw = await req.json().catch(() => null);
  const parsed = synthesizeSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Geçersiz seslendirme isteği", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const result = await synthesizeTurkishVoiceover({
      text: parsed.data.text,
      voiceId: parsed.data.voiceId,
      slugHint: parsed.data.slugHint,
    });

    if (parsed.data.postId) {
      await supabaseAdmin
        .from("social_posts")
        .update({
          voiceover_script: parsed.data.text,
          voiceover_audio_url: result.audioUrl,
          updated_at: new Date().toISOString(),
        })
        .eq("id", parsed.data.postId);
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("voiceover POST error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Seslendirme üretilemedi" },
      { status: 500 }
    );
  }
}
