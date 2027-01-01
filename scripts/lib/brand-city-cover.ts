import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";

export const STAGING_ROOT = path.resolve(process.cwd(), "city-covers-staging");
export const RAW_DIR = path.join(STAGING_ROOT, "raw");
export const BRANDED_DIR = path.join(STAGING_ROOT, "branded");
const CACHE_DIR = path.join(STAGING_ROOT, ".cache");
const CACHED_LOGO_PATH = path.join(CACHE_DIR, "logo-dark.png");
const TMP_LOGO_FALLBACK = "/tmp/sdb-brand/logo-dark.bin";

const TARGET_WIDTH = 1600;
const TARGET_HEIGHT = 900;

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function formatPlate(plate: number): string {
  return String(plate).padStart(2, "0");
}

function formatCoord(value: number, pos: string, neg: string): string {
  const dir = value >= 0 ? pos : neg;
  return `${Math.abs(value).toFixed(2)}°${dir}`;
}

export async function ensureDarkLogoPath(): Promise<string> {
  try {
    await fs.access(CACHED_LOGO_PATH);
    return CACHED_LOGO_PATH;
  } catch {
    // continue
  }

  await fs.mkdir(CACHE_DIR, { recursive: true });

  try {
    await fs.access(TMP_LOGO_FALLBACK);
    await fs.copyFile(TMP_LOGO_FALLBACK, CACHED_LOGO_PATH);
    return CACHED_LOGO_PATH;
  } catch {
    // continue
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error(
      "Koyu tema logosu önbellekte bulunamadı ve Supabase ortam değişkenleri eksik."
    );
  }

  const sb = createClient(supabaseUrl, serviceKey);
  const { data, error } = await sb.storage
    .from("site-settings")
    .download("settings/branding.json");

  if (error || !data) {
    throw new Error(
      `branding.json indirilemedi: ${error?.message || "boş yanıt"}`
    );
  }

  const json = JSON.parse(await data.text()) as {
    logoDarkUrl?: string;
    logoUrl?: string;
  };
  const logoUrl = json.logoDarkUrl || json.logoUrl;
  if (!logoUrl) {
    throw new Error("branding.json içinde logoDarkUrl bulunamadı.");
  }

  const res = await fetch(logoUrl);
  if (!res.ok) {
    throw new Error(`Logo indirilemedi: HTTP ${res.status}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(CACHED_LOGO_PATH, buffer);
  return CACHED_LOGO_PATH;
}

export type BrandCityCoverOptions = {
  inputPath: string;
  outputWebpPath: string;
  outputPngPath?: string;
  slug: string;
  name: string;
  plate: number;
  lat: number;
  lng: number;
};

export async function brandCityCover(
  opts: BrandCityCoverOptions
): Promise<{ width: number; height: number; webpBytes: number }> {
  const logoPath = await ensureDarkLogoPath();

  const plateStr = formatPlate(opts.plate);
  const upperCity = opts.name.toLocaleUpperCase("tr-TR");
  const coordText = `${formatCoord(opts.lat, "N", "S")} ${formatCoord(opts.lng, "E", "W")}`;
  const archiveStampText = `SENIDEBEKLERIZ.COM · ${plateStr} ${upperCity} · ${coordText}`;
  const plateLabel = `${plateStr} · ${upperCity}`;

  const logoResized = await sharp(logoPath)
    .trim()
    .resize({ height: 36, withoutEnlargement: false })
    .png()
    .toBuffer();

  const logoMeta = await sharp(logoResized).metadata();
  const logoW = logoMeta.width || 127;
  const logoH = logoMeta.height || 36;

  const rightMargin = 40;
  const logoLeft = TARGET_WIDTH - rightMargin - logoW;
  const logoTop = TARGET_HEIGHT - 54 - logoH;
  const ruleY = TARGET_HEIGHT - 44;
  const plateTextY = TARGET_HEIGHT - 24;
  const ruleStartX = Math.min(logoLeft, TARGET_WIDTH - rightMargin - 165);

  const fontStack = "Noto Sans, DejaVu Sans, Liberation Sans, sans-serif";

  // Layer 1: Soft bottom-right vignette for guaranteed logo legibility
  //          + subtle top-center radial wash so archive stamp stays balanced
  // Layer 2: Uncroppable inner editorial archive stamp (safe from edge cropping)
  // Layer 3: Bottom-right warm gold hairline rule + PLAKA · ŞEHİR label
  const overlaySvg = Buffer.from(
    `<svg width="${TARGET_WIDTH}" height="${TARGET_HEIGHT}" viewBox="0 0 ${TARGET_WIDTH} ${TARGET_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="brVignette" cx="96%" cy="95%" r="42%" fx="96%" fy="95%">
          <stop offset="0%" stop-color="rgb(10,12,16)" stop-opacity="0.72" />
          <stop offset="45%" stop-color="rgb(10,12,16)" stop-opacity="0.42" />
          <stop offset="100%" stop-color="rgb(10,12,16)" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="topEdge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="rgb(10,12,16)" stop-opacity="0.24" />
          <stop offset="100%" stop-color="rgb(10,12,16)" stop-opacity="0" />
        </linearGradient>
        <filter id="softShadow" x="-10%" y="-30%" width="120%" height="160%">
          <feDropShadow dx="0" dy="1" stdDeviation="1.4" flood-color="rgb(0,0,0)" flood-opacity="0.55" />
        </filter>
        <filter id="stampShadow" x="-5%" y="-30%" width="110%" height="160%">
          <feDropShadow dx="0" dy="0.8" stdDeviation="0.6" flood-color="rgb(0,0,0)" flood-opacity="0.28" />
        </filter>
      </defs>

      <!-- Bottom-right vignette (bottom-left kept clean for page headings) -->
      <rect x="0" y="0" width="${TARGET_WIDTH}" height="${TARGET_HEIGHT}" fill="url(#brVignette)" />
      <rect x="0" y="0" width="${TARGET_WIDTH}" height="210" fill="url(#topEdge)" />

      <!-- Uncroppable museum-archive coordinate stamp (inside 112px safe zone) -->
      <g filter="url(#stampShadow)">
        <line x1="460" y1="112" x2="545" y2="112" stroke="rgba(255,255,255,0.16)" stroke-width="0.9" />
        <text
          x="${TARGET_WIDTH / 2}"
          y="116"
          text-anchor="middle"
          font-family="${fontStack}"
          font-size="12.5"
          font-weight="500"
          letter-spacing="3.5"
          fill="rgba(255,255,255,0.20)"
        >${escapeXml(archiveStampText)}</text>
        <line x1="1055" y1="112" x2="1140" y2="112" stroke="rgba(255,255,255,0.16)" stroke-width="0.9" />
      </g>

      <!-- Secondary subtle inner architectural mark (lower-left inner margin, avoids hero text box edge) -->
      <g transform="rotate(-90 92 450)">
        <text
          x="92"
          y="450"
          text-anchor="middle"
          font-family="${fontStack}"
          font-size="10.5"
          font-weight="500"
          letter-spacing="3.2"
          fill="rgba(255,255,255,0.13)"
        >${escapeXml(`ARŞİV · SENIDEBEKLERIZ.COM · ${plateStr}`)}</text>
      </g>

      <!-- Bottom-right editorial brand plate rule & label -->
      <line
        x1="${ruleStartX}"
        y1="${ruleY}"
        x2="${TARGET_WIDTH - rightMargin}"
        y2="${ruleY}"
        stroke="rgba(245,214,154,0.72)"
        stroke-width="1.2"
      />
      <text
        x="${TARGET_WIDTH - rightMargin}"
        y="${plateTextY}"
        text-anchor="end"
        filter="url(#softShadow)"
        font-family="${fontStack}"
        font-size="13"
        font-weight="600"
        letter-spacing="3"
        fill="rgba(255,255,255,0.92)"
      >${escapeXml(plateLabel)}</text>
    </svg>`
  );

  // Wrap the white logo inside SVG so drop-shadow filter hugs the exact letterforms
  const logoB64 = logoResized.toString("base64");
  const logoWithShadow = Buffer.from(
    `<svg width="${logoW + 16}" height="${logoH + 16}" viewBox="0 0 ${logoW + 16} ${logoH + 16}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="ls" x="-20%" y="-25%" width="140%" height="150%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="2.4" flood-color="rgb(0,0,0)" flood-opacity="0.62" />
        </filter>
      </defs>
      <image href="data:image/png;base64,${logoB64}" x="8" y="8" width="${logoW}" height="${logoH}" filter="url(#ls)" />
    </svg>`
  );

  const pipeline = sharp(opts.inputPath)
    .resize(TARGET_WIDTH, TARGET_HEIGHT, { fit: "cover", position: "centre" })
    .composite([
      { input: overlaySvg, left: 0, top: 0 },
      { input: logoWithShadow, left: Math.max(0, logoLeft - 8), top: Math.max(0, logoTop - 8) },
    ])
    .withMetadata({
      exif: {
        IFD0: {
          Copyright: "© Seni de Bekleriz — senidebekleriz.com",
          Artist: "Seni de Bekleriz",
          ImageDescription: `${opts.name} (${plateStr}) — Seni de Bekleriz Editoryal Şehir Kapağı`,
        },
      },
    });

  await fs.mkdir(path.dirname(opts.outputWebpPath), { recursive: true });
  const webpBuffer = await pipeline
    .clone()
    .webp({ quality: 86, effort: 5 })
    .toBuffer();
  await fs.writeFile(opts.outputWebpPath, webpBuffer);

  if (opts.outputPngPath) {
    await fs.mkdir(path.dirname(opts.outputPngPath), { recursive: true });
    await pipeline.clone().png({ compressionLevel: 8 }).toFile(opts.outputPngPath);
  }

  return {
    width: TARGET_WIDTH,
    height: TARGET_HEIGHT,
    webpBytes: webpBuffer.byteLength,
  };
}
