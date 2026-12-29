/**
 * Idempotently syncs the 23 verified Turkish culture discovery sources
 * (19 direct RSS + 4 Google News RSS) into `discovery_sources`, deactivates
 * dead feeds, normalizes the Gazete Oksijen Sanat query, and backfills
 * `default_category = 'edebiyat'` on literature Google News sources.
 *
 * Run manually:
 *   npx tsx --import ./scripts/load-env.ts scripts/sync-verified-sources.ts
 */
import { config } from "dotenv";
import { resolve } from "node:path";

type VerifiedSourceSeed = {
  name: string;
  source_type: "rss" | "google_news_rss";
  query_or_url: string;
  is_active: true;
  default_category: string;
};

const VERIFIED_SOURCES: VerifiedSourceSeed[] = [
  // Direct RSS feeds (19)
  {
    name: "Arkeofili",
    source_type: "rss",
    query_or_url: "https://arkeofili.com/feed/",
    is_active: true,
    default_category: "arkeoloji",
  },
  {
    name: "ArtDog Istanbul",
    source_type: "rss",
    query_or_url: "https://artdogistanbul.com/feed/",
    is_active: true,
    default_category: "muze_sergi",
  },
  {
    name: "Argonotlar",
    source_type: "rss",
    query_or_url: "https://argonotlar.com/feed/",
    is_active: true,
    default_category: "muze_sergi",
  },
  {
    name: "Unlimited Rag",
    source_type: "rss",
    query_or_url: "https://www.unlimitedrag.com/blog-feed.xml",
    is_active: true,
    default_category: "muze_sergi",
  },
  {
    name: "Sanatatak",
    source_type: "rss",
    query_or_url: "https://sanatatak.com/feed/",
    is_active: true,
    default_category: "muze_sergi",
  },
  {
    name: "Arkitera",
    source_type: "rss",
    query_or_url: "https://www.arkitera.com/feed/",
    is_active: true,
    default_category: "restorasyon",
  },
  {
    name: "Manifold",
    source_type: "rss",
    query_or_url: "https://manifold.press/rss",
    is_active: true,
    default_category: "kultur_sanat",
  },
  {
    name: "Fil'm Hafızası",
    source_type: "rss",
    query_or_url: "https://filmhafizasi.com/feed/",
    is_active: true,
    default_category: "sinema",
  },
  {
    name: "Beyazperde Haberler",
    source_type: "rss",
    query_or_url: "https://www.beyazperde.com/rss/haberler.xml",
    is_active: true,
    default_category: "sinema",
  },
  {
    name: "Mimesis Dergi",
    source_type: "rss",
    query_or_url: "https://mimesis-dergi.org/feed/",
    is_active: true,
    default_category: "tiyatro",
  },
  {
    name: "Tiyatro Dergisi",
    source_type: "rss",
    query_or_url: "https://tiyatrodergisi.com.tr/feed/",
    is_active: true,
    default_category: "tiyatro",
  },
  {
    name: "Sanattan Yansımalar",
    source_type: "rss",
    query_or_url: "https://www.sanattanyansimalar.com/rss.xml",
    is_active: true,
    default_category: "muzik",
  },
  {
    name: "Cazkolik",
    source_type: "rss",
    query_or_url: "https://cazkolik.com/rss",
    is_active: true,
    default_category: "muzik",
  },
  {
    name: "Litera Edebiyat",
    source_type: "rss",
    query_or_url: "https://www.literaedebiyat.com/blog-feed.xml",
    is_active: true,
    default_category: "edebiyat",
  },
  {
    name: "Sanat Kritik",
    source_type: "rss",
    query_or_url: "https://sanatkritik.com/feed/",
    is_active: true,
    default_category: "edebiyat",
  },
  {
    name: "Anadolu Ajansı — Kültür",
    source_type: "rss",
    query_or_url: "https://www.aa.com.tr/tr/rss/default?cat=kultur",
    is_active: true,
    default_category: "kultur_sanat",
  },
  {
    name: "BirGün Kültür Sanat",
    source_type: "rss",
    query_or_url: "https://www.birgun.net/rss/kategori/kultur-sanat-11",
    is_active: true,
    default_category: "kultur_sanat",
  },
  {
    name: "Kitaptan Sanattan",
    source_type: "rss",
    query_or_url: "https://kitaptansanattan.com/feed/",
    is_active: true,
    default_category: "edebiyat",
  },
  {
    name: "Kültür.İstanbul",
    source_type: "rss",
    query_or_url: "https://kultur.istanbul/feed/",
    is_active: true,
    default_category: "festival",
  },

  // Targeted Google News RSS queries (4)
  {
    name: "Arkeolojik Haber",
    source_type: "google_news_rss",
    query_or_url: "site:arkeolojikhaber.com",
    is_active: true,
    default_category: "arkeoloji",
  },
  {
    name: "Box Office Türkiye",
    source_type: "google_news_rss",
    query_or_url: "site:boxofficeturkiye.com/haber",
    is_active: true,
    default_category: "sinema",
  },
  {
    name: "TRT 2 & TRT Kültür Sanat",
    source_type: "google_news_rss",
    query_or_url:
      '("TRT 2" OR "TRT Sanat" OR site:trt2.com.tr OR site:trthaber.com/haber/kultur-sanat) (sergi OR konser OR tiyatro OR sinema OR kültür OR sanat)',
    is_active: true,
    default_category: "kultur_sanat",
  },
  {
    name: "İstanbul Müzeleri & İKSV",
    source_type: "google_news_rss",
    query_or_url:
      "(site:istanbulmodern.org OR site:peramuzesi.org.tr OR site:saltonline.org OR site:iksv.org) (sergi OR gösterim OR bienal OR festival)",
    is_active: true,
    default_category: "muze_sergi",
  },
];

