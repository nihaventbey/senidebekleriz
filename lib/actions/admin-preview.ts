"use server";

import { requireAdmin } from "@/lib/auth/admin";
import { getCityName } from "@/lib/cities/lookup";
import { renderMarkdown } from "@/lib/markdown";
import { parseCoverImage } from "@/lib/media/cover-position";
import { getNewsCategoryMeta } from "@/lib/taxonomy/news-categories";
import { getEventTypeMeta, isValidEventType } from "@/lib/taxonomy/event-types";
import { COLUMN_CATEGORY_LABELS } from "@/lib/columns/categories";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type AdminPreviewKind = "news" | "event" | "article" | "column";

export type AdminPreviewPayload = {
  kind: AdminPreviewKind;
  id: string;
  slug: string;
  title: string;
  subtitle?: string | null;
  summary?: string | null;
  contentHtml: string;
  coverImage?: string | null;
  coverObjectPosition?: string;
  isPublished: boolean;
  statusLabel: string;
  categoryLabel?: string | null;
  cityName?: string | null;
  dateLabel?: string | null;
  venueName?: string | null;
  sourceName?: string | null;
  sourceUrl?: string | null;
  authorName?: string | null;
  editHref: string;
  publicHref: string;
  fullPreviewHref: string;
  listHref: string;
};

function formatTrDate(iso?: string | null, withTime = false): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

async function resolveAuthorName(authorId?: string | null): Promise<string | null> {
  if (!authorId) return null;
  const { data } = await supabaseAdmin
    .from("authors")
    .select("name")
    .eq("id", authorId)
    .maybeSingle();
  return (data?.name as string | undefined) || null;
}

export async function getAdminContentPreview(
  kind: AdminPreviewKind,
  idOrSlug: string,
  bySlug = false
): Promise<AdminPreviewPayload | null> {
  await requireAdmin();

  const matchCol = bySlug ? "slug" : "id";

  if (kind === "news") {
    const { data: row, error } = await supabaseAdmin
      .from("cultural_news")
      .select("*")
      .eq(matchCol, idOrSlug)
      .maybeSingle();

    if (error || !row) return null;
    const catMeta = getNewsCategoryMeta(row.category);
    const cover = parseCoverImage(row.cover_image);
    const authorName = await resolveAuthorName(row.author_id);

    return {
      kind: "news",
      id: row.id,
      slug: row.slug,
      title: row.title,
      summary: row.summary || null,
      contentHtml: renderMarkdown(row.content || ""),
      coverImage: cover.src || null,
      coverObjectPosition: cover.objectPosition,
      isPublished: Boolean(row.is_published),
      statusLabel: row.is_published ? "Yayında" : "Taslak",
      categoryLabel: catMeta ? `${catMeta.emoji} ${catMeta.label}` : row.category,
      cityName: getCityName(row.city_slug),
      dateLabel: formatTrDate(row.published_at || row.created_at),
      sourceName: row.source_name || null,
      sourceUrl: row.source_url || null,
      authorName,
      editHref: `/yonetim/haberler/${row.slug}/duzenle`,
      publicHref: `/haber/${row.slug}`,
      fullPreviewHref: `/yonetim/onizleme/haber/${row.slug}`,
      listHref: "/yonetim/haberler",
    };
  }

  if (kind === "event") {
    const { data: row, error } = await supabaseAdmin
      .from("cultural_events")
      .select("*")
      .eq(matchCol, idOrSlug)
      .maybeSingle();

    if (error || !row) return null;
    const rawInferred = row.raw_payload?.inferred_event_type;
    const effectiveType =
      row.event_type === "diger" &&
      typeof rawInferred === "string" &&
      isValidEventType(rawInferred)
        ? rawInferred
        : row.event_type;

    const typeMeta = getEventTypeMeta(effectiveType);
    const cover = parseCoverImage(row.cover_image);
    const authorName = await resolveAuthorName(row.author_id);
    const statusMap: Record<string, string> = {
      published: "Yayında",
      pending_review: "Onay Bekliyor",
      rejected: "Reddedildi",
      expired: "Süresi Doldu",
    };

    const startLabel = formatTrDate(row.starts_at, true);
    const endLabel = formatTrDate(row.ends_at, false);

    return {
      kind: "event",
      id: row.id,
      slug: row.slug,
      title: row.title,
      summary: row.summary || null,
      contentHtml: renderMarkdown(row.description || row.summary || ""),
      coverImage: cover.src || null,
      coverObjectPosition: cover.objectPosition,
      isPublished: row.status === "published",
      statusLabel: statusMap[row.status] || row.status,
      categoryLabel: typeMeta
        ? `${typeMeta.emoji} ${typeMeta.label}`
        : effectiveType,
      cityName: getCityName(row.city_slug),
      dateLabel:
        startLabel && endLabel
          ? `${startLabel} – ${endLabel}`
          : startLabel || "Tarih Belirtilmemiş",
      venueName: row.venue_name || null,
      sourceName: row.source_name || null,
      sourceUrl: row.source_url || null,
      authorName,
      editHref: `/yonetim/etkinlikler/${row.slug}/duzenle`,
      publicHref: `/etkinlik/${row.slug}`,
      fullPreviewHref: `/yonetim/onizleme/etkinlik/${row.slug}`,
      listHref: "/yonetim/etkinlikler",
    };
  }

  if (kind === "article") {
    const { data: row, error } = await supabaseAdmin
      .from("articles")
      .select("*")
      .eq(matchCol, idOrSlug)
      .maybeSingle();

    if (error || !row) return null;
    const cover = parseCoverImage(row.cover_image);

    return {
      kind: "article",
      id: row.id,
      slug: row.slug,
      title: row.title,
      summary: row.excerpt || null,
      contentHtml: renderMarkdown(row.content || ""),
      coverImage: cover.src || null,
      coverObjectPosition: cover.objectPosition,
      isPublished: Boolean(row.is_published),
      statusLabel: row.is_published ? "Yayında" : "Taslak",
      categoryLabel: row.city_slug ? "🗺️ Şehir Rehberi" : "📖 Blog Dosyası",
      cityName: getCityName(row.city_slug),
      dateLabel: formatTrDate(row.published_at || row.created_at),
      editHref: `/yonetim/yazilar/${row.slug}/duzenle`,
      publicHref: `/blog/${row.slug}`,
      fullPreviewHref: `/yonetim/onizleme/yazi/${row.slug}`,
      listHref: "/yonetim/yazilar",
    };
  }

  // column
  const { data: row, error } = await supabaseAdmin
    .from("columns")
    .select("*")
    .eq(matchCol, idOrSlug)
    .maybeSingle();

  if (error || !row) return null;
  const cover = parseCoverImage(row.cover_image);
  const authorName = await resolveAuthorName(row.author_id);

  return {
    kind: "column",
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle || null,
    summary: row.summary || null,
    contentHtml: renderMarkdown(row.content || ""),
    coverImage: cover.src || null,
    coverObjectPosition: cover.objectPosition,
    isPublished: Boolean(row.is_published),
    statusLabel: row.is_published ? "Yayında" : "Taslak",
    categoryLabel:
      (COLUMN_CATEGORY_LABELS as Record<string, string>)[row.category] ||
      row.category,
    dateLabel: formatTrDate(row.published_at || row.created_at),
    authorName,
    editHref: `/yonetim/kose/${row.slug}/duzenle`,
    publicHref: `/kose/${row.slug}`,
    fullPreviewHref: `/yonetim/onizleme/kose/${row.slug}`,
    listHref: "/yonetim/kose",
  };
}
