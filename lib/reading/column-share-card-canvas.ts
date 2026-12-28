import { getAuthorInitials } from "@/lib/columns/categories";
import { computeFocalCropRect } from "@/lib/columns/og-image";
import { parseCoverImage } from "@/lib/media/cover-position";

export type ShareCardRatio = "9:16" | "16:9";
export type ShareCardTheme = "paper" | "dark";

export type ColumnShareCardInput = {
  title: string;
  slug: string;
  summary?: string | null;
  subtitle?: string | null;
  categoryLabel: string;
  readingMinutes?: number | null;
  publishedAt?: string | null;
  authorName?: string | null;
  authorRole?: string | null;
  authorAvatarUrl?: string | null;
  coverImage?: string | null;
  ratio: ShareCardRatio;
  theme: ShareCardTheme;
};

export function getShareCardDimensions(ratio: ShareCardRatio): {
  width: number;
  height: number;
} {
  return ratio === "9:16"
    ? { width: 1080, height: 1920 }
    : { width: 1920, height: 1080 };
}

export function formatShareCardFilename(
  slug: string,
  ratio: ShareCardRatio
): string {
  const safeSlug = (slug || "kose-yazisi")
    .trim()
    .replace(/[^a-z0-9-]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  const ratioToken = ratio === "9:16" ? "9x16" : "16x9";
  return `senidebekleriz-${safeSlug || "kose"}-${ratioToken}.png`;
}

function formatDateTr(iso?: string | null): string {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  const words = cleaned.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function clampLines(lines: string[], maxLines: number): string[] {
  if (lines.length <= maxLines) return lines;
  const head = lines.slice(0, maxLines - 1);
  const last = lines[maxLines - 1].replace(/[.,;:…\s]+$/, "");
  return [...head, `${last}…`];
}

function drawCoverImageWithFocal(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  focalX: number,
  focalY: number
) {
  const rect = computeFocalCropRect(
    img.naturalWidth || img.width,
    img.naturalHeight || img.height,
    dw,
    dh,
    focalX,
    focalY
  );
  ctx.drawImage(img, rect.left, rect.top, rect.width, rect.height, dx, dy, dw, dh);
}

function drawContainedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  maxW: number,
  maxH: number,
  align: "left" | "center" = "left"
): { width: number; height: number } {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const scale = Math.min(maxW / iw, maxH / ih);
  const drawW = Math.round(iw * scale);
  const drawH = Math.round(ih * scale);
  const drawX = align === "center" ? Math.round(x + (maxW - drawW) / 2) : x;
  const drawY = Math.round(y + (maxH - drawH) / 2);
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  return { width: drawW, height: drawH };
}

async function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  if (typeof window === "undefined" || !src) return null;
  try {
    const isSameOrigin =
      src.startsWith("/") || src.startsWith(window.location.origin);
    if (isSameOrigin) {
      const res = await fetch(src, { cache: "force-cache" });
      if (!res.ok) return null;
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      try {
        const img = await new Promise<HTMLImageElement | null>((resolve) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => resolve(null);
          el.src = objUrl;
        });
        return img;
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    }

    return await new Promise<HTMLImageElement | null>((resolve) => {
      const el = new Image();
      el.crossOrigin = "anonymous";
      const timeout = window.setTimeout(() => resolve(null), 5000);
      el.onload = () => {
        window.clearTimeout(timeout);
        resolve(el);
      };
      el.onerror = () => {
        window.clearTimeout(timeout);
        resolve(null);
      };
      el.src = src;
    });
  } catch {
    return null;
  }
}

type ThemePalette = {
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  ambientAlpha: number;
  cardBg: string;
  cardBorder: string;
  cardShadow: string;
  fg: string;
  muted: string;
  accent: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  divider: string;
  avatarBg: string;
  avatarBorder: string;
  avatarText: string;
  kickerText: string;
};

