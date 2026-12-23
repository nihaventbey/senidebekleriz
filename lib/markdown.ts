import { marked } from "marked";
import { sanitizeContentHtml } from "@/lib/security/html";
import { applyTurkishSmartTypography } from "@/lib/typography/turkish-typography";

marked.setOptions({
  gfm: true,
  breaks: true,
});

export function renderMarkdown(content: string): string {
  const sanitized = sanitizeContentHtml(
    marked.parse(content, { async: false }) as string
  );
  return applyTurkishSmartTypography(sanitized);
}

export function excerptFromMarkdown(content: string, maxLength = 160): string {
  const plain = content
    .replace(/^#+\s+/gm, "")
    .replace(/[*_`>#-]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength).trim()}…`;
}
