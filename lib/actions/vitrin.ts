"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/admin";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type VitrinOrderItemInput = {
  kind: "news" | "event";
  id: string;
  vitrinOrder: number | null;
};

export type VitrinActionResult = {
  success: boolean;
  error?: string;
  warning?: string;
  migrationMissing?: boolean;
};

const MIGRATION_WARNING_TR =
  "Veritabanında vitrin_order sütunu henüz bulunmuyor (migration 036 uygulanmalı). Sıralama kaydedilemedi; ancak 'Vitrinden Çıkar' işlemini güvenle kullanabilirsiniz.";

function isMissingVitrinOrderError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  return err.code === "42703" && (err.message || "").includes("vitrin_order");
}

function revalidateVitrinPaths() {
  revalidatePath("/");
  revalidatePath("/yonetim/vitrin");
  revalidatePath("/yonetim/haberler");
  revalidatePath("/yonetim/etkinlikler");
}

export async function saveVitrinOrder(
  items: VitrinOrderItemInput[]
): Promise<VitrinActionResult> {
  await requireAdmin();

  if (!Array.isArray(items) || items.length === 0) {
    return { success: false, error: "Kaydedilecek vitrin öğesi bulunamadı." };
  }

  for (const item of items) {
    if ((item.kind !== "news" && item.kind !== "event") || !item.id) {
      return { success: false, error: "Geçersiz vitrin öğesi verisi." };
    }

    const table = item.kind === "news" ? "cultural_news" : "cultural_events";
    const normalizedOrder =
      item.vitrinOrder === null || item.vitrinOrder === undefined
        ? null
        : Number.isFinite(item.vitrinOrder)
          ? Math.max(1, Math.round(item.vitrinOrder))
          : null;

    const { error } = await supabaseAdmin
      .from(table)
      .update({ vitrin_order: normalizedOrder })
      .eq("id", item.id);

    if (error) {
      if (isMissingVitrinOrderError(error)) {
        revalidateVitrinPaths();
        return {
          success: false,
          migrationMissing: true,
          warning: MIGRATION_WARNING_TR,
        };
      }
      return {
        success: false,
        error: `Vitrin sırası kaydedilirken hata oluştu: ${error.message}`,
      };
    }
  }

  revalidateVitrinPaths();
  return { success: true };
}

export async function removeFromVitrin(
  kind: "news" | "event",
  id: string
): Promise<VitrinActionResult> {
  await requireAdmin();

  if ((kind !== "news" && kind !== "event") || !id) {
    return { success: false, error: "Geçersiz öğe bilgisi." };
  }

  const table = kind === "news" ? "cultural_news" : "cultural_events";

  const { error } = await supabaseAdmin
    .from(table)
    .update({ is_featured: false, vitrin_order: null })
    .eq("id", id);

  if (error) {
    if (isMissingVitrinOrderError(error)) {
      const fallback = await supabaseAdmin
        .from(table)
        .update({ is_featured: false })
        .eq("id", id);

      if (fallback.error) {
        return {
          success: false,
          error: `Öğe vitrinden çıkarılamadı: ${fallback.error.message}`,
        };
      }

      revalidateVitrinPaths();
      return {
        success: true,
        migrationMissing: true,
        warning:
          "Öğe vitrinden çıkarıldı. (vitrin_order sütunu henüz eklenmediği için yalnızca öne çıkarma kaldırıldı.)",
      };
    }

    return {
      success: false,
      error: `Öğe vitrinden çıkarılamadı: ${error.message}`,
    };
  }

  revalidateVitrinPaths();
  return { success: true };
}

export async function resetVitrinOrder(): Promise<VitrinActionResult> {
  await requireAdmin();

  const [newsRes, eventsRes] = await Promise.all([
    supabaseAdmin
      .from("cultural_news")
      .update({ vitrin_order: null })
      .eq("is_featured", true),
    supabaseAdmin
      .from("cultural_events")
      .update({ vitrin_order: null })
      .eq("is_featured", true),
  ]);

  if (
    isMissingVitrinOrderError(newsRes.error) ||
    isMissingVitrinOrderError(eventsRes.error)
  ) {
    revalidateVitrinPaths();
    return {
      success: false,
      migrationMissing: true,
      warning: MIGRATION_WARNING_TR,
    };
  }

  if (newsRes.error) {
    return {
      success: false,
      error: `Haber vitrin sıralaması sıfırlanamadı: ${newsRes.error.message}`,
    };
  }
  if (eventsRes.error) {
    return {
      success: false,
      error: `Etkinlik vitrin sıralaması sıfırlanamadı: ${eventsRes.error.message}`,
    };
  }

  revalidateVitrinPaths();
  return { success: true };
}
