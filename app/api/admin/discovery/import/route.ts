import { NextResponse } from "next/server";
import { getAdminUser, unauthorizedResponse } from "@/lib/auth/admin";
import { getTurkeyDayStartMs } from "@/lib/dates/extract-turkish-dates";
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
const MAX_TODAY_IDS = 100;

type ImportTargetType = "news" | "event" | "article" | "multi";

type ResolvedDiscoveryStatus = {
  status: string;
  entityId?: string;
  entityType?: "news" | "event" | "article";
  slug?: string;
  title?: string;
  editUrl?: string;
  publicUrl?: string;
  isPublished?: boolean;
  publishedAt?: string | null;
  hasCover?: boolean;
  targetDeleted?: boolean;
  updatedAt?: string;
};

type DiscoveryStatusRow = {
  id: string;
  status: string;
  target_table: string | null;
  target_id: string | null;
  title: string | null;
  updated_at: string | null;
};

type NewsTargetRow = {
  id: string;
  slug: string;
  title: string;
  is_published: boolean | null;
  published_at: string | null;
  cover_image: string | null;
  updated_at: string | null;
};

type EventTargetRow = {
  id: string;
  slug: string;
  title: string;
  status: string | null;
  published_at: string | null;
  cover_image: string | null;
  updated_at: string | null;
};

type ArticleTargetRow = {
  id: string;
  slug: string;
  title: string;
  is_published: boolean | null;
  published_at: string | null;
  cover_image: string | null;
  updated_at: string | null;
};

function tableToEntityType(
  table: string | null | undefined
): "news" | "event" | "article" | undefined {
  if (table === "cultural_events") return "event";
  if (table === "articles") return "article";
  if (table === "cultural_news") return "news";
  return undefined;
}

