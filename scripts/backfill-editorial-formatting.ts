/**
 * Safe editorial typography redaction backfill for existing published `cultural_news`.
 *
 * Strictly preserves:
 * - all factual details (zero invented dates/quotes/numbers)
 * - all Markdown images (`![...](...)`)
 * - all topic tags & internal `/konu/[slug]` auto-links (zero regression gate)
 *
 * Never touches `editorial_columns` (human literary works).
 *
 * Usage:
 *   npx tsx --env-file=.env.local scripts/backfill-editorial-formatting.ts --dry-run --limit=3
 *   npx tsx --env-file=.env.local scripts/backfill-editorial-formatting.ts
 */
import { supabaseAdmin } from "@/lib/supabase/admin";
import { callGeminiText, isGeminiConfigured } from "@/lib/ai/gemini-client";
import { countWords, polishMarkdown } from "@/lib/ai/editorial";
import { renderMarkdown } from "@/lib/markdown";
import { enhanceEditorialHtml } from "@/lib/markdown-editorial";
import { slugify } from "@/lib/slugify";

const SYSTEM_PROMPT = `Sen "Seni de Bekleriz" kültür-sanat yayınının kıdemli redaktörüsün.
GÖREV: Verilen yayınlanmış Türkçe haber metninin bilgisini HİÇ DEĞİŞTİRMEDEN yalnızca editoryal tipografisini, paragraf ritmini ve okunabilirliğini dergi kalitesine yükseltmektir.

KESİN KURALLAR:
1. OLGU VE BİLGİ KORUMA: Yeni tarih, sayı, yer, kurum, eser veya kişi EKLEME. Mevcut hiçbir bilgiyi, cümleyi veya ![...](...) görsel satırını SİLME.
2. ETİKET KORUMA: Kullanıcı mesajında verilen "KORUNACAK ETİKET İFADELERİ" listesindeki her ifadeyi gövde metninde (başlıklar ve alıntı dışı normal paragraflarda) BİREBİR koru; eş anlamlısıyla değiştirme.
3. PARAGRAF RİTMİ: 450 karakteri aşan uzun paragrafları doğal cümle sonlarından MUTLAKA 2-3 cümlelik ferah paragraflara böl. Kısa ve akıcı geçişlerle insan eliyle yazılmış gazete ritmi sağla.
4. SAYI DÜZENİ: Yazıyla uzatılmış yaş, yıl, tarih ve süre ifadelerini rakama çevir (ör. "doksan altı yaşında" → "96 yaşında", "Bin dokuz yüz elli beş yılında" → "1955 yılında", "yetmiş yıl" → "70 yıl", "bin sekiz yüz yıllık" → "1.800 yıllık").
5. ÖLÇÜLÜ KALIN VURGU (**...**): Gözle tarayan okur için metindeki 3 ila 6 kilit olguyu (önemli tarih, kurum, ödül, kritik rakam veya dönüm noktası) kalın yap. Asla iki ayrı kalın ifadeyi art arda yan yana (**A** **B**) yazma, tüm cümleyi kalın yapma ve başlık taklidi yapma.
6. İTALİK (*...*): Film, kitap, roman, tiyatro oyunu, opera, bale, sergi, albüm, tablo, dergi adları ile sanatsal/yabancı terimleri (*retrospektif*, *prömiyer*, *enstalasyon*, *küratör*) italik yap.
7. TIRNAK VE ALINTI BLOĞU (>):
   - Metinde ZATEN VAR OLAN doğrudan konuşma/demeçleri Türkçe tipografik tırnak (“...”) içine al.
   - Metinde ZATEN VAR OLAN en güçlü tek bir tam cümlelik yetkili/sanatçı demeci varsa, onu ayrı bir blokta > “...” (varsa sonunda konuşan adı) şeklinde öne çıkar.
   - Metinde gerçek bir demeç YOKSA kesinlikle uydurma alıntı veya > bloğu üretme!
8. ALT BAŞLIKLAR: Mevcut "## Alt Başlık" yapısını koru; giriş paragrafının üstüne asla başlık ekleme; şablon başlık ("## Detaylar", "## Sonuç", "## Kaynak ve Detaylar") ekleme.
9. ÇIKTI: Yalnızca biçimlendirilmiş Markdown gövde metnini döndür. "Haber Başlığı:", "Başlık:", açıklama, kod bloğu (\`\`\`) veya ön/son not ASLA yazma.`;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseArgs(argv: string[]) {
  const dryRun = argv.includes("--dry-run");
  const force = argv.includes("--force");
  const limitArg = argv.find((a) => a.startsWith("--limit="));
  const limit = limitArg ? Math.max(1, parseInt(limitArg.slice("--limit=".length), 10) || 0) : null;
  return { dryRun, force, limit };
}

