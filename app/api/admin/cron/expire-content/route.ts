import { NextResponse } from "next/server";
import { getAdminUser, unauthorizedResponse } from "@/lib/auth/admin";
import { runExpireContent } from "@/lib/cron/expire-content";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST() {
  const user = await getAdminUser();
  if (!user) return unauthorizedResponse();

  try {
    const result = await runExpireContent();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[api:admin:cron:expire-content]", err);
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Süresi dolan içerik taraması başarısız.",
      },
      { status: 500 }
    );
  }
}
