import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { getBrandSettings } from "@/lib/data/site-settings";
import { fetchPublicResource } from "@/lib/security/public-fetch";

export const runtime = "nodejs";

const MAX_LOGO_BYTES = 6 * 1024 * 1024;
const CACHE_CONTROL =
  "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400";

function pngResponse(bytes: Buffer): NextResponse {
  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": CACHE_CONTROL,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function GET(request: NextRequest) {
  const rawVariant = request.nextUrl.searchParams.get("variant") || "light";
  const variant =
    rawVariant === "dark" || rawVariant === "icon" ? rawVariant : "light";

  const brand = await getBrandSettings();
  const targetUrl =
    variant === "dark"
      ? brand.darkLogoUrl || brand.logoUrl
      : variant === "icon"
        ? brand.faviconUrl || brand.logoUrl
        : brand.logoUrl || brand.darkLogoUrl;

  if (targetUrl && /^https?:\/\//i.test(targetUrl)) {
    try {
      const res = await fetchPublicResource(targetUrl, {
        headers: {
          Accept: "image/png,image/webp,image/jpeg,image/*;q=0.8",
        },
        signal: AbortSignal.timeout(8000),
        maxBytes: MAX_LOGO_BYTES,
      });

      if (res.ok) {
        const rawBuf = Buffer.from(await res.arrayBuffer());
        const normalized = await sharp(rawBuf, { failOn: "none" })
          .rotate()
          .resize({
            width: 640,
            fit: "inside",
            withoutEnlargement: true,
          })
          .png()
          .toBuffer();

        return pngResponse(normalized);
      }
    } catch (err) {
      console.warn(
        "brand-logo proxy remote fetch failed:",
        variant,
        err instanceof Error ? err.message : err
      );
    }
  }

  // Fallback to local public/icon.png
  try {
    const fallbackBuf = await readFile(join(process.cwd(), "public", "icon.png"));
    return pngResponse(fallbackBuf);
  } catch {
    return new NextResponse("Logo not found", { status: 404 });
  }
}
