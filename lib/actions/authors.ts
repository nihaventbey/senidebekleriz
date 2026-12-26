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

export type PromoteGuestAuthorResult = {
  success: boolean;
  error?: string;
  authorId?: string;
  authorSlug?: string;
  authorName?: string;
  isActive?: boolean;
  showInDirectory?: boolean;
  updatedColumnCount?: number;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseColumnIdsInput(raw: FormDataEntryValue | null | string[]): string[] | null {
  if (Array.isArray(raw)) {
    const valid = raw.map((id) => String(id).trim()).filter((id) => UUID_RE.test(id));
    return valid.length > 0 ? valid : null;
  }
  const str = String(raw || "").trim();
  if (!str) return null;
  try {
    const parsed = JSON.parse(str);
    if (Array.isArray(parsed)) {
      const valid = parsed
        .map((id) => String(id).trim())
        .filter((id) => UUID_RE.test(id));
      return valid.length > 0 ? valid : null;
    }
  } catch {
    const valid = str
      .split(",")
      .map((s) => s.trim())
      .filter((id) => UUID_RE.test(id));
    return valid.length > 0 ? valid : null;
  }
  return null;
}

function isMissingPromoteRpcError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  const msg = err.message || "";
  return (
    err.code === "PGRST202" ||
    err.code === "42883" ||
    msg.includes("promote_guest_author_to_permanent") &&
      (msg.includes("does not exist") ||
        msg.includes("Could not find the function") ||
        msg.includes("schema cache"))
  );
}

function revalidatePromotedColumnPaths(
  authorSlug?: string,
  columnSlugs: string[] = []
) {
  revalidateAuthorPaths(authorSlug);
  revalidatePath("/yonetim");
  revalidatePath("/");
  for (const colSlug of columnSlugs) {
    if (!colSlug) continue;
    revalidatePath(`/kose/${colSlug}`);
    revalidatePath(`/yonetim/kose/${colSlug}/duzenle`);
  }
}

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