function getPalette(theme: ShareCardTheme): ThemePalette {
  if (theme === "dark") {
    return {
      bgStart: "#091211",
      bgMid: "#0f201e",
      bgEnd: "#070d0d",
      ambientAlpha: 0.22,
      cardBg: "#131c1b",
      cardBorder: "rgba(255, 255, 255, 0.14)",
      cardShadow: "rgba(0, 0, 0, 0.45)",
      fg: "#f7f4ee",
      muted: "rgba(247, 244, 238, 0.68)",
      accent: "#4ecdc4",
      badgeBg: "rgba(217, 155, 72, 0.18)",
      badgeBorder: "rgba(217, 155, 72, 0.45)",
      badgeText: "#f3c77e",
      divider: "rgba(255, 255, 255, 0.12)",
      avatarBg: "rgba(78, 205, 196, 0.16)",
      avatarBorder: "rgba(78, 205, 196, 0.42)",
      avatarText: "#7de2db",
      kickerText: "rgba(247, 244, 238, 0.72)",
    };
  }
  return {
    bgStart: "#f4ecdc",
    bgMid: "#ebe0c9",
    bgEnd: "#e1d3b6",
    ambientAlpha: 0.12,
    cardBg: "#fffdf8",
    cardBorder: "rgba(43, 33, 24, 0.12)",
    cardShadow: "rgba(43, 33, 24, 0.16)",
    fg: "#1f1912",
    muted: "#5f5041",
    accent: "#8c3f19",
    badgeBg: "rgba(180, 94, 28, 0.12)",
    badgeBorder: "rgba(180, 94, 28, 0.30)",
    badgeText: "#8a4211",
    divider: "rgba(43, 33, 24, 0.12)",
    avatarBg: "rgba(140, 63, 25, 0.12)",
    avatarBorder: "rgba(140, 63, 25, 0.28)",
    avatarText: "#8c3f19",
    kickerText: "#5f4c3a",
  };
}

