import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/reading/reactions-config";

const BOT_UA_REGEX =
  /(bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|twitterbot|whatsapp|telegrambot|pingdom|uptime)/i;

const VIEW_COOLDOWN_MS = 60_000;
const recentViews = new Map<string, number>();

function pruneCooldownMap(now: number) {
  if (recentViews.size < 2000) return;
  for (const [k, ts] of recentViews.entries()) {
    if (now - ts > VIEW_COOLDOWN_MS) recentViews.delete(k);
  }
}

export async function POST(req: NextRequest) {
  const ua = req.headers.get("user-agent") || "";
  if (BOT_UA_REGEX.test(ua)) {
    return NextResponse.json({ ok: true, skipped: "bot" });
  }

  let body: { newsId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  }

  if (!isUuid(body.newsId)) {
    return NextResponse.json({ error: "Geçersiz haber kimliği" }, { status: 400 });
  }

  const newsId = body.newsId.trim();
  const forwarded = req.headers.get("x-forwarded-for") || "";
  const ip = forwarded.split(",")[0]?.trim() || "anon";
  const key = `${ip}:${newsId}`;
  const now = Date.now();
  pruneCooldownMap(now);

  const last = recentViews.get(key);
  if (last && now - last < VIEW_COOLDOWN_MS) {
    return NextResponse.json({ ok: true, skipped: "cooldown" });
  }
  recentViews.set(key, now);

  const { error } = await supabaseAdmin.rpc("increment_news_view", {
    p_news_id: newsId,
  });

  if (error) {
    if (
      error.code === "42883" ||
      error.code === "42703" ||
      error.code === "PGRST202"
    ) {
      return NextResponse.json({ ok: true, skipped: "migration_pending" });
    }
    console.error("POST /api/engagement/view error:", error.message);
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
