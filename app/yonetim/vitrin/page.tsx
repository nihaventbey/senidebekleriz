import { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import {
  VitrinManager,
  type VitrinManagerItem,
} from "@/components/admin/vitrin-manager";
import { Button } from "@/components/ui/button";
import { getCityName } from "@/lib/cities/lookup";
import { isEventExpired } from "@/lib/events/date-utils";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { EVENT_TYPE_LABELS, type EventType } from "@/lib/taxonomy/event-types";
import {
  NEWS_CATEGORY_LABELS,
  type NewsCategory,
} from "@/lib/taxonomy/news-categories";

export const metadata: Metadata = {
  title: "Vitrin Sıralama Yönetimi",
};

export const dynamic = "force-dynamic";

function isMissingVitrinOrderError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  return err.code === "42703" && (err.message || "").includes("vitrin_order");
}

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
  });
}

function formatEventLabel(
  startsAt: string | null,
  endsAt: string | null,
  now: Date
): { dateLabel: string; isOngoing: boolean } {
  const startMs = startsAt ? new Date(startsAt).getTime() : NaN;
  const endMs = endsAt ? new Date(endsAt).getTime() : NaN;
  const nowMs = now.getTime();

  const isOngoing =
    !Number.isNaN(startMs) &&
    !Number.isNaN(endMs) &&
    startMs < nowMs &&
    endMs >= nowMs;

  if (isOngoing) {
    const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;
    if (endMs - nowMs > ninetyDaysMs) {
      return { dateLabel: "Devam Ediyor", isOngoing: true };
    }
    return {
      dateLabel: `Devam Ediyor · ${formatShortDate(endsAt)}`,
      isOngoing: true,
    };
  }

  return { dateLabel: formatShortDate(startsAt), isOngoing: false };
}

type NewsRow = {
  id: string;
  title: string;
  slug: string;
  cover_image: string | null;
  city_slug: string | null;
  category: string;
  published_at: string | null;
  created_at: string;
  vitrin_order?: number | null;
};

type EventRow = {
  id: string;
  title: string;
  slug: string;
  cover_image: string | null;
  city_slug: string | null;
  event_type: EventType;
  starts_at: string | null;
  ends_at: string | null;
  published_at: string | null;
  created_at: string;
  vitrin_order?: number | null;
};

async function loadVitrinManagerData(): Promise<{
  items: VitrinManagerItem[];
  migrationMissing: boolean;
}> {
  const now = new Date();
  const nowIso = now.toISOString();
  let migrationMissing = false;

  const baseNewsFields =
    "id, title, slug, cover_image, city_slug, category, published_at, created_at";
  const baseEventFields =
    "id, title, slug, cover_image, city_slug, event_type, starts_at, ends_at, published_at, created_at";

  let newsRows: NewsRow[] = [];
  const newsRes = await supabaseAdmin
    .from("cultural_news")
    .select(`${baseNewsFields}, vitrin_order`)
    .eq("is_published", true)
    .eq("is_featured", true)
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(40);

  if (newsRes.error && isMissingVitrinOrderError(newsRes.error)) {
    migrationMissing = true;
    const fallbackNewsRes = await supabaseAdmin
      .from("cultural_news")
      .select(baseNewsFields)
      .eq("is_published", true)
      .eq("is_featured", true)
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(40);
    newsRows = (fallbackNewsRes.data || []) as unknown as NewsRow[];
  } else {
    newsRows = (newsRes.data || []) as unknown as NewsRow[];
  }

  let eventRows: EventRow[] = [];
  const eventsRes = await supabaseAdmin
    .from("cultural_events")
    .select(`${baseEventFields}, vitrin_order`)
    .eq("status", "published")
    .eq("is_featured", true)
    .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(40);

  if (eventsRes.error && isMissingVitrinOrderError(eventsRes.error)) {
    migrationMissing = true;
    const fallbackEventsRes = await supabaseAdmin
      .from("cultural_events")
      .select(baseEventFields)
      .eq("status", "published")
      .eq("is_featured", true)
      .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(40);
    eventRows = (fallbackEventsRes.data || []) as unknown as EventRow[];
  } else {
    eventRows = (eventsRes.data || []) as unknown as EventRow[];
  }

  const newsItems: VitrinManagerItem[] = newsRows.map((n) => {
    const sortIso = n.published_at || n.created_at;
    return {
      id: n.id,
      kind: "news",
      title: n.title,
      slug: n.slug,
      href: `/haber/${n.slug}`,
      coverImage: n.cover_image,
      categoryLabel:
        NEWS_CATEGORY_LABELS[n.category as NewsCategory] || "Kültür Haberi",
      cityName: getCityName(n.city_slug),
      dateLabel: formatShortDate(sortIso),
      vitrinOrder: typeof n.vitrin_order === "number" ? n.vitrin_order : null,
      sortTime: sortIso ? new Date(sortIso).getTime() || 0 : 0,
    };
  });

  const eventItems: VitrinManagerItem[] = eventRows
    .filter(
      (e) =>
        !isEventExpired({
          startsAt: e.starts_at,
          endsAt: e.ends_at,
          eventType: e.event_type,
        })
    )
    .map((e) => {
      const sortIso = e.published_at || e.starts_at || e.created_at;
      const { dateLabel, isOngoing } = formatEventLabel(
        e.starts_at,
        e.ends_at,
        now
      );
      return {
        id: e.id,
        kind: "event",
        title: e.title,
        slug: e.slug,
        href: `/etkinlik/${e.slug}`,
        coverImage: e.cover_image,
        categoryLabel: EVENT_TYPE_LABELS[e.event_type] || "Etkinlik",
        cityName: getCityName(e.city_slug),
        dateLabel,
        isOngoing,
        vitrinOrder: typeof e.vitrin_order === "number" ? e.vitrin_order : null,
        sortTime: sortIso ? new Date(sortIso).getTime() || 0 : 0,
      };
    });

  const items = [...newsItems, ...eventItems].sort((a, b) => {
    const aPinned = a.vitrinOrder != null;
    const bPinned = b.vitrinOrder != null;
    if (aPinned && bPinned) {
      if (a.vitrinOrder !== b.vitrinOrder) {
        return (a.vitrinOrder as number) - (b.vitrinOrder as number);
      }
      return b.sortTime - a.sortTime;
    }
    if (aPinned && !bPinned) return -1;
    if (!aPinned && bPinned) return 1;
    return b.sortTime - a.sortTime;
  });

  return { items, migrationMissing };
}

export default async function AdminVitrinPage() {
  const { items, migrationMissing } = await loadVitrinManagerData();

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Ana Sayfa Vitrini"
        description="Öne çıkarılmış haber ve etkinliklerin ana sayfa slayt sırasını tek ekrandan yönetin."
        actions={
          <Button variant="outline" size="sm" asChild className="gap-1.5 text-xs">
            <Link href="/" target="_blank">
              <ArrowLeft className="h-3.5 w-3.5" />
              Ana Sayfayı Gör
            </Link>
          </Button>
        }
      />

      <VitrinManager
        initialItems={items}
        initialMigrationMissing={migrationMissing}
      />
    </div>
  );
}
