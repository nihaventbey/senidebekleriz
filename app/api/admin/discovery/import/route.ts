import { NextResponse } from "next/server";
import { getAdminUser, unauthorizedResponse } from "@/lib/auth/admin";
import {
  buildTargetUrls,
  DiscoveryDuplicateError,
  type DuplicateTargetTable,
} from "@/lib/discovery/duplicate-guard";
import {
  disaggregateDiscoveryBulletin,
  importDiscoveryAsArticle,
  importDiscoveryAsEvent,
  importDiscoveryAsNews,
} from "@/lib/discovery/service";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_TARGET_TYPES = new Set(["news", "event", "article", "multi"]);
const MAX_STATUS_IDS = 50;

type ImportTargetType = "news" | "event" | "article" | "multi";

type ResolvedDiscoveryStatus = {
  status: string;
  entityId?: string;
  entityType?: "news" | "event" | "article";
  slug?: string;
  title?: string;
  editUrl?: string;
};

function tableToEntityType(
  table: string | null | undefined
): "news" | "event" | "article" | undefined {
  if (table === "cultural_events") return "event";
  if (table === "articles") return "article";
  if (table === "cultural_news") return "news";
  return undefined;
}

export async function POST(request: Request) {
  const user = await getAdminUser();
  if (!user) return unauthorizedResponse();

  let body: {
    id?: unknown;
    targetType?: unknown;
    force?: unknown;
    publish?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Geçersiz JSON gövdesi." },
      { status: 400 }
    );
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  const targetType =
    typeof body.targetType === "string" ? body.targetType.trim() : "";
  const force = body.force === true;
  const publish = body.publish === true;

  if (!id || !UUID_REGEX.test(id)) {
    return NextResponse.json(
      { ok: false, error: "Geçersiz keşif kaydı kimliği (UUID bekleniyor)." },
      { status: 400 }
    );
  }

  if (!VALID_TARGET_TYPES.has(targetType)) {
    return NextResponse.json(
      { ok: false, error: "Geçersiz hedef içerik türü." },
      { status: 400 }
    );
  }

  try {
    const typedTarget = targetType as ImportTargetType;

    if (typedTarget === "multi") {
      const res = await disaggregateDiscoveryBulletin(id);
      const extractedCount = res.extractedCount || 0;
      if (extractedCount === 0) {
        return NextResponse.json(
          {
            ok: false,
            error: "Bültenden geçerli bir alt etkinlik ayrıştırılamadı.",
          },
          { status: 422 }
        );
      }

      return NextResponse.json({
        ok: true,
        discoveryId: id,
        entityId: res.events[0]?.id ?? "",
        entityType: "multi",
        slug: res.events[0]?.slug ?? "",
        title: `${extractedCount} etkinlik ayrıştırıldı`,
        editUrl: "/yonetim/etkinlikler?durum=pending_review",
        extractedCount,
      });
    }

    const res =
      typedTarget === "event"
        ? await importDiscoveryAsEvent(id, { force, publish })
        : typedTarget === "article"
        ? await importDiscoveryAsArticle(id, { force, publish })
        : await importDiscoveryAsNews(id, { force, publish });

    return NextResponse.json({
      ok: true,
      discoveryId: id,
      entityId: res.entityId,
      entityType: res.entityType,
      slug: res.slug,
      title: res.title,
      editUrl: res.editUrl,
      alreadyImported: Boolean(res.alreadyImported),
    });
  } catch (err) {
    if (err instanceof DiscoveryDuplicateError) {
      return NextResponse.json(
        {
          ok: false,
          code: "DUPLICATE_WARNING",
          duplicateWarning: true,
          duplicate: err.duplicate,
          error: err.message,
        },
        { status: 409 }
      );
    }

    const message =
      err instanceof Error
        ? err.message
        : "İçerik hazırlanırken beklenmeyen bir hata oluştu.";
    const status = message.toLocaleLowerCase("tr-TR").includes("bulunamadı")
      ? 404
      : 500;

    console.error("[api:admin:discovery:import]", targetType, id, err);
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}

export async function GET(request: Request) {
  const user = await getAdminUser();
  if (!user) return unauthorizedResponse();

  const { searchParams } = new URL(request.url);
  const rawIds = searchParams.get("ids") || "";

  const uniqueValidIds = Array.from(
    new Set(
      rawIds
        .split(",")
        .map((v) => v.trim())
        .filter((v) => UUID_REGEX.test(v))
    )
  ).slice(0, MAX_STATUS_IDS);

  if (uniqueValidIds.length === 0) {
    return NextResponse.json({ ok: true, statuses: {} });
  }

  try {
    const { data: rows, error } = await supabaseAdmin
      .from("discovered_content")
      .select("id, status, target_table, target_id, title")
      .in("id", uniqueValidIds);

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 }
      );
    }

    const newsIds: string[] = [];
    const eventIds: string[] = [];
    const articleIds: string[] = [];

    for (const row of rows || []) {
      if (!row.target_id) continue;
      if (row.target_table === "cultural_events") eventIds.push(row.target_id);
      else if (row.target_table === "articles") articleIds.push(row.target_id);
      else if (row.target_table === "cultural_news") newsIds.push(row.target_id);
    }

    const [newsRes, eventsRes, articlesRes] = await Promise.all([
      newsIds.length > 0
        ? supabaseAdmin
            .from("cultural_news")
            .select("id, slug, title")
            .in("id", newsIds)
        : Promise.resolve({ data: [] as Array<{ id: string; slug: string; title: string }> }),
      eventIds.length > 0
        ? supabaseAdmin
            .from("cultural_events")
            .select("id, slug, title")
            .in("id", eventIds)
        : Promise.resolve({ data: [] as Array<{ id: string; slug: string; title: string }> }),
      articleIds.length > 0
        ? supabaseAdmin
            .from("articles")
            .select("id, slug, title")
            .in("id", articleIds)
        : Promise.resolve({ data: [] as Array<{ id: string; slug: string; title: string }> }),
    ]);

    const targetMap = new Map<
      string,
      { table: DuplicateTargetTable; slug: string; title: string }
    >();

    for (const r of newsRes.data || []) {
      targetMap.set(`cultural_news:${r.id}`, {
        table: "cultural_news",
        slug: r.slug,
        title: r.title,
      });
    }
    for (const r of eventsRes.data || []) {
      targetMap.set(`cultural_events:${r.id}`, {
        table: "cultural_events",
        slug: r.slug,
        title: r.title,
      });
    }
    for (const r of articlesRes.data || []) {
      targetMap.set(`articles:${r.id}`, {
        table: "articles",
        slug: r.slug,
        title: r.title,
      });
    }

    const statuses: Record<string, ResolvedDiscoveryStatus> = {};
    for (const row of rows || []) {
      const entityType = tableToEntityType(row.target_table);
      const targetKey =
        row.target_table && row.target_id
          ? `${row.target_table}:${row.target_id}`
          : null;
      const target = targetKey ? targetMap.get(targetKey) : undefined;

      statuses[row.id] = {
        status: row.status,
        entityId: row.target_id || undefined,
        entityType,
        slug: target?.slug,
        title: target?.title || row.title || undefined,
        editUrl: target
          ? buildTargetUrls(target.table, target.slug).editUrl
          : undefined,
      };
    }

    return NextResponse.json({ ok: true, statuses });
  } catch (err) {
    console.error("[api:admin:discovery:import:GET]", err);
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Kuyruk durumları sorgulanamadı.",
      },
      { status: 500 }
    );
  }
}