const DEAD_SOURCE_PATTERNS = [
  "%parsomenfanzin.com%",
  "%gazeteduvar.com.tr/rss/kultur-sanat%",
];

const LITERATURE_GNEWS_NAME_PATTERNS = [
  "%Yazar İmza Günleri%",
  "%Yazar Söyleşi & Lansman%",
  "%Yayınevleri Etkinlik Takvimi%",
];

const GAZETE_OKSIJEN_QUERY = "site:gazeteoksijen.com/sanat";

async function main() {
  config({ path: resolve(process.cwd(), ".env.local") });
  const { supabaseAdmin } = await import("../lib/supabase/admin");

  const { data: existingRows, error: fetchError } = await supabaseAdmin
    .from("discovery_sources")
    .select("id, name, source_type, query_or_url, is_active, default_category");

  if (fetchError) {
    throw new Error(`Failed to fetch discovery_sources: ${fetchError.message}`);
  }

  const existing = existingRows ?? [];
  const existingKeys = new Set(
    existing.map((row) => `${row.source_type}::${row.query_or_url}`)
  );
  const existingUrls = new Set(existing.map((row) => row.query_or_url));

  let inserted = 0;
  let skipped = 0;

  for (const source of VERIFIED_SOURCES) {
    const key = `${source.source_type}::${source.query_or_url}`;
    if (existingKeys.has(key) || existingUrls.has(source.query_or_url)) {
      skipped += 1;
      continue;
    }

    const { error: insertError } = await supabaseAdmin
      .from("discovery_sources")
      .insert(source);

    if (insertError) {
      if (insertError.code === "23505") {
        skipped += 1;
        continue;
      }
      throw new Error(`Failed to insert "${source.name}": ${insertError.message}`);
    }

    existingKeys.add(key);
    existingUrls.add(source.query_or_url);
    inserted += 1;
  }

  // Deactivate dead sources
  let deactivated = 0;
  for (const pattern of DEAD_SOURCE_PATTERNS) {
    const { data: updated, error: deactivateError } = await supabaseAdmin
      .from("discovery_sources")
      .update({ is_active: false })
      .ilike("query_or_url", pattern)
      .eq("is_active", true)
      .select("id");

    if (deactivateError) {
      throw new Error(
        `Failed to deactivate pattern "${pattern}": ${deactivateError.message}`
      );
    }
    deactivated += updated?.length ?? 0;
  }

  // Normalize Gazete Oksijen Sanat query (guard against unique conflict)
  let oksijenFixed = 0;
  const { data: oksijenRows, error: oksijenFetchError } = await supabaseAdmin
    .from("discovery_sources")
    .select("id, source_type, query_or_url")
    .ilike("query_or_url", "%site:gazeteoksijen.com/sanat%");

  if (oksijenFetchError) {
    throw new Error(
      `Failed to query Gazete Oksijen source: ${oksijenFetchError.message}`
    );
  }

  const oksijenCandidates = oksijenRows ?? [];
  const existingOksijenKeys = new Set(
    oksijenCandidates
      .filter((row) => row.query_or_url === GAZETE_OKSIJEN_QUERY)
      .map((row) => row.source_type)
  );

  for (const row of oksijenCandidates) {
    if (row.query_or_url === GAZETE_OKSIJEN_QUERY) continue;
    if (existingOksijenKeys.has(row.source_type)) continue;

    const { error: updateError } = await supabaseAdmin
      .from("discovery_sources")
      .update({ query_or_url: GAZETE_OKSIJEN_QUERY })
      .eq("id", row.id);

    if (updateError) {
      if (updateError.code === "23505") continue;
      throw new Error(
        `Failed to normalize Gazete Oksijen Sanat (${row.id}): ${updateError.message}`
      );
    }
    existingOksijenKeys.add(row.source_type);
    oksijenFixed += 1;
  }

  // Backfill default_category = 'edebiyat' on literature GNews sources where null
  let literatureUpdated = 0;
  for (const pattern of LITERATURE_GNEWS_NAME_PATTERNS) {
    const { data: updated, error: litError } = await supabaseAdmin
      .from("discovery_sources")
      .update({ default_category: "edebiyat" })
      .eq("source_type", "google_news_rss")
      .is("default_category", null)
      .ilike("name", pattern)
      .select("id");

    if (litError) {
      throw new Error(
        `Failed to update literature source "${pattern}": ${litError.message}`
      );
    }
    literatureUpdated += updated?.length ?? 0;
  }

  console.log(
    `sync-verified-sources complete: inserted=${inserted}, skipped=${skipped}, deactivated=${deactivated}, oksijenFixed=${oksijenFixed}, literatureUpdated=${literatureUpdated}`
  );
}

main().catch((err: unknown) => {
  console.error(
    "sync-verified-sources error:",
    err instanceof Error ? err.message : err
  );
  process.exitCode = 1;
});
