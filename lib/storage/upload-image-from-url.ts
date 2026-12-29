import { fetchPublicResource } from "@/lib/security/public-fetch";
import { BROWSER_USER_AGENT } from "@/lib/ai/extract-page-images";
import { slugify } from "@/lib/slugify";
import { cleanPublisherText, cleanAgencySlug } from "@/lib/ai/clean-publisher";
import { parseCoverImage, formatCoverImageUrl } from "@/lib/media/cover-position";
import {
  computeBlurBackdropLayout,
  computePixelExtractRect,
  type BlurBackdropSpec,
  type CropRect,
} from "@/lib/media/crop-math";

export const MEDIA_BUCKET = "media";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const MIN_REMOTE_IMAGE_BYTES = 3000;
const MIN_IMAGE_WIDTH = 420;
const MIN_IMAGE_HEIGHT = 240;
const MAX_WIDE_ASPECT_RATIO = 3.2;
const MAX_TALL_ASPECT_RATIO = 2.0;
const MAX_IMAGE_DIMENSION = 1600;
const WEBP_QUALITY = 82;

export type ImageMetadataValidationResult =
  | { ok: true; width: number; height: number }
  | { ok: false; reason: string };

/**
 * Validates decoded image dimensions & aspect ratio before uploading to storage.
 */
export async function validateImageBufferMetadata(
  bytes: Buffer
): Promise<ImageMetadataValidationResult> {
  if (!bytes || bytes.length < MIN_REMOTE_IMAGE_BYTES) {
    return {
      ok: false,
      reason: `Görsel boyutu çok küçük (${bytes?.length ?? 0} B < ${MIN_REMOTE_IMAGE_BYTES} B)`,
    };
  }
  try {
    const sharpMod = await import("sharp");
    const sharpFn = sharpMod.default || sharpMod;
    const meta = await sharpFn(bytes, { failOn: "none" }).metadata();
    const width = meta.width ?? 0;
    const height = meta.height ?? 0;
    if (width <= 0 || height <= 0) {
      return { ok: false, reason: "Görsel boyutları okunamadı" };
    }
    if (width < MIN_IMAGE_WIDTH || height < MIN_IMAGE_HEIGHT) {
      return {
        ok: false,
        reason: `Görsel çözünürlüğü yetersiz (${width}x${height})`,
      };
    }
    if (width / height > MAX_WIDE_ASPECT_RATIO) {
      return {
        ok: false,
        reason: `Aşırı yatay banner oranı (${width}x${height})`,
      };
    }
    if (height / width > MAX_TALL_ASPECT_RATIO) {
      return {
        ok: false,
        reason: `Aşırı dikey şerit oranı (${width}x${height})`,
      };
    }
    return { ok: true, width, height };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : "Görsel decode edilemedi",
    };
  }
}

export async function getSupabaseAdminClient() {
  const mod = await import("@/lib/supabase/admin");
  return mod.supabaseAdmin;
}

export function getMediaPublicUrl(path: string): string {
  const baseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
  return `${baseUrl}/storage/v1/object/public/${MEDIA_BUCKET}/${path}`;
}

export function safePathSegment(value: string): string {
  const cleanedText = cleanPublisherText(value || "");
  const rawSlug = slugify(cleanedText || value || "");
  const safeSlug = cleanAgencySlug(rawSlug);
  return (safeSlug || "gorsel").slice(0, 90).replace(/^-+|-+$/g, "");
}

function normalizeWebpStoragePath(
  storagePathOrOptions:
    | string
    | {
        folder: "news" | "events" | "articles" | "places" | "cities" | "columns" | "authors" | "uploads";
        slugHint?: string;
        forceReprocess?: boolean;
      }
): string {
  if (typeof storagePathOrOptions === "string") {
    const withoutExt = storagePathOrOptions.replace(/\.(jpe?g|png|webp|avif|gif)$/i, "");
    const parts = withoutExt.split("/");
    const rawFilename = parts.pop() || "gorsel";
    const cleanFilename = safePathSegment(rawFilename);
    const folder = parts.join("/");
    return folder ? `${folder}/${cleanFilename}.webp` : `${cleanFilename}.webp`;
  }
  const safeSlug = safePathSegment(storagePathOrOptions.slugHint || "gorsel") || "gorsel";
  if (storagePathOrOptions.folder === "uploads") {
    const entropy = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    return `uploads/${safeSlug}-${entropy}.webp`;
  }
  return `${storagePathOrOptions.folder}/${safeSlug}.webp`;
}

