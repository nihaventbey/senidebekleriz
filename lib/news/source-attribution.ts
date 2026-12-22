const OFFICIAL_DOMAIN_SUFFIXES = [
  ".gov.tr",
  ".bel.tr",
  ".edu.tr",
  ".k12.tr",
  ".gov",
  ".edu",
  ".ibb.istanbul",
];

const OFFICIAL_CULTURAL_HOSTS = new Set([
  "iksv.org",
  "peramuzesi.org.tr",
  "istanbulmodern.org",
  "sakipsabancimuzesi.org",
  "arter.org.tr",
  "saltonline.org",
  "borusancontemporary.com",
  "akmistanbul.gov.tr",
  "csoadaankara.gov.tr",
  "zorlupsm.com",
  "issanat.com.tr",
  "is-sanat.com.tr",
  "kulturyolufestivali.com",
  "kulturyolufestivalleri.com",
  "kultur.istanbul",
  "unesco.org",
]);

const GENERIC_AGGREGATOR_NAMES = new Set([
  "google haberler",
  "google news",
  "rss",
  "bilinmeyen kaynak",
]);

/**
 * Returns true only for primary/official institutional sources (ministries,
 * municipalities, universities, museums, and official festival sites).
 * Secondary newspapers, agencies, and aggregators return false so public pages
 * attribute them in text without funneling readers away via outbound buttons.
 */
export function isPrimaryOfficialSourceUrl(url?: string | null): boolean {
  if (!url) return false;
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return false;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  if (!host) return false;

  if (OFFICIAL_DOMAIN_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    return true;
  }

  for (const official of OFFICIAL_CULTURAL_HOSTS) {
    if (host === official || host.endsWith(`.${official}`)) {
      return true;
    }
  }

  return false;
}

/**
 * Trims a publisher name and removes generic aggregator placeholders.
 */
export function cleanSourceDisplayName(sourceName?: string | null): string | null {
  if (!sourceName) return null;
  const cleaned = sourceName.trim();
  if (!cleaned) return null;
  if (GENERIC_AGGREGATOR_NAMES.has(cleaned.toLocaleLowerCase("tr-TR"))) {
    return null;
  }
  return cleaned;
}
