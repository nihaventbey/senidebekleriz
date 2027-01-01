import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { supabaseAdmin } from "../lib/supabase/admin";
import { normalizeReactionKeys } from "../lib/reading/reactions-config";

type GuideInput = {
  slug: string;
  city_slug: string | null;
  title: string;
  excerpt: string;
  content: string;
  meta_title?: string;
  meta_description?: string;
  reaction_keys?: string[];
  is_secondary?: boolean;
};

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{23F0}-\u{23FA}]/u;
const HOURLY_SLOP_RE = /\*\*0?\d:00\s*[-–]/g;
const CLICHE_PHRASES = [
  "tarih ve doğanın buluştuğu",
  "tarih ve doğanın kucaklaştığı",
  "eşsiz bir deneyim",
  "unutulmaz bir deneyim",
  "büyüleyici atmosferi",
  "zamanda yolculuğa çıkın",
];

function countWords(md: string): number {
  const plain = md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#*_>`~|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return 0;
  return plain.split(" ").filter(Boolean).length;
}

function truncateClean(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  return (lastSpace > 40 ? sliced.slice(0, lastSpace) : sliced).trim() + "…";
}

async function main() {
  const fileArg = process.argv[2];
  if (!fileArg) {
    console.error("Usage: npx tsx --env-file=.env.local scripts/upsert-city-guide.ts <jsonPath>");
    process.exit(1);
  }

  const raw = readFileSync(resolve(fileArg), "utf8");
  const input = JSON.parse(raw) as GuideInput;

  const errors: string[] = [];
  if (!input.slug || !/^[a-z0-9-]+$/.test(input.slug)) {
    errors.push(`Invalid slug: "${input.slug}"`);
  }
  if (!input.title || input.title.trim().length < 15) {
    errors.push("Title is too short (min 15 chars).");
  }
  if (!input.excerpt || input.excerpt.trim().length < 80) {
    errors.push("Excerpt is too short (min 80 chars).");
  }

  const content = (input.content || "").trim();
  if (/^#\s+/m.test(content)) {
    errors.push("Content must NOT contain `# ` H1 headings (ArticleHero renders H1). Use `##` and `###`.");
  }
  const wordCount = countWords(content);
  const minWords = input.is_secondary ? 800 : 1000;
  if (wordCount < minWords) {
    errors.push(`Content too short: ${wordCount} words (min ${minWords}).`);
  }

  if (EMOJI_RE.test(input.title) || EMOJI_RE.test(input.excerpt) || EMOJI_RE.test(content)) {
    errors.push("Emojis are forbidden in editorial city guides.");
  }

  const hourlyHits = content.match(HOURLY_SLOP_RE);
  if (hourlyHits && hourlyHits.length >= 3) {
    errors.push("Avoid cookie-cutter hourly schedule bullets (`**09:00 - ...`). Write flowing human editorial prose.");
  }

  const lowerContent = `${input.title} ${input.excerpt} ${content}`.toLocaleLowerCase("tr-TR");
  const foundCliches = CLICHE_PHRASES.filter((p) => lowerContent.includes(p));
  if (foundCliches.length >= 2) {
    errors.push(`Remove generic AI clichés: ${foundCliches.join(", ")}`);
  }

  if (errors.length > 0) {
    console.error(JSON.stringify({ ok: false, slug: input.slug, wordCount, errors }, null, 2));
    process.exit(1);
  }

  // Check if article already exists by slug
  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from("articles")
    .select("id, slug, cover_image, published_at, city_slug")
    .eq("slug", input.slug)
    .maybeSingle();

  if (fetchErr) {
    console.error(JSON.stringify({ ok: false, error: fetchErr.message }));
    process.exit(1);
  }

  // Resolve cover image (preserve existing, or load verified cover from cities table)
  let coverImage = existing?.cover_image || null;
  if (!coverImage && input.city_slug) {
    const { data: city } = await supabaseAdmin
      .from("cities")
      .select("cover_image")
      .eq("slug", input.city_slug)
      .maybeSingle();
    coverImage = city?.cover_image || null;
  }

  const nowIso = new Date().toISOString();
  const metaTitle = truncateClean(input.meta_title || input.title, 65);
  const metaDescription = truncateClean(input.meta_description || input.excerpt, 158);
  const reactionKeys = normalizeReactionKeys(input.reaction_keys);

  if (existing) {
    const payload: Record<string, unknown> = {
      title: input.title.trim(),
      excerpt: truncateClean(input.excerpt, 240),
      content,
      meta_title: metaTitle,
      meta_description: metaDescription,
      cover_image: coverImage,
      city_slug: input.city_slug ?? existing.city_slug,
      is_published: true,
      published_at: existing.published_at || nowIso,
      updated_at: nowIso,
      ...(reactionKeys.length > 0 ? { reaction_keys: reactionKeys } : {}),
    };

    let { error: upErr } = await supabaseAdmin
      .from("articles")
      .update(payload)
      .eq("id", existing.id);

    if (upErr && upErr.code === "42703" && (upErr.message || "").includes("reaction_keys")) {
      delete payload.reaction_keys;
      const retry = await supabaseAdmin.from("articles").update(payload).eq("id", existing.id);
      upErr = retry.error;
    }

    if (upErr) {
      console.error(JSON.stringify({ ok: false, slug: input.slug, error: upErr.message }));
      process.exit(1);
    }

    console.log(
      JSON.stringify({
        ok: true,
        mode: "updated",
        slug: input.slug,
        wordCount,
        hasCover: Boolean(coverImage),
      })
    );
    return;
  }

  const insertPayload: Record<string, unknown> = {
    slug: input.slug,
    city_slug: input.city_slug,
    title: input.title.trim(),
    excerpt: truncateClean(input.excerpt, 240),
    content,
    meta_title: metaTitle,
    meta_description: metaDescription,
    cover_image: coverImage,
    is_published: true,
    published_at: nowIso,
    updated_at: nowIso,
    ...(reactionKeys.length > 0 ? { reaction_keys: reactionKeys } : {}),
  };

  let { error: insErr } = await supabaseAdmin.from("articles").insert(insertPayload);

  if (insErr && insErr.code === "42703" && (insErr.message || "").includes("reaction_keys")) {
    delete insertPayload.reaction_keys;
    const retry = await supabaseAdmin.from("articles").insert(insertPayload);
    insErr = retry.error;
  }

  if (insErr) {
    console.error(JSON.stringify({ ok: false, slug: input.slug, error: insErr.message }));
    process.exit(1);
  }

  console.log(
    JSON.stringify({
      ok: true,
      mode: "inserted",
      slug: input.slug,
      wordCount,
      hasCover: Boolean(coverImage),
    })
  );
}

main().catch((err) => {
  console.error(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }));
  process.exit(1);
});
