export type MediaTriageCandidateSource =
  | "og"
  | "jsonld"
  | "figure"
  | "body"
  | "artist";

export type MediaTriageCoverSource =
  | "og"
  | "jsonld"
  | "body"
  | "artist"
  | "manual"
  | "none";

export type MediaTriageCandidate = {
  url: string;
  alt?: string;
  source: MediaTriageCandidateSource;
  width?: number;
  height?: number;
  rejected_reason?: string;
};

export type MediaTriageMeta = {
  reviewed_at: string | null;
  cover_source?: MediaTriageCoverSource;
  candidates?: MediaTriageCandidate[];
};

const VALID_CANDIDATE_SOURCES = new Set<MediaTriageCandidateSource>([
  "og",
  "jsonld",
  "figure",
  "body",
  "artist",
]);

const VALID_COVER_SOURCES = new Set<MediaTriageCoverSource>([
  "og",
  "jsonld",
  "body",
  "artist",
  "manual",
  "none",
]);

const MAX_CANDIDATES = 16;

function normalizeCandidate(raw: unknown): MediaTriageCandidate | null {
  if (!raw || typeof raw !== "object") return null;
  const rec = raw as Record<string, unknown>;
  const url = typeof rec.url === "string" ? rec.url.trim() : "";
  if (!url || (!/^https?:\/\//i.test(url) && !url.startsWith("/"))) {
    return null;
  }

  const rawSource = typeof rec.source === "string" ? rec.source.trim() : "";
  const source: MediaTriageCandidateSource = VALID_CANDIDATE_SOURCES.has(
    rawSource as MediaTriageCandidateSource
  )
    ? (rawSource as MediaTriageCandidateSource)
    : "body";

  const candidate: MediaTriageCandidate = { url, source };

  if (typeof rec.alt === "string" && rec.alt.trim()) {
    candidate.alt = rec.alt.trim().slice(0, 200);
  }
  if (typeof rec.width === "number" && Number.isFinite(rec.width) && rec.width > 0) {
    candidate.width = Math.round(rec.width);
  }
  if (typeof rec.height === "number" && Number.isFinite(rec.height) && rec.height > 0) {
    candidate.height = Math.round(rec.height);
  }
  if (typeof rec.rejected_reason === "string" && rec.rejected_reason.trim()) {
    candidate.rejected_reason = rec.rejected_reason.trim().slice(0, 120);
  }

  return candidate;
}

export function normalizeMediaTriage(raw: unknown): MediaTriageMeta | null {
  if (!raw) return null;

  let parsed: unknown = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }

  const rec = parsed as Record<string, unknown>;
  let reviewedAt: string | null = null;
  if (typeof rec.reviewed_at === "string" && rec.reviewed_at.trim()) {
    reviewedAt = rec.reviewed_at.trim();
  }

  const result: MediaTriageMeta = {
    reviewed_at: reviewedAt,
  };

  if (
    typeof rec.cover_source === "string" &&
    VALID_COVER_SOURCES.has(rec.cover_source as MediaTriageCoverSource)
  ) {
    result.cover_source = rec.cover_source as MediaTriageCoverSource;
  }

  if (Array.isArray(rec.candidates)) {
    const seen = new Set<string>();
    const candidates: MediaTriageCandidate[] = [];
    for (const item of rec.candidates) {
      const normalized = normalizeCandidate(item);
      if (!normalized || seen.has(normalized.url)) continue;
      seen.add(normalized.url);
      candidates.push(normalized);
      if (candidates.length >= MAX_CANDIDATES) break;
    }
    if (candidates.length > 0) {
      result.candidates = candidates;
    }
  }

  return result;
}

export function parseMediaTriageFormValue(
  value: FormDataEntryValue | null | undefined
): MediaTriageMeta | null | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return normalizeMediaTriage(trimmed);
}

export function buildMediaTriageCandidates(params: {
  ogUrls?: string[];
  jsonLdUrls?: string[];
  bodyImages?: Array<{ url: string; alt?: string; fromFigure?: boolean }>;
  extraUrls?: string[];
  coverUrl?: string | null;
  rejectedReasons?: Map<string, string>;
}): MediaTriageCandidate[] {
  const seen = new Set<string>();
  const out: MediaTriageCandidate[] = [];
  const normalizeKey = (u: string) => u.trim().split("#")[0];

  const push = (
    url: string | undefined | null,
    source: MediaTriageCandidateSource,
    alt?: string
  ) => {
    if (!url || typeof url !== "string") return;
    const trimmed = url.trim();
    if (!trimmed || !/^https?:\/\//i.test(trimmed)) return;
    const key = normalizeKey(trimmed);
    if (seen.has(key)) return;
    if (out.length >= MAX_CANDIDATES) return;
    seen.add(key);

    const rejectedReason = params.rejectedReasons?.get(trimmed);
    out.push({
      url: trimmed,
      source,
      ...(alt ? { alt } : {}),
      ...(rejectedReason ? { rejected_reason: rejectedReason } : {}),
    });
  };

  for (const url of params.ogUrls || []) {
    push(url, "og");
  }
  for (const url of params.jsonLdUrls || []) {
    push(url, "jsonld");
  }
  for (const img of params.bodyImages || []) {
    push(img.url, img.fromFigure ? "figure" : "body", img.alt);
  }
  for (const url of params.extraUrls || []) {
    push(url, "body");
  }
  if (params.coverUrl) {
    push(params.coverUrl, "og");
  }

  return out;
}
