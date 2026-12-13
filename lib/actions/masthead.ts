"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/admin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { slugify } from "@/lib/slugify";
import { ensureStoredCoverImage } from "@/lib/storage/upload-image-from-url";
import { sanitizeAuthorWebsite } from "@/lib/columns/categories";

export type MastheadActionResult = {
  success: boolean;
  error?: string;
  id?: string;
};

function revalidateMastheadPaths() {
  revalidatePath("/sayfa/hakkimizda");
  revalidatePath("/sayfa/iletisim");
  revalidatePath("/yonetim/kunye");
}

function formatMastheadDbError(message: string): string {
  if (
    message.includes("masthead_members") &&
    (message.includes("does not exist") || message.includes("schema cache"))
  ) {
    return "Veritabanında 'masthead_members' tablosu eksik. Lütfen Supabase SQL Editor'da 'supabase/migrations/023_masthead_and_content_authors.sql' dosyasını çalıştırın.";
  }
  return message;
}

async function resolveLinkedAuthor(authorIdRaw: string | null): Promise<{
  id: string | null;
  name: string | null;
  bio: string | null;
  avatarUrl: string | null;
}> {
  if (!authorIdRaw || authorIdRaw === "none") {
    return { id: null, name: null, bio: null, avatarUrl: null };
  }
  const { data } = await supabaseAdmin
    .from("authors")
    .select("id, name, bio, avatar_url")
    .eq("id", authorIdRaw)
    .maybeSingle();

  if (!data) {
    return { id: null, name: null, bio: null, avatarUrl: null };
  }

  return {
    id: data.id,
    name: data.name,
    bio: data.bio || null,
    avatarUrl: data.avatar_url || null,
  };
}

export async function createMastheadMember(
  formData: FormData
): Promise<MastheadActionResult> {
  await requireAdmin();

  const authorIdRaw = String(formData.get("author_id") || "").trim() || null;
  const linked = await resolveLinkedAuthor(authorIdRaw);

  const rawDisplayName = String(formData.get("display_name") || "").trim();
  const displayName = rawDisplayName || linked.name || "";
  const roleTitle = String(formData.get("role_title") || "").trim();
  const groupTitle = String(formData.get("group_title") || "").trim() || null;
  const bio = String(formData.get("bio") || "").trim() || null;
  const rawAvatar = String(formData.get("avatar_url") || "").trim() || null;
  const externalUrl = linked.id
    ? null
    : sanitizeAuthorWebsite(String(formData.get("external_url") || ""));
  const sortOrder = parseInt(String(formData.get("sort_order") || "0"), 10) || 0;
  const isActiveRaw = formData.get("is_active");
  const isActive =
    isActiveRaw === null
      ? true
      : isActiveRaw === "on" || isActiveRaw === "true";

  if (!displayName || displayName.length < 2) {
    return { success: false, error: "Ad soyad en az 2 karakter olmalıdır." };
  }
  if (!roleTitle) {
    return { success: false, error: "Görev / unvan alanı zorunludur." };
  }

  const slugHint = slugify(displayName) || "kunye-uyesi";
  const avatarUrl = rawAvatar
    ? await ensureStoredCoverImage(rawAvatar, "authors", slugHint)
    : null;

  const { data, error } = await supabaseAdmin
    .from("masthead_members")
    .insert({
      author_id: linked.id,
      display_name: displayName,
      role_title: roleTitle,
      group_title: groupTitle,
      bio,
      avatar_url: avatarUrl,
      external_url: externalUrl,
      sort_order: sortOrder,
      is_active: isActive,
      updated_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, error: formatMastheadDbError(error.message) };
  }

  revalidateMastheadPaths();
  return { success: true, id: data.id };
}

export async function updateMastheadMember(
  id: string,
  formData: FormData
): Promise<MastheadActionResult> {
  await requireAdmin();

  const authorIdRaw = String(formData.get("author_id") || "").trim() || null;
  const linked = await resolveLinkedAuthor(authorIdRaw);

  const rawDisplayName = String(formData.get("display_name") || "").trim();
  const displayName = rawDisplayName || linked.name || "";
  const roleTitle = String(formData.get("role_title") || "").trim();
  const groupTitle = String(formData.get("group_title") || "").trim() || null;
  const bio = String(formData.get("bio") || "").trim() || null;
  const rawAvatar = String(formData.get("avatar_url") || "").trim() || null;
  const externalUrl = linked.id
    ? null
    : sanitizeAuthorWebsite(String(formData.get("external_url") || ""));
  const sortOrder = parseInt(String(formData.get("sort_order") || "0"), 10) || 0;
  const isActive =
    formData.get("is_active") === "on" || formData.get("is_active") === "true";

  if (!displayName || displayName.length < 2) {
    return { success: false, error: "Ad soyad en az 2 karakter olmalıdır." };
  }
  if (!roleTitle) {
    return { success: false, error: "Görev / unvan alanı zorunludur." };
  }

  const slugHint = slugify(displayName) || "kunye-uyesi";
  const avatarUrl = rawAvatar
    ? await ensureStoredCoverImage(rawAvatar, "authors", slugHint)
    : null;

  const { data, error } = await supabaseAdmin
    .from("masthead_members")
    .update({
      author_id: linked.id,
      display_name: displayName,
      role_title: roleTitle,
      group_title: groupTitle,
      bio,
      avatar_url: avatarUrl,
      external_url: externalUrl,
      sort_order: sortOrder,
      is_active: isActive,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("id")
    .single();

  if (error) {
    return { success: false, error: formatMastheadDbError(error.message) };
  }

  revalidateMastheadPaths();
  return { success: true, id: data.id };
}

export async function deleteMastheadMember(id: string): Promise<void> {
  await requireAdmin();
  const { error } = await supabaseAdmin
    .from("masthead_members")
    .delete()
    .eq("id", id);
  if (error) throw new Error(formatMastheadDbError(error.message));
  revalidateMastheadPaths();
}

export async function toggleMastheadMemberActive(
  id: string,
  isActive: boolean
): Promise<void> {
  await requireAdmin();
  const { error } = await supabaseAdmin
    .from("masthead_members")
    .update({
      is_active: isActive,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) throw new Error(formatMastheadDbError(error.message));
  revalidateMastheadPaths();
}