/**
 * Strips all EXIF/ICC/XMP metadata (after auto-orienting via EXIF orientation tag),
 * optionally extracts a normalized crop rectangle, resizes oversized dimensions down
 * to `maxDimension`, and encodes as WebP.
 */
export async function convertBufferToCleanWebp(
  inputBuffer: Buffer,
  options?: {
    crop?: CropRect | null;
    blurBackdrop?: BlurBackdropSpec | null;
    maxDimension?: number;
  }
): Promise<Buffer> {
  const sharpMod = await import("sharp");
  const sharpFn = sharpMod.default || sharpMod;
  const maxDim = options?.maxDimension ?? MAX_IMAGE_DIMENSION;

  if (options?.blurBackdrop) {
    const { data: orientedBuf, info } = await sharpFn(inputBuffer, {
      failOn: "none",
    })
      .rotate()
      .toBuffer({ resolveWithObject: true });

    if (info.width > 1 && info.height > 1) {
      const spec = options.blurBackdrop;
      const outW =
        spec.aspectRatio >= 1
          ? Math.max(64, Math.round(maxDim))
          : Math.max(64, Math.round(maxDim * spec.aspectRatio));
      const outH =
        spec.aspectRatio >= 1
          ? Math.max(64, Math.round(maxDim / spec.aspectRatio))
          : Math.max(64, Math.round(maxDim));

      const bgBlurSigma = Math.max(2, Math.min(40, spec.blurRadius * 0.75));
      const brightness = Math.max(0.35, 1 - spec.darken);

      const layout = computeBlurBackdropLayout({
        imgW: info.width,
        imgH: info.height,
        outW,
        outH,
        fgScale: spec.fgScale,
        offsetX: spec.offsetX,
        offsetY: spec.offsetY,
      });

      const fgBuf = await sharpFn(orientedBuf)
        .resize(layout.fgW, layout.fgH, { fit: "fill" })
        .toBuffer();

      const shadowSvg = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}">
          <defs>
            <filter id="s" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="12"/>
            </filter>
          </defs>
          <rect x="${layout.fgLeft}" y="${Math.min(Math.max(0, outH - layout.fgH), layout.fgTop + 6)}" width="${layout.fgW}" height="${layout.fgH}" rx="10" ry="10" fill="rgba(0,0,0,0.42)" filter="url(#s)"/>
        </svg>`
      );

      return sharpFn(orientedBuf)
        .resize(outW, outH, { fit: "cover", position: "centre" })
        .blur(bgBlurSigma)
        .modulate({ brightness })
        .composite([
          { input: shadowSvg, left: 0, top: 0 },
          { input: fgBuf, left: layout.fgLeft, top: layout.fgTop },
        ])
        .webp({ quality: WEBP_QUALITY, effort: 4 })
        .toBuffer();
    }
  }

  if (options?.crop) {
    const { data: orientedBuf, info } = await sharpFn(inputBuffer, {
      failOn: "none",
    })
      .rotate()
      .toBuffer({ resolveWithObject: true });

    if (info.width > 1 && info.height > 1) {
      const extractRect = computePixelExtractRect(
        options.crop,
        info.width,
        info.height
      );
      return sharpFn(orientedBuf)
        .extract(extractRect)
        .resize({
          width: maxDim,
          height: maxDim,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: WEBP_QUALITY, effort: 4 })
        .toBuffer();
    }
  }

  return sharpFn(inputBuffer, { failOn: "none" })
    .rotate() // Auto-orient based on EXIF before stripping metadata
    .resize({
      width: maxDim,
      height: maxDim,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: WEBP_QUALITY, effort: 4 })
    .toBuffer();
}

export async function uploadImageBuffer(
  bytes: Buffer,
  contentType: string,
  storagePathOrOptions:
    | string
    | {
        folder: "news" | "events" | "articles" | "places" | "cities" | "columns" | "authors" | "uploads";
        slugHint?: string;
        crop?: CropRect | null;
        blurBackdrop?: BlurBackdropSpec | null;
      }
): Promise<string | null> {
  const mime = (contentType || "image/jpeg").split(";")[0].trim().toLowerCase();
  if (
    !ALLOWED_MIME_TYPES.has(mime) &&
    !mime.startsWith("image/") &&
    !mime.includes("octet-stream")
  ) {
    return null;
  }
  if (!bytes || bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) return null;

  let finalBytes: Buffer = bytes;
  let finalMime = "image/webp";
  let finalPath = normalizeWebpStoragePath(storagePathOrOptions);

  const cropOption =
    typeof storagePathOrOptions === "object" ? storagePathOrOptions.crop : undefined;
  const blurBackdropOption =
    typeof storagePathOrOptions === "object"
      ? storagePathOrOptions.blurBackdrop
      : undefined;
  const maxDimension =
    typeof storagePathOrOptions === "object" &&
    storagePathOrOptions.folder === "authors" &&
    (cropOption || blurBackdropOption)
      ? 800
      : MAX_IMAGE_DIMENSION;

  try {
    finalBytes = await convertBufferToCleanWebp(bytes, {
      crop: cropOption,
      blurBackdrop: blurBackdropOption,
      maxDimension,
    });
  } catch (err) {
    console.warn("[Storage] convertBufferToCleanWebp fallback to original buffer:", err);
    finalBytes = bytes;
    finalMime = ALLOWED_MIME_TYPES.has(mime) ? mime : "image/jpeg";
    if (typeof storagePathOrOptions === "string") {
      const ext = finalMime.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
      const withoutExt = storagePathOrOptions.replace(/\.(jpe?g|png|webp|avif|gif)$/i, "");
      finalPath = `${withoutExt}.${ext}`;
    }
  }

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return null;
  }

  const supabaseAdmin = await getSupabaseAdminClient();
  const { error } = await supabaseAdmin.storage
    .from(MEDIA_BUCKET)
    .upload(finalPath, finalBytes, {
      contentType: finalMime,
      cacheControl: "31536000",
      upsert: true,
    });

  if (error) {
    console.error("uploadImageBuffer error:", error.message);
    return null;
  }

  const publicUrl = getMediaPublicUrl(finalPath);
  return `${publicUrl}?v=${Date.now()}`;
}

export async function uploadImageFromUrl(
  imageUrl: string,
  storagePathOrOptions:
    | string
    | {
        folder: "news" | "events" | "articles" | "places" | "cities" | "columns" | "authors" | "uploads";
        slugHint?: string;
        forceReprocess?: boolean;
        crop?: CropRect | null;
        blurBackdrop?: BlurBackdropSpec | null;
        skipDimensionCheck?: boolean;
      },
  extraOptions?: { skipDimensionCheck?: boolean }
): Promise<string | null> {
  try {
    if (!imageUrl || typeof imageUrl !== "string") return null;
    const trimmed = parseCoverImage(imageUrl).src;
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
      return null;
    }

    const skipDimensionCheck =
      extraOptions?.skipDimensionCheck ??
      (typeof storagePathOrOptions === "object"
        ? storagePathOrOptions.skipDimensionCheck
        : false) ??
      false;

    const origin = new URL(trimmed).origin;
    const response = await fetchPublicResource(trimmed, {
      headers: {
        "User-Agent": BROWSER_USER_AGENT,
        Referer: origin,
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      },
      signal: AbortSignal.timeout(15000),
      maxBytes: MAX_IMAGE_BYTES,
    });

    if (!response.ok) return null;

    const contentType = (response.headers.get("content-type") || "image/jpeg")
      .split(";")[0]
      .trim()
      .toLowerCase();

    if (
      !ALLOWED_MIME_TYPES.has(contentType) &&
      !contentType.startsWith("image/") &&
      !contentType.includes("octet-stream")
    ) {
      return null;
    }

    const bytes = Buffer.from(await response.arrayBuffer());
    const minBytes = skipDimensionCheck ? 600 : MIN_REMOTE_IMAGE_BYTES;
    if (bytes.length < minBytes || bytes.length > MAX_IMAGE_BYTES) return null;

    if (!skipDimensionCheck) {
      const check = await validateImageBufferMetadata(bytes);
      if (!check.ok) {
        console.warn("[uploadImageFromUrl] rejected image:", check.reason, trimmed);
        return null;
      }
    }

    return await uploadImageBuffer(bytes, contentType, storagePathOrOptions);
  } catch (error) {
    console.error(
      "uploadImageFromUrl fetch error:",
      error instanceof Error ? error.message : error
    );
    return null;
  }
}

export type UploadedArticleMedia = {
  coverImage: string | null;
  uploadedImages: string[];
};

export type UploadedMedia = {
  coverImage: string | null;
  uploadedImages: string[];
};

export async function uploadImagesFromUrls(
  imageUrls: string[],
  options: {
    folder: "articles" | "events" | "news";
    slugHint: string;
    maxImages?: number;
  }
): Promise<UploadedMedia> {
  const safeSlug = safePathSegment(options.slugHint) || "icerik";
  const maxImages = options.maxImages ?? 4;
  const uploadedImages: string[] = [];

  for (let i = 0; i < imageUrls.length && i < maxImages; i++) {
    const fileSlug = i === 0 ? safeSlug : `${safeSlug}-${i + 1}`;
    const publicUrl = await uploadImageFromUrl(
      imageUrls[i],
      `${options.folder}/${fileSlug}`
    );

    if (publicUrl) {
      uploadedImages.push(publicUrl);
    }
  }

  return {
    coverImage: uploadedImages[0] ?? null,
    uploadedImages,
  };
}

export async function uploadArticleImagesFromUrls(
  imageUrls: string[],
  slugHint: string,
  options?: { maxImages?: number }
): Promise<UploadedArticleMedia> {
  return uploadImagesFromUrls(imageUrls, {
    folder: "articles",
    slugHint,
    maxImages: options?.maxImages ?? 6,
  });
}

export async function uploadEventImagesFromUrls(
  imageUrls: string[],
  slugHint: string
): Promise<UploadedMedia> {
  return uploadImagesFromUrls(imageUrls, {
    folder: "events",
    slugHint,
    maxImages: 2,
  });
}

export function isSupabaseStorageUrl(url?: string | null): boolean {
  if (!url) return false;
  return (
    url.includes("/storage/v1/object/public/media") ||
    url.includes("/storage/v1/object/authenticated/media")
  );
}

export function isStoredCleanWebpUrl(url?: string | null): boolean {
  if (!url) return false;
  const clean = url.split("#")[0];
  return isSupabaseStorageUrl(clean) && /\.webp(\?|$)/i.test(clean);
}

export async function ensureStoredCoverImage(
  url: string | null | undefined,
  folder: "news" | "events" | "articles" | "places" | "columns" | "authors" | "uploads",
  slugHint?: string
): Promise<string | null> {
  if (!url || !url.trim()) return null;
  const parsed = parseCoverImage(url);
  const trimmed = parsed.src;
  if (!trimmed) return null;

  const reapplyPosition = (finalBaseUrl: string) =>
    parsed.hasCustomPosition
      ? formatCoverImageUrl(finalBaseUrl, parsed.x, parsed.y, true)
      : finalBaseUrl;

  // Explicitly reject web fonts or non-image file formats
  if (/\.(woff2?|ttf|eot|otf|svg|html?|php)(\?|#|$)/i.test(trimmed) || /\/fonts?\//i.test(trimmed)) {
    return null;
  }

  const safeSlug = safePathSegment(slugHint || "kapak") || "kapak";
  const expectedSuffix = `/${folder}/${safeSlug}.webp`;

  // Skip only if already stored in our Supabase storage as a clean .webp named after this slug
  const urlWithoutQuery = trimmed.split("?")[0];
  if (isStoredCleanWebpUrl(trimmed) && urlWithoutQuery.endsWith(expectedSuffix)) {
    return reapplyPosition(trimmed);
  }

  // Download external (or differently-named) URL, strip EXIF, convert to WebP, and save as <folder>/<slug>.webp
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    const storagePath = `${folder}/${safeSlug}`;
    const storedUrl = await uploadImageFromUrl(trimmed, storagePath);
    return reapplyPosition(storedUrl || trimmed);
  }

  return reapplyPosition(trimmed);
}
