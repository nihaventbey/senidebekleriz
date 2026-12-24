"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/admin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  SUBMISSION_STATUSES,
  type SubmissionStatus,
} from "@/lib/submissions/config";

export type SubmissionActionResult = {
  success: boolean;
  error?: string;
};

export async function updateSubmissionAction(
  id: string,
  input: { status: SubmissionStatus; admin_notes?: string }
): Promise<SubmissionActionResult> {
  await requireAdmin();

  if (!id || !SUBMISSION_STATUSES.includes(input.status)) {
    return { success: false, error: "Geçersiz başvuru verisi." };
  }

  const nowIso = new Date().toISOString();
  const isClosed = input.status === "resolved" || input.status === "rejected";

  const { error } = await supabaseAdmin
    .from("contact_submissions")
    .update({
      status: input.status,
      admin_notes: input.admin_notes?.trim() || null,
      resolved_at: isClosed ? nowIso : null,
      updated_at: nowIso,
    })
    .eq("id", id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/yonetim/basvurular");
  revalidatePath("/yonetim");
  return { success: true };
}

export async function deleteSubmissionAction(
  id: string
): Promise<SubmissionActionResult> {
  await requireAdmin();

  if (!id) {
    return { success: false, error: "Geçersiz başvuru kimliği." };
  }

  const { error } = await supabaseAdmin
    .from("contact_submissions")
    .delete()
    .eq("id", id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/yonetim/basvurular");
  revalidatePath("/yonetim");
  return { success: true };
}
