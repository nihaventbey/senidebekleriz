"use server";

import { requireAdmin } from "@/lib/auth/admin";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { ensureStoredCoverImage } from "@/lib/storage/upload-image-from-url";
import { slugify } from "@/lib/slugify";
import { getAdminArticleBySlug } from "@/lib/data/admin-articles";
import { isValidCitySlug } from "@/lib/cities/lookup";
import { evaluateArticleContent } from "@/lib/content/editorial-checklist";
import { normalizeReactionKeys } from "@/lib/reading/reactions-config";
import { parseMediaTriageFormValue } from "@/lib/media/media-triage";

export type ArticleActionResult = {
  success: true;
  slug: string;
  isPublished: boolean;
};

function articleFromForm(formData: FormData) {
  const isPublished = formData.has("is_published");
  const citySlug = (formData.get("city_slug") as string) || null;
  const rawSlug = slugify((formData.get("slug") as string) || "");
  const content = (formData.get("content") as string) || "";

  if (!rawSlug) {
    throw new Error("Geçerli bir URL slug gerekli");
  }
  if (!content.trim()) {
    throw new Error("İçerik boş olamaz");
  }

  if (isPublished) {
    const evaluation = evaluateArticleContent(content);
    if (!evaluation.isReady) {
      const failed = evaluation.checks
        .filter((c) => !c.passed)
        .map((c) => c.hint || c.label)
        .join("; ");
      throw new Error(
        `Yayın için içerik hazır değil (${evaluation.wordCount} kelime): ${failed}`
      );
    }
  }

  const resolvedCitySlug =
    citySlug && citySlug !== "none" ? citySlug : null;
  if (resolvedCitySlug && !isValidCitySlug(resolvedCitySlug)) {
    throw new Error("Geçersiz şehir seçimi");
  }

  const mediaTriage = parseMediaTriageFormValue(formData.get("media_triage"));

  return {
    title: formData.get("title") as string,
    slug: rawSlug,
    excerpt: (formData.get("excerpt") as string) || null,
    content,
    cover_image: (formData.get("cover_image") as string) || null,
    city_slug: resolvedCitySlug,
    reaction_keys: normalizeReactionKeys(
      formData.get("reaction_keys") as string | null
    ),
    ...(mediaTriage !== undefined ? { media_triage: mediaTriage } : {}),
    meta_title: (formData.get("meta_title") as string) || null,
    meta_description: (formData.get("meta_description") as string) || null,
    is_published: isPublished,
    published_at: isPublished ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
  };
}

function revalidateArticlePaths(slug?: string) {
  revalidatePath("/blog");
  revalidatePath("/");
  revalidatePath("/yonetim/yazilar");
  revalidatePath("/sitemap.xml");
  if (slug) revalidatePath(`/blog/${slug}`);
}

export async function createArticle(
  formData: FormData
): Promise<ArticleActionResult> {
  await requireAdmin();
  const data = articleFromForm(formData);
  data.cover_image = await ensureStoredCoverImage(
    data.cover_image,
    "articles",
    data.slug || data.title
  );

  let payload: Record<string, unknown> = { ...data };
  let { error } = await supabaseAdmin.from("articles").insert(payload);
  if (
    error &&
    error.code === "42703" &&
    (error.message || "").includes("media_triage")
  ) {
    const { media_triage: _mt, ...withoutTriage } = payload;
    void _mt;
    payload = withoutTriage;
    const retry = await supabaseAdmin.from("articles").insert(payload);
    error = retry.error;
  }
  if (
    error &&
    error.code === "42703" &&
    (error.message || "").includes("reaction_keys")
  ) {
    const { reaction_keys: _rk, ...withoutReactions } = payload;
    void _rk;
    const retry = await supabaseAdmin.from("articles").insert(withoutReactions);
    error = retry.error;
  }
  if (error) throw new Error(error.message);

  revalidateArticlePaths(data.slug);
  return { success: true, slug: data.slug, isPublished: data.is_published };
}

export async function updateArticle(
  slug: string,
  formData: FormData
): Promise<ArticleActionResult> {
  await requireAdmin();
  const existing = await getAdminArticleBySlug(slug);
  const data = articleFromForm(formData);
  data.cover_image = await ensureStoredCoverImage(
    data.cover_image,
    "articles",
    data.slug || slug
  );

  if (data.is_published) {
    data.published_at =
      existing?.published_at || new Date().toISOString();
  } else {
    data.published_at = null;
  }

  let payload: Record<string, unknown> = { ...data };
  let { error } = await supabaseAdmin
    .from("articles")
    .update(payload)
    .eq("slug", slug);

  if (
    error &&
    error.code === "42703" &&
    (error.message || "").includes("media_triage")
  ) {
    const { media_triage: _mt, ...withoutTriage } = payload;
    void _mt;
    payload = withoutTriage;
    const retry = await supabaseAdmin
      .from("articles")
      .update(payload)
      .eq("slug", slug);
    error = retry.error;
  }

  if (
    error &&
    error.code === "42703" &&
    (error.message || "").includes("reaction_keys")
  ) {
    const { reaction_keys: _rk, ...withoutReactions } = payload;
    void _rk;
    const retry = await supabaseAdmin
      .from("articles")
      .update(withoutReactions)
      .eq("slug", slug);
    error = retry.error;
  }

  if (error) throw new Error(error.message);

  revalidateArticlePaths(slug);
  revalidateArticlePaths(data.slug);
  return { success: true, slug: data.slug, isPublished: data.is_published };
}

export async function deleteArticle(id: string) {
  await requireAdmin();
  const { error } = await supabaseAdmin.from("articles").delete().eq("id", id);
  if (error) throw new Error(error.message);

  revalidateArticlePaths();
  redirect("/yonetim/yazilar");
}

export async function publishArticle(id: string) {
  await requireAdmin();
  const { error } = await supabaseAdmin
    .from("articles")
    .update({
      is_published: true,
      published_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) throw new Error(error.message);
  revalidateArticlePaths();
}

export async function unpublishArticle(id: string) {
  await requireAdmin();
  const { error } = await supabaseAdmin
    .from("articles")
    .update({
      is_published: false,
      published_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) throw new Error(error.message);
  revalidateArticlePaths();
}

export async function bulkPublishArticles(ids: string[], isPublished: boolean) {
  await requireAdmin();
  if (!ids || ids.length === 0) return;
  const { error } = await supabaseAdmin
    .from("articles")
    .update({
      is_published: isPublished,
      published_at: isPublished ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .in("id", ids);

  if (error) throw new Error(error.message);
  revalidateArticlePaths();
}

export async function bulkDeleteArticles(ids: string[]) {
  await requireAdmin();
  if (!ids || ids.length === 0) return;
  const { error } = await supabaseAdmin
    .from("articles")
    .delete()
    .in("id", ids);

  if (error) throw new Error(error.message);
  revalidateArticlePaths();
}
