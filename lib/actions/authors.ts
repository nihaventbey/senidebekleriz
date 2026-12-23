"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/admin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { slugify } from "@/lib/slugify";
import { ensureStoredCoverImage } from "@/lib/storage/upload-image-from-url";
import {
  normalizeSocialHandle,
  sanitizeAuthorWebsite,
} from "@/lib/columns/categories";

export type AuthorActionResult = {
  success: boolean;
  error?: string;
  id?: string;
  slug?: string;
};

function revalidateAuthorPaths(slug?: string, oldSlug?: string) {
  revalidatePath("/kose");
  revalidatePath("/sayfa/hakkimizda");
  revalidatePath("/yonetim/yazarlar");
  revalidatePath("/yonetim/kose");
  revalidatePath("/sitemap.xml");
  if (slug) {
    revalidatePath(`/kose/yazar/${slug}`);
  }
  if (oldSlug && oldSlug !== slug) {
    revalidatePath(`/kose/yazar/${oldSlug}`);
  }
}

async function allocateUniqueAuthorSlug(
  rawNameOrSlug: string,
  ignoreId?: string
): Promise<string> {
  const base = slugify(rawNameOrSlug).slice(0, 80) || "yazar";
  let candidate = base;
  let counter = 2;

  while (true) {
    let query = supabaseAdmin
      .from("authors")
      .select("id")
      .eq("slug", candidate);

    if (ignoreId) {
      query = query.neq("id", ignoreId);
    }

    const { data, error } = await query.maybeSingle();
    if (error || !data) {
      return candidate;
    }
    candidate = `${base.slice(0, 72)}-${counter++}`;
  }
}

function formatAuthorDbError(message: string): string {
  if (
    message.includes("authors") &&
    (message.includes("does not exist") || message.includes("schema cache"))
  ) {
    return "Veritabanında 'authors' tablosu eksik. Lütfen Supabase SQL Editor'da 'supabase/migrations/019_columns_and_authors.sql' dosyasını çalıştırın.";
  }
  return message;
}

export async function createAuthor(
  formData: FormData
): Promise<AuthorActionResult> {
  await requireAdmin();

  const name = String(formData.get("name") || "").trim();
  const rawSlug = String(formData.get("slug") || "").trim();
  const roleTitle =
    String(formData.get("role_title") || "").trim() || "Kültür & Sanat Yazarı";
  const bio = String(formData.get("bio") || "").trim() || null;
  const specialty = String(formData.get("specialty") || "").trim() || null;
  const avatarRaw = String(formData.get("avatar_url") || "").trim() || null;
  const websiteUrl = sanitizeAuthorWebsite(
    String(formData.get("website_url") || "")
  );
  const instagram = normalizeSocialHandle(
    String(formData.get("instagram_handle") || ""),
    "instagram"
  );
  const xSocial = normalizeSocialHandle(
    String(formData.get("x_handle") || ""),
    "x"
  );
  const sortOrder = parseInt(String(formData.get("sort_order") || "0"), 10) || 0;
  const isActiveRaw = formData.get("is_active");
  const isActive =
    isActiveRaw === null
      ? true
      : isActiveRaw === "on" || isActiveRaw === "true";
  const showInDirRaw = formData.get("show_in_directory");
  const showInDirectory =
    showInDirRaw === null
      ? true
      : showInDirRaw === "on" || showInDirRaw === "true";

  if (!name || name.length < 2) {
    return { success: false, error: "Yazar adı en az 2 karakter olmalıdır." };
  }

  const slug = await allocateUniqueAuthorSlug(rawSlug || name);
  const avatarUrl = await ensureStoredCoverImage(avatarRaw, "authors", slug);

  const basePayload = {
    name,
    slug,
    role_title: roleTitle,
    bio,
    avatar_url: avatarUrl,
    specialty,
    website_url: websiteUrl,
    instagram_handle: instagram ? instagram.handle.replace(/^@/, "") : null,
    x_handle: xSocial ? xSocial.handle.replace(/^@/, "") : null,
    is_active: isActive,
    sort_order: sortOrder,
    updated_at: new Date().toISOString(),
  };

  let { data, error } = await supabaseAdmin
    .from("authors")
    .insert({ ...basePayload, show_in_directory: showInDirectory })
    .select("id, slug")
    .single();

  if (
    error &&
    error.code === "42703" &&
    (error.message || "").includes("show_in_directory")
  ) {
    const retry = await supabaseAdmin
      .from("authors")
      .insert(basePayload)
      .select("id, slug")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    if (error?.code === "23505") {
      return { success: false, error: "Bu yazar URL slug'ı zaten kullanımda." };
    }
    return { success: false, error: formatAuthorDbError(error?.message || "Yazar kaydedilemedi") };
  }

  revalidateAuthorPaths(data.slug);
  return { success: true, id: data.id, slug: data.slug };
}

