"use server";

import { requireAdmin } from "@/lib/auth/admin";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { slugify } from "@/lib/slugify";

// Cities
export async function createCity(formData: FormData) {
  await requireAdmin();
  const coverImage = (formData.get("cover_image") as string) || null;
  const newSlug = slugify(formData.get("slug") as string);
  const data = {
    name: formData.get("name") as string,
    slug: newSlug,
    region: formData.get("region") as string,
    description: formData.get("description") as string,
    description_source: (formData.get("description") as string)?.trim()
      ? "manual"
      : null,
    lat: parseFloat(formData.get("lat") as string) || 0,
    lng: parseFloat(formData.get("lng") as string) || 0,
    population: parseInt(formData.get("population") as string) || 0,
    cover_image: coverImage,
    cover_image_source: coverImage ? "manual" : null,
    cover_image_locked: Boolean(coverImage),
    meta_title: (formData.get("meta_title") as string) || null,
    meta_description: (formData.get("meta_description") as string) || null,
    is_active: formData.get("is_active") === "on",
  };

  const { error } = await supabaseAdmin.from("cities").insert(data);
  if (error) throw new Error(error.message);

  revalidatePath("/sehirler");
  revalidatePath(`/sehir/${newSlug}`);
  revalidatePath("/yonetim/sehirler");
  redirect("/yonetim/sehirler");
}

export async function updateCity(slug: string, formData: FormData) {
  await requireAdmin();
  const coverImage = (formData.get("cover_image") as string) || null;
  const newSlug = slugify(formData.get("slug") as string);
  const data = {
    name: formData.get("name") as string,
    slug: newSlug,
    region: formData.get("region") as string,
    description: formData.get("description") as string,
    description_source: (formData.get("description") as string)?.trim()
      ? "manual"
      : null,
    lat: parseFloat(formData.get("lat") as string) || 0,
    lng: parseFloat(formData.get("lng") as string) || 0,
    population: parseInt(formData.get("population") as string) || 0,
    cover_image: coverImage,
    // Admin edits lock the cover so ingest scripts do not overwrite it.
    cover_image_source: coverImage ? "manual" : null,
    cover_image_locked: Boolean(coverImage),
    meta_title: (formData.get("meta_title") as string) || null,
    meta_description: (formData.get("meta_description") as string) || null,
    is_active: formData.get("is_active") === "on",
  };

  const { error } = await supabaseAdmin
    .from("cities")
    .update(data)
    .eq("slug", slug);
  if (error) throw new Error(error.message);

  revalidatePath("/sehirler");
  revalidatePath(`/sehir/${slug}`);
  revalidatePath(`/sehir/${newSlug}`);
  revalidatePath("/yonetim/sehirler");
  redirect("/yonetim/sehirler");
}

export async function deleteCity(id: string) {
  await requireAdmin();
  const { error } = await supabaseAdmin.from("cities").delete().eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath("/sehirler");
  revalidatePath("/yonetim/sehirler");
}

// Categories
export async function createCategory(formData: FormData) {
  await requireAdmin();
  const data = {
    name: formData.get("name") as string,
    slug: slugify(formData.get("slug") as string),
    icon: formData.get("icon") as string,
    color: formData.get("color") as string,
    is_active: formData.get("is_active") === "on",
  };

  const { error } = await supabaseAdmin.from("categories").insert(data);
  if (error) throw new Error(error.message);

  revalidatePath("/kategoriler");
  revalidatePath("/yonetim/kategoriler");
  redirect("/yonetim/kategoriler");
}

export async function updateCategory(slug: string, formData: FormData) {
  await requireAdmin();
  const data = {
    name: formData.get("name") as string,
    slug: slugify(formData.get("slug") as string),
    icon: formData.get("icon") as string,
    color: formData.get("color") as string,
    is_active: formData.get("is_active") === "on",
  };

  const { error } = await supabaseAdmin
    .from("categories")
    .update(data)
    .eq("slug", slug);
  if (error) throw new Error(error.message);

  revalidatePath("/kategoriler");
  revalidatePath("/yonetim/kategoriler");
  redirect("/yonetim/kategoriler");
}

