import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSiteUrl } from "@/lib/agents/site";
import {
  SUBMISSION_TYPE_META,
  contactSubmissionSchema,
  generateReferenceCode,
  isHoneypotTriggered,
  normalizeTargetUrl,
} from "@/lib/submissions/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_PER_WINDOW = 5;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  if (ipHits.size > 3000) {
    for (const [key, entry] of ipHits.entries()) {
      if (now > entry.resetAt) ipHits.delete(key);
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

export async function POST(req: NextRequest) {
  const forwarded = req.headers.get("x-forwarded-for") || "";
  const ip = forwarded.split(",")[0]?.trim() || "anon";

  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      {
        error:
          "Çok fazla başvuru denemesi yapıldı. Lütfen birkaç dakika sonra tekrar deneyin veya iletisim@senidebekleriz.com adresine yazın.",
      },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Geçersiz istek gövdesi." },
      { status: 400 }
    );
  }

  if (isHoneypotTriggered(body)) {
    return NextResponse.json(
      { error: "Başvuru doğrulanamadı." },
      { status: 400 }
    );
  }

  const parsed = contactSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message || "Lütfen form alanlarını kontrol edin.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const referenceCode = generateReferenceCode();
  const priority = SUBMISSION_TYPE_META[data.request_type].defaultPriority;
  const targetUrl = normalizeTargetUrl(data.target_url, getSiteUrl());

  const { error } = await supabaseAdmin.from("contact_submissions").insert({
    reference_code: referenceCode,
    request_type: data.request_type,
    status: "new",
    priority,
    full_name: data.full_name,
    email: data.email,
    phone: data.phone?.trim() || null,
    organization: data.organization?.trim() || null,
    target_url: targetUrl,
    subject: data.subject,
    message: data.message,
    kvkk_consent: true,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") {
      return NextResponse.json(
        {
          error:
            "Başvuru veritabanı tablosu henüz aktif edilmedi. Acil talepleriniz için doğrudan iletisim@senidebekleriz.com adresine yazabilirsiniz.",
        },
        { status: 503 }
      );
    }
    console.error("POST /api/contact error:", error.message);
    return NextResponse.json(
      {
        error:
          "Başvurunuz şu anda kaydedilemedi. Lütfen daha sonra tekrar deneyin veya iletisim@senidebekleriz.com adresine yazın.",
      },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      referenceCode,
      priority,
    },
    { status: 201 }
  );
}
