/**
 * Estimates reading time in minutes from Markdown or plain text content.
 * Strips images, code fences, HTML tags, and markdown formatting tokens so
 * only real words contribute to the reading time.
 */
export function estimateReadingMinutes(markdown: string, wpm = 200): number {
  if (!markdown) return 1;

  const safeWpm = Number.isFinite(wpm) && wpm > 0 ? wpm : 200;

  const cleaned = markdown
    // Remove fenced code blocks
    .replace(/```[\s\S]*?```/g, " ")
    // Remove markdown images ![alt](url)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    // Remove reference-style link/image definitions
    .replace(/^\s*\[[^\]]+\]:\s+\S+.*$/gm, " ")
    // Convert inline links [text](url) -> text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    // Convert reference links [text][ref] -> text
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, "$1")
    // Remove HTML tags
    .replace(/<[^>]+>/g, " ")
    // Remove bare URLs
    .replace(/https?:\/\/\S+/gi, " ")
    // Remove inline code backticks while keeping words if prose
    .replace(/`/g, " ");

  const matches = cleaned.match(/[\p{L}\p{N}]+/gu);
  const words = matches ? matches.length : 0;

  return Math.max(1, Math.ceil(words / safeWpm));
}
