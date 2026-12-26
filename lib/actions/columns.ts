"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/admin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { ensureStoredCoverImage } from "@/lib/storage/upload-image-from-url";
import { cleanPublisherText } from "@/lib/ai/clean-publisher";
import {
  formatSeoDescription,
  formatSeoTitle,
  SEO_LIMITS,
  stripHtmlAndBoilerplate,
  stripSiteBrandSuffix,
} from "@/lib/seo/metadata";
import { formatSeoSummary } from "@/lib/utils";
import { allocateUniqueColumnSlug } from "@/lib/slug/unique-slug";
import { buildColumnSlugBase } from "@/lib/columns/slug";
import {
  isValidColumnCategory,
  type ColumnCategory,
} from "@/lib/columns/categories";
import { normalizeReactionKeys } from "@/lib/reading/reactions-config";

export type ColumnActionResult = {
  success: boolean;
  error?: string;
  slug?: string;
};

function revalidateColumnPaths(slug?: string, authorSlug?: string | null) {
  revalidatePath("/kose");
  revalidatePath("/sayfa/hakkimizda");
  revalidatePath("/yonetim/kose");
  revalidatePath("/");
  revalidatePath("/sitemap.xml");
  if (slug) {
    revalidatePath(`/kose/${slug}`);
    revalidatePath(`/yonetim/kose/${slug}/duzenle`);
  }
  if (authorSlug) {
    revalidatePath(`/kose/yazar/${authorSlug}`);
  }
}

function formatColumnDbError(message: string): string {
  if (
    message.includes("editorial_columns") &&
    (message.includes("does not exist") || message.includes("schema cache"))
  ) {
    return "Veritabanında 'editorial_columns' tablosu eksik. Lütfen Supabase SQL Editor'da 'supabase/migrations/019_columns_and_authors.sql' dosyasını çalıştırın.";
  }
  if (
    message.includes("editorial_columns_category_check") ||
    (message.includes("editorial_columns") && message.includes("category"))
  ) {
    return "Yeni yazı kategorileri ('şiir', 'makale', 'eleştiri', 'düşünceler' vb.) için veritabanı kısıtı güncel değil. Lütfen Supabase SQL Editor'da 'supabase/migrations/022_expand_column_literary_categories.sql' dosyasını çalıştırın.";
  }
  return message;
}

async function resolveAuthorInfo(
  authorId: string | null
): Promise<{ slug: string; name: string } | null> {
  if (!authorId) return null;
  const { data } = await supabaseAdmin
    .from("authors")
    .select("slug, name")
    .eq("id", authorId)
    .maybeSingle();
  return data ? { slug: data.slug, name: data.name } : null;
}

async function resolveAuthorSlug(authorId: string | null): Promise<string | null> {
  const info = await resolveAuthorInfo(authorId);
  return info?.slug || null;
}

