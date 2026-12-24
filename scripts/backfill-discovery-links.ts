/**
 * Retroactively links existing cultural_news, cultural_events, and articles rows
 * back to `discovered_content`, marking matched rows as `status = 'imported'`
 * with `target_table` and `target_id` so they turn green and become delete-locked.
 *
 * Usage:
 *   npx tsx --env-file=.env.local scripts/backfill-discovery-links.ts --dry-run
 *   npx tsx --env-file=.env.local scripts/backfill-discovery-links.ts
 */
import { supabaseAdmin } from "@/lib/supabase/admin";
import { headlineSimilarity, tokenizeHeadline } from "@/lib/discovery/clustering";
import { normalizeComparableUrl } from "@/lib/discovery/duplicate-guard";

type TargetRow = {
  table: "cultural_news" | "cultural_events" | "articles";
  id: string;
  title: string;
  sourceUrl: string | null;
  normUrl: string;
  createdAtMs: number;
};

function countSharedTokens(a: string, b: string): number {
  const setA = tokenizeHeadline(a);
  const setB = tokenizeHeadline(b);
  let shared = 0;
  for (const t of setA) {
    if (setB.has(t)) shared += 1;
  }
  return shared;
}

async function fetchAllDiscoveryRows() {
  const all: any[] = [];
  const pageSize = 1000;
  let from = 0;
  while (true) {
    const { data, error } = await supabaseAdmin
      .from("discovered_content")
      .select("id, title, source_url, status, target_table, target_id, content_type, discovered_at")
      .range(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;
    all.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return all;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");

  const [discoveryRows, newsRes, eventsRes, articlesRes] = await Promise.all([
    fetchAllDiscoveryRows(),
    supabaseAdmin
      .from("cultural_news")
      .select("id, title, source_url, created_at"),
    supabaseAdmin
      .from("cultural_events")
      .select("id, title, source_url, created_at"),
    supabaseAdmin
      .from("articles")
      .select("id, title, created_at"),
  ]);

  const targets: TargetRow[] = [];
  const urlIndex = new Map<string, TargetRow>();

  for (const r of newsRes.data || []) {
    const norm = normalizeComparableUrl(r.source_url);
    const row: TargetRow = {
      table: "cultural_news",
      id: String(r.id),
      title: String(r.title || ""),
      sourceUrl: r.source_url ?? null,
      normUrl: norm,
      createdAtMs: Date.parse(r.created_at || "") || 0,
    };
    targets.push(row);
    if (norm) urlIndex.set(norm, row);
  }
  for (const r of eventsRes.data || []) {
    const norm = normalizeComparableUrl(r.source_url);
    const row: TargetRow = {
      table: "cultural_events",
      id: String(r.id),
      title: String(r.title || ""),
      sourceUrl: r.source_url ?? null,
      normUrl: norm,
      createdAtMs: Date.parse(r.created_at || "") || 0,
    };
    targets.push(row);
    if (norm) urlIndex.set(norm, row);
  }
  for (const r of articlesRes.data || []) {
    targets.push({
      table: "articles",
      id: String(r.id),
      title: String(r.title || ""),
      sourceUrl: null,
      normUrl: "",
      createdAtMs: Date.parse(r.created_at || "") || 0,
    });
  }

  const alreadyLinked = discoveryRows.filter(
    (d) => d.status === "imported" && d.target_id
  ).length;
  const candidates = discoveryRows.filter(
    (d) => !(d.status === "imported" && d.target_id)
  );

  let matchedExact = 0;
  let matchedTitle = 0;
  let updated = 0;
  const preview: string[] = [];

  for (const disc of candidates) {
    const normDiscUrl = normalizeComparableUrl(disc.source_url);
    let match: TargetRow | null = null;
    let reason: "exact_url" | "title" = "exact_url";
    let bestScore = 0;

    if (normDiscUrl && urlIndex.has(normDiscUrl)) {
      match = urlIndex.get(normDiscUrl)!;
      reason = "exact_url";
      bestScore = 1;
    } else if (
      disc.status === "pending_review" &&
      disc.title &&
      disc.title.length >= 16
    ) {
      const discEdition = String(disc.title).match(/\b(\d{1,3})\./)?.[1] || null;
      const discMs = Date.parse(disc.discovered_at || "") || 0;
      for (const target of targets) {
        if (!target.title || target.title.length < 12) continue;
        // Skip mismatched edition numbers (e.g. "43. İstanbul Kitap Fuarı" vs "41.")
        const targetEdition = target.title.match(/\b(\d{1,3})\./)?.[1] || null;
        if (discEdition && targetEdition && discEdition !== targetEdition) {
          continue;
        }
        // Strict window for title matching to avoid unrelated recurring events
        if (discMs > 0 && target.createdAtMs > 0) {
          const diffDays = Math.abs(discMs - target.createdAtMs) / 86_400_000;
          if (diffDays > 21) continue;
        }
        const shared = countSharedTokens(disc.title, target.title);
        if (shared < 4) continue;
        const sim = headlineSimilarity(disc.title, target.title);
        if (sim >= 0.9 && sim > bestScore) {
          bestScore = sim;
          match = target;
          reason = "title";
        }
      }
    }

    if (!match) continue;

    if (reason === "exact_url") matchedExact += 1;
    else matchedTitle += 1;

    if (preview.length < 20) {
      preview.push(
        `[${reason} ${Math.round(bestScore * 100)}%] ${disc.status} → ${match.table} | "${String(disc.title).slice(0, 52)}" <=> "${match.title.slice(0, 52)}"`
      );
    }

    if (!dryRun) {
      const { error } = await supabaseAdmin
        .from("discovered_content")
        .update({
          status: "imported",
          target_table: match.table,
          target_id: match.id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", disc.id);
      if (error) {
        console.warn(`Update failed for ${disc.id}:`, error.message);
      } else {
        updated += 1;
      }
    }
  }

  console.log({
    mode: dryRun ? "DRY-RUN" : "LIVE",
    totalDiscovery: discoveryRows.length,
    alreadyLinked,
    candidatesChecked: candidates.length,
    matchedExact,
    matchedTitle,
    totalMatched: matchedExact + matchedTitle,
    updated,
  });
  if (preview.length > 0) {
    console.log("\nSAMPLE MATCHES:\n" + preview.join("\n"));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
