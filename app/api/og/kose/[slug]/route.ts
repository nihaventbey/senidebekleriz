import { NextResponse } from "next/server";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { createElement } from "react";
import { getColumnBySlug } from "@/lib/data/columns";
import {
  COLUMN_CATEGORY_LABELS,
} from "@/lib/columns/categories";
import {
  COLUMN_OG_HEIGHT,
  COLUMN_OG_MAX_BYTES,
  COLUMN_OG_WIDTH,
  computeFocalCropRect,
  resolveColumnOgSourceImage,
} from "@/lib/columns/og-image";
import { parseCoverImage } from "@/lib/media/cover-position";
import { fetchPublicResource } from "@/lib/security/public-fetch";
import { loadBrandLogoDataUri } from "@/lib/social/card-assets";

export const runtime = "nodejs";

const MAX_SOURCE_BYTES = 12 * 1024 * 1024;
const CACHE_CONTROL =
  "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400";

function jpegResponse(buffer: Buffer | Uint8Array): NextResponse {
  const bytes = buffer instanceof Buffer ? buffer : Buffer.from(buffer);
  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": CACHE_CONTROL,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function encodeCompactOgJpeg(
  sourceBuffer: Buffer,
  focalX: number,
  focalY: number
): Promise<Buffer> {
  const { data: oriented, info } = await sharp(sourceBuffer, { failOn: "none" })
    .rotate()
    .toBuffer({ resolveWithObject: true });

  const crop = computeFocalCropRect(
    info.width,
    info.height,
    COLUMN_OG_WIDTH,
    COLUMN_OG_HEIGHT,
    focalX,
    focalY
  );

  const pipeline = () =>
    sharp(oriented)
      .extract(crop)
      .resize(COLUMN_OG_WIDTH, COLUMN_OG_HEIGHT, { fit: "fill" });

  for (const quality of [82, 72, 62, 54]) {
    const out = await pipeline()
      .jpeg({ quality, mozjpeg: true, progressive: true })
      .toBuffer();
    if (out.byteLength <= COLUMN_OG_MAX_BYTES || quality === 54) {
      return out;
    }
  }

  return pipeline().jpeg({ quality: 54, mozjpeg: true }).toBuffer();
}

