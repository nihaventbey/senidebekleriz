/**
 * One-time / idempotent Gemini backfill for `reaction_keys` across:
 *   - cultural_news
 *   - editorial_columns
 *   - articles
 *
 * Usage:
 *   npx tsx --env-file=.env.local scripts/backfill-reaction-keys.ts --dry-run
 *   npx tsx --env-file=.env.local scripts/backfill-reaction-keys.ts
 *   npx tsx --env-file=.env.local scripts/backfill-reaction-keys.ts --force
 */

import { supabaseAdmin } from "@/lib/supabase/admin";
import { callGeminiJson, isGeminiConfigured } from "@/lib/ai/gemini-client";
import {
  MAX_CONTENT_REACTIONS,
  REACTION_KEYS,
  REACTION_POOL_PROMPT_LIST,
  inferDefaultReactionKeys,
  normalizeReactionKeys,
  type ReactionContentType,
  type ReactionKey,
} from "@/lib/reading/reactions-config";

type BackfillItem = {
  table: "cultural_news" | "editorial_columns" | "articles";
  contentType: ReactionContentType;
  id: string;
  title: string;
  summary: string;
  category: string | null;
  existingKeys: string[];
};

const BATCH_SIZE = 15;
const isDryRun = process.argv.includes("--dry-run");
const isForce = process.argv.includes("--force");

const BATCH_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          reaction_keys: {
            type: "array",
            items: {
              type: "string",
              enum: [...REACTION_KEYS],
            },
          },
        },
        required: ["id", "reaction_keys"],
      },
    },
  },
  required: ["items"],
};

const SYSTEM_PROMPT = `Sen Türkiye'nin kültür, sanat, tarih ve edebiyat yayını "Seni de Bekleriz"in kıdemli editörüsün.
Görevin: Verilen her içerik için aşağıdaki 14'lü tepki havuzundan o içeriğin konusuna ve duygusal tonuna EN UYGUN tam 4 adet benzersiz anahtar seçmektir.

TEPKİ HAVUZU (14):
${REACTION_POOL_PROMPT_LIST}

KESİN TON KURALLARI:
1. Vefat, anma, cenaze, hayatını kaybetme içerikleri (kategorisi ne olursa olsun): ASLA "exciting" veya "worth_seeing" seçme. "respect", "nostalgic", "inspiring", "moving" öncelikli olsun.
2. Kitap, roman, şiir, edebiyat ödülü veya yayıncılık içerikleri: "worth_seeing" (Gidilesi / İzlenesi) yerine "worth_reading" (Okunası) seç.
3. Sahtecilik, skandal, tahribat, yıkım, kapanma, sansür, kaçakçılık veya tartışma içerikleri: "concerning", "surprising", "important", "informative" öncelikli olsun.
4. Ödül, UNESCO, yurda iade, rekor başarı içerikleri: "proud", "inspiring", "informative", "loved" uygun.
5. Arkeolojik keşif, yeni buluntu, kazı haberleri: "surprising", "proud", "informative", "inspiring" uygun.
6. Sergi, tiyatro, konser, festival, vizyon filmi gibi izlenebilir/gidilebilir içerikler: "worth_seeing", "exciting", "inspiring", "loved" uygun.
7. Köşe yazıları (column): edebi/düşünsel tona göre "thoughtful", "worth_reading", "moving", "nostalgic", "inspiring", "loved" ağırlıklı olsun.
8. Gezi ve kültür rehberleri (article): "worth_seeing", "informative", "inspiring", "proud", "loved" ağırlıklı olsun.

Her item için yalnızca JSON şemasına uygun tam 4 benzersiz anahtar döndür.`;

async function loadAllItems(): Promise<BackfillItem[]> {
  const [newsRes, colRes, artRes] = await Promise.all([
    supabaseAdmin
      .from("cultural_news")
      .select("id, title, summary, category, reaction_keys")
      .order("created_at", { ascending: false }),
    supabaseAdmin
      .from("editorial_columns")
      .select("id, title, subtitle, summary, category, reaction_keys")
      .order("created_at", { ascending: false }),
    supabaseAdmin
      .from("articles")
      .select("id, title, excerpt, reaction_keys")
      .order("created_at", { ascending: false }),
  ]);

  if (newsRes.error) throw new Error(`cultural_news load failed: ${newsRes.error.message}`);
  if (colRes.error) throw new Error(`editorial_columns load failed: ${colRes.error.message}`);
  if (artRes.error) throw new Error(`articles load failed: ${artRes.error.message}`);

  const all: BackfillItem[] = [];

  for (const row of newsRes.data || []) {
    all.push({
      table: "cultural_news",
      contentType: "news",
      id: row.id,
      title: row.title || "",
      summary: (row.summary || "").slice(0, 260),
      category: row.category || null,
      existingKeys: Array.isArray(row.reaction_keys) ? row.reaction_keys : [],
    });
  }

  for (const row of colRes.data || []) {
    all.push({
      table: "editorial_columns",
      contentType: "column",
      id: row.id,
      title: row.title || "",
      summary: (row.summary || row.subtitle || "").slice(0, 260),
      category: row.category || null,
      existingKeys: Array.isArray(row.reaction_keys) ? row.reaction_keys : [],
    });
  }

  for (const row of artRes.data || []) {
    all.push({
      table: "articles",
      contentType: "article",
      id: row.id,
      title: row.title || "",
      summary: (row.excerpt || "").slice(0, 260),
      category: null,
      existingKeys: Array.isArray(row.reaction_keys) ? row.reaction_keys : [],
    });
  }

  return isForce
    ? all
    : all.filter((item) => normalizeReactionKeys(item.existingKeys).length === 0);
}

