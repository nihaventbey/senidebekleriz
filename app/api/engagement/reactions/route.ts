import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getContentReactionCounts } from "@/lib/data/reactions";
import {
  isUuid,
  isValidReactionContentType,
  isValidReactionKey,
} from "@/lib/reading/reactions-config";

const RATE_WINDOW_MS = 10_000;
const RATE_MAX_PER_WINDOW = 20;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  if (ipHits.size > 3000) {
    for (const [k, v] of ipHits.entries()) {
      if (now > v.resetAt) ipHits.delete(k);
    }
  }
  const existing = ipHits.get(ip);
  if (!existing || now > existing.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (existing.count >= RATE_MAX_PER_WINDOW) return false;
  existing.count += 1;
  return true;
}

export async function GET(req: NextRequest) {
  const type = req.nextUrl.searchParams.get("type");
  const id = req.nextUrl.searchParams.get("id");

  if (!isValidReactionContentType(type) || !isUuid(id)) {
    return NextResponse.json(
      { error: "Geçersiz parametreler" },
      { status: 400 }
    );
  }

  const counts = await getContentReactionCounts(type, id.trim());
  return NextResponse.json({ counts });
}

export async function POST(req: NextRequest) {
  const forwarded = req.headers.get("x-forwarded-for") || "";
  const ip = forwarded.split(",")[0]?.trim() || "anon";
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { error: "Çok fazla istek, lütfen biraz bekleyin." },
      { status: 429 }
    );
  }

  let body: {
    type?: unknown;
    id?: unknown;
    key?: unknown;
    action?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  }

  if (
    !isValidReactionContentType(body.type) ||
    !isUuid(body.id) ||
    !isValidReactionKey(body.key) ||
    (body.action !== "add" && body.action !== "remove")
  ) {
    return NextResponse.json(
      { error: "Geçersiz tepki verisi" },
      { status: 400 }
    );
  }

  const delta = body.action === "add" ? 1 : -1;

  const { data, error } = await supabaseAdmin.rpc("toggle_content_reaction", {
    p_content_type: body.type,
    p_content_id: body.id.trim(),
    p_reaction_key: body.key,
    p_delta: delta,
  });

  if (error) {
    if (
      error.code === "42883" ||
      error.code === "42P01" ||
      error.code === "PGRST202"
    ) {
      return NextResponse.json({ ok: true, count: null, persisted: false });
    }
    console.error("POST /api/engagement/reactions error:", error.message);
    return NextResponse.json({ error: "Kaydedilemedi" }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    count: typeof data === "number" ? data : null,
    persisted: true,
  });
}
