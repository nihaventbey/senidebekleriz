import type {
  ExtractedJsonLdEvent,
  FetchedUrlContent,
} from "@/lib/ai/fetch-url-content";

export type PassoResourceKind = "event" | "eventgroup";

export type ParsedPassoUrl = {
  kind: PassoResourceKind;
  seoUrl: string;
  id: string;
};

const USER_AGENT = "Mozilla/5.0 (compatible; SeniDeBekleriz/1.0)";

const NON_POSTER_FILENAME_REGEX =
  /(?:venue[_-]?template|seating|oturma|sahne[_-]?plani|yerlesim|kroki|sponsor|[_-]sps\b|harita|map[_-]?view)/i;

const OFFICIAL_TICKETING_HOST_REGEX =
  /(?:^|\.)(passo\.com\.tr|biletinial\.com|biletix\.com)$/i;

function stripHtmlTags(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function isOfficialTicketingSourceUrl(
  rawUrl: string | null | undefined
): boolean {
  if (!rawUrl) return false;
  try {
    const hostname = new URL(rawUrl).hostname.toLowerCase();
    return OFFICIAL_TICKETING_HOST_REGEX.test(hostname);
  } catch {
    return false;
  }
}

export function isPassoNonPosterFilename(
  filename: string | null | undefined
): boolean {
  if (!filename) return true;
  const clean = filename.trim().split("?")[0]?.split("/").pop() || "";
  if (!clean) return true;
  return NON_POSTER_FILENAME_REGEX.test(clean);
}

export function buildPassoImageUrl(
  kind: PassoResourceKind,
  filename: string | null | undefined
): string | null {
  if (!filename) return null;
  let clean = String(filename).trim().split("?")[0] || "";
  clean = clean.replace(/^https?:\/\/[^/]+\//i, "");
  clean = clean.replace(/^\/?(?:images|api\/r\/tr\/p\/(?:event|eventgroup))\//i, "");
  clean = clean.replace(/^\/+/, "");

  if (!clean || clean.includes("/") || isPassoNonPosterFilename(clean)) {
    return null;
  }

  return `https://image.passo.com.tr/api/r/tr/p/${kind}/${encodeURIComponent(clean)}`;
}

export function parsePassoEventUrl(
  rawUrl: string | null | undefined
): ParsedPassoUrl | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (!/(?:^|\.)passo\.com\.tr$/i.test(parsed.hostname)) {
      return null;
    }

    const segments = parsed.pathname.split("/").filter(Boolean);
    // Expected: /(tr|en)/(etkinlik|etkinlik-grubu|event|event-group)/<seoUrl>/<id>
    for (let i = 0; i < segments.length - 2; i += 1) {
      const seg = segments[i]?.toLowerCase();
      if (seg === "etkinlik" || seg === "event") {
        const seoUrl = segments[i + 1];
        const id = segments[i + 2];
        if (seoUrl && id && /^\d+$/.test(id)) {
          return { kind: "event", seoUrl, id };
        }
      }
      if (seg === "etkinlik-grubu" || seg === "event-group") {
        const seoUrl = segments[i + 1];
        const id = segments[i + 2];
        if (seoUrl && id && /^\d+$/.test(id)) {
          return { kind: "eventgroup", seoUrl, id };
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function extractPassoPosterCandidatesFromPayload(
  val: Record<string, unknown>,
  kind: PassoResourceKind
): string[] {
  const candidates: Array<unknown> =
    kind === "eventgroup"
      ? [
          val.detailPageImageName,
          val.mainPageImageName,
          val.homePageImageName,
          val.imageName,
          val.mobileDetailPageImageName,
        ]
      : [
          val.detailPageImageName,
          val.homePageImageName,
          val.mainPageImageName,
          val.imageName,
          val.mobileDetailPageImageName,
        ];

  const urls: string[] = [];
  const seen = new Set<string>();
  for (const item of candidates) {
    if (typeof item !== "string") continue;
    const built = buildPassoImageUrl(kind, item);
    if (built && !seen.has(built)) {
      seen.add(built);
      urls.push(built);
    }
  }
  return urls;
}

export async function fetchPassoEventMetadata(
  rawUrl: string
): Promise<FetchedUrlContent | null> {
  const parsed = parsePassoEventUrl(rawUrl);
  if (!parsed) return null;

  const endpoint =
    parsed.kind === "eventgroup"
      ? `https://ticketingweb.passo.com.tr/api/passoweb/geteventgroupdetails/${encodeURIComponent(
          parsed.seoUrl
        )}/${parsed.id}/118`
      : `https://ticketingweb.passo.com.tr/api/passoweb/geteventdetails/${encodeURIComponent(
          parsed.seoUrl
        )}/${parsed.id}/118`;

  let val: Record<string, unknown> | undefined;
  try {
    const res = await fetch(endpoint, {
      headers: {
        Accept: "application/json",
        "User-Agent": USER_AGENT,
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { value?: Record<string, unknown> };
    val = json.value;
  } catch {
    return null;
  }

  if (!val) return null;

  const posterUrls = extractPassoPosterCandidatesFromPayload(val, parsed.kind);
  const childEvents = Array.isArray(val.events)
    ? (val.events as Array<Record<string, unknown>>)
    : [];
  const firstChild = childEvents[0];

  const name =
    (typeof val.name === "string" && val.name.trim()) ||
    (typeof val.seoTitle === "string" && val.seoTitle.trim()) ||
    undefined;

  const rawStartDate =
    (typeof val.date === "string" && val.date) ||
    (typeof firstChild?.date === "string" && firstChild.date) ||
    undefined;

  const rawEndDate =
    (typeof val.endDate === "string" && val.endDate) ||
    (typeof firstChild?.endDate === "string" && firstChild.endDate) ||
    undefined;

  const venueName =
    (typeof val.venueName === "string" && val.venueName.trim()) ||
    (typeof firstChild?.venueName === "string" && firstChild.venueName.trim()) ||
    undefined;

  const cityLocality =
    (typeof val.venueCity === "string" && val.venueCity.trim()) ||
    (typeof firstChild?.venueCity === "string" && firstChild.venueCity.trim()) ||
    undefined;

  const streetAddress =
    (typeof val.venueAdress === "string" && val.venueAdress.trim()) ||
    (typeof val.venueAddress === "string" && val.venueAddress.trim()) ||
    undefined;

  const organizer =
    (typeof val.organizerName === "string" && val.organizerName.trim()) ||
    (typeof val.companyName === "string" && val.companyName.trim()) ||
    undefined;

  const descParts = [
    stripHtmlTags(val.detailPageDescription as string | undefined),
    stripHtmlTags(val.eventGroupDescription as string | undefined),
    stripHtmlTags(val.eventGroupDetailPageDescription as string | undefined),
    stripHtmlTags(val.seoDescription as string | undefined),
    stripHtmlTags(val.detailNote as string | undefined),
  ].filter(Boolean);

  const uniqueParts: string[] = [];
  for (const part of descParts) {
    if (!uniqueParts.includes(part)) {
      uniqueParts.push(part);
    }
  }

  const headerFacts = [
    name ? `Etkinlik: ${name}` : "",
    venueName ? `Mekan: ${venueName}` : "",
    cityLocality ? `Şehir: ${cityLocality}` : "",
    rawStartDate ? `Tarih: ${rawStartDate}` : "",
    organizer ? `Düzenleyen: ${organizer}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const pageText = [headerFacts, ...uniqueParts].filter(Boolean).join("\n\n");

  const jsonLdEvent: ExtractedJsonLdEvent = {
    name,
    startDate: rawStartDate,
    endDate: rawEndDate,
    venueName,
    cityLocality,
    streetAddress,
    ticketUrl: rawUrl,
    organizer,
  };

  return {
    url: rawUrl,
    pageTitle: name,
    pageText: pageText || name || "Passo Etkinlik Detayı",
    imageUrls: posterUrls,
    bodyImages: posterUrls.slice(0, 1).map((url) => ({
      url,
      alt: name || "Passo Etkinlik Afişi",
    })),
    siteName: "Passo",
    jsonLdEvent,
  };
}