function padWithFallback(keys: ReactionKey[], item: BackfillItem): ReactionKey[] {
  const result = [...keys];
  if (result.length >= MAX_CONTENT_REACTIONS) {
    return result.slice(0, MAX_CONTENT_REACTIONS);
  }
  const fallback = inferDefaultReactionKeys({
    contentType: item.contentType,
    category: item.category,
    title: item.title,
    summary: item.summary,
  });
  for (const candidate of fallback) {
    if (!result.includes(candidate)) {
      result.push(candidate);
    }
    if (result.length >= MAX_CONTENT_REACTIONS) break;
  }
  return result;
}

async function classifyBatch(
  batch: BackfillItem[]
): Promise<{ map: Map<string, ReactionKey[]>; usedAi: boolean }> {
  const userPrompt = JSON.stringify(
    batch.map((item) => ({
      id: item.id,
      content_type: item.contentType,
      category: item.category,
      title: item.title,
      summary: item.summary,
    })),
    null,
    2
  );

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await callGeminiJson<{
        items?: Array<{ id?: string; reaction_keys?: string[] }>;
      }>({
        systemPrompt: SYSTEM_PROMPT,
        userPrompt: `Aşağıdaki ${batch.length} içerik için ton ve kategoriye en uygun tam 4'er tepki anahtarı seç:\n\n${userPrompt}`,
        temperature: 0.2,
        maxOutputTokens: 4096,
        thinking: "low",
        timeoutMs: 35_000,
        responseSchema: BATCH_RESPONSE_SCHEMA,
      });

      const map = new Map<string, ReactionKey[]>();
      for (const entry of response.items || []) {
        if (!entry?.id) continue;
        const normalized = normalizeReactionKeys(
          entry.reaction_keys,
          MAX_CONTENT_REACTIONS
        );
        if (normalized.length > 0) {
          map.set(entry.id, normalized);
        }
      }
      return { map, usedAi: true };
    } catch (err) {
      console.warn(
        `[batch attempt ${attempt}] Gemini error:`,
        err instanceof Error ? err.message : err
      );
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
  }

  return { map: new Map(), usedAi: false };
}

async function main() {
  if (!isGeminiConfigured()) {
    throw new Error("GEMINI_API_KEY tanımlı değil; Gemini backfill çalıştırılamıyor.");
  }

  const items = await loadAllItems();
  console.log(
    `Found ${items.length} items to backfill (dryRun=${isDryRun}, force=${isForce}).`
  );

  if (items.length === 0) {
    console.log("Nothing to update.");
    return;
  }

  const counts = {
    cultural_news: 0,
    editorial_columns: 0,
    articles: 0,
    aiAssigned: 0,
    fallbackAssigned: 0,
    errors: 0,
  };
  const samples: Array<{ table: string; title: string; keys: ReactionKey[]; source: string }> = [];

  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const batch = items.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(items.length / BATCH_SIZE);
    console.log(`Processing batch ${batchNum}/${totalBatches} (${batch.length} items)...`);

    const { map, usedAi } = await classifyBatch(batch);

    for (const item of batch) {
      const aiKeys = map.get(item.id) || [];
      const finalKeys = padWithFallback(aiKeys, item);
      const source =
        usedAi && aiKeys.length >= MAX_CONTENT_REACTIONS
          ? "ai"
          : aiKeys.length > 0
          ? "ai+fallback"
          : "fallback";

      if (aiKeys.length > 0) counts.aiAssigned += 1;
      else counts.fallbackAssigned += 1;

      if (samples.length < 12) {
        samples.push({
          table: item.table,
          title: item.title,
          keys: finalKeys,
          source,
        });
      }

      if (isDryRun) {
        counts[item.table] += 1;
        continue;
      }

      const { error } = await supabaseAdmin
        .from(item.table)
        .update({ reaction_keys: finalKeys })
        .eq("id", item.id);

      if (error) {
        counts.errors += 1;
        console.error(`Failed update ${item.table}/${item.id}: ${error.message}`);
      } else {
        counts[item.table] += 1;
      }
    }
  }

  console.log("\n=== BACKFILL SUMMARY ===");
  console.log(JSON.stringify(counts, null, 2));
  console.log("\n=== SAMPLE ASSIGNMENTS ===");
  for (const s of samples) {
    console.log(`[${s.table} | ${s.source}] ${s.title} -> ${s.keys.join(", ")}`);
  }
}

main().catch((err) => {
  console.error("Backfill failed:", err);
  process.exit(1);
});
