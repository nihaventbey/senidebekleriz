export const GA_MEASUREMENT_ID =
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "G-NQYQ30WWMM";

export const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID || "GTM-W6JXQZ3K";

export function isAnalyticsExcludedPath(
  pathname: string | null | undefined
): boolean {
  if (!pathname) return false;
  return (
    pathname === "/yonetim" ||
    pathname.startsWith("/yonetim/") ||
    pathname === "/embed" ||
    pathname.startsWith("/embed/")
  );
}
