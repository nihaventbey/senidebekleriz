import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseCoverImage } from "@/lib/media/cover-position";
import { fetchPublicResource } from "@/lib/security/public-fetch";
import { getBrandSettings } from "@/lib/data/site-settings";

export type SocialFontEntry = {
  name: string;
  data: ArrayBuffer;
  weight: 600 | 700;
  style: "normal";
};

export type BrandLogoVariant = "light" | "dark" | "icon";

export type BrandLogoAsset = {
  dataUri: string;
  width: number;
  height: number;
  variant: BrandLogoVariant;
};

let cachedFonts: SocialFontEntry[] | null = null;
const LOGO_CACHE_TTL_MS = 10 * 60 * 1000;
const logoCache = new Map<string, { expiresAt: number; value: BrandLogoAsset | null }>();

function toArrayBuffer(buf: Buffer): ArrayBuffer {
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

export async function loadSocialFonts(): Promise<SocialFontEntry[]> {
  if (cachedFonts && cachedFonts.length > 0) return cachedFonts;

  const loaded: SocialFontEntry[] = [];
  const fontsDir = join(process.cwd(), "assets", "fonts");

  const specs: Array<{ file: string; name: string; weight: 600 | 700 }> = [
    { file: "PlusJakartaSans-Bold.ttf", name: "Plus Jakarta Sans", weight: 700 },
    { file: "Newsreader-SemiBold.ttf", name: "Newsreader", weight: 600 },
  ];

  for (const spec of specs) {
    try {
      const buf = await readFile(join(fontsDir, spec.file));
      if (buf.byteLength > 1000) {
        loaded.push({
          name: spec.name,
          data: toArrayBuffer(buf),
          weight: spec.weight,
          style: "normal",
        });
      }
    } catch {
      // Missing local font file — skip cleanly so ImageResponse falls back.
    }
  }

  if (loaded.length > 0) {
    cachedFonts = loaded;
  }

  return loaded;
}

/**
 * Downloads a cover image safely (stripping `#pos=X,Y` focal hash),
 * crops it with sharp to the target dimensions, and converts WebP/AVIF/PNG/JPG
 * into a JPEG data URI so Satori/next/og can reliably decode it.
 */
export async function prepareCoverDataUri(
  rawUrl: string | null | undefined,
  targetWidth: number,
  targetHeight: number
): Promise<string | null> {
  if (!rawUrl || !rawUrl.trim()) return null;

  const parsed = parseCoverImage(rawUrl);
  if (!parsed.src) return null;

  try {
    const urlObj = new URL(parsed.src);
    if (!["http:", "https:"].includes(urlObj.protocol)) return null;

    const res = await fetchPublicResource(parsed.src, {
      headers: {
        Accept: "image/jpeg,image/png,image/webp,image/*;q=0.8",
      },
      signal: AbortSignal.timeout(8000),
      maxBytes: 12 * 1024 * 1024,
    });

    if (!res.ok) return null;
    const rawBuf = Buffer.from(await res.arrayBuffer());
    if (rawBuf.byteLength < 256 || rawBuf.byteLength > 12 * 1024 * 1024) {
      return null;
    }

    const sharpMod = await import("sharp");
    const sharpFn = sharpMod.default || sharpMod;

    const position = parsed.y <= 35 ? "north" : parsed.y >= 70 ? "south" : "center";

    const jpegBuf = await sharpFn(rawBuf, { failOn: "none" })
      .rotate()
      .resize(targetWidth, targetHeight, {
        fit: "cover",
        position,
      })
      .jpeg({ quality: 86, mozjpeg: true })
      .toBuffer();

    return `data:image/jpeg;base64,${jpegBuf.toString("base64")}`;
  } catch (err) {
    console.warn("prepareCoverDataUri failed:", err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * Loads the real Seni de Bekleriz brand logo from Supabase site-settings/branding.json
 * (falling back to public/icon.png), resizes it via sharp preserving aspect ratio,
 * and returns a PNG data URI + exact pixel dimensions for Satori / next/og <img>.
 */
export async function loadBrandLogoDataUri(
  variant: BrandLogoVariant = "light",
  targetHeight = 48
): Promise<BrandLogoAsset | null> {
  const safeHeight = Math.max(20, Math.min(240, Math.round(targetHeight)));
  const cacheKey = `${variant}:${safeHeight}`;
  const now = Date.now();
  const cached = logoCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }

  let rawBuf: Buffer | null = null;

  try {
    const brand = await getBrandSettings();
    const targetUrl =
      variant === "dark"
        ? brand.darkLogoUrl || brand.logoUrl
        : variant === "icon"
          ? brand.faviconUrl || brand.logoUrl
          : brand.logoUrl || brand.darkLogoUrl;

    if (targetUrl && /^https?:\/\//i.test(targetUrl)) {
      const res = await fetchPublicResource(targetUrl, {
        headers: {
          Accept: "image/png,image/webp,image/jpeg,image/*;q=0.8",
        },
        signal: AbortSignal.timeout(8000),
        maxBytes: 6 * 1024 * 1024,
      });
      if (res.ok) {
        const fetched = Buffer.from(await res.arrayBuffer());
        if (fetched.byteLength > 100) rawBuf = fetched;
      }
    }
  } catch (err) {
    console.warn(
      "loadBrandLogoDataUri remote fetch failed:",
      variant,
      err instanceof Error ? err.message : err
    );
  }

  if (!rawBuf) {
    try {
      rawBuf = await readFile(join(process.cwd(), "public", "icon.png"));
    } catch {
      rawBuf = null;
    }
  }

  if (!rawBuf) {
    logoCache.set(cacheKey, { expiresAt: now + 60_000, value: null });
    return null;
  }

  try {
    const sharpMod = await import("sharp");
    const sharpFn = sharpMod.default || sharpMod;

    const { data, info } = await sharpFn(rawBuf, { failOn: "none" })
      .rotate()
      .resize({
        height: safeHeight,
        fit: "inside",
        withoutEnlargement: true,
      })
      .png()
      .toBuffer({ resolveWithObject: true });

    const asset: BrandLogoAsset = {
      dataUri: `data:image/png;base64,${data.toString("base64")}`,
      width: info.width,
      height: info.height,
      variant,
    };

    logoCache.set(cacheKey, { expiresAt: now + LOGO_CACHE_TTL_MS, value: asset });
    return asset;
  } catch (err) {
    console.warn("loadBrandLogoDataUri sharp failed:", err instanceof Error ? err.message : err);
    logoCache.set(cacheKey, { expiresAt: now + 60_000, value: null });
    return null;
  }
}
