import { NextRequest, NextResponse } from "next/server";
import { getAdminUser, unauthorizedResponse } from "@/lib/auth/admin";
import { isValidSocialFormat, isValidSocialTheme } from "@/lib/social/brand-kit";
import {
  renderAndSaveSocialCard,
  renderSocialCardImageResponse,
  type RenderCardInput,
} from "@/lib/social/render-card-buffer";

export const runtime = "nodejs";
export const maxDuration = 30;

function parseInputFromParams(sp: URLSearchParams): RenderCardInput {
  const rawFormat = sp.get("format") || "ig_feed";
  const rawTheme = sp.get("theme") || "light";
  const slideIndex = Number(sp.get("slideIndex") || "0");
  const slideTotal = Number(sp.get("slideTotal") || "0");

  return {
    format: isValidSocialFormat(rawFormat) ? rawFormat : "ig_feed",
    theme: isValidSocialTheme(rawTheme) ? rawTheme : "light",
    headline: (sp.get("headline") || "Seni de Bekleriz").slice(0, 140),
    subtitle: (sp.get("subtitle") || "").slice(0, 240),
    badge: (sp.get("badge") || "KÜLTÜR & SANAT").slice(0, 48),
    footerMeta: (sp.get("footerMeta") || "senidebekleriz.com").slice(0, 64),
    coverUrl: sp.get("coverUrl") || null,
    slideIndex: Number.isFinite(slideIndex) && slideIndex > 0 ? slideIndex : undefined,
    slideTotal: Number.isFinite(slideTotal) && slideTotal > 0 ? slideTotal : undefined,
    save: sp.get("save") === "1" || sp.get("save") === "true",
  };
}

export async function GET(req: NextRequest) {
  const user = await getAdminUser();
  if (!user) return unauthorizedResponse();

  try {
    const input = parseInputFromParams(req.nextUrl.searchParams);
    if (input.save) {
      const saved = await renderAndSaveSocialCard(input);
      return NextResponse.json(saved);
    }
    return await renderSocialCardImageResponse(input);
  } catch (err) {
    console.error("render-card GET error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Kart üretilemedi" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const user = await getAdminUser();
  if (!user) return unauthorizedResponse();

  try {
    const body = (await req.json()) as Partial<RenderCardInput>;
    const rawFormat = String(body.format || "ig_feed");
    const rawTheme = String(body.theme || "light");

    const input: RenderCardInput = {
      format: isValidSocialFormat(rawFormat) ? rawFormat : "ig_feed",
      theme: isValidSocialTheme(rawTheme) ? rawTheme : "light",
      headline: String(body.headline || "Seni de Bekleriz").slice(0, 140),
      subtitle: body.subtitle ? String(body.subtitle).slice(0, 240) : "",
      badge: body.badge ? String(body.badge).slice(0, 48) : "KÜLTÜR & SANAT",
      footerMeta: body.footerMeta ? String(body.footerMeta).slice(0, 64) : "senidebekleriz.com",
      coverUrl: body.coverUrl || null,
      slideIndex: body.slideIndex,
      slideTotal: body.slideTotal,
      save: body.save ?? true,
    };

    if (input.save) {
      const saved = await renderAndSaveSocialCard(input);
      return NextResponse.json(saved);
    }
    return await renderSocialCardImageResponse(input);
  } catch (err) {
    console.error("render-card POST error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Kart üretilemedi" },
      { status: 500 }
    );
  }
}
