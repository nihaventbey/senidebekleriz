import { supabaseAdmin } from "@/lib/supabase/admin";
import type {
  SubmissionPriority,
  SubmissionStatus,
  SubmissionType,
} from "@/lib/submissions/config";

export type AdminSubmissionItem = {
  id: string;
  reference_code: string;
  request_type: SubmissionType;
  status: SubmissionStatus;
  priority: SubmissionPriority;
  full_name: string;
  email: string;
  phone: string | null;
  organization: string | null;
  target_url: string | null;
  subject: string;
  message: string;
  kvkk_consent: boolean;
  admin_notes: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
};

export type AdminSubmissionCounts = {
  total: number;
  newCount: number;
  urgentOpenCount: number;
  inReviewCount: number;
  resolvedCount: number;
  rejectedCount: number;
  tableMissing: boolean;
};

const EMPTY_COUNTS: AdminSubmissionCounts = {
  total: 0,
  newCount: 0,
  urgentOpenCount: 0,
  inReviewCount: 0,
  resolvedCount: 0,
  rejectedCount: 0,
  tableMissing: false,
};

function isMissingTableError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  const msg = err.message || "";
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    msg.includes("contact_submissions") ||
    msg.includes("schema cache")
  );
}

export async function getAdminSubmissions(): Promise<{
  items: AdminSubmissionItem[];
  counts: AdminSubmissionCounts;
}> {
  const { data, error } = await supabaseAdmin
    .from("contact_submissions")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    if (isMissingTableError(error)) {
      return {
        items: [],
        counts: { ...EMPTY_COUNTS, tableMissing: true },
      };
    }
    console.error("getAdminSubmissions error:", error.message);
    return { items: [], counts: { ...EMPTY_COUNTS } };
  }

  const items = (data || []) as AdminSubmissionItem[];
  const counts: AdminSubmissionCounts = { ...EMPTY_COUNTS, total: items.length };

  for (const item of items) {
    if (item.status === "new") counts.newCount += 1;
    else if (item.status === "in_review") counts.inReviewCount += 1;
    else if (item.status === "resolved") counts.resolvedCount += 1;
    else if (item.status === "rejected") counts.rejectedCount += 1;

    if (
      item.priority === "urgent" &&
      (item.status === "new" || item.status === "in_review")
    ) {
      counts.urgentOpenCount += 1;
    }
  }

  return { items, counts };
}

export async function getAdminSubmissionSummaryCounts(): Promise<{
  newCount: number;
  urgentOpenCount: number;
  tableMissing: boolean;
}> {
  const { data, error } = await supabaseAdmin
    .from("contact_submissions")
    .select("status, priority")
    .in("status", ["new", "in_review"]);

  if (error) {
    if (isMissingTableError(error)) {
      return { newCount: 0, urgentOpenCount: 0, tableMissing: true };
    }
    return { newCount: 0, urgentOpenCount: 0, tableMissing: false };
  }

  let newCount = 0;
  let urgentOpenCount = 0;
  for (const row of data || []) {
    if (row.status === "new") newCount += 1;
    if (row.priority === "urgent") urgentOpenCount += 1;
  }

  return { newCount, urgentOpenCount, tableMissing: false };
}
