import { NextRequest, NextResponse } from "next/server";
import { getAdminUser, unauthorizedResponse } from "@/lib/auth/admin";
import {
  generateArticleDraft,
  type ArticleDepth,
  type ArticleType,
} from "@/lib/ai/generate-article";

export const runtime = "nodejs";
export const maxDuration = 120;

const VALID_TYPES = new Set<ArticleType>(["guide", "heritage", "list", "tips"]);
const VALID_DEPTHS = new Set<ArticleDepth>(["standard", "deep", "comprehensive"]);

export async function POST(request: NextRequest) {
  const user = await getAdminUser();
  if (!user) return unauthorizedResponse();

  try {
    const body = (await request.json()) as {
      topic?: string;
      cityName?: string;
      type?: ArticleType;
      depth?: ArticleDepth;
      sourceUrl?: string;
    };

    const topic = body.topic?.trim() || "";
    const sourceUrl = body.sourceUrl?.trim() || "";

    if (!topic && !sourceUrl) {
      return NextResponse.json(
        { error: "Konu veya kaynak URL gerekli" },
        { status: 400 }
      );
    }

    if (sourceUrl) {
      try {
        const parsed = new URL(sourceUrl);
        if (!["http:", "https:"].includes(parsed.protocol)) {
          return NextResponse.json({ error: "Geçersiz URL" }, { status: 400 });
        }
      } catch {
        return NextResponse.json({ error: "Geçersiz URL" }, { status: 400 });
      }
    }

    const type: ArticleType =
      body.type && VALID_TYPES.has(body.type) ? body.type : "guide";
    const depth: ArticleDepth =
      body.depth && VALID_DEPTHS.has(body.depth) ? body.depth : "deep";

    const draft = await generateArticleDraft({
      topic,
      cityName: body.cityName?.trim(),
      type,
      depth,
      sourceUrl: sourceUrl || undefined,
    });

    return NextResponse.json(draft);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "AI taslak oluşturulamadı";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