function entityTypeToTable(
  entityType: "news" | "event" | "article"
): DuplicateTargetTable {
  if (entityType === "event") return "cultural_events";
  if (entityType === "article") return "articles";
  return "cultural_news";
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

    const targetTable = entityTypeToTable(res.entityType);
    const publicUrl = res.slug
      ? buildTargetUrls(targetTable, res.slug).publicUrl
      : undefined;

    return NextResponse.json({
      ok: true,
      discoveryId: id,
      entityId: res.entityId,
      entityType: res.entityType,
      slug: res.slug,
      title: res.title,
      editUrl: res.editUrl,
      publicUrl,
      isPublished: res.alreadyImported ? undefined : Boolean(publish),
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
  const includeToday = searchParams.get("today") === "1";
  const rawIds = searchParams.get("ids") || "";

  const uniqueValidIds = Array.from(
    new Set(
      rawIds
        .split(",")
        .map((v) => v.trim())
        .filter((v) => UUID_REGEX.test(v))
    )
  ).slice(0, MAX_STATUS_IDS);

  if (!includeToday && uniqueValidIds.length === 0) {
    return NextResponse.json({ ok: true, statuses: {}, todayIds: [] });
  }

  try {
    const todayStartIso = includeToday
      ? new Date(getTurkeyDayStartMs()).toISOString()
      : null;

    const [todayRes, explicitRes] = await Promise.all([
      includeToday && todayStartIso
        ? supabaseAdmin
            .from("discovered_content")
            .select("id, status, target_table, target_id, title, updated_at")
            .eq("status", "imported")
            .gte("updated_at", todayStartIso)
            .order("updated_at", { ascending: false })
            .limit(MAX_TODAY_IDS)
        : Promise.resolve({
            data: [] as DiscoveryStatusRow[],
            error: null as { message: string } | null,
          }),
      uniqueValidIds.length > 0
        ? supabaseAdmin
            .from("discovered_content")
            .select("id, status, target_table, target_id, title, updated_at")
            .in("id", uniqueValidIds)
        : Promise.resolve({
            data: [] as DiscoveryStatusRow[],
            error: null as { message: string } | null,
          }),
    ]);

    if (todayRes.error) {
      return NextResponse.json(
        { ok: false, error: todayRes.error.message },
        { status: 500 }
      );
    }

    if (explicitRes.error) {
      return NextResponse.json(
        { ok: false, error: explicitRes.error.message },
        { status: 500 }
      );
    }

    const rowById = new Map<string, DiscoveryStatusRow>();
    const todayIds: string[] = [];
    const seenTodayIds = new Set<string>();

    for (const row of (todayRes.data || []) as DiscoveryStatusRow[]) {
      rowById.set(row.id, row);
      if (!seenTodayIds.has(row.id)) {
        seenTodayIds.add(row.id);
        todayIds.push(row.id);
      }
    }

    for (const row of (explicitRes.data || []) as DiscoveryStatusRow[]) {
      if (!rowById.has(row.id)) {
        rowById.set(row.id, row);
      }
    }

    const rows = Array.from(rowById.values());
    const newsIdSet = new Set<string>();
    const eventIdSet = new Set<string>();
    const articleIdSet = new Set<string>();

    for (const row of rows) {
      if (!row.target_id) continue;
      if (row.target_table === "cultural_events") eventIdSet.add(row.target_id);
      else if (row.target_table === "articles") articleIdSet.add(row.target_id);
      else if (row.target_table === "cultural_news") newsIdSet.add(row.target_id);
    }

    const newsIds = Array.from(newsIdSet);
    const eventIds = Array.from(eventIdSet);
    const articleIds = Array.from(articleIdSet);

    const [newsRes, eventsRes, articlesRes] = await Promise.all([
      newsIds.length > 0
        ? supabaseAdmin
            .from("cultural_news")
            .select(
              "id, slug, title, is_published, published_at, cover_image, updated_at"
            )
            .in("id", newsIds)
        : Promise.resolve({ data: [] as NewsTargetRow[] }),
      eventIds.length > 0
        ? supabaseAdmin
            .from("cultural_events")
            .select(
              "id, slug, title, status, published_at, cover_image, updated_at"
            )
            .in("id", eventIds)
        : Promise.resolve({ data: [] as EventTargetRow[] }),
      articleIds.length > 0
        ? supabaseAdmin
            .from("articles")
            .select(
              "id, slug, title, is_published, published_at, cover_image, updated_at"
            )
            .in("id", articleIds)
        : Promise.resolve({ data: [] as ArticleTargetRow[] }),
    ]);

    const targetMap = new Map<
      string,
      {
        table: DuplicateTargetTable;
        slug: string;
        title: string;
        isPublished: boolean;
        publishedAt: string | null;
        hasCover: boolean;
        updatedAt?: string;
      }
    >();

    for (const r of (newsRes.data || []) as NewsTargetRow[]) {
      targetMap.set(`cultural_news:${r.id}`, {
        table: "cultural_news",
        slug: r.slug,
        title: r.title,
        isPublished: Boolean(r.is_published),
        publishedAt: r.published_at ?? null,
        hasCover: Boolean(r.cover_image),
        updatedAt: r.updated_at ?? undefined,
      });
    }
    for (const r of (eventsRes.data || []) as EventTargetRow[]) {
      targetMap.set(`cultural_events:${r.id}`, {
        table: "cultural_events",
        slug: r.slug,
        title: r.title,
        isPublished: r.status === "published",
        publishedAt: r.published_at ?? null,
        hasCover: Boolean(r.cover_image),
        updatedAt: r.updated_at ?? undefined,
      });
    }
    for (const r of (articlesRes.data || []) as ArticleTargetRow[]) {
      targetMap.set(`articles:${r.id}`, {
        table: "articles",
        slug: r.slug,
        title: r.title,
        isPublished: Boolean(r.is_published),
        publishedAt: r.published_at ?? null,
        hasCover: Boolean(r.cover_image),
        updatedAt: r.updated_at ?? undefined,
      });
    }

    const statuses: Record<string, ResolvedDiscoveryStatus> = {};
    for (const row of rows) {
      const entityType = tableToEntityType(row.target_table);
      const targetKey =
        row.target_table && row.target_id
          ? `${row.target_table}:${row.target_id}`
          : null;
      const target = targetKey ? targetMap.get(targetKey) : undefined;
      const urls = target
        ? buildTargetUrls(target.table, target.slug)
        : undefined;
      const targetDeleted = Boolean(row.target_id && row.target_table && !target);

      statuses[row.id] = {
        status: row.status,
        entityId: row.target_id || undefined,
        entityType,
        slug: target?.slug,
        title: target?.title || row.title || undefined,
        editUrl: urls?.editUrl,
        publicUrl: urls?.publicUrl,
        isPublished: target?.isPublished,
        publishedAt: target?.publishedAt,
        hasCover: target?.hasCover,
        targetDeleted: targetDeleted || undefined,
        updatedAt: target?.updatedAt || row.updated_at || undefined,
      };
    }

    return NextResponse.json({ ok: true, statuses, todayIds });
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
