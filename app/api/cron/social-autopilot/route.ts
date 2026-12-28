import { NextResponse } from "next/server";
import { authorizeCronRequest } from "@/lib/auth/cron";
import { runSocialAutopilot } from "@/lib/social/autopilot";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request: Request) {
  if (!authorizeCronRequest(request)) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  }

  try {
    const url = new URL(request.url);
    const limitParam = Number(url.searchParams.get("limit") || "1");
    const limit = Number.isFinite(limitParam) ? Math.min(3, Math.max(0, limitParam)) : 1;

    const result = await runSocialAutopilot({
      limit,
      generateVoiceover: true,
      publishScheduled: true,
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Sosyal medya oto-pilot hatası",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  return GET(request);
}
