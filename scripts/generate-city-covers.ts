/**
 * Yerel Önizleme Üretim Betiği — SUPABASE'E YÜKLEMEZ, VERİTABANINI GÜNCELLEMEZ!
 *
 * Kullanım:
 *   npx tsx --env-file=.env.local scripts/generate-city-covers.ts --cities=istanbul,izmir,mardin
 *   npx tsx --env-file=.env.local scripts/generate-city-covers.ts --rebrand-only --cities=ankara
 *   npx tsx --env-file=.env.local scripts/generate-city-covers.ts --from-folder=./raw-drops
 *   npx tsx --env-file=.env.local scripts/generate-city-covers.ts --all
 *
 * Opsiyonlar:
 *   --model=gemini-2.5-flash-image  (varsayılan: gemini-2.5-flash-image, yedek: gemini-3.1-flash-image)
 *   --skip-existing                 (raw/ içinde zaten varsa API çağırmaz)
 *   --png                           (markalı .png kopyası da yazar)
 */
import fs from "node:fs/promises";
import path from "node:path";
import { turkeyCities, type TurkeyCity } from "../data/turkey-cities";
import {
  BRANDED_DIR,
  RAW_DIR,
  STAGING_ROOT,
  brandCityCover,
  formatPlate,
} from "./lib/brand-city-cover";
import { buildCityCoverPrompt } from "./lib/city-cover-prompts";

const DEFAULT_MODEL = "gemini-2.5-flash-image";
const FALLBACK_MODEL = "gemini-3.1-flash-image";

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

async function findExistingRawFile(
  city: TurkeyCity
): Promise<string | null> {
  const plateStr = formatPlate(city.plate);
  const candidates = [
    `${plateStr}-${city.slug}.png`,
    `${plateStr}-${city.slug}.jpg`,
    `${plateStr}-${city.slug}.jpeg`,
    `${plateStr}-${city.slug}.webp`,
    `${city.slug}.png`,
    `${city.slug}.jpg`,
    `${city.slug}.jpeg`,
    `${city.slug}.webp`,
  ];
  for (const name of candidates) {
    const full = path.join(RAW_DIR, name);
    try {
      await fs.access(full);
      return full;
    } catch {
      // continue
    }
  }
  return null;
}

class FatalApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function generateWithGeminiRest(
  prompt: string,
  model: string,
  apiKey: string
): Promise<{ buffer: Buffer; mimeType: string; usedModel: string }> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const payload = {
    contents: [
      {
        parts: [{ text: prompt }],
      },
    ],
    generationConfig: {
      responseModalities: ["IMAGE"],
      imageConfig: {
        aspectRatio: "16:9",
      },
    },
  };

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    let detail = bodyText.slice(0, 600);
    try {
      const parsed = JSON.parse(bodyText) as {
        error?: { message?: string; status?: string };
      };
      if (parsed.error?.message) {
        detail = `${parsed.error.status || res.status}: ${parsed.error.message}`;
      }
    } catch {
      // raw text
    }
    throw new FatalApiError(res.status, `[${model}] HTTP ${res.status} — ${detail}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          inlineData?: { mimeType?: string; data?: string };
          inline_data?: { mime_type?: string; data?: string };
        }>;
      };
      finishReason?: string;
    }>;
  };

  const parts = data.candidates?.[0]?.content?.parts || [];
  for (const part of parts) {
    const inline = part.inlineData || part.inline_data;
    const b64 = inline?.data;
    const mimeType =
      (part.inlineData?.mimeType || part.inline_data?.mime_type || "image/png").toLowerCase();
    if (b64) {
      return {
        buffer: Buffer.from(b64, "base64"),
        mimeType,
        usedModel: model,
      };
    }
  }

  const finishReason = data.candidates?.[0]?.finishReason || "UNKNOWN";
  throw new Error(
    `[${model}] Yanıt görsel içermedi (finishReason: ${finishReason}).`
  );
}

function extFromMime(mimeType: string): string {
  if (mimeType.includes("jpeg") || mimeType.includes("jpg")) return "jpg";
  if (mimeType.includes("webp")) return "webp";
  return "png";
}

async function generatePreviewHtml() {
  await fs.mkdir(BRANDED_DIR, { recursive: true });
  const files = (await fs.readdir(BRANDED_DIR))
    .filter((f) => f.endsWith(".webp"))
    .sort();

  const cityBySlug = new Map(turkeyCities.map((c) => [c.slug, c]));
  const items = files.map((file) => {
    const slug = file.replace(/^\d{2}-/, "").replace(/\.webp$/, "");
    const city = cityBySlug.get(slug);
    const title = city
      ? `${formatPlate(city.plate)} · ${city.name}`
      : file.replace(/\.webp$/, "");
    const region = city?.region || "";
    const coords = city
      ? `${city.lat.toFixed(2)}°N ${city.lng.toFixed(2)}°E`
      : "";
    return { file, slug, title, region, coords, cityName: city?.name || slug };
  });

  const cardsHtml = items
    .map(
      (item) => `
      <article class="card">
        <div class="hero-mock">
          <img src="./branded/${item.file}" alt="${item.cityName}" loading="lazy" />
          <div class="hero-grad-1"></div>
          <div class="hero-grad-2"></div>
          <div class="hero-copy">
            <span class="badge">${item.region} Bölgesi</span>
            <h2>${item.cityName}</h2>
          </div>
        </div>
        <div class="clean-preview">
          <img src="./branded/${item.file}" alt="${item.cityName} saf kapak" loading="lazy" />
        </div>
        <div class="meta">
          <strong>${item.title}</strong>
          <span>${item.coords}</span>
          <code>branded/${item.file}</code>
        </div>
      </article>`
    )
    .join("\n");

  const html = `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Seni de Bekleriz — Şehir Kapakları Önizleme (${items.length})</title>
  <style>
    :root { color-scheme: dark; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0c0d10; color: #f4f4f5; padding: 32px; }
    header { max-width: 1400px; margin: 0 auto 28px; display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid #27272a; padding-bottom: 16px; }
    header h1 { margin: 0; font-size: 22px; }
    header p { margin: 0; font-size: 13px; color: #a1a1aa; }
    .grid { max-width: 1400px; margin: 0 auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(560px, 1fr)); gap: 28px; }
    .card { background: #14151a; border: 1px solid #27272a; border-radius: 16px; overflow: hidden; }
    .hero-mock { position: relative; aspect-ratio: 16/9; overflow: hidden; }
    .hero-mock img, .clean-preview img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .hero-grad-1 { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(0,0,0,.75), rgba(0,0,0,.45), rgba(0,0,0,.15)); }
    .hero-grad-2 { position: absolute; inset: 0; background: linear-gradient(0deg, rgba(0,0,0,.50), transparent, rgba(0,0,0,.20)); }
    .hero-copy { position: absolute; left: 28px; bottom: 26px; max-width: 55%; }
    .badge { display: inline-block; font-size: 11px; padding: 3px 9px; border-radius: 999px; background: rgba(255,255,255,.18); backdrop-filter: blur(4px); margin-bottom: 8px; }
    .hero-copy h2 { margin: 0; font-size: 30px; font-weight: 800; letter-spacing: -.02em; }
    .clean-preview { aspect-ratio: 16/9; border-top: 1px solid #27272a; }
    .meta { padding: 12px 16px; display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; font-size: 13px; color: #d4d4d8; }
    .meta code { color: #a1a1aa; font-size: 11px; }
  </style>
</head>
<body>
  <header>
    <h1>Şehir Kapakları Yerel Önizleme (${items.length} / 81)</h1>
    <p>Yalnızca yerel önizleme — Supabase'e yüklenmemiştir. Üstte Hero simülasyonu, altta saf markalı kapak.</p>
  </header>
  <main class="grid">${cardsHtml}</main>
</body>
</html>`;

  const previewPath = path.join(STAGING_ROOT, "preview.html");
  await fs.writeFile(previewPath, html, "utf8");
  return previewPath;
}

async function ingestFromFolder(folderPath: string, writePng: boolean) {
  const abs = path.resolve(process.cwd(), folderPath);
  const entries = await fs.readdir(abs);
  const cityBySlug = new Map(turkeyCities.map((c) => [c.slug, c]));
  const cityByPlate = new Map(turkeyCities.map((c) => [c.plate, c]));

  let count = 0;
  for (const file of entries) {
    if (!/\.(png|jpg|jpeg|webp)$/i.test(file)) continue;
    const base = file.replace(/\.(png|jpg|jpeg|webp)$/i, "").toLowerCase();
    const plateOnly = /^\d{1,2}$/.test(base) ? parseInt(base, 10) : NaN;
    const slug = base.replace(/^\d{1,2}-/, "");
    const city = !Number.isNaN(plateOnly)
      ? cityByPlate.get(plateOnly)
      : cityBySlug.get(slug);
    if (!city) {
      console.warn(`Atlandı (il eşleşmedi): ${file}`);
      continue;
    }

    const plateStr = formatPlate(city.plate);
    const ext = path.extname(file).toLowerCase() || ".png";
    const destRaw = path.join(RAW_DIR, `${plateStr}-${city.slug}${ext}`);
    await fs.mkdir(RAW_DIR, { recursive: true });
    await fs.copyFile(path.join(abs, file), destRaw);

    const outWebp = path.join(BRANDED_DIR, `${plateStr}-${city.slug}.webp`);
    const outPng = writePng
      ? path.join(BRANDED_DIR, `${plateStr}-${city.slug}.png`)
      : undefined;

    const info = await brandCityCover({
      inputPath: destRaw,
      outputWebpPath: outWebp,
      outputPngPath: outPng,
      slug: city.slug,
      name: city.name,
      plate: city.plate,
      lat: city.lat,
      lng: city.lng,
    });
    console.log(
      `[OK] ${plateStr}-${city.slug}.webp (${Math.round(info.webpBytes / 1024)} KB) [kaynak: ${file}]`
    );
    count++;
  }

  const previewPath = await generatePreviewHtml();
  console.log(`\nToplam markalanan: ${count}`);
  console.log(`Önizleme galerisi: ${previewPath}`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const fromFolder = args.get("from-folder");
  const writePng = Boolean(args.get("png"));
  const rebrandOnly = Boolean(args.get("rebrand-only"));
  const skipExisting = Boolean(args.get("skip-existing"));
  const runAll = Boolean(args.get("all"));
  const citiesArg = args.get("cities");
  const modelArg =
    typeof args.get("model") === "string"
      ? (args.get("model") as string)
      : DEFAULT_MODEL;

  await fs.mkdir(RAW_DIR, { recursive: true });
  await fs.mkdir(BRANDED_DIR, { recursive: true });

  if (typeof fromFolder === "string") {
    await ingestFromFolder(fromFolder, writePng);
    return;
  }

  if (!runAll && typeof citiesArg !== "string") {
    console.error(
      "Güvenlik koruması: --cities=ankara,istanbul veya --all veya --from-folder=<klasör> parametresi zorunludur."
    );
    process.exit(1);
  }

  let selectedCities: TurkeyCity[] = [];
  if (runAll) {
    selectedCities = [...turkeyCities];
  } else if (typeof citiesArg === "string") {
    const requested = citiesArg
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const bySlug = new Map(turkeyCities.map((c) => [c.slug, c]));
    for (const slug of requested) {
      const found = bySlug.get(slug);
      if (!found) {
        console.error(`Geçersiz şehir slug'ı: ${slug}`);
        process.exit(1);
      }
      selectedCities.push(found);
    }
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!rebrandOnly && !apiKey) {
    console.error("GEMINI_API_KEY .env.local içinde tanımlı değil.");
    process.exit(1);
  }

  let generatedCount = 0;
  let rebrandedCount = 0;

  for (const city of selectedCities) {
    const plateStr = formatPlate(city.plate);
    let rawPath = await findExistingRawFile(city);

    if (!rebrandOnly && (!rawPath || !skipExisting)) {
      const { prompt } = buildCityCoverPrompt(city);
      console.log(`\n[ÜRETİLİYOR] ${plateStr} ${city.name} (${modelArg})...`);

      let result: { buffer: Buffer; mimeType: string; usedModel: string };
      try {
        result = await generateWithGeminiRest(prompt, modelArg, apiKey!);
      } catch (err) {
        if (err instanceof FatalApiError) {
          // Only try fallback model on 404 (model not found)
          if (err.status === 404 && modelArg !== FALLBACK_MODEL) {
            console.warn(`${err.message} — yedek model deneniyor: ${FALLBACK_MODEL}`);
            try {
              result = await generateWithGeminiRest(
                prompt,
                FALLBACK_MODEL,
                apiKey!
              );
            } catch (fallbackErr) {
              console.error(
                `\n[DURDURULDU] API hatası:\n${fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr)}`
              );
              const previewPath = await generatePreviewHtml();
              console.log(`Mevcut önizleme galerisi: ${previewPath}`);
              process.exit(2);
            }
          } else {
            console.error(`\n[DURDURULDU] API hatası:\n${err.message}`);
            const previewPath = await generatePreviewHtml();
            console.log(`Mevcut önizleme galerisi: ${previewPath}`);
            process.exit(2);
          }
        } else {
          console.error(
            `\n[DURDURULDU] Beklenmeyen hata:\n${err instanceof Error ? err.message : String(err)}`
          );
          const previewPath = await generatePreviewHtml();
          console.log(`Mevcut önizleme galerisi: ${previewPath}`);
          process.exit(2);
        }
      }

      const ext = extFromMime(result.mimeType);
      rawPath = path.join(RAW_DIR, `${plateStr}-${city.slug}.${ext}`);
      await fs.writeFile(rawPath, result.buffer);
      console.log(
        `  Ham görsel kaydedildi: ${path.relative(process.cwd(), rawPath)} (${Math.round(result.buffer.byteLength / 1024)} KB, model: ${result.usedModel})`
      );
      generatedCount++;
    } else if (!rawPath) {
      console.warn(`[ATLANDI] ${plateStr} ${city.name}: ham görsel bulunamadı (${RAW_DIR})`);
      continue;
    }

    const outWebp = path.join(BRANDED_DIR, `${plateStr}-${city.slug}.webp`);
    const outPng = writePng
      ? path.join(BRANDED_DIR, `${plateStr}-${city.slug}.png`)
      : undefined;

    const info = await brandCityCover({
      inputPath: rawPath,
      outputWebpPath: outWebp,
      outputPngPath: outPng,
      slug: city.slug,
      name: city.name,
      plate: city.plate,
      lat: city.lat,
      lng: city.lng,
    });

    console.log(
      `  [MARKALANDI] ${path.relative(process.cwd(), outWebp)} (${info.width}×${info.height}, ${Math.round(info.webpBytes / 1024)} KB)`
    );
    rebrandedCount++;
  }

  const previewPath = await generatePreviewHtml();
  console.log(
    `\nTamamlandı — üretilen: ${generatedCount}, markalanan: ${rebrandedCount}`
  );
  console.log(`Önizleme galerisi: ${previewPath}`);
  console.log(
    "NOT: Hiçbir görsel Supabase'e yüklenmedi ve veritabanı güncellenmedi."
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
