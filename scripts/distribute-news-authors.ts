/**
 * Evenly distributes `cultural_news` records across active authors in `authors`.
 * By default only updates rows where `author_id IS NULL`. Pass `--all` to rebalance every row.
 *
 * Usage:
 *   npx tsx --env-file=.env.local scripts/distribute-news-authors.ts
 *   npx tsx --env-file=.env.local scripts/distribute-news-authors.ts --all
 */
import { supabaseAdmin } from "@/lib/supabase/admin";

async function main() {
  const rebalanceAll = process.argv.includes("--all");

  let authorsRes = await supabaseAdmin
    .from("authors")
    .select("id, name, slug, is_active, show_in_directory")
    .eq("is_active", true)
    .eq("show_in_directory", true)
    .order("created_at", { ascending: true });

  if (
    authorsRes.error &&
    authorsRes.error.code === "42703" &&
    (authorsRes.error.message || "").includes("show_in_directory")
  ) {
    authorsRes = (await supabaseAdmin
      .from("authors")
      .select("id, name, slug, is_active")
      .eq("is_active", true)
      .order("created_at", { ascending: true })) as typeof authorsRes;
  }

  const { data: authors, error: authorsErr } = authorsRes;

  if (authorsErr) throw new Error(`authors sorgu hatası: ${authorsErr.message}`);
  if (!authors || authors.length === 0) {
    throw new Error("Aktif yazar bulunamadı.");
  }

  const { data: newsRows, error: newsErr } = await supabaseAdmin
    .from("cultural_news")
    .select("id, slug, author_id, is_published, published_at, created_at")
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (newsErr) throw new Error(`cultural_news sorgu hatası: ${newsErr.message}`);
  const rows = newsRows || [];

  const targetRows = rebalanceAll
    ? rows
    : rows.filter((r) => !r.author_id);

  console.log(
    `Aktif yazarlar: ${authors.map((a) => a.name).join(", ")} (${authors.length})`
  );
  console.log(
    `Toplam haber: ${rows.length} | Güncellenecek haber (${rebalanceAll ? "tümü" : "author_id IS NULL"}): ${targetRows.length}`
  );

  // Assign round-robin starting from least-loaded author so totals stay balanced
  const assignedCounts = new Map<string, number>();
  for (const a of authors) assignedCounts.set(a.id, 0);
  if (!rebalanceAll) {
    for (const r of rows) {
      if (r.author_id && assignedCounts.has(r.author_id)) {
        assignedCounts.set(r.author_id, (assignedCounts.get(r.author_id) || 0) + 1);
      }
    }
  }

  const updates: Array<{ id: string; authorId: string }> = [];
  let cursor = 0;

  for (const row of targetRows) {
    // Pick the author with the lowest current count (tie-breaking by round-robin cursor)
    let bestAuthor = authors[cursor % authors.length];
    let bestCount = assignedCounts.get(bestAuthor.id) || 0;
    for (let offset = 1; offset < authors.length; offset++) {
      const cand = authors[(cursor + offset) % authors.length];
      const candCount = assignedCounts.get(cand.id) || 0;
      if (candCount < bestCount) {
        bestAuthor = cand;
        bestCount = candCount;
      }
    }
    cursor += 1;

    updates.push({ id: row.id, authorId: bestAuthor.id });
    assignedCounts.set(bestAuthor.id, bestCount + 1);
  }

  let updated = 0;
  for (let i = 0; i < updates.length; i += 20) {
    const chunk = updates.slice(i, i + 20);
    await Promise.all(
      chunk.map(async (u) => {
        const { error } = await supabaseAdmin
          .from("cultural_news")
          .update({ author_id: u.authorId })
          .eq("id", u.id);
        if (error) {
          throw new Error(`Güncelleme hatası (${u.id}): ${error.message}`);
        }
        updated += 1;
      })
    );
  }

  // Re-read final distribution for verification
  const { data: verifyRows, error: verifyErr } = await supabaseAdmin
    .from("cultural_news")
    .select("author_id, is_published");
  if (verifyErr) throw new Error(`Doğrulama hatası: ${verifyErr.message}`);

  const totalByAuthor = new Map<string, number>();
  const pubByAuthor = new Map<string, number>();
  let unassigned = 0;
  for (const r of verifyRows || []) {
    if (!r.author_id) {
      unassigned += 1;
      continue;
    }
    totalByAuthor.set(r.author_id, (totalByAuthor.get(r.author_id) || 0) + 1);
    if (r.is_published) {
      pubByAuthor.set(r.author_id, (pubByAuthor.get(r.author_id) || 0) + 1);
    }
  }

  console.log(`Güncellenen satır: ${updated}`);
  console.log("Son dağılım:");
  for (const a of authors) {
    console.log(
      `  ${a.name} (${a.slug}): toplam=${totalByAuthor.get(a.id) || 0}, yayında=${pubByAuthor.get(a.id) || 0}`
    );
  }
  if (unassigned > 0) {
    console.log(`  Atanmamış: ${unassigned}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