export async function promoteGuestAuthorToNew(
  formData: FormData
): Promise<PromoteGuestAuthorResult> {
  await requireAdmin();

  const guestName = String(formData.get("guest_name") || "").trim();
  const name = String(formData.get("name") || "").trim() || guestName;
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
  const columnIds = parseColumnIdsInput(formData.get("column_ids"));

  if (!guestName && !columnIds) {
    return {
      success: false,
      error: "Dönüştürülecek profilsiz yazar veya yazı seçilmedi.",
    };
  }
  if (!name || name.length < 2) {
    return { success: false, error: "Yazar adı en az 2 karakter olmalıdır." };
  }

  const slug = await allocateUniqueAuthorSlug(rawSlug || name);
  const avatarUrl = await ensureStoredCoverImage(avatarRaw, "authors", slug);
  const igHandle = instagram ? instagram.handle.replace(/^@/, "") : null;
  const xHandle = xSocial ? xSocial.handle.replace(/^@/, "") : null;

  const { data: rpcData, error: rpcError } = await supabaseAdmin.rpc(
    "promote_guest_author_to_permanent",
    {
      p_guest_name: guestName || name,
      p_target_author_id: null,
      p_column_ids: columnIds,
      p_name: name,
      p_slug: slug,
      p_role_title: roleTitle,
      p_bio: bio,
      p_avatar_url: avatarUrl,
      p_specialty: specialty,
      p_website_url: websiteUrl,
      p_instagram_handle: igHandle,
      p_x_handle: xHandle,
      p_is_active: isActive,
      p_show_in_directory: showInDirectory,
      p_sort_order: sortOrder,
    }
  );

  if (!rpcError) {
    const row = (Array.isArray(rpcData) ? rpcData[0] : rpcData) as
      | {
          author_id?: string;
          author_slug?: string;
          updated_column_count?: number;
          updated_column_slugs?: string[];
        }
      | null;
    if (!row?.author_id) {
      return { success: false, error: "Kalıcı yazar kaydı oluşturulamadı." };
    }
    revalidatePromotedColumnPaths(
      row.author_slug || slug,
      Array.isArray(row.updated_column_slugs) ? row.updated_column_slugs : []
    );
    return {
      success: true,
      authorId: row.author_id,
      authorSlug: row.author_slug || slug,
      authorName: name,
      isActive,
      showInDirectory,
      updatedColumnCount: Number(row.updated_column_count ?? 0),
    };
  }

  if (!isMissingPromoteRpcError(rpcError)) {
    if (rpcError.code === "23505") {
      return { success: false, error: "Bu yazar URL slug'ı zaten kullanımda." };
    }
    return {
      success: false,
      error: formatAuthorDbError(rpcError.message || "Dönüşüm başarısız oldu."),
    };
  }

  // Fallback when migration 034 RPC is not applied yet: insert author then update columns (rollback on failure)
  const basePayload = {
    name,
    slug,
    role_title: roleTitle,
    bio,
    avatar_url: avatarUrl,
    specialty,
    website_url: websiteUrl,
    instagram_handle: igHandle,
    x_handle: xHandle,
    is_active: isActive,
    sort_order: sortOrder,
    updated_at: new Date().toISOString(),
  };

  let insertRes = await supabaseAdmin
    .from("authors")
    .insert({ ...basePayload, show_in_directory: showInDirectory })
    .select("id, slug")
    .single();

  if (
    insertRes.error &&
    insertRes.error.code === "42703" &&
    (insertRes.error.message || "").includes("show_in_directory")
  ) {
    insertRes = await supabaseAdmin
      .from("authors")
      .insert(basePayload)
      .select("id, slug")
      .single();
  }

  if (insertRes.error || !insertRes.data) {
    return {
      success: false,
      error: formatAuthorDbError(
        insertRes.error?.message || "Yazar kaydedilemedi."
      ),
    };
  }

  const createdAuthor = insertRes.data;
  let updateIds = columnIds;
  if (!updateIds) {
    const { data: candidates } = await supabaseAdmin
      .from("editorial_columns")
      .select("id, guest_author_name")
      .is("author_id", null)
      .not("guest_author_name", "is", null);
    const targetKey = guestName.trim().replace(/\s+/g, " ").toLocaleLowerCase("tr-TR");
    updateIds = (candidates || [])
      .filter((c) => {
        const key = String(c.guest_author_name || "")
          .trim()
          .replace(/\s+/g, " ")
          .toLocaleLowerCase("tr-TR");
        return key === targetKey;
      })
      .map((c) => String(c.id));
  }

  let updatedSlugs: string[] = [];
  if (updateIds.length > 0) {
    const { data: updatedRows, error: updateErr } = await supabaseAdmin
      .from("editorial_columns")
      .update({
        author_id: createdAuthor.id,
        guest_author_name: null,
        guest_author_role: null,
        guest_author_bio: null,
        updated_at: new Date().toISOString(),
      })
      .is("author_id", null)
      .in("id", updateIds)
      .select("slug");

    if (updateErr) {
      await supabaseAdmin.from("authors").delete().eq("id", createdAuthor.id);
      return {
        success: false,
        error: `Yazılar bağlanamadı, işlem geri alındı: ${updateErr.message}`,
      };
    }

    updatedSlugs = (updatedRows || []).map((r) => String(r.slug));
  }

  revalidatePromotedColumnPaths(createdAuthor.slug, updatedSlugs);
  return {
    success: true,
    authorId: createdAuthor.id,
    authorSlug: createdAuthor.slug,
    authorName: name,
    isActive,
    showInDirectory,
    updatedColumnCount: updatedSlugs.length,
  };
}

