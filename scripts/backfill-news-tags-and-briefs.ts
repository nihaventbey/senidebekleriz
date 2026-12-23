/**
 * One-time / idempotent backfill script to generate entity `tags`, `tag_slugs`,
 * and BBC Türkçe / T24-style `key_points` for existing published `cultural_news` rows.
 *
 * Usage (after running supabase/migrations/027_news_tags_and_key_points.sql):
 *   npx tsx --env-file=.env.local scripts/backfill-news-tags-and-briefs.ts
 */
import { supabaseAdmin } from "@/lib/supabase/admin";
import { callGeminiJson, isGeminiConfigured } from "@/lib/ai/gemini-client";
import { normalizeKeyPoints, normalizeTags } from "@/lib/taxonomy/tags";

const SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    tags: {
      type: "array",
      items: { type: "string" },
      description:
        "3-5 adet somut, aranabilir Türkçe konu etiketi (kurum, müze, antik kent, festival, yönetmen/sanatçı, akım, eser; 'haber', 'gündem', 'türkiye' gibi jenerik etiketler hariç)",
    },
    key_points: {
      type: "array",
      items: { type: "string" },
      description:
        "3-4 adet, sabırsız okuyucu için tek cümlelik, birbirini ve spotu tekrar etmeyen, somut bilgi içeren özet maddesi",
    },
  },
  required: ["tags", "key_points"],
};

const SYSTEM_PROMPT = `Sen "Seni de Bekleriz" kültür-sanat yayınının kıdemli editörüsün.
Verilen yayınlanmış Türkçe haber metninden:
1. tags: 3-5 adet somut konu/varlık etiketi üret (müze, antik kent, festival, kurum, yönetmen/sanatçı, edebiyat akımı, eser adı). KRİTİK: Her etiket MUTLAKA haber metninin içinde birebir geçen bir ifade olmalıdır (metin içi otomatik linkleme bu ifadelerle çalışır). Jenerik kelimeleri ("haber", "gündem", "türkiye", "kültür", "sanat", "son dakika", "etkinlik") KESİNLİKLE ekleme.
2. key_points: BBC Türkçe / T24 tarzında sabırsız okuyucu için 3-4 adet tek cümlelik, birbirini ve spotu tekrar etmeyen, somut bilgi (ne, nerede, ne zaman, öne çıkan isim/rakam/sonuç) içeren madde yaz. Her madde nokta ile bitmeli.`;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  if (!isGeminiConfigured()) {
    throw new Error("GEMINI_API_KEY tanımlı değil (.env.local dosyasını kontrol edin).");
  }

  // Probe whether migration 027 columns exist
  const probe = await supabaseAdmin
    .from("cultural_news")
    .select("id, title, summary, content, category, city_slug, tags, tag_slugs, key_points")
    .eq("is_published", true)
    .order("published_at", { ascending: false, nullsFirst: false });

  if (probe.error) {
    if (
      probe.error.code === "42703" &&
      /(tags|tag_slugs|key_points)/.test(probe.error.message || "")
    ) {
      console.log(
        "⚠️  cultural_news tablosunda 'tags', 'tag_slugs' veya 'key_points' sütunları henüz yok.\n" +
          "Lütfen önce Supabase SQL Editor'da 'supabase/migrations/027_news_tags_and_key_points.sql' dosyasını çalıştırın,\n" +
          "ardından bu scripti yeniden çalıştırın:\n" +
          "  npx tsx --env-file=.env.local scripts/backfill-news-tags-and-briefs.ts"
      );
      process.exit(0);
    }
    throw new Error(`cultural_news sorgu hatası: ${probe.error.message}`);
  }

  const rows = probe.data || [];
  const targets = rows.filter((r) => {
    const missingTags = !Array.isArray(r.tags) || r.tags.length === 0;
    const missingBrief = !Array.isArray(r.key_points) || r.key_points.length === 0;
    return missingTags || missingBrief;
  });

  console.log(
    `Toplam yayınlanmış haber: ${rows.length} | Etiket veya özet eksiği olan: ${targets.length}`
  );

  let updated = 0;
  let failed = 0;

  for (let i = 0; i < targets.length; i++) {
    const row = targets[i];
    const hasTags = Array.isArray(row.tags) && row.tags.length > 0;
    const hasBrief = Array.isArray(row.key_points) && row.key_points.length > 0;

    try {
      const userPrompt = [
        `Başlık: ${row.title}`,
        `Kategori: ${row.category}`,
        row.city_slug ? `Şehir: ${row.city_slug}` : null,
        row.summary ? `Spot: ${row.summary}` : null,
        `Metin:\n${String(row.content || "").slice(0, 3500)}`,
      ]
        .filter(Boolean)
        .join("\n");

      const aiRes = await callGeminiJson<{
        tags?: string[];
        key_points?: string[];
      }>({
        systemPrompt: SYSTEM_PROMPT,
        userPrompt,
        temperature: 0.25,
        maxOutputTokens: 1024,
        thinking: "low",
        responseSchema: SCHEMA,
      });

      const normTags = normalizeTags(aiRes.tags);
      const normPoints = normalizeKeyPoints(aiRes.key_points);

      const updateBody: Record<string, unknown> = {};
      if (!hasTags && normTags.tags.length > 0) {
        updateBody.tags = normTags.tags;
        updateBody.tag_slugs = normTags.tagSlugs;
      }
      if (!hasBrief && normPoints.length > 0) {
        updateBody.key_points = normPoints;
      }

      if (Object.keys(updateBody).length > 0) {
        const { error: updErr } = await supabaseAdmin
          .from("cultural_news")
          .update(updateBody)
          .eq("id", row.id);
        if (updErr) throw new Error(updErr.message);
        updated += 1;
        console.log(
          `[${i + 1}/${targets.length}] OK: ${row.title.slice(0, 52)} | tags=${normTags.tags.join(", ")} | pts=${normPoints.length}`
        );
      } else {
        console.log(`[${i + 1}/${targets.length}] SKIP (boş AI çıktısı): ${row.title.slice(0, 52)}`);
      }
    } catch (err) {
      failed += 1;
      console.warn(
        `[${i + 1}/${targets.length}] HATA: ${row.title.slice(0, 48)} -> ${
          err instanceof Error ? err.message : String(err)
        }`
      );
    }

    // Gentle pacing against Gemini rate limits
    if (i < targets.length - 1) {
      await sleep(350);
    }
  }

  console.log(`Tamamlandı. Güncellenen: ${updated}, Hatalı: ${failed}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
