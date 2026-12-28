/**
 * Render a 1080x1920 vertical Reels / YouTube Shorts MP4 using FFmpeg + sharp.
 *
 * Usage:
 *   npm run social:render-video -- --post-id=<uuid>
 *   npm run social:render-video -- --json=./scratch/sample-post.json --out=./scratch/out.mp4
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp, { type OverlayOptions } from "sharp";
import {
  BRAND_THEMES,
  type SocialPostRecord,
  type SocialSlide,
  type SocialThemeVariant,
} from "@/lib/social/brand-kit";
import { parseCoverImage } from "@/lib/media/cover-position";
import {
  MEDIA_BUCKET,
  getMediaPublicUrl,
  getSupabaseAdminClient,
  safePathSegment,
} from "@/lib/storage/upload-image-from-url";

const WIDTH = 1080;
const HEIGHT = 1920;
const FPS = 30;
const XFADE_DURATION = 0.5;

function parseArg(name: string): string | null {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length).trim() : null;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function probeDurationSeconds(filePath: string): number {
  try {
    const out = execFileSync(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        filePath,
      ],
      { encoding: "utf8" }
    ).trim();
    const val = Number.parseFloat(out);
    return Number.isFinite(val) && val > 1 ? val : 0;
  } catch {
    return 0;
  }
}

async function loadBrandLogoBuffer(
  variant: "light" | "dark"
): Promise<{ buffer: Buffer; width: number; height: number } | null> {
  let raw: Buffer | null = null;
  try {
    const supabaseAdmin = await getSupabaseAdminClient();
    const { data } = await supabaseAdmin.storage
      .from("site-settings")
      .download("settings/branding.json");
    if (data) {
      const parsed = JSON.parse(await data.text()) as {
        logoUrl?: string | null;
        darkLogoUrl?: string | null;
      };
      const targetUrl =
        variant === "dark"
          ? parsed.darkLogoUrl || parsed.logoUrl
          : parsed.logoUrl || parsed.darkLogoUrl;
      if (targetUrl && /^https?:\/\//i.test(targetUrl)) {
        raw = await downloadBuffer(targetUrl);
      }
    }
  } catch {
    // fallback below
  }

  if (!raw) {
    const fallbackPath = join(process.cwd(), "public", "icon.png");
    if (existsSync(fallbackPath)) {
      raw = readFileSync(fallbackPath);
    }
  }
  if (!raw) return null;

  try {
    const { data, info } = await sharp(raw, { failOn: "none" })
      .rotate()
      .resize({ height: 58, fit: "inside", withoutEnlargement: true })
      .png()
      .toBuffer({ resolveWithObject: true });
    return { buffer: data, width: info.width, height: info.height };
  } catch {
    return null;
  }
}

async function renderSlidePng(
  outPath: string,
  slide: SocialSlide,
  index: number,
  total: number,
  themeVariant: SocialThemeVariant,
  coverBuffer: Buffer | null,
  logo: { buffer: Buffer; width: number; height: number } | null
) {
  const palette = BRAND_THEMES[coverBuffer && themeVariant === "light" ? "dark_seal" : themeVariant];
  const badge = escapeXml((slide.badge || "KÜLTÜR & SANAT").toUpperCase());
  const titleLines = wrapLines(slide.title || "Seni de Bekleriz", 20, 4).map(escapeXml);
  const bodyLines = slide.body ? wrapLines(slide.body, 32, 5).map(escapeXml) : [];

  const titleStartY = bodyLines.length > 0 ? 1120 : 1240;
  const bodyStartY = titleStartY + titleLines.length * 88 + 44;

  const overlaySvg = `
<svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${palette.bgAlt}" />
      <stop offset="100%" stop-color="${palette.bg}" />
    </linearGradient>
    <linearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#060606" stop-opacity="${coverBuffer ? "0.52" : "0"}" />
      <stop offset="40%" stop-color="#060606" stop-opacity="${coverBuffer ? "0.22" : "0"}" />
      <stop offset="100%" stop-color="#060606" stop-opacity="${coverBuffer ? "0.94" : "0"}" />
    </linearGradient>
  </defs>
  ${coverBuffer ? "" : `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bgGrad)" />`}
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#scrim)" />
  ${
    coverBuffer
      ? ""
      : `<rect x="44" y="44" width="${WIDTH - 88}" height="${HEIGHT - 88}" rx="32" fill="none" stroke="${palette.gold}" stroke-opacity="0.45" stroke-width="3" />`
  }
  <rect x="84" y="130" width="440" height="62" rx="31" fill="${palette.badgeBg}" />
  <text x="116" y="170" font-family="DejaVu Sans, sans-serif" font-size="24" font-weight="700" fill="${palette.badgeText}" letter-spacing="1.5">${badge}</text>
  <text x="${WIDTH - 88}" y="170" text-anchor="end" font-family="DejaVu Sans, sans-serif" font-size="26" font-weight="700" fill="${coverBuffer ? "#FBBF24" : palette.gold}">${index + 1} / ${total}</text>

  <rect x="84" y="${titleStartY - 88}" width="104" height="8" rx="4" fill="${coverBuffer ? "#FBBF24" : palette.primary}" />
  ${titleLines
    .map(
      (line, i) =>
        `<text x="84" y="${titleStartY + i * 88}" font-family="DejaVu Sans, sans-serif" font-size="72" font-weight="800" fill="${coverBuffer ? "#FFFFFF" : palette.text}">${line}</text>`
    )
    .join("\n")}
  ${bodyLines
    .map(
      (line, i) =>
        `<text x="84" y="${bodyStartY + i * 48}" font-family="DejaVu Sans, sans-serif" font-size="34" font-weight="500" fill="${coverBuffer ? "#E2E8F0" : palette.muted}">${line}</text>`
    )
    .join("\n")}
  <line x1="84" y1="${HEIGHT - 165}" x2="${WIDTH - 84}" y2="${HEIGHT - 165}" stroke="${coverBuffer ? "#FFFFFF" : palette.border}" stroke-opacity="0.32" stroke-width="2" />
  ${
    logo
      ? ""
      : `<text x="84" y="${HEIGHT - 110}" font-family="DejaVu Sans, sans-serif" font-size="28" font-weight="700" fill="${coverBuffer ? "#FBBF24" : palette.gold}" letter-spacing="2">SENİ DE BEKLERİZ</text>`
  }
  <text x="${WIDTH - 84}" y="${HEIGHT - 110}" text-anchor="end" font-family="DejaVu Sans, sans-serif" font-size="24" fill="${coverBuffer ? "#CBD5E1" : palette.muted}">senidebekleriz.com</text>
</svg>`.trim();

  const overlayBuf = Buffer.from(overlaySvg);
  const composites: OverlayOptions[] = [{ input: overlayBuf, top: 0, left: 0 }];
  if (logo) {
    composites.push({ input: logo.buffer, top: HEIGHT - 144, left: 84 });
  }

  if (coverBuffer) {
    await sharp(coverBuffer, { failOn: "none" })
      .rotate()
      .resize(WIDTH, HEIGHT, { fit: "cover", position: "center" })
      .composite(composites)
      .png()
      .toFile(outPath);
  } else if (logo) {
    await sharp(overlayBuf)
      .composite([{ input: logo.buffer, top: HEIGHT - 144, left: 84 }])
      .png()
      .toFile(outPath);
  } else {
    await sharp(overlayBuf).png().toFile(outPath);
  }
}

async function downloadBuffer(url: string): Promise<Buffer | null> {
  try {
    const clean = parseCoverImage(url).src;
    if (!clean) return null;
    const res = await fetch(clean, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  }
}

async function main() {
  const postId = parseArg("post-id");
  const jsonPath = parseArg("json");
  const outOverride = parseArg("out");

  if (!postId && !jsonPath) {
    console.error("Kullanım: npm run social:render-video -- --post-id=<uuid> | --json=<path>");
    process.exit(1);
  }

  let post: Partial<SocialPostRecord>;
  let supabaseAdmin: Awaited<ReturnType<typeof getSupabaseAdminClient>> | null = null;

  if (jsonPath) {
    post = JSON.parse(readFileSync(jsonPath, "utf8")) as Partial<SocialPostRecord>;
  } else {
    supabaseAdmin = await getSupabaseAdminClient();
    const { data, error } = await supabaseAdmin
      .from("social_posts")
      .select("*")
      .eq("id", postId!)
      .single();

    if (error || !data) {
      throw new Error(`social_posts kaydı bulunamadı: ${error?.message || postId}`);
    }
    post = data as SocialPostRecord;
  }

  const workDir = mkdtempSync(join(tmpdir(), "sdb-video-"));
  try {
    const slides: SocialSlide[] =
      Array.isArray(post.slides_json) && post.slides_json.length > 0
        ? post.slides_json
        : [{ badge: "KÜLTÜR & SANAT", title: post.headline || "Seni de Bekleriz", body: post.caption?.slice(0, 160) }];

    const coverBuf = post.cover_image_url ? await downloadBuffer(post.cover_image_url) : null;
    const themeVariant: SocialThemeVariant = post.theme_variant || "dark_seal";
    const logoVariant = coverBuf || themeVariant === "dark_seal" ? "dark" : "light";
    const logo = await loadBrandLogoBuffer(logoVariant);

    const slidePaths: string[] = [];
    for (let i = 0; i < slides.length; i++) {
      const p = join(workDir, `slide-${i}.png`);
      await renderSlidePng(p, slides[i], i, slides.length, themeVariant, coverBuf, logo);
      slidePaths.push(p);
    }

    let audioPath: string | null = null;
    if (post.voiceover_audio_url) {
      const buf = await downloadBuffer(post.voiceover_audio_url);
      if (buf && buf.byteLength > 1000) {
        audioPath = join(workDir, "voiceover.mp3");
        writeFileSync(audioPath, buf);
      }
    }

    const audioDuration = audioPath ? probeDurationSeconds(audioPath) : 0;
    const totalTarget =
      audioDuration > 0 ? Math.max(audioDuration + 0.8, slides.length * 3.0) : slides.length * 4.2;
    const perSlide = Math.max(
      2.6,
      (totalTarget + XFADE_DURATION * Math.max(0, slidePaths.length - 1)) / slidePaths.length
    );

    const frameCount = Math.ceil(perSlide * FPS);
    const args: string[] = ["-y"];

    for (const p of slidePaths) {
      args.push("-loop", "1", "-t", perSlide.toFixed(2), "-i", p);
    }
    if (audioPath) {
      args.push("-i", audioPath);
    }

    const filterParts: string[] = [];
    for (let i = 0; i < slidePaths.length; i++) {
      // Gentle Ken Burns slow zoom (1.0 -> 1.07)
      filterParts.push(
        `[${i}:v]scale=1160:2062:force_original_aspect_ratio=increase,crop=1160:2062,` +
          `zoompan=z='min(zoom+0.0005,1.07)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':` +
          `d=${frameCount}:s=${WIDTH}x${HEIGHT}:fps=${FPS},setsar=1,format=yuv420p[v${i}]`
      );
    }

    let lastLabel = "v0";
    for (let i = 1; i < slidePaths.length; i++) {
      const offset = Math.max(0.1, i * (perSlide - XFADE_DURATION));
      const nextLabel = i === slidePaths.length - 1 ? "vout" : `vx${i}`;
      filterParts.push(
        `[${lastLabel}][v${i}]xfade=transition=fade:duration=${XFADE_DURATION}:offset=${offset.toFixed(2)}[${nextLabel}]`
      );
      lastLabel = nextLabel;
    }

    const finalVideoLabel = slidePaths.length === 1 ? "[v0]" : "[vout]";
    args.push("-filter_complex", filterParts.join(";"));
    args.push("-map", finalVideoLabel);

    if (audioPath) {
      args.push("-map", `${slidePaths.length}:a`, "-c:a", "aac", "-ar", "44100", "-b:a", "128k", "-shortest");
    } else {
      args.push("-an");
    }

    const outputPath = outOverride || join(workDir, "reel.mp4");
    args.push(
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "21",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      outputPath
    );

    execFileSync("ffmpeg", args, { stdio: "inherit" });

    if (outOverride && existsSync(outOverride)) {
      console.log(`Video oluşturuldu: ${outOverride}`);
      return;
    }

    if (supabaseAdmin && postId) {
      const mp4Buf = readFileSync(outputPath);
      const safeSlug = safePathSegment(post.source_slug || post.headline || "reel") || "reel";
      const storagePath = `social/videos/${safeSlug}-${Date.now().toString(36)}.mp4`;

      const { error: uploadErr } = await supabaseAdmin.storage
        .from(MEDIA_BUCKET)
        .upload(storagePath, mp4Buf, {
          contentType: "video/mp4",
          upsert: true,
        });

      if (uploadErr) throw new Error(`MP4 yükleme hatası: ${uploadErr.message}`);

      const publicUrl = getMediaPublicUrl(storagePath);
      const nextMedia = Array.from(new Set([...(post.media_urls || []), publicUrl]));

      await supabaseAdmin
        .from("social_posts")
        .update({
          media_urls: nextMedia,
          status: post.status === "draft" ? "ready" : post.status,
          updated_at: new Date().toISOString(),
        })
        .eq("id", postId);

      console.log(`Video Supabase Storage'a yüklendi: ${publicUrl}`);
    }
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error("render-social-video hatası:", err);
  process.exit(1);
});