function drawBadgeAndMeta(
  ctx: CanvasRenderingContext2D,
  palette: ThemePalette,
  x: number,
  y: number,
  categoryLabel: string,
  readingMinutes?: number | null,
  scale = 1
): number {
  const fontSize = Math.round(23 * scale);
  const padX = Math.round(22 * scale);
  const pillH = Math.round(46 * scale);

  ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
  const textW = ctx.measureText(categoryLabel).width;
  const pillW = Math.round(textW + padX * 2);

  drawRoundedRectPath(ctx, x, y, pillW, pillH, pillH / 2);
  ctx.fillStyle = palette.badgeBg;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = palette.badgeBorder;
  ctx.stroke();

  ctx.fillStyle = palette.badgeText;
  ctx.textBaseline = "middle";
  ctx.fillText(categoryLabel, x + padX, y + pillH / 2 + 1);

  if (readingMinutes && readingMinutes > 0) {
    ctx.fillStyle = palette.muted;
    ctx.font = `500 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(`${readingMinutes} dk okuma`, x + pillW + Math.round(20 * scale), y + pillH / 2 + 1);
  }

  ctx.textBaseline = "top";
  return pillH;
}

function drawAuthorFooter(
  ctx: CanvasRenderingContext2D,
  palette: ThemePalette,
  params: {
    x: number;
    y: number;
    width: number;
    authorName?: string | null;
    authorAvatar?: HTMLImageElement | null;
    avatarFocalX: number;
    avatarFocalY: number;
    dateLabel: string;
    scale?: number;
  }
) {
  const scale = params.scale ?? 1;
  const avatarSize = Math.round(74 * scale);
  const displayName = params.authorName?.trim() || "Seni de Bekleriz";

  // Divider line
  ctx.fillStyle = palette.divider;
  ctx.fillRect(params.x, params.y, params.width, 2);

  const rowCenterY = params.y + Math.round(30 * scale) + avatarSize / 2;

  // Avatar circle (photo or initials fallback)
  const cx = params.x + avatarSize / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, rowCenterY, avatarSize / 2, 0, Math.PI * 2);
  ctx.closePath();
  if (params.authorAvatar && params.authorAvatar.naturalWidth > 0) {
    ctx.clip();
    drawCoverImageWithFocal(
      ctx,
      params.authorAvatar,
      params.x,
      rowCenterY - avatarSize / 2,
      avatarSize,
      avatarSize,
      params.avatarFocalX,
      params.avatarFocalY
    );
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, rowCenterY, avatarSize / 2, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = palette.avatarBorder;
    ctx.stroke();
  } else {
    ctx.fillStyle = palette.avatarBg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = palette.avatarBorder;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = palette.avatarText;
    ctx.font = `700 ${Math.round(28 * scale)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(getAuthorInitials(displayName), cx, rowCenterY + 1);
    ctx.textAlign = "left";
  }

  // Name + Date
  const textX = params.x + avatarSize + Math.round(20 * scale);
  ctx.textBaseline = "middle";
  ctx.fillStyle = palette.fg;
  ctx.font = `700 ${Math.round(28 * scale)}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(
    displayName,
    textX,
    params.dateLabel ? rowCenterY - Math.round(14 * scale) : rowCenterY
  );
  if (params.dateLabel) {
    ctx.fillStyle = palette.muted;
    ctx.font = `500 ${Math.round(22 * scale)}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(params.dateLabel, textX, rowCenterY + Math.round(18 * scale));
  }

  // Right CTA matching site ColumnCard ("Oku →")
  ctx.fillStyle = palette.accent;
  ctx.font = `700 ${Math.round(25 * scale)}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = "right";
  ctx.fillText("Oku →", params.x + params.width, rowCenterY);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
}

/**
 * Renders a 9:16 (1080×1920 Story) or 16:9 (1920×1080 Landscape) editorial
 * preview card matching the on-site `ColumnCard` visual language.
 * Fetches the cover image via the same-origin `/api/og/kose/[slug]?mode=cover`
 * proxy so canvas export never fails on CORS.
 */
export async function renderColumnShareCardBlob(
  input: ColumnShareCardInput
): Promise<Blob | null> {
  if (typeof document === "undefined") return null;

  const { width, height } = getShareCardDimensions(input.ratio);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const palette = getPalette(input.theme);
  const parsedCover = parseCoverImage(input.coverImage);
  const parsedAvatar = parseCoverImage(input.authorAvatarUrl);

  const [coverImg, avatarImg, brandLogoImg] = await Promise.all([
    input.slug
      ? loadImageSafe(`/api/og/kose/${encodeURIComponent(input.slug)}?mode=cover`)
      : Promise.resolve(null),
    parsedAvatar.src ? loadImageSafe(parsedAvatar.src) : Promise.resolve(null),
    loadImageSafe(`/api/brand-logo?variant=${input.theme === "dark" ? "dark" : "light"}`),
  ]);

  const dateLabel = formatDateTr(input.publishedAt);
  const snippetRaw = (input.subtitle || input.summary || "").trim();
  const snippet = snippetRaw && snippetRaw !== input.title.trim() ? snippetRaw : "";

  // Backdrop gradient
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, palette.bgStart);
  bg.addColorStop(0.55, palette.bgMid);
  bg.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient blurred cover reflection behind card
  if (coverImg) {
    ctx.save();
    ctx.globalAlpha = palette.ambientAlpha;
    if ("filter" in ctx) {
      ctx.filter = "blur(46px)";
    }
    drawCoverImageWithFocal(
      ctx,
      coverImg,
      -40,
      -40,
      width + 80,
      height + 80,
      parsedCover.x,
      parsedCover.y
    );
    ctx.restore();
  }

  // Soft warm accent radial glow
  const glow = ctx.createRadialGradient(
    width * 0.18,
    height * 0.14,
    20,
    width * 0.18,
    height * 0.14,
    Math.max(width, height) * 0.45
  );
  glow.addColorStop(
    0,
    input.theme === "dark" ? "rgba(78, 205, 196, 0.18)" : "rgba(180, 94, 28, 0.12)"
  );
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  if (input.ratio === "9:16") {
    // Top Story Safe Zone Brand Header (real logo when loaded)
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    if (brandLogoImg) {
      drawContainedImage(ctx, brandLogoImg, (width - 380) / 2, 134, 380, 82, "center");
      ctx.fillStyle = palette.kickerText;
      ctx.font = "600 20px system-ui, -apple-system, sans-serif";
      ctx.fillText("KÖŞE & DERGİ", width / 2, 228);
    } else {
      ctx.fillStyle = palette.accent;
      ctx.font = "700 24px system-ui, -apple-system, sans-serif";
      ctx.fillText("SENİ DE BEKLERİZ", width / 2, 168);

      ctx.fillStyle = palette.kickerText;
      ctx.font = "600 20px system-ui, -apple-system, sans-serif";
      ctx.fillText("KÖŞE & DERGİ", width / 2, 206);
    }
    ctx.textAlign = "left";

    // Card Frame matching ColumnCard
    const cardX = 84;
    const cardW = width - cardX * 2;
    const cardH = coverImg ? 1240 : 980;
    const cardY = Math.round((height - cardH) / 2) + 18;
    const cardRadius = 46;

    // Shadow + Card Body
    ctx.save();
    ctx.shadowColor = palette.cardShadow;
    ctx.shadowBlur = 64;
    ctx.shadowOffsetY = 24;
    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, cardRadius);
    ctx.fillStyle = palette.cardBg;
    ctx.fill();
    ctx.restore();

    // Clip card contents
    ctx.save();
    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, cardRadius);
    ctx.clip();

    let cursorY = cardY;
    const padX = 64;
    const innerW = cardW - padX * 2;

    if (coverImg) {
      const imgH = 540;
      drawCoverImageWithFocal(
        ctx,
        coverImg,
        cardX,
        cardY,
        cardW,
        imgH,
        parsedCover.x,
        parsedCover.y
      );
      cursorY = cardY + imgH + 54;
    } else {
      // Subtle top accent stripe for text-only pieces
      ctx.fillStyle = palette.accent;
      ctx.fillRect(cardX, cardY, cardW, 12);
      cursorY = cardY + 76;
    }

    const badgeH = drawBadgeAndMeta(
      ctx,
      palette,
      cardX + padX,
      cursorY,
      input.categoryLabel,
      input.readingMinutes,
      1.05
    );
    cursorY += badgeH + 40;

    // Adaptive Serif Title
    const footerTopY = cardY + cardH - 168;
    let titleFontSize = 62;
    let titleLines: string[] = [];
    for (const candidate of [62, 56, 50, 46, 42]) {
      titleFontSize = candidate;
      ctx.font = `700 ${titleFontSize}px Georgia, 'Times New Roman', serif`;
      titleLines = wrapCanvasText(ctx, input.title, innerW);
      if (titleLines.length <= 3) break;
    }
    titleLines = clampLines(titleLines, 3);
    const titleLH = Math.round(titleFontSize * 1.18);
    ctx.fillStyle = palette.fg;
    ctx.font = `700 ${titleFontSize}px Georgia, 'Times New Roman', serif`;
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, cardX + padX, cursorY + idx * titleLH);
    });
    cursorY += titleLines.length * titleLH + 34;

    // Editorial italic summary with left accent bar
    if (snippet && cursorY < footerTopY - 80) {
      const availH = footerTopY - cursorY - 28;
      const snipFont = 31;
      const snipLH = Math.round(snipFont * 1.44);
      const maxSnipLines = Math.max(1, Math.min(4, Math.floor(availH / snipLH)));
      ctx.font = `italic 400 ${snipFont}px Georgia, 'Times New Roman', serif`;
      const snipLines = clampLines(
        wrapCanvasText(ctx, snippet, innerW - 30),
        maxSnipLines
      );
      if (snipLines.length > 0) {
        const blockH = snipLines.length * snipLH;
        ctx.fillStyle = palette.accent;
        ctx.globalAlpha = 0.6;
        ctx.fillRect(cardX + padX, cursorY + 4, 5, Math.max(28, blockH - 8));
        ctx.globalAlpha = 1;
        ctx.fillStyle = palette.muted;
        snipLines.forEach((line, idx) => {
          ctx.fillText(line, cardX + padX + 28, cursorY + idx * snipLH);
        });
      }
    }

    drawAuthorFooter(ctx, palette, {
      x: cardX + padX,
      y: footerTopY,
      width: innerW,
      authorName: input.authorName,
      authorAvatar: avatarImg,
      avatarFocalX: parsedAvatar.x,
      avatarFocalY: parsedAvatar.y,
      dateLabel,
      scale: 1,
    });

    ctx.restore();

    // Card border stroke
    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, cardRadius);
    ctx.lineWidth = 2;
    ctx.strokeStyle = palette.cardBorder;
    ctx.stroke();

    // Bottom Story Safe Zone CTA
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = palette.kickerText;
    ctx.font = "600 24px system-ui, -apple-system, sans-serif";
    ctx.fillText("Tamamını oku · senidebekleriz.com/kose", width / 2, height - 208);
    ctx.textAlign = "left";
  } else {
    // 16:9 (1920×1080) Landscape Card matching Featured ColumnCard
    const cardX = 96;
    const cardY = 104;
    const cardW = width - cardX * 2;
    const cardH = height - cardY * 2;
    const cardRadius = 42;

    ctx.save();
    ctx.shadowColor = palette.cardShadow;
    ctx.shadowBlur = 60;
    ctx.shadowOffsetY = 20;
    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, cardRadius);
    ctx.fillStyle = palette.cardBg;
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, cardRadius);
    ctx.clip();

    const hasCover = Boolean(coverImg);
    let contentX = cardX + 92;
    let contentW = cardW - 184;

    if (coverImg) {
      const splitW = Math.round(cardW * 0.49);
      drawCoverImageWithFocal(
        ctx,
        coverImg,
        cardX,
        cardY,
        splitW,
        cardH,
        parsedCover.x,
        parsedCover.y
      );
      contentX = cardX + splitW + 76;
      contentW = cardW - splitW - 152;
    } else {
      ctx.fillStyle = palette.accent;
      ctx.fillRect(cardX, cardY, cardW, 12);
    }

    // Small top brand logo (fallback to text)
    if (brandLogoImg) {
      const drawn = drawContainedImage(ctx, brandLogoImg, contentX, cardY + 52, 250, 48, "left");
      ctx.fillStyle = palette.cardBorder;
      ctx.fillRect(contentX + drawn.width + 18, cardY + 62, 2, 28);
      ctx.fillStyle = palette.accent;
      ctx.font = "700 18px system-ui, -apple-system, sans-serif";
      ctx.textBaseline = "middle";
      ctx.fillText("KÖŞE", contentX + drawn.width + 34, cardY + 76);
      ctx.textBaseline = "top";
    } else {
      ctx.fillStyle = palette.accent;
      ctx.font = "700 21px system-ui, -apple-system, sans-serif";
      ctx.fillText("SENİ DE BEKLERİZ · KÖŞE", contentX, cardY + 72);
    }

    let cursorY = cardY + 124;
    const badgeH = drawBadgeAndMeta(
      ctx,
      palette,
      contentX,
      cursorY,
      input.categoryLabel,
      input.readingMinutes,
      0.95
    );
    cursorY += badgeH + 38;

    const footerTopY = cardY + cardH - 160;

    let titleFontSize = hasCover ? 60 : 72;
    let titleLines: string[] = [];
    for (const candidate of hasCover ? [60, 54, 48, 44] : [72, 64, 56, 48]) {
      titleFontSize = candidate;
      ctx.font = `700 ${titleFontSize}px Georgia, 'Times New Roman', serif`;
      titleLines = wrapCanvasText(ctx, input.title, contentW);
      if (titleLines.length <= 3) break;
    }
    titleLines = clampLines(titleLines, 3);
    const titleLH = Math.round(titleFontSize * 1.15);
    ctx.fillStyle = palette.fg;
    ctx.font = `700 ${titleFontSize}px Georgia, 'Times New Roman', serif`;
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, contentX, cursorY + idx * titleLH);
    });
    cursorY += titleLines.length * titleLH + 30;

    if (snippet && cursorY < footerTopY - 70) {
      const availH = footerTopY - cursorY - 24;
      const snipFont = hasCover ? 28 : 32;
      const snipLH = Math.round(snipFont * 1.44);
      const maxSnipLines = Math.max(1, Math.min(3, Math.floor(availH / snipLH)));
      ctx.font = `italic 400 ${snipFont}px Georgia, 'Times New Roman', serif`;
      const snipLines = clampLines(
        wrapCanvasText(ctx, snippet, contentW - 28),
        maxSnipLines
      );
      if (snipLines.length > 0) {
        const blockH = snipLines.length * snipLH;
        ctx.fillStyle = palette.accent;
        ctx.globalAlpha = 0.6;
        ctx.fillRect(contentX, cursorY + 4, 5, Math.max(26, blockH - 8));
        ctx.globalAlpha = 1;
        ctx.fillStyle = palette.muted;
        snipLines.forEach((line, idx) => {
          ctx.fillText(line, contentX + 26, cursorY + idx * snipLH);
        });
      }
    }

    drawAuthorFooter(ctx, palette, {
      x: contentX,
      y: footerTopY,
      width: contentW,
      authorName: input.authorName,
      authorAvatar: avatarImg,
      avatarFocalX: parsedAvatar.x,
      avatarFocalY: parsedAvatar.y,
      dateLabel,
      scale: 0.95,
    });

    ctx.restore();

    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, cardRadius);
    ctx.lineWidth = 2;
    ctx.strokeStyle = palette.cardBorder;
    ctx.stroke();

    // Small domain signature outside bottom-right
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.fillStyle = palette.kickerText;
    ctx.font = "600 22px system-ui, -apple-system, sans-serif";
    ctx.fillText("senidebekleriz.com/kose", width - cardX, cardY + cardH + 26);
    ctx.textAlign = "left";
  }

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png", 0.95);
  });
}

export async function downloadColumnShareCardBlob(
  blob: Blob,
  slug: string,
  ratio: ShareCardRatio
): Promise<void> {
  const filename = formatShareCardFilename(slug, ratio);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function canShareFilesInBrowser(): boolean {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.share !== "function" ||
    typeof navigator.canShare !== "function" ||
    typeof File === "undefined"
  ) {
    return false;
  }
  try {
    const probe = new File([new Uint8Array([0])], "test.png", {
      type: "image/png",
    });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function shareColumnShareCardBlob(params: {
  blob: Blob;
  slug: string;
  ratio: ShareCardRatio;
  title: string;
  url: string;
}): Promise<"shared" | "downloaded" | "failed"> {
  try {
    const filename = formatShareCardFilename(params.slug, params.ratio);
    const file = new File([params.blob], filename, { type: "image/png" });

    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        await navigator.share({
          files: [file],
          title: params.title,
          text: `${params.title}\n${params.url}`,
        });
        return "shared";
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return "shared";
        }
      }
    }

    await downloadColumnShareCardBlob(params.blob, params.slug, params.ratio);
    return "downloaded";
  } catch {
    return "failed";
  }
}
