import { supabaseAdmin } from "@/lib/supabase/admin";
import { headlineSimilarity } from "@/lib/discovery/clustering";
import { normalizeComparableUrl } from "@/lib/discovery/duplicate-guard";

/** Batch-check which URLs already exist in discovered_content, cultural_events, or cultural_news. */
export async function getExistingSourceUrlsBatch(
  urls: string[]
): Promise<Set<string>> {
  const unique = Array.from(new Set(urls.filter(Boolean)));
  if (unique.length === 0) return new Set();

  const [discRes, eventRes, newsRes] = await Promise.all([
    supabaseAdmin
      .from("discovered_content")
      .select("source_url")
      .in("source_url", unique),
    supabaseAdmin
      .from("cultural_events")
      .select("source_url")
      .in("source_url", unique),
    supabaseAdmin
      .from("cultural_news")
      .select("source_url")
      .in("source_url", unique),
  ]);

  const existing = new Set<string>();
  const normalizedExisting = new Set<string>();

  for (const row of [
    ...(discRes.data || []),
    ...(eventRes.data || []),
    ...(newsRes.data || []),
  ]) {
    if (row.source_url) {
      existing.add(row.source_url);
      const norm = normalizeComparableUrl(row.source_url);
      if (norm) normalizedExisting.add(norm);
    }
  }

  // Also include caller URLs whose normalized form matches an existing URL
  for (const u of unique) {
    if (!existing.has(u)) {
      const norm = normalizeComparableUrl(u);
      if (norm && normalizedExisting.has(norm)) {
        existing.add(u);
      }
    }
  }

  return existing;
}

export async function discoverySourceUrlExists(sourceUrl: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("discovered_content")
    .select("id")
    .eq("source_url", sourceUrl)
    .maybeSingle();

  if (error) {
    console.error("discoverySourceUrlExists error:", error.message);
    return true;
  }

  return Boolean(data);
}

export async function rejectedDiscoveryUrlExists(
  sourceUrl: string
): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("discovered_content")
    .select("id")
    .eq("source_url", sourceUrl)
    .eq("status", "rejected")
    .maybeSingle();

  if (error) return false;
  return Boolean(data);
}

/**
 * Checks if a news agency / syndicate duplicate with a very similar title already exists
 * in pending_review or imported state, to prevent wire stories (AA, DHA, İHA) from cluttering the queue.
 */
export async function isTitleAlreadyDiscovered(title: string): Promise<boolean> {
  if (!title || title.length < 15) return false;
  // Normalize Turkish characters and punctuation
  const clean = title
    .toLocaleLowerCase("tr")
    .replace(/['"“”‘’!?:;,.()-]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  // Search exact or prefix similarity across discovered_content, cultural_news, and cultural_events
  const prefix = clean.slice(0, 40);
  const [discRes, newsRes, eventRes] = await Promise.all([
    supabaseAdmin
      .from("discovered_content")
      .select("title")
      .ilike("title", `%${prefix.slice(0, 25)}%`)
      .limit(5),
    supabaseAdmin
      .from("cultural_news")
      .select("title")
      .order("created_at", { ascending: false })
      .limit(120),
    supabaseAdmin
      .from("cultural_events")
      .select("title")
      .order("created_at", { ascending: false })
      .limit(120),
  ]);

  for (const row of discRes.data || []) {
    const existingClean = row.title
      .toLocaleLowerCase("tr")
      .replace(/['"“”‘’!?:;,.()-]/g, "")
      .replace(/\s+/g, " ")
      .trim();

    if (
      existingClean === clean ||
      existingClean.startsWith(clean.slice(0, 35)) ||
      clean.startsWith(existingClean.slice(0, 35)) ||
      headlineSimilarity(title, row.title) >= 0.68
    ) {
      return true;
    }
  }

  for (const row of [...(newsRes.data || []), ...(eventRes.data || [])]) {
    if (row.title && headlineSimilarity(title, row.title) >= 0.64) {
      return true;
    }
  }

  return false;
}