export async function deleteCategory(id: string) {
  await requireAdmin();
  const { error } = await supabaseAdmin
    .from("categories")
    .delete()
    .eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath("/kategoriler");
  revalidatePath("/yonetim/kategoriler");
}

// Places
export async function createPlace(formData: FormData) {
  await requireAdmin();
  const { data: city } = await supabaseAdmin
    .from("cities")
    .select("id")
    .eq("slug", formData.get("city_slug") as string)
    .single();

  if (!city) throw new Error("Şehir bulunamadı");

  const coverImage = (formData.get("cover_image") as string) || null;
  const placeData = {
    city_id: city.id,
    name: formData.get("name") as string,
    slug: slugify(formData.get("slug") as string),
    description: formData.get("description") as string,
    address: formData.get("address") as string,
    lat: parseFloat(formData.get("lat") as string) || 0,
    lng: parseFloat(formData.get("lng") as string) || 0,
    source: formData.get("source") as string,
    cover_image: coverImage,
    cover_image_source: coverImage ? "manual" : null,
    cover_image_locked: Boolean(coverImage),
    meta_title: (formData.get("meta_title") as string) || null,
    meta_description: (formData.get("meta_description") as string) || null,
    is_active: formData.get("is_active") === "on",
    is_featured: formData.get("is_featured") === "on",
  };

  const { data: place, error } = await supabaseAdmin
    .from("places")
    .insert(placeData)
    .select()
    .single();

  if (error || !place) throw new Error(error?.message || "Mekan oluşturulamadı");

  // Link to category
  const categorySlug = formData.get("category_slug") as string;
  if (categorySlug) {
    const { data: category } = await supabaseAdmin
      .from("categories")
      .select("id")
      .eq("slug", categorySlug)
      .single();

    if (category) {
      await supabaseAdmin
        .from("place_categories")
        .insert({ place_id: place.id, category_id: category.id });
    }
  }

  revalidatePath("/sehirler");
  revalidatePath("/yonetim/mekanlar");
  revalidatePath(`/mekan/${placeData.slug}`);
  redirect("/yonetim/mekanlar");
}

export async function updatePlace(slug: string, formData: FormData) {
  await requireAdmin();
  const newSlug = slugify(formData.get("slug") as string);
  const coverImage = (formData.get("cover_image") as string) || null;
  const placeData = {
    name: formData.get("name") as string,
    slug: newSlug,
    description: formData.get("description") as string,
    address: formData.get("address") as string,
    lat: parseFloat(formData.get("lat") as string) || 0,
    lng: parseFloat(formData.get("lng") as string) || 0,
    source: formData.get("source") as string,
    cover_image: coverImage,
    cover_image_source: coverImage ? "manual" : null,
    cover_image_locked: Boolean(coverImage),
    meta_title: (formData.get("meta_title") as string) || null,
    meta_description: (formData.get("meta_description") as string) || null,
    is_active: formData.get("is_active") === "on",
    is_featured: formData.get("is_featured") === "on",
  };

  const { data: place, error } = await supabaseAdmin
    .from("places")
    .update(placeData)
    .eq("slug", slug)
    .select()
    .single();

  if (error || !place) throw new Error(error?.message || "Mekan güncellenemedi");

  // Update category link
  const categorySlug = formData.get("category_slug") as string;
  if (categorySlug) {
    const { data: category } = await supabaseAdmin
      .from("categories")
      .select("id")
      .eq("slug", categorySlug)
      .single();

    if (category) {
      await supabaseAdmin
        .from("place_categories")
        .delete()
        .eq("place_id", place.id);
      await supabaseAdmin
        .from("place_categories")
        .insert({ place_id: place.id, category_id: category.id });
    }
  }

  revalidatePath("/sehirler");
  revalidatePath("/yonetim/mekanlar");
  revalidatePath(`/mekan/${slug}`);
  revalidatePath(`/mekan/${newSlug}`);
  redirect("/yonetim/mekanlar");
}

export async function deletePlace(id: string) {
  await requireAdmin();
  const { error } = await supabaseAdmin.from("places").delete().eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath("/sehirler");
  revalidatePath("/yonetim/mekanlar");
}