export async function linkGuestAuthorToExisting(input: {
  guestName: string;
  targetAuthorId: string;
  columnIds?: string[];
}): Promise<PromoteGuestAuthorResult> {
  await requireAdmin();

  const guestName = String(input.guestName || "").trim();
  const targetAuthorId = String(input.targetAuthorId || "").trim();
  const columnIds = parseColumnIdsInput(input.columnIds || null);

  if (!UUID_RE.test(targetAuthorId)) {
    return { success: false, error: "Geçerli bir kalıcı yazar seçin." };
  }
  if (!guestName && !columnIds) {
    return {
      success: false,
      error: "Bağlanacak profilsiz yazar veya yazı seçilmedi.",
    };
  }

  const { data: targetAuthor, error: authorErr } = await supabaseAdmin
    .from("authors")
    .select("id, name, slug, is_active, show_in_directory")
    .eq("id", targetAuthorId)
    .maybeSingle();

  if (authorErr || !targetAuthor) {
    return { success: false, error: "Seçilen kalıcı yazar bulunamadı." };
  }

  const { data: rpcData, error: rpcError } = await supabaseAdmin.rpc(
    "promote_guest_author_to_permanent",
    {
      p_guest_name: guestName,
      p_target_author_id: targetAuthorId,
      p_column_ids: columnIds,
    }
  );

  if (!rpcError) {
    const row = (Array.isArray(rpcData) ? rpcData[0] : rpcData) as
      | {
          author_id?: string;
          author_slug?: string;
          updated_column_count?: number;
          updated_column_slugs?: string[];
        }
      | null;
    revalidatePromotedColumnPaths(
      row?.author_slug || targetAuthor.slug,
      Array.isArray(row?.updated_column_slugs) ? row.updated_column_slugs : []
    );
    return {
      success: true,
      authorId: targetAuthor.id,
      authorSlug: targetAuthor.slug,
      authorName: targetAuthor.name,
      isActive: Boolean(targetAuthor.is_active),
      showInDirectory: targetAuthor.show_in_directory !== false,
      updatedColumnCount: Number(row?.updated_column_count ?? 0),
    };
  }

  if (!isMissingPromoteRpcError(rpcError)) {
    return {
      success: false,
      error: formatAuthorDbError(rpcError.message || "Bağlama işlemi başarısız."),
    };
  }

  let updateIds = columnIds;
  if (!updateIds) {
    const { data: candidates } = await supabaseAdmin
      .from("editorial_columns")
      .select("id, guest_author_name")
      .is("author_id", null)
      .not("guest_author_name", "is", null);
    const targetKey = guestName.trim().replace(/\s+/g, " ").toLocaleLowerCase("tr-TR");
    updateIds = (candidates || [])
      .filter((c) => {
        const key = String(c.guest_author_name || "")
          .trim()
          .replace(/\s+/g, " ")
          .toLocaleLowerCase("tr-TR");
        return key === targetKey;
      })
      .map((c) => String(c.id));
  }

  let updatedSlugs: string[] = [];
  if (updateIds.length > 0) {
    const { data: updatedRows, error: updateErr } = await supabaseAdmin
      .from("editorial_columns")
      .update({
        author_id: targetAuthor.id,
        guest_author_name: null,
        guest_author_role: null,
        guest_author_bio: null,
        updated_at: new Date().toISOString(),
      })
      .is("author_id", null)
      .in("id", updateIds)
      .select("slug");

    if (updateErr) {
      return { success: false, error: updateErr.message };
    }
    updatedSlugs = (updatedRows || []).map((r) => String(r.slug));
  }

  revalidatePromotedColumnPaths(targetAuthor.slug, updatedSlugs);
  return {
    success: true,
    authorId: targetAuthor.id,
    authorSlug: targetAuthor.slug,
    authorName: targetAuthor.name,
    isActive: Boolean(targetAuthor.is_active),
    showInDirectory: targetAuthor.show_in_directory !== false,
    updatedColumnCount: updatedSlugs.length,
  };
}