export async function updateAuthor(
  id: string,
  formData: FormData
): Promise<AuthorActionResult> {
  await requireAdmin();

  const name = String(formData.get("name") || "").trim();
  const rawSlug = String(formData.get("slug") || "").trim();
  const roleTitle =
    String(formData.get("role_title") || "").trim() || "Kültür & Sanat Yazarı";
  const bio = String(formData.get("bio") || "").trim() || null;
  const specialty = String(formData.get("specialty") || "").trim() || null;
  const avatarRaw = String(formData.get("avatar_url") || "").trim() || null;
  const websiteUrl = sanitizeAuthorWebsite(
    String(formData.get("website_url") || "")
  );
  const instagram = normalizeSocialHandle(
    String(formData.get("instagram_handle") || ""),
    "instagram"
  );
  const xSocial = normalizeSocialHandle(
    String(formData.get("x_handle") || ""),
    "x"
  );
  const sortOrder = parseInt(String(formData.get("sort_order") || "0"), 10) || 0;
  const isActive =
    formData.get("is_active") === "on" || formData.get("is_active") === "true";
  const showInDirRaw = formData.get("show_in_directory");
  const showInDirectory =
    showInDirRaw === null
      ? true
      : showInDirRaw === "on" || showInDirRaw === "true";

  if (!name || name.length < 2) {
    return { success: false, error: "Yazar adı en az 2 karakter olmalıdır." };
  }

  const { data: existing } = await supabaseAdmin
    .from("authors")
    .select("slug")
    .eq("id", id)
    .maybeSingle();

  const slug = await allocateUniqueAuthorSlug(rawSlug || name, id);
  const avatarUrl = await ensureStoredCoverImage(avatarRaw, "authors", slug);

  const basePayload = {
    name,
    slug,
    role_title: roleTitle,
    bio,
    avatar_url: avatarUrl,
    specialty,
    website_url: websiteUrl,
    instagram_handle: instagram ? instagram.handle.replace(/^@/, "") : null,
    x_handle: xSocial ? xSocial.handle.replace(/^@/, "") : null,
    is_active: isActive,
    sort_order: sortOrder,
    updated_at: new Date().toISOString(),
  };

  let { data, error } = await supabaseAdmin
    .from("authors")
    .update({ ...basePayload, show_in_directory: showInDirectory })
    .eq("id", id)
    .select("id, slug")
    .single();

  if (
    error &&
    error.code === "42703" &&
    (error.message || "").includes("show_in_directory")
  ) {
    const retry = await supabaseAdmin
      .from("authors")
      .update(basePayload)
      .eq("id", id)
      .select("id, slug")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    return { success: false, error: formatAuthorDbError(error?.message || "Yazar güncellenemedi") };
  }

  revalidateAuthorPaths(data.slug, existing?.slug);
  return { success: true, id: data.id, slug: data.slug };
}

export async function deleteAuthor(id: string): Promise<void> {
  await requireAdmin();
  const { error } = await supabaseAdmin.from("authors").delete().eq("id", id);
  if (error) throw new Error(formatAuthorDbError(error.message));
  revalidateAuthorPaths();
}

export async function toggleAuthorActive(
  id: string,
  isActive: boolean
): Promise<void> {
  await requireAdmin();
  const { data, error } = await supabaseAdmin
    .from("authors")
    .update({
      is_active: isActive,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("slug")
    .maybeSingle();

  if (error) throw new Error(formatAuthorDbError(error.message));
  revalidateAuthorPaths(data?.slug);
}