function extractStats(md: string) {
  const txt = md || "";
  const strong = (txt.match(/\*\*[^*\n]{2,120}\*\*/g) || []).length;
  const italic = (txt.match(/(?<!\*)\*(?!\*)([^*\n]{2,120})\*(?!\*)/g) || []).length;
  const quote = (txt.match(/^>\s+/gm) || []).length;
  const smartQuotes = (txt.match(/[“”]/g) || []).length;
  const plainQuotes = (txt.match(/"/g) || []).length;
  const paragraphs = txt
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter((b) => b && !/^(?:#{1,3}\s|>|[-*+]\s|\d+\.\s|!\[)/.test(b));
  const maxParaChars = paragraphs.reduce((max, p) => Math.max(max, p.length), 0);
  return { strong, italic, quote, smartQuotes, plainQuotes, maxParaChars, words: countWords(txt) };
}

function hasSpelledOutTurkishYearOrAge(md: string): boolean {
  return /\b(bin dokuz yüz|iki bin\s+(?:on|yirmi|otuz)|(?:yirmi|otuz|kırk|elli|altmış|yetmiş|seksen|doksan)\s+(?:bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz)\s+yaşında)/i.test(
    md
  );
}

function needsFormatting(md: string): boolean {
  const s = extractStats(md);
  if (s.strong === 0 && s.italic === 0 && s.quote === 0) return true;
  if (s.italic === 0 && s.quote === 0 && s.strong < 2) return true;
  if (s.maxParaChars > 600) return true;
  if (s.plainQuotes > 0) return true;
  if (hasSpelledOutTurkishYearOrAge(md)) return true;
  return false;
}

function extractImageUrls(md: string): string[] {
  return Array.from((md || "").matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)).map((m) => m[1]);
}

function countTopicLinks(md: string, tags: string[], tagSlugs: string[]): number {
  const candidates = tags.map((label, idx) => ({
    label,
    slug: tagSlugs[idx] || slugify(label),
  }));
  if (candidates.length === 0) return 0;
  const enhanced = enhanceEditorialHtml(renderMarkdown(md), {
    topicLinks: candidates,
    maxInlineTopicLinks: 5,
  });
  return (enhanced.html.match(/class="editorial-topic-link"/g) || []).length;
}

function stripFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/i);
  const inner = (match ? match[1] : trimmed).trim();
  return inner
    .replace(/^(?:Haber\s+Başlığı|Başlık|DÜZENLENECEK\s+HABER\s+METNİ)\s*:\s*[^\n]*\n+/i, "")
    .replace(/^\*\*([^*\n]+)\*\*\s+\*\*([^*\n]+)\*\*/g, "**$1** $2")
    .trim();
}

async function callWithRetry(userPrompt: string): Promise<string> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const out = await callGeminiText({
        systemPrompt: SYSTEM_PROMPT,
        userPrompt,
        temperature: 0.2,
        maxOutputTokens: 8192,
        thinking: "low",
        timeoutMs: 35_000,
      });
      if (out && out.trim().length >= 80) {
        return out;
      }
      lastErr = new Error("Boş veya aşırı kısa AI çıktısı");
    } catch (err) {
      lastErr = err;
    }
    if (attempt < 2) await sleep(1200);
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

