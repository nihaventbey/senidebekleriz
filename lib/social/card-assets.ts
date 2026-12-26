import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseCoverImage } from "@/lib/media/cover-position";
import { fetchPublicResource } from "@/lib/security/public-fetch";

export type SocialFontEntry = {
  name: string;
  data: ArrayBuffer;
  weight: 600 | 700;
  style: "normal";
};

let cachedFonts: SocialFontEntry[] | null = null;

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
