/**
 * Ayrı Yayınlama Betiği — YALNIZCA KULLANICI GÖRSELLERİ ONAYLADIKTAN SONRA ÇALIŞTIRILIR!
 *
 * Kullanım:
 *   npx tsx --env-file=.env.local scripts/publish-city-covers.ts --cities=ankara,istanbul --dry-run
 *   npx tsx --env-file=.env.local scripts/publish-city-covers.ts --cities=ankara,istanbul
 *   npx tsx --env-file=.env.local scripts/publish-city-covers.ts --all --sync-generic-articles
 */
import fs from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { turkeyCities, type TurkeyCity } from "../data/turkey-cities";
import { BRANDED_DIR, formatPlate } from "./lib/brand-city-cover";

const STORAGE_BUCKET = "media";
const STORAGE_PREFIX = "cities-editorial";

function parseArgs(argv: string[]) {
  const args = new Map<string, string | true>();
  for (const raw of argv) {
    if (!raw.startsWith("--")) continue;
    const eq = raw.indexOf("=");
    if (eq === -1) {
      args.set(raw.slice(2), true);
    } else {
      args.set(raw.slice(2, eq), raw.slice(eq + 1));
    }
  }
  return args;
}

function isGenericCityGuideSlug(slug: string, citySlug: string): boolean {
  return (
    slug.startsWith(`${citySlug}-gezi-rehberi`) ||
    slug.startsWith(`${citySlug}-kultur-rehberi`) ||
    slug === `${citySlug}-rehberi`
  );
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const dryRun = Boolean(args.get("dry-run"));
  const syncArticles = Boolean(args.get("sync-generic-articles"));
  const runAll = Boolean(args.get("all"));
  const citiesArg = args.get("cities");

  if (!runAll && typeof citiesArg !== "string") {
    console.error(
      "Güvenlik koruması: --cities=ankara,istanbul veya --all parametresi zorunludur."
    );
    process.exit(1);
  }

  let selected: TurkeyCity[] = [];
  if (runAll) {
    selected = [...turkeyCities];
  } else if (typeof citiesArg === "string") {
    const requested = citiesArg
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const bySlug = new Map(turkeyCities.map((c) => [c.slug, c]));
    for (const slug of requested) {
      const city = bySlug.get(slug);
      if (!city) {
        console.error(`Geçersiz şehir slug'ı: ${slug}`);
        process.exit(1);
      }
      selected.push(city);
    }
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    console.error("Supabase ortam değişkenleri eksik.");
    process.exit(1);
  }

  const sb = createClient(supabaseUrl, serviceKey);
  let uploaded = 0;
  let skipped = 0;
  let syncedArticles = 0;

  for (const city of selected) {
    const plateStr = formatPlate(city.plate);
    const fileName = `${plateStr}-${city.slug}.webp`;
    const localPath = path.join(BRANDED_DIR, fileName);

    try {
      await fs.access(localPath);
    } catch {
      console.warn(`[ATLANDI] ${fileName} yerel önizleme klasöründe yok.`);
      skipped++;
      continue;
    }

    const storagePath = `${STORAGE_PREFIX}/${fileName}`;
    const publicUrl = `${supabaseUrl}/storage/v1/object/public/${STORAGE_BUCKET}/${storagePath}`;

    if (dryRun) {
      console.log(`[DRY-RUN] ${fileName} -> ${storagePath}`);
      uploaded++;
      continue;
    }

    const buffer = await fs.readFile(localPath);
    const { error: uploadErr } = await sb.storage
      .from(STORAGE_BUCKET)
      .upload(storagePath, buffer, {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: true,
      });

    if (uploadErr) {
      console.error(`[HATA] ${fileName} yüklenemedi: ${uploadErr.message}`);
      continue;
    }

    const { error: dbErr } = await sb
      .from("cities")
      .update({ cover_image: publicUrl })
      .eq("slug", city.slug);

    if (dbErr) {
      console.error(`[HATA] ${city.slug} cities tablosu güncellenemedi: ${dbErr.message}`);
      continue;
    }

    console.log(`[YAYINLANDI] ${city.name} -> ${publicUrl}`);
    uploaded++;

    if (syncArticles) {
      const { data: cityArticles } = await sb
        .from("articles")
        .select("id, slug, cover_image")
        .eq("city_slug", city.slug);

      for (const art of cityArticles || []) {
        const isExternal =
          Boolean(art.cover_image) &&
          !art.cover_image!.includes(supabaseUrl);
        const isGeneric = isGenericCityGuideSlug(art.slug, city.slug);

        // Only clear cover_image for external hotlinks or generic city guides
        // so they inherit cities.cover_image dynamically. Specialized Supabase
        // topic articles (e.g. Gordion) keep their own cover.
        if (isExternal || isGeneric) {
          const { error: artErr } = await sb
            .from("articles")
            .update({ cover_image: null })
            .eq("id", art.id);
          if (!artErr) {
            console.log(`  [FALLBACK BAĞLANDI] article: ${art.slug}`);
            syncedArticles++;
          }
        }
      }
    }
  }

  console.log(
    `\nÖzet (${dryRun ? "DRY-RUN" : "CANLI"}) — işlenen: ${uploaded}, atlanan: ${skipped}, fallback bağlanan makale: ${syncedArticles}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