export async function bulkDeletePlaces(ids: string[]) {
  await requireAdmin();
  if (!ids || ids.length === 0) return { success: true, count: 0 };

  const { error } = await supabaseAdmin.from("places").delete().in("id", ids);
  if (error) throw new Error(error.message);

  revalidatePath("/sehirler");
  revalidatePath("/yonetim/mekanlar");
  return { success: true, count: ids.length };
}

export async function bulkToggleActivePlaces(ids: string[], isActive: boolean) {
  await requireAdmin();
  if (!ids || ids.length === 0) return { success: true, count: 0 };

  const { error } = await supabaseAdmin
    .from("places")
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .in("id", ids);

  if (error) throw new Error(error.message);

  revalidatePath("/sehirler");
  revalidatePath("/yonetim/mekanlar");
  return { success: true, count: ids.length };
}

// Pages
export type PageActionResult = {
  success: boolean;
  error?: string;
  slug?: string;
};

export async function createPage(formData: FormData): Promise<PageActionResult> {
  await requireAdmin();
  const title = String(formData.get("title") || "").trim();
  const rawSlug = String(formData.get("slug") || "").trim();
  const slug = slugify(rawSlug || title);
  if (!title) return { success: false, error: "Sayfa başlığı zorunludur." };
  if (!slug) return { success: false, error: "Geçerli bir URL slug gerekli." };

  const data = {
    title,
    slug,
    content: String(formData.get("content") || ""),
    meta_title: String(formData.get("meta_title") || "").trim() || null,
    meta_description: String(formData.get("meta_description") || "").trim() || null,
    is_published:
      formData.get("is_published") === "on" ||
      formData.get("is_published") === "true",
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabaseAdmin.from("pages").insert(data);
  if (error) {
    if (error.code === "23505") {
      return { success: false, error: "Bu URL slug zaten kullanımda." };
    }
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  revalidatePath("/yonetim/sayfalar");
  revalidatePath(`/sayfa/${slug}`);
  revalidatePath("/sitemap.xml");
  return { success: true, slug };
}

export async function updatePage(
  originalSlug: string,
  formData: FormData
): Promise<PageActionResult> {
  await requireAdmin();
  const title = String(formData.get("title") || "").trim();
  const rawSlug = String(formData.get("slug") || "").trim();
  const slug = slugify(rawSlug || title || originalSlug);
  if (!title) return { success: false, error: "Sayfa başlığı zorunludur." };
  if (!slug) return { success: false, error: "Geçerli bir URL slug gerekli." };

  const data = {
    title,
    slug,
    content: String(formData.get("content") || ""),
    meta_title: String(formData.get("meta_title") || "").trim() || null,
    meta_description: String(formData.get("meta_description") || "").trim() || null,
    is_published:
      formData.get("is_published") === "on" ||
      formData.get("is_published") === "true",
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabaseAdmin
    .from("pages")
    .update(data)
    .eq("slug", originalSlug);
  if (error) {
    if (error.code === "23505") {
      return { success: false, error: "Bu URL slug zaten kullanımda." };
    }
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  revalidatePath("/yonetim/sayfalar");
  revalidatePath(`/sayfa/${originalSlug}`);
  if (slug !== originalSlug) {
    revalidatePath(`/sayfa/${slug}`);
  }
  revalidatePath("/sitemap.xml");
  return { success: true, slug };
}

export async function publishPage(id: string) {
  await requireAdmin();
  const { error } = await supabaseAdmin
    .from("pages")
    .update({
      is_published: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) throw new Error(error.message);
  revalidatePath("/");
  revalidatePath("/yonetim/sayfalar");
}

export async function unpublishPage(id: string) {
  await requireAdmin();
  const { error } = await supabaseAdmin
    .from("pages")
    .update({
      is_published: false,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) throw new Error(error.message);
  revalidatePath("/");
  revalidatePath("/yonetim/sayfalar");
}

export async function deletePage(id: string) {
  await requireAdmin();
  const { error } = await supabaseAdmin.from("pages").delete().eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath("/");
  revalidatePath("/yonetim/sayfalar");
}

// Ad Placements
function parseAdPlacementForm(formData: FormData) {
  const adUnitId = (formData.get("ad_unit_id") as string)?.trim() || null;
  const adFormat = (formData.get("ad_format") as string)?.trim() || "auto";
  const adLayoutKey = (formData.get("ad_layout_key") as string)?.trim() || null;

  return {
    name: (formData.get("name") as string).trim(),
    position: (formData.get("position") as string).trim(),
    ad_unit_id: adUnitId,
    ad_format: adFormat,
    ad_layout_key: adLayoutKey,
    is_active: formData.has("is_active"),
  };
}

function revalidateAdPaths() {
  revalidatePath("/", "layout");
  revalidatePath("/yonetim/reklamlar");
}

export async function updateAdPlacement(id: string, formData: FormData) {
  await requireAdmin();
  const data = parseAdPlacementForm(formData);

  let { error } = await supabaseAdmin
    .from("ad_placements")
    .update(data)
    .eq("id", id);

  if (error?.message?.includes("ad_format")) {
    const { ad_format: _f, ad_layout_key: _k, ...basic } = data;
    ({ error } = await supabaseAdmin
      .from("ad_placements")
      .update(basic)
      .eq("id", id));
  }

  if (error) throw new Error(error.message);

  revalidateAdPaths();
  redirect("/yonetim/reklamlar");
}

export async function createAdPlacement(formData: FormData) {
  await requireAdmin();
  const data = parseAdPlacementForm(formData);

  let { error } = await supabaseAdmin.from("ad_placements").insert(data);

  if (error?.message?.includes("ad_format")) {
    const { ad_format: _f, ad_layout_key: _k, ...basic } = data;
    ({ error } = await supabaseAdmin.from("ad_placements").insert(basic));
  }

  if (error) throw new Error(error.message);

  revalidateAdPaths();
  redirect("/yonetim/reklamlar");
}

export async function deleteAdPlacement(id: string) {
  await requireAdmin();
  const { error } = await supabaseAdmin
    .from("ad_placements")
    .delete()
    .eq("id", id);
  if (error) throw new Error(error.message);

  revalidateAdPaths();
}

export async function toggleAdPlacementActive(id: string, isActive: boolean) {
  await requireAdmin();
  const { error } = await supabaseAdmin
    .from("ad_placements")
    .update({ is_active: isActive })
    .eq("id", id);
  if (error) throw new Error(error.message);

  revalidateAdPaths();
}

export async function bulkToggleAdPlacements(ids: string[], isActive: boolean) {
  await requireAdmin();
  if (!ids || ids.length === 0) return { success: true, count: 0 };

  const { error } = await supabaseAdmin
    .from("ad_placements")
    .update({ is_active: isActive })
    .in("id", ids);
  if (error) throw new Error(error.message);

  revalidateAdPaths();
  return { success: true, count: ids.length };
}

export async function toggleAllAdPlacements(isActive: boolean) {
  await requireAdmin();
  const { error } = await supabaseAdmin
    .from("ad_placements")
    .update({ is_active: isActive })
    .neq("id", "00000000-0000-0000-0000-000000000000");
  if (error) throw new Error(error.message);

  revalidateAdPaths();
  return { success: true };
}

export async function invertAllAdPlacements() {
  await requireAdmin();
  const { data, error: fetchErr } = await supabaseAdmin
    .from("ad_placements")
    .select("id, is_active");
  if (fetchErr) throw new Error(fetchErr.message);

  if (data && data.length > 0) {
    await Promise.all(
      data.map((item) =>
        supabaseAdmin
          .from("ad_placements")
          .update({ is_active: !item.is_active })
          .eq("id", item.id)
      )
    );
  }

  revalidateAdPaths();
  return { success: true };
}

export async function bulkDeleteAdPlacements(ids: string[]) {
  await requireAdmin();
  if (!ids || ids.length === 0) return { success: true, count: 0 };

  const { error } = await supabaseAdmin
    .from("ad_placements")
    .delete()
    .in("id", ids);
  if (error) throw new Error(error.message);

  revalidateAdPaths();
  return { success: true, count: ids.length };
}
