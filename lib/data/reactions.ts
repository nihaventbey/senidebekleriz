import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  EMPTY_REACTION_COUNTS,
  isValidReactionKey,
  type ReactionContentType,
  type ReactionCounts,
} from "@/lib/reading/reactions-config";

function isMissingTableError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    (err.message || "").includes("content_reactions")
  );
}

export async function getContentReactionCounts(
  contentType: ReactionContentType,
  contentId: string
): Promise<ReactionCounts> {
  if (!contentId) return { ...EMPTY_REACTION_COUNTS };

  const { data, error } = await supabaseAdmin
    .from("content_reactions")
    .select("reaction_key, count")
    .eq("content_type", contentType)
    .eq("content_id", contentId);

  if (error) {
    if (!isMissingTableError(error)) {
      console.error("getContentReactionCounts error:", error.message);
    }
    return { ...EMPTY_REACTION_COUNTS };
  }

  const counts: ReactionCounts = { ...EMPTY_REACTION_COUNTS };
  for (const row of data || []) {
    if (isValidReactionKey(row.reaction_key)) {
      counts[row.reaction_key] = Math.max(0, Number(row.count) || 0);
    }
  }
  return counts;
}