async function main() {
  if (!isGeminiConfigured()) {
    throw new Error("GEMINI_API_KEY tanımlı değil (.env.local dosyasını kontrol edin).");
  }

  const { dryRun, force, limit } = parseArgs(process.argv.slice(2));

  const { data, error } = await supabaseAdmin
    .from("cultural_news")
    .select("id, slug, title, content, source_name, tags, tag_slugs")
    .eq("is_published", true)
    .order("published_at", { ascending: false, nullsFirst: false });

  if (error) {
    throw new Error(`cultural_news sorgu hatası: ${error.message}`);
  }

  const rows = data || [];
  let targets = force ? rows : rows.filter((r) => needsFormatting(String(r.content || "")));
  if (limit) targets = targets.slice(0, limit);

  console.log(
    `Toplam yayındaki haber: ${rows.length} | Biçimlendirme hedefi: ${targets.length} | Mod: ${
      dryRun ? "DRY-RUN" : "CANLI"
    }`
  );

  let updated = 0;
  let rejected = 0;
  let failed = 0;

  for (let i = 0; i < targets.length; i += 1) {
    const row = targets[i];
    const original = String(row.content || "");
    const tags = Array.isArray(row.tags) ? (row.tags as string[]).filter(Boolean) : [];
    const tagSlugs = Array.isArray(row.tag_slugs)
      ? (row.tag_slugs as string[]).filter(Boolean)
      : [];

    const origStats = extractStats(original);
    const origImages = extractImageUrls(original);
    const origLinks = countTopicLinks(original, tags, tagSlugs);

    try {
      const userPrompt = [
        `Haber Başlığı: ${row.title}`,
        tags.length > 0
          ? `KORUNACAK ETİKET İFADELERİ (metinde birebir geçmeye devam etmeli): ${tags.join(", ")}`
          : null,
        `DÜZENLENECEK HABER METNİ:\n\n${original}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const aiRaw = await callWithRetry(userPrompt);
      const cleaned = polishMarkdown(
        stripFences(aiRaw),
        row.title,
        row.source_name || undefined
      );

      const newStats = extractStats(cleaned);
      const newLinks = countTopicLinks(cleaned, tags, tagSlugs);

      // Programmatic safety gates
      const missingImage = origImages.find((url) => !cleaned.includes(url));
      const wordRatio = origStats.words > 0 ? newStats.words / origStats.words : 1;
      const improved =
        newStats.strong + newStats.italic + newStats.quote >
          origStats.strong + origStats.italic + origStats.quote ||
        (origStats.maxParaChars > 600 && newStats.maxParaChars < origStats.maxParaChars) ||
        (origStats.plainQuotes > 0 && newStats.plainQuotes === 0);

      const rejectReasons: string[] = [];
      if (/^(?:Haber\s+Başlığı|DÜZENLENECEK\s+HABER)/i.test(cleaned)) {
        rejectReasons.push("başlık öneki sızdı");
      }
      if (missingImage) rejectReasons.push(`eksik görsel (${missingImage.slice(0, 40)})`);
      if (wordRatio < 0.78 || wordRatio > 1.22) {
        rejectReasons.push(`kelime oranı ${wordRatio.toFixed(2)} (${origStats.words}→${newStats.words})`);
      }
      if (newLinks < origLinks) {
        rejectReasons.push(`iç link düştü (${origLinks}→${newLinks})`);
      }
      if (!improved) {
        rejectReasons.push("biçimsel iyileşme yok");
      }

      if (rejectReasons.length > 0) {
        rejected += 1;
        console.warn(
          `[${i + 1}/${targets.length}] REJECT: ${row.slug} | ${rejectReasons.join("; ")}`
        );
        continue;
      }

      if (dryRun) {
        updated += 1;
        console.log(
          `[${i + 1}/${targets.length}] DRY-OK: ${row.slug} | B:${origStats.strong}→${newStats.strong} I:${origStats.italic}→${newStats.italic} Q:${origStats.quote}→${newStats.quote} maxP:${origStats.maxParaChars}→${newStats.maxParaChars} links:${origLinks}→${newLinks} words:${origStats.words}→${newStats.words}`
        );
        console.log("--- SAMPLE START ---");
        console.log(cleaned.slice(0, 900));
        console.log("--- SAMPLE END ---\n");
      } else {
        const { error: updErr } = await supabaseAdmin
          .from("cultural_news")
          .update({ content: cleaned })
          .eq("id", row.id);
        if (updErr) throw new Error(updErr.message);
        updated += 1;
        console.log(
          `[${i + 1}/${targets.length}] OK: ${row.slug} | B:${origStats.strong}→${newStats.strong} I:${origStats.italic}→${newStats.italic} Q:${origStats.quote}→${newStats.quote} maxP:${origStats.maxParaChars}→${newStats.maxParaChars} links:${origLinks}→${newLinks}`
        );
      }
    } catch (err) {
      failed += 1;
      console.warn(
        `[${i + 1}/${targets.length}] HATA: ${row.slug} -> ${
          err instanceof Error ? err.message : String(err)
        }`
      );
    }

    if (i < targets.length - 1) {
      await sleep(350);
    }
  }

  console.log(
    `Tamamlandı (${dryRun ? "DRY-RUN" : "CANLI"}). Başarılı: ${updated}, Reddedilen: ${rejected}, Hatalı: ${failed}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
