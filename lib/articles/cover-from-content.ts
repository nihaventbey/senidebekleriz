import { extractMarkdownImageUrls } from "@/lib/markdown/extract-images";

export function resolveArticleCoverImage(
  coverImage: string | null | undefined,
  content: string,
  cityCoverImage?: string | null
): string | null {
  if (coverImage?.trim()) return coverImage.trim();
  if (cityCoverImage?.trim()) return cityCoverImage.trim();
  const inlineImage = extractMarkdownImageUrls(content)[0];
  if (inlineImage) return inlineImage;
  return null;
}
