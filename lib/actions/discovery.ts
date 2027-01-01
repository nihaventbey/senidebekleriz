"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/admin";
import * as discovery from "@/lib/discovery/service";
import type { DeleteDiscoveryFilter } from "@/lib/discovery/service";
import {
  DiscoveryDuplicateError,
  type SiteDuplicateMatch,
} from "@/lib/discovery/duplicate-guard";
import type { DiscoverySourceType } from "@/lib/discovery/types";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type DiscoveryImportActionResult =
  | { ok: true; slug: string }
  | {
      ok: false;
      code: "DUPLICATE_WARNING";
      duplicate: SiteDuplicateMatch;
      error: string;
    }
  | { ok: false; error: string };

export type DiscoveryDisaggregateActionResult =
  | { ok: true; extractedCount: number }
  | { ok: false; error: string };

export async function runDiscoverySync() {
  await requireAdmin();
  return discovery.runDiscoverySync();
}

export async function rejectDiscovery(id: string) {
  await requireAdmin();
  return discovery.rejectDiscovery(id);
}

export async function restoreExpiredDiscovery(
  id: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireAdmin();
  if (!id || typeof id !== "string") {
    return { ok: false, error: "Geçersiz kayıt kimliği." };
  }

  const { data, error: fetchError } = await supabaseAdmin
    .from("discovered_content")
    .select("raw_payload")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    return { ok: false, error: fetchError.message };
  }
  if (!data) {
    return { ok: false, error: "Kayıt bulunamadı." };
  }

  let nextPayload: Record<string, unknown> | null = null;
  if (data.raw_payload && typeof data.raw_payload === "object" && !Array.isArray(data.raw_payload)) {
    nextPayload = { ...(data.raw_payload as Record<string, unknown>) };
    delete nextPayload.expiry_info;
  }

  const { error: updateError } = await supabaseAdmin
    .from("discovered_content")
    .update({
      status: "pending_review",
      raw_payload: nextPayload,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (updateError) {
    return { ok: false, error: updateError.message };
  }

  revalidatePath("/yonetim/kesif");
  return { ok: true };
}

export async function updateDiscoveryCategory(id: string, nextCategory: string) {
  await requireAdmin();
  return discovery.updateDiscoveryCategory(id, nextCategory);
}

export async function importDiscoveryAsEvent(
  id: string,
  options?: { force?: boolean; publish?: boolean }
): Promise<DiscoveryImportActionResult> {
  await requireAdmin();
  try {
    const res = await discovery.importDiscoveryAsEvent(id, options);
    return { ok: true, slug: res.slug };
  } catch (err) {
    if (err instanceof DiscoveryDuplicateError) {
      return {
        ok: false,
        code: "DUPLICATE_WARNING",
        duplicate: err.duplicate,
        error: err.message,
      };
    }
    console.error("[action:importDiscoveryAsEvent]", id, err);
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Etkinlik taslağı oluşturulurken beklenmeyen bir hata oluştu.",
    };
  }
}

export async function importDiscoveryAsArticle(
  id: string,
  options?: { force?: boolean; publish?: boolean }
): Promise<DiscoveryImportActionResult> {
  await requireAdmin();
  try {
    const res = await discovery.importDiscoveryAsArticle(id, options);
    return { ok: true, slug: res.slug };
  } catch (err) {
    if (err instanceof DiscoveryDuplicateError) {
      return {
        ok: false,
        code: "DUPLICATE_WARNING",
        duplicate: err.duplicate,
        error: err.message,
      };
    }
    console.error("[action:importDiscoveryAsArticle]", id, err);
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Gezi rehberi taslağı oluşturulurken beklenmeyen bir hata oluştu.",
    };
  }
}

export async function importDiscoveryAsNews(
  id: string,
  options?: { force?: boolean; publish?: boolean }
): Promise<DiscoveryImportActionResult> {
  await requireAdmin();
  try {
    const res = await discovery.importDiscoveryAsNews(id, options);
    return { ok: true, slug: res.slug };
  } catch (err) {
    if (err instanceof DiscoveryDuplicateError) {
      return {
        ok: false,
        code: "DUPLICATE_WARNING",
        duplicate: err.duplicate,
        error: err.message,
      };
    }
    console.error("[action:importDiscoveryAsNews]", id, err);
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Kültür haberi taslağı oluşturulurken beklenmeyen bir hata oluştu.",
    };
  }
}

export async function bulkImportDiscovery(
  ids: string[],
  options?: { publish?: boolean }
) {
  await requireAdmin();
  return discovery.bulkImportDiscovery(ids, options);
}

export async function bulkRejectDiscovery(ids: string[]) {
  await requireAdmin();
  return discovery.bulkRejectDiscovery(ids);
}

export async function bulkDeleteDiscovery(ids: string[]) {
  await requireAdmin();
  return discovery.bulkDeleteDiscovery(ids);
}

export async function deleteAllDiscoveredContentByFilter(
  filter?: DeleteDiscoveryFilter
) {
  await requireAdmin();
  return discovery.deleteAllDiscoveredContentByFilter(filter);
}

export async function disaggregateDiscoveryBulletin(
  id: string
): Promise<DiscoveryDisaggregateActionResult> {
  await requireAdmin();
  try {
    const res = await discovery.disaggregateDiscoveryBulletin(id);
    return { ok: true, extractedCount: res.extractedCount };
  } catch (err) {
    console.error("[action:disaggregateDiscoveryBulletin]", id, err);
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Bülten ayrıştırılırken beklenmeyen bir hata oluştu.",
    };
  }
}

export async function createDiscoverySource(input: {
  name: string;
  source_type: DiscoverySourceType;
  query_or_url: string;
  default_category?: string | null;
}) {
  await requireAdmin();
  return discovery.createDiscoverySource(input);
}

export async function toggleDiscoverySource(id: string, isActive: boolean) {
  await requireAdmin();
  return discovery.toggleDiscoverySource(id, isActive);
}

export async function updateDiscoverySourceCategory(
  id: string,
  defaultCategory: string | null
) {
  await requireAdmin();
  return discovery.updateDiscoverySourceCategory(id, defaultCategory);
}

export async function deleteDiscoverySource(id: string) {
  await requireAdmin();
  return discovery.deleteDiscoverySource(id);
}
