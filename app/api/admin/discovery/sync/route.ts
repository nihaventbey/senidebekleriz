import { NextResponse } from "next/server";
import { getAdminUser, unauthorizedResponse } from "@/lib/auth/admin";
import { discoverContent } from "@/lib/discovery/sync";

export const maxDuration = 300;

export async function POST(request: Request) {
  const user = await getAdminUser();
  if (!user) return unauthorizedResponse();

  try {
    const body = (await request.json().catch(() => ({}))) as {
      category?: string;
      sourceId?: string;
    };
    const result = await discoverContent({
      category: typeof body.category === "string" ? body.category : undefined,
      sourceId: typeof body.sourceId === "string" ? body.sourceId : undefined,
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Keşif sync başarısız",
      },
      { status: 500 }
    );
  }
}