export async function createColumn(
  formData: FormData
): Promise<ColumnActionResult> {
  await requireAdmin();

  const rawTitle = String(formData.get("title") || "").trim();
  const rawSlug = String(formData.get("slug") || "").trim();
  const rawSubtitle = String(formData.get("subtitle") || "").trim();
  const rawSummary = String(formData.get("summary") || "").trim();
  const rawContent = String(formData.get("content") || "").trim();
  const rawCategory = String(formData.get("category") || "edebiyat").trim();
  const rawAuthorId = String(formData.get("author_id") || "").trim();
  const isGuestMode = rawAuthorId === "__guest__";
  const guestAuthorName = isGuestMode
    ? String(formData.get("guest_author_name") || "").trim() || null
    : null;
  const guestAuthorRole = isGuestMode
    ? String(formData.get("guest_author_role") || "").trim() || null
    : null;
  const guestAuthorBio = isGuestMode
    ? String(formData.get("guest_author_bio") || "").trim() || null
    : null;
  const coverImageRaw = String(formData.get("cover_image") || "").trim() || null;
  const reactionKeys = normalizeReactionKeys(
    formData.get("reaction_keys") as string | null
  );
  const rawMetaTitle = String(formData.get("meta_title") || "").trim();
  const rawMetaDesc = String(formData.get("meta_description") || "").trim();
  const isPublished =
    formData.get("is_published") === "on" ||
    formData.get("is_published") === "true";
  const isFeatured =
    formData.get("is_featured") === "on" ||
    formData.get("is_featured") === "true";

  if (!rawTitle) {
    return { success: false, error: "Köşe yazısı başlığı zorunludur." };
  }
  if (!rawContent) {
    return { success: false, error: "Yazı metni zorunludur." };
  }
  if (isGuestMode && !guestAuthorName) {
    return { success: false, error: "Profilsiz yazar seçiliyse ad soyad zorunludur." };
  }

  const cleanTitle =
    cleanPublisherText(stripHtmlAndBoilerplate(rawTitle)) || rawTitle;
  const cleanContent = rawContent.replace(/\r\n/g, "\n").trim();
  if (!cleanContent) {
    return { success: false, error: "Yazı metni zorunludur." };
  }

  const category: ColumnCategory = isValidColumnCategory(rawCategory)
    ? rawCategory
    : "edebiyat";
  const authorId =
    rawAuthorId && rawAuthorId !== "none" && !isGuestMode ? rawAuthorId : null;

  const authorInfo = await resolveAuthorInfo(authorId);
  const now = new Date();
  const richSlugBase = buildColumnSlugBase({
    title: cleanTitle,
    authorName: authorInfo?.name || guestAuthorName || null,
    date: now,
  });
  const slug = await allocateUniqueColumnSlug(rawSlug || richSlugBase);
  const coverImage = await ensureStoredCoverImage(
    coverImageRaw,
    "columns",
    slug
  );

  const subtitle = rawSubtitle
    ? stripHtmlAndBoilerplate(rawSubtitle) || null
    : null;
  const summary =
    formatSeoSummary(
      stripHtmlAndBoilerplate(rawSummary || subtitle || cleanContent),
      195
    ) || cleanTitle;

  const metaTitle = rawMetaTitle
    ? formatSeoTitle(
        stripSiteBrandSuffix(rawMetaTitle),
        SEO_LIMITS.metaTitle.max
      ) || null
    : null;
  const metaDescription = rawMetaDesc
    ? formatSeoDescription(rawMetaDesc, SEO_LIMITS.metaDescription.max) || null
    : null;

  const baseInsert = {
    title: cleanTitle,
    slug,
    subtitle,
    summary,
    content: cleanContent,
    category,
    author_id: authorId,
    cover_image: coverImage,
    meta_title: metaTitle,
    meta_description: metaDescription,
    is_published: isPublished,
    is_featured: isFeatured,
    published_at: isPublished ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
  };

  let insertPayload: Record<string, unknown> = {
    ...baseInsert,
    reaction_keys: reactionKeys,
    guest_author_name: guestAuthorName,
    guest_author_role: guestAuthorRole,
    guest_author_bio: guestAuthorBio,
  };

  let { data, error } = await supabaseAdmin
    .from("editorial_columns")
    .insert(insertPayload)
    .select("slug")
    .single();

  if (
    error &&
    error.code === "42703" &&
    (error.message || "").includes("reaction_keys")
  ) {
    const { reaction_keys: _rk, ...withoutReactions } = insertPayload;
    insertPayload = withoutReactions;
    const retry = await supabaseAdmin
      .from("editorial_columns")
      .insert(insertPayload)
      .select("slug")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (
    error &&
    error.code === "42703" &&
    (error.message || "").includes("guest_author_")
  ) {
    if (guestAuthorName) {
      return {
        success: false,
        error: "Profilsiz yazar bilgileri için Supabase SQL Editor'da 'supabase/migrations/028_external_and_guest_authors.sql' dosyasını çalıştırın.",
      };
    }
    const {
      guest_author_name: _gn,
      guest_author_role: _gr,
      guest_author_bio: _gb,
      ...withoutGuest
    } = insertPayload;
    const retry = await supabaseAdmin
      .from("editorial_columns")
      .insert(withoutGuest)
      .select("slug")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    if (error?.code === "23505") {
      return { success: false, error: "Bu URL slug zaten kullanımda." };
    }
    return { success: false, error: formatColumnDbError(error?.message || "Kaydedilemedi") };
  }

  const authorSlug = authorInfo?.slug || null;
  revalidateColumnPaths(data.slug, authorSlug);
  return { success: true, slug: data.slug };
}

export async function updateColumn(
  originalSlug: string,
  formData: FormData
): Promise<ColumnActionResult> {
  await requireAdmin();

  const rawTitle = String(formData.get("title") || "").trim();
  const rawSlug = String(formData.get("slug") || "").trim();
  const rawSubtitle = String(formData.get("subtitle") || "").trim();
  const rawSummary = String(formData.get("summary") || "").trim();
  const rawContent = String(formData.get("content") || "").trim();
  const rawCategory = String(formData.get("category") || "edebiyat").trim();
  const rawAuthorId = String(formData.get("author_id") || "").trim();
  const isGuestMode = rawAuthorId === "__guest__";
  const guestAuthorName = isGuestMode
    ? String(formData.get("guest_author_name") || "").trim() || null
    : null;
  const guestAuthorRole = isGuestMode
    ? String(formData.get("guest_author_role") || "").trim() || null
    : null;
  const guestAuthorBio = isGuestMode
    ? String(formData.get("guest_author_bio") || "").trim() || null
    : null;
  const coverImageRaw = String(formData.get("cover_image") || "").trim() || null;
  const reactionKeys = normalizeReactionKeys(
    formData.get("reaction_keys") as string | null
  );
  const rawMetaTitle = String(formData.get("meta_title") || "").trim();
  const rawMetaDesc = String(formData.get("meta_description") || "").trim();
  const isPublished =
    formData.get("is_published") === "on" ||
    formData.get("is_published") === "true";
  const isFeatured =
    formData.get("is_featured") === "on" ||
    formData.get("is_featured") === "true";

  if (!rawTitle) {
    return { success: false, error: "Köşe yazısı başlığı zorunludur." };
  }
  if (!rawContent) {
    return { success: false, error: "Yazı metni zorunludur." };
  }
  if (isGuestMode && !guestAuthorName) {
    return { success: false, error: "Profilsiz yazar seçiliyse ad soyad zorunludur." };
  }

  const cleanTitle =
    cleanPublisherText(stripHtmlAndBoilerplate(rawTitle)) || rawTitle;
  const cleanContent = rawContent.replace(/\r\n/g, "\n").trim();
  if (!cleanContent) {
    return { success: false, error: "Yazı metni zorunludur." };
  }

  const category: ColumnCategory = isValidColumnCategory(rawCategory)
    ? rawCategory
    : "edebiyat";
  const authorId =
    rawAuthorId && rawAuthorId !== "none" && !isGuestMode ? rawAuthorId : null;

  const slug = await allocateUniqueColumnSlug(
    rawSlug || cleanTitle || originalSlug,
    { existingSlug: originalSlug, preserveExisting: true }
  );
  const coverImage = await ensureStoredCoverImage(
    coverImageRaw,
    "columns",
    slug
  );

  const { data: existing } = await supabaseAdmin
    .from("editorial_columns")
    .select("published_at, author_id")
    .eq("slug", originalSlug)
    .maybeSingle();

  let publishedAt = existing?.published_at || null;
  if (isPublished && !publishedAt) {
    publishedAt = new Date().toISOString();
  } else if (!isPublished) {
    publishedAt = null;
  }

  const subtitle = rawSubtitle
    ? stripHtmlAndBoilerplate(rawSubtitle) || null
    : null;
  const summary =
    formatSeoSummary(
      stripHtmlAndBoilerplate(rawSummary || subtitle || cleanContent),
      195
    ) || cleanTitle;

  const metaTitle = rawMetaTitle
    ? formatSeoTitle(
        stripSiteBrandSuffix(rawMetaTitle),
        SEO_LIMITS.metaTitle.max
      ) || null
    : null;
  const metaDescription = rawMetaDesc
    ? formatSeoDescription(rawMetaDesc, SEO_LIMITS.metaDescription.max) || null
    : null;

  const baseUpdate = {
    title: cleanTitle,
    slug,
    subtitle,
    summary,
    content: cleanContent,
    category,
    author_id: authorId,
    cover_image: coverImage,
    meta_title: metaTitle,
    meta_description: metaDescription,
    is_published: isPublished,
    is_featured: isFeatured,
    published_at: publishedAt,
    updated_at: new Date().toISOString(),
  };

  let updatePayload: Record<string, unknown> = {
    ...baseUpdate,
    reaction_keys: reactionKeys,
    guest_author_name: guestAuthorName,
    guest_author_role: guestAuthorRole,
    guest_author_bio: guestAuthorBio,
  };

  let { data, error } = await supabaseAdmin
    .from("editorial_columns")
    .update(updatePayload)
    .eq("slug", originalSlug)
    .select("slug")
    .single();

  if (
    error &&
    error.code === "42703" &&
    (error.message || "").includes("reaction_keys")
  ) {
    const { reaction_keys: _rk, ...withoutReactions } = updatePayload;
    updatePayload = withoutReactions;
    const retry = await supabaseAdmin
      .from("editorial_columns")
      .update(updatePayload)
      .eq("slug", originalSlug)
      .select("slug")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (
    error &&
    error.code === "42703" &&
    (error.message || "").includes("guest_author_")
  ) {
    if (guestAuthorName) {
      return {
        success: false,
        error: "Profilsiz yazar bilgileri için Supabase SQL Editor'da 'supabase/migrations/028_external_and_guest_authors.sql' dosyasını çalıştırın.",
      };
    }
    const {
      guest_author_name: _gn,
      guest_author_role: _gr,
      guest_author_bio: _gb,
      ...withoutGuest
    } = updatePayload;
    const retry = await supabaseAdmin
      .from("editorial_columns")
      .update(withoutGuest)
      .eq("slug", originalSlug)
      .select("slug")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    return { success: false, error: formatColumnDbError(error?.message || "Güncellenemedi") };
  }

  const [newAuthorSlug, oldAuthorSlug] = await Promise.all([
    resolveAuthorSlug(authorId),
    existing?.author_id && existing.author_id !== authorId
      ? resolveAuthorSlug(existing.author_id)
      : Promise.resolve(null),
  ]);

  if (data.slug !== originalSlug) {
    revalidateColumnPaths(originalSlug, oldAuthorSlug);
  }
  revalidateColumnPaths(data.slug, newAuthorSlug);
  return { success: true, slug: data.slug };
}

export async function deleteColumn(id: string): Promise<void> {
  await requireAdmin();
  const { error } = await supabaseAdmin
    .from("editorial_columns")
    .delete()
    .eq("id", id);
  if (error) throw new Error(formatColumnDbError(error.message));
  revalidateColumnPaths();
}

export async function togglePublishColumn(
  id: string,
  isPublished: boolean
): Promise<void> {
  await requireAdmin();
  const { data, error } = await supabaseAdmin
    .from("editorial_columns")
    .update({
      is_published: isPublished,
      published_at: isPublished ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("slug")
    .maybeSingle();

  if (error) throw new Error(formatColumnDbError(error.message));
  revalidateColumnPaths(data?.slug);
}

export async function toggleFeaturedColumn(
  id: string,
  isFeatured: boolean
): Promise<void> {
  await requireAdmin();
  const { data: existing } = await supabaseAdmin
    .from("editorial_columns")
    .select("slug, is_published, published_at")
    .eq("id", id)
    .maybeSingle();

  const updates: Record<string, unknown> = {
    is_featured: isFeatured,
    updated_at: new Date().toISOString(),
  };

  if (existing?.is_published && !existing.published_at) {
    updates.published_at = new Date().toISOString();
  }

  const { error } = await supabaseAdmin
    .from("editorial_columns")
    .update(updates)
    .eq("id", id);

  if (error) throw new Error(formatColumnDbError(error.message));
  revalidateColumnPaths(existing?.slug);
}

export async function bulkPublishColumns(
  ids: string[],
  isPublished: boolean
): Promise<void> {
  await requireAdmin();
  if (!ids || ids.length === 0) return;
  const { error } = await supabaseAdmin
    .from("editorial_columns")
    .update({
      is_published: isPublished,
      published_at: isPublished ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .in("id", ids);

  if (error) throw new Error(formatColumnDbError(error.message));
  revalidateColumnPaths();
}

export async function bulkDeleteColumns(ids: string[]): Promise<void> {
  await requireAdmin();
  if (!ids || ids.length === 0) return;
  const { error } = await supabaseAdmin
    .from("editorial_columns")
    .delete()
    .in("id", ids);

  if (error) throw new Error(formatColumnDbError(error.message));
  revalidateColumnPaths();
}
