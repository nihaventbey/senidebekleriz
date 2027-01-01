import { extractMarkdownImageUrls } from "@/lib/markdown/extract-images";

export function resolveArticleCoverImage(
  coverImage: string | null | undefined,
  content: string,
  cityCoverImage?: string | null
): string | null {
  if (coverImage?.trim()) return coverImage.trim();
  const inlineImage = extractMarkdownImageUrls(content)[0];
  if (inlineImage) return inlineImage;
  if (cityCoverImage?.trim()) return cityCoverImage.trim();
  return null;
}