async function renderTypographicOgJpeg(params: {
  title: string;
  categoryLabel: string;
  authorName?: string | null;
  summary?: string | null;
}): Promise<Buffer> {
  const brandLogo = await loadBrandLogoDataUri("light", 46);
  const displayTitle =
    params.title.length > 96
      ? `${params.title.slice(0, 93).trim()}…`
      : params.title;
  const displaySummary =
    params.summary && params.summary !== params.title
      ? params.summary.length > 150
        ? `${params.summary.slice(0, 147).trim()}…`
        : params.summary
      : "";

  const fontSize =
    displayTitle.length > 68 ? 50 : displayTitle.length > 42 ? 60 : 72;

  const element = createElement(
    "div",
    {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "56px 68px",
        background: "linear-gradient(135deg, #f7f1e3 0%, #efe5cf 58%, #e5d8bc 100%)",
        color: "#1f1912",
        fontFamily: "Georgia, serif",
      },
    },
    createElement(
      "div",
      {
        style: {
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
        },
      },
      createElement(
        "div",
        {
          style: {
            display: "flex",
            alignItems: "center",
            gap: "14px",
          },
        },
        brandLogo
          ? createElement("img", {
              src: brandLogo.dataUri,
              alt: "Seni de Bekleriz",
              width: brandLogo.width,
              height: brandLogo.height,
              style: {
                width: `${brandLogo.width}px`,
                height: `${brandLogo.height}px`,
                objectFit: "contain",
              },
            })
          : createElement("div", {
              style: {
                width: "12px",
                height: "12px",
                borderRadius: "999px",
                backgroundColor: "#8c3f19",
              },
            }),
        brandLogo
          ? createElement("div", {
              style: {
                width: "2px",
                height: "24px",
                backgroundColor: "rgba(43, 33, 24, 0.25)",
              },
            })
          : null,
        createElement(
          "span",
          {
            style: {
              fontSize: "19px",
              fontWeight: 700,
              letterSpacing: "0.18em",
              color: "#5f4936",
              textTransform: "uppercase",
              fontFamily: "sans-serif",
            },
          },
          brandLogo ? "KÖŞE" : "SENİ DE BEKLERİZ · KÖŞE"
        )
      ),
      createElement(
        "span",
        {
          style: {
            fontSize: "20px",
            fontWeight: 700,
            color: "#8c3f19",
            backgroundColor: "rgba(140, 63, 25, 0.12)",
            border: "1px solid rgba(140, 63, 25, 0.28)",
            borderRadius: "999px",
            padding: "8px 20px",
            fontFamily: "sans-serif",
          },
        },
        params.categoryLabel
      )
    ),
    createElement(
      "div",
      {
        style: {
          display: "flex",
          flexDirection: "column",
          gap: "20px",
          marginTop: "12px",
          marginBottom: "12px",
        },
      },
      createElement(
        "div",
        {
          style: {
            fontSize: `${fontSize}px`,
            fontWeight: 700,
            lineHeight: 1.12,
            letterSpacing: "-0.02em",
            color: "#1f1912",
          },
        },
        displayTitle
      ),
      displaySummary
        ? createElement(
            "div",
            {
              style: {
                fontSize: "26px",
                fontStyle: "italic",
                lineHeight: 1.4,
                color: "#4f3e2e",
                borderLeft: "4px solid #8c3f19",
                paddingLeft: "20px",
              },
            },
            displaySummary
          )
        : null
    ),
    createElement(
      "div",
      {
        style: {
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderTop: "1px solid rgba(43, 33, 24, 0.18)",
          paddingTop: "24px",
          width: "100%",
        },
      },
      createElement(
        "span",
        {
          style: {
            fontSize: "26px",
            fontWeight: 700,
            color: "#2b2118",
            fontFamily: "sans-serif",
          },
        },
        params.authorName || "Seni de Bekleriz Yayın Kurulu"
      ),
      createElement(
        "span",
        {
          style: {
            fontSize: "22px",
            fontWeight: 600,
            color: "#6b5744",
            fontFamily: "sans-serif",
          },
        },
        "senidebekleriz.com"
      )
    )
  );

  const imgRes = new ImageResponse(element, {
    width: COLUMN_OG_WIDTH,
    height: COLUMN_OG_HEIGHT,
  });
  const pngBuffer = Buffer.from(await imgRes.arrayBuffer());
  return sharp(pngBuffer)
    .jpeg({ quality: 86, mozjpeg: true, progressive: true })
    .toBuffer();
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const column = await getColumnBySlug(slug);
  if (!column) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const reqUrl = new URL(request.url);
  const mode = reqUrl.searchParams.get("mode");
  const rawSource = resolveColumnOgSourceImage(column.coverImage, column.content);
  const cover = parseCoverImage(rawSource);

  // Same-origin CORS-safe cover proxy for the browser 9:16 / 16:9 share card canvas
  if (mode === "cover") {
    if (!cover.src || !/^https?:\/\//i.test(cover.src)) {
      return new NextResponse("No cover image", { status: 404 });
    }
    try {
      const res = await fetchPublicResource(cover.src, {
        signal: AbortSignal.timeout(10000),
        maxBytes: MAX_SOURCE_BYTES,
      });
      if (!res.ok) {
        return new NextResponse("Cover fetch failed", { status: 502 });
      }
      const sourceBuf = Buffer.from(await res.arrayBuffer());
      const out = await sharp(sourceBuf, { failOn: "none" })
        .rotate()
        .resize({
          width: 1400,
          height: 1400,
          fit: "inside",
          withoutEnlargement: true,
        })
        .jpeg({ quality: 88, mozjpeg: true })
        .toBuffer();
      return jpegResponse(out);
    } catch {
      return new NextResponse("Cover decode failed", { status: 502 });
    }
  }

  // Primary OG mode: clean focal-cropped 1200x630 JPEG if an image exists
  if (cover.src && /^https?:\/\//i.test(cover.src)) {
    try {
      const res = await fetchPublicResource(cover.src, {
        signal: AbortSignal.timeout(10000),
        maxBytes: MAX_SOURCE_BYTES,
      });
      if (res.ok) {
        const sourceBuf = Buffer.from(await res.arrayBuffer());
        const out = await encodeCompactOgJpeg(sourceBuf, cover.x, cover.y);
        return jpegResponse(out);
      }
    } catch (err) {
      console.warn(
        "[OG] Column cover fetch/encode fallback to typographic card:",
        slug,
        err instanceof Error ? err.message : err
      );
    }
  }

  // Fallback OG mode: typographic 1200x630 editorial JPEG card
  const categoryLabel = COLUMN_CATEGORY_LABELS[column.category] || "Köşe";
  const fallbackJpeg = await renderTypographicOgJpeg({
    title: column.title,
    categoryLabel,
    authorName: column.author?.name || null,
    summary: column.subtitle || column.summary || null,
  });

  return jpegResponse(fallbackJpeg);
}
