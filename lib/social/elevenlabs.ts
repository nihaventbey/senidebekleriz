import "server-only";
import {
  MEDIA_BUCKET,
  getMediaPublicUrl,
  getSupabaseAdminClient,
  safePathSegment,
} from "@/lib/storage/upload-image-from-url";

const ELEVENLABS_BASE = "https://api.elevenlabs.io/v1";
const DEFAULT_MODEL_ID = "eleven_multilingual_v2";

export type ElevenLabsVoiceSummary = {
  voice_id: string;
  name: string;
  category: string;
  labels: Record<string, string>;
  preview_url: string | null;
};

export function isElevenLabsConfigured(): boolean {
  return Boolean(process.env.ELEVENLABS_API_KEY?.trim());
}

function getApiKey(): string {
  const key = process.env.ELEVENLABS_API_KEY?.trim();
  if (!key) {
    throw new Error(
      "ELEVENLABS_API_KEY tanımlı değil. .env.local dosyasına ElevenLabs API anahtarınızı ekleyin."
    );
  }
  return key;
}

export async function listElevenLabsVoices(): Promise<ElevenLabsVoiceSummary[]> {
  const apiKey = getApiKey();
  const res = await fetch(`${ELEVENLABS_BASE}/voices`, {
    headers: {
      "xi-api-key": apiKey,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`ElevenLabs ses listesi alınamadı (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    voices?: Array<{
      voice_id?: string;
      name?: string;
      category?: string;
      labels?: Record<string, string>;
      preview_url?: string | null;
    }>;
  };

  return (data.voices || [])
    .filter((v): v is Required<Pick<typeof v, "voice_id" | "name">> & typeof v =>
      Boolean(v.voice_id && v.name)
    )
    .map((v) => ({
      voice_id: v.voice_id,
      name: v.name,
      category: v.category || "premade",
      labels: v.labels || {},
      preview_url: v.preview_url || null,
    }));
}

export async function synthesizeTurkishVoiceover(params: {
  text: string;
  voiceId?: string;
  slugHint?: string;
}): Promise<{ audioUrl: string; storagePath: string; voiceId: string; modelId: string }> {
  const apiKey = getApiKey();
  const cleanedText = params.text.trim();
  if (!cleanedText) {
    throw new Error("Seslendirme metni boş olamaz.");
  }
  if (cleanedText.length > 2500) {
    throw new Error("Seslendirme metni en fazla 2500 karakter olabilir.");
  }

  let resolvedVoiceId =
    params.voiceId?.trim() || process.env.ELEVENLABS_VOICE_ID?.trim() || "";

  if (!resolvedVoiceId) {
    const voices = await listElevenLabsVoices();
    const first = voices[0];
    if (!first) {
      throw new Error("ElevenLabs hesabında kullanılabilir ses bulunamadı.");
    }
    resolvedVoiceId = first.voice_id;
  }

  const modelId = process.env.ELEVENLABS_MODEL_ID?.trim() || DEFAULT_MODEL_ID;

  const res = await fetch(
    `${ELEVENLABS_BASE}/text-to-speech/${encodeURIComponent(resolvedVoiceId)}?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text: cleanedText,
        model_id: modelId,
        language_code: "tr",
        voice_settings: {
          stability: 0.48,
          similarity_boost: 0.78,
          style: 0.25,
          use_speaker_boost: true,
        },
      }),
      signal: AbortSignal.timeout(45000),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`ElevenLabs ses üretimi başarısız (${res.status}): ${errText.slice(0, 240)}`);
  }

  const audioBuffer = Buffer.from(await res.arrayBuffer());
  const safeSlug = safePathSegment(params.slugHint || "seslendirme") || "seslendirme";
  const storagePath = `social/audio/${safeSlug}-${Date.now().toString(36)}.mp3`;

  const supabaseAdmin = await getSupabaseAdminClient();
  const { error: uploadError } = await supabaseAdmin.storage
    .from(MEDIA_BUCKET)
    .upload(storagePath, audioBuffer, {
      contentType: "audio/mpeg",
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`MP3 Supabase Storage'a yüklenemedi: ${uploadError.message}`);
  }

  return {
    audioUrl: getMediaPublicUrl(storagePath),
    storagePath,
    voiceId: resolvedVoiceId,
    modelId,
  };
}
