import { NextResponse } from "next/server";
import { authorizeCronRequest } from "@/lib/auth/cron";
import { runExpireContent } from "@/lib/cron/expire-content";
import { discoverContent } from "@/lib/discovery/sync";
import { syncCulturalEvents } from "@/lib/events/sync";
import { syncGlobalTicketingEvents } from "@/lib/events/sync-global-ticketing";
import { runAutopilotFallback } from "@/lib/autopilot/fallback-autopilot";
import { runSocialAutopilot } from "@/lib/social/autopilot";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request: Request) {
  if (!authorizeCronRequest(request)) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  }

  try {
    let expiryResult: unknown = null;
    try {
      expiryResult = await runExpireContent();
    } catch (expiryErr) {
      expiryResult = {
        error:
          expiryErr instanceof Error
            ? expiryErr.message
            : "Süre sonu temizlik hatası",
      };
    }

    let eventsResult: { ktb: unknown; ticketing: unknown } | { error: string } = {
      ktb: null,
      ticketing: null,
    };
    try {
      const [ktbOutcome, ticketingOutcome] = await Promise.allSettled([
        syncCulturalEvents(),
        syncGlobalTicketingEvents({
          limit: 6,
          autoPublish: false,
          enrichArtistCards: true,
        }),
      ]);
      eventsResult = {
        ktb:
          ktbOutcome.status === "fulfilled"
            ? ktbOutcome.value
            : {
                error:
                  ktbOutcome.reason instanceof Error
                    ? ktbOutcome.reason.message
                    : "KTB etkinlik senkronizasyon hatası",
              },
        ticketing:
          ticketingOutcome.status === "fulfilled"
            ? ticketingOutcome.value
            : {
                error:
                  ticketingOutcome.reason instanceof Error
                    ? ticketingOutcome.reason.message
                    : "Global biletleme senkronizasyon hatası",
              },
      };
    } catch (eventsErr) {
      eventsResult = {
        error:
          eventsErr instanceof Error
            ? eventsErr.message
            : "Etkinlik senkronizasyon hatası",
      };
    }

    const discoveryResult = await discoverContent();
    const autopilotResult = await runAutopilotFallback();
    let socialResult: unknown = null;
    try {
      socialResult = await runSocialAutopilot({
        limit: 1,
        generateVoiceover: true,
        publishScheduled: true,
      });
    } catch (socialErr) {
      socialResult = {
        error: socialErr instanceof Error ? socialErr.message : "Sosyal oto-pilot hatası",
      };
    }

    return NextResponse.json({
      expiry: expiryResult,
      events: eventsResult,
      discovery: discoveryResult,
      autopilot: autopilotResult,
      social: socialResult,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Keşif ve oto-pilot sync başarısız",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  return GET(request);
}
