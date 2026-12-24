export const REACTION_CONTENT_TYPES = [
  "news",
  "column",
  "article",
  "event",
] as const;

export type ReactionContentType = (typeof REACTION_CONTENT_TYPES)[number];

export const REACTION_OPTIONS = [
  { key: "inspiring", emoji: "👏", label: "Etkileyici" },
  { key: "thoughtful", emoji: "🤔", label: "Düşündürücü" },
  { key: "informative", emoji: "💡", label: "Bilgilendirici" },
  { key: "loved", emoji: "❤️", label: "Beğendim" },
  { key: "worth_seeing", emoji: "🎭", label: "Gidilesi / İzlenesi" },
  { key: "worth_reading", emoji: "📖", label: "Okunası" },
  { key: "respect", emoji: "🕯️", label: "Saygıyla" },
  { key: "concerning", emoji: "⚠️", label: "Endişe Verici" },
  { key: "surprising", emoji: "😮", label: "Şaşırtıcı" },
  { key: "proud", emoji: "🏛️", label: "Gurur Verici" },
  { key: "exciting", emoji: "✨", label: "Heyecan Verici" },
  { key: "nostalgic", emoji: "🕰️", label: "Nostaljik" },
  { key: "moving", emoji: "🥹", label: "Duygulandırıcı" },
  { key: "important", emoji: "📌", label: "Önemli Gündem" },
] as const;

export type ReactionOption = (typeof REACTION_OPTIONS)[number];
export type ReactionKey = ReactionOption["key"];

export const MAX_CONTENT_REACTIONS = 4;

export const REACTION_KEYS = REACTION_OPTIONS.map((o) => o.key) as readonly ReactionKey[];

export const REACTION_OPTION_MAP: Record<ReactionKey, ReactionOption> =
  Object.fromEntries(REACTION_OPTIONS.map((opt) => [opt.key, opt])) as Record<
    ReactionKey,
    ReactionOption
  >;

export const REACTION_POOL_PROMPT_LIST = REACTION_OPTIONS.map(
  (opt) => `- ${opt.key}: ${opt.emoji} ${opt.label}`
).join("\n");

export type ReactionCounts = Record<ReactionKey, number>;

export const EMPTY_REACTION_COUNTS: ReactionCounts = {
  inspiring: 0,
  thoughtful: 0,
  informative: 0,
  loved: 0,
  worth_seeing: 0,
  worth_reading: 0,
  respect: 0,
  concerning: 0,
  surprising: 0,
  proud: 0,
  exciting: 0,
  nostalgic: 0,
  moving: 0,
  important: 0,
};

const VALID_CONTENT_TYPE_SET = new Set<string>(REACTION_CONTENT_TYPES);
const VALID_REACTION_KEY_SET = new Set<string>(REACTION_KEYS);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidReactionContentType(
  value: unknown
): value is ReactionContentType {
  return typeof value === "string" && VALID_CONTENT_TYPE_SET.has(value);
}

export function isValidReactionKey(value: unknown): value is ReactionKey {
  return typeof value === "string" && VALID_REACTION_KEY_SET.has(value);
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

/**
 * Normalizes raw reaction keys coming from AI output, FormData JSON strings,
 * comma-separated strings, or Postgres text[] columns. Deduplicates, filters
 * against the 14-item curated pool, and caps at `max` items.
 */
export function normalizeReactionKeys(
  raw: unknown,
  max = MAX_CONTENT_REACTIONS
): ReactionKey[] {
  let list: unknown[] = [];

  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) list = parsed;
      } catch {
        list = trimmed.split(",");
      }
    } else {
      list = trimmed.split(",");
    }
  } else {
    return [];
  }

  const seen = new Set<ReactionKey>();
  const result: ReactionKey[] = [];

  for (const item of list) {
    if (typeof item !== "string") continue;
    const key = item.trim();
    if (!isValidReactionKey(key) || seen.has(key)) continue;
    seen.add(key);
    result.push(key);
    if (result.length >= max) break;
  }

  return result;
}

export type InferReactionKeysInput = {
  contentType: ReactionContentType;
  category?: string | null;
  title?: string | null;
  summary?: string | null;
};

/**
 * Deterministic, tone-aware fallback when an item does not yet have stored
 * AI/editor-chosen reaction keys (e.g. legacy rows or before migration 031).
 */
export function inferDefaultReactionKeys(
  input: InferReactionKeysInput
): ReactionKey[] {
  const haystack = `${input.title || ""} ${input.summary || ""}`
    .toLocaleLowerCase("tr-TR")
    .trim();

  // 1. Tone signals take priority over category
  if (
    haystack &&
    /(vefat|hayatını kaybetti|yaşamını yitirdi|sonsuzluğa uğurl|uğurladık|taziye|ölüm yıldönümü|ölüm yıl dönümü|anısına|kaybettik|aramızdan ayrıl|cenaze|merhum|merhume)/.test(
      haystack
    )
  ) {
    return ["respect", "nostalgic", "inspiring", "moving"];
  }

  if (
    haystack &&
    /(sahte|skandal|kapatıl|yıkıl|tahrip|kaçakçılık|çalın|yağma|eleştiri|tartışma|sansür|dava|yangın|deprem hasar|hasar gördü|tehlike|kriz|protesto|tepki çekti|iptal edildi|soruşturma)/.test(
      haystack
    )
  ) {
    return ["concerning", "surprising", "informative", "important"];
  }

  if (
    haystack &&
    /(ödül|unesco|iade edil|yurda dön|altın portakal|altın koza|nobel|cannes|berlinale|oscar|miras listesi|dünya mirası|birincilik|rekor)/.test(
      haystack
    )
  ) {
    return ["proud", "inspiring", "informative", "loved"];
  }

  if (
    haystack &&
    /(keşfedil|gün yüzüne|ortaya çıkar|bulundu|yeni buluntu|sikke|lahit|mozaik|yazıt|höyük|kazı)/.test(
      haystack
    )
  ) {
    return ["surprising", "proud", "informative", "inspiring"];
  }

  // 2. Content type & category defaults
  if (input.contentType === "column") {
    return ["thoughtful", "worth_reading", "moving", "loved"];
  }

  if (input.contentType === "article") {
    return ["worth_seeing", "informative", "inspiring", "loved"];
  }

  if (input.contentType === "event") {
    return ["worth_seeing", "exciting", "inspiring", "loved"];
  }

  const category = (input.category || "").trim().toLocaleLowerCase("tr-TR");
  if (category === "edebiyat") {
    return ["worth_reading", "informative", "thoughtful", "loved"];
  }

  if (
    category === "muze_sergi" ||
    category === "tiyatro" ||
    category === "sinema" ||
    category === "muzik" ||
    category === "festival_haberleri"
  ) {
    return ["worth_seeing", "exciting", "inspiring", "loved"];
  }

  if (category === "arkeoloji" || category === "restorasyon") {
    return ["informative", "proud", "surprising", "important"];
  }

  return ["inspiring", "thoughtful", "informative", "loved"];
}

/**
 * Resolves the exact reaction buttons to render for a piece of content:
 * prefers valid stored keys (AI or editor picked), otherwise falls back to
 * `inferDefaultReactionKeys`.
 */
export function resolveContentReactionKeys(
  storedKeys: unknown,
  fallbackInput: InferReactionKeysInput
): ReactionKey[] {
  const normalized = normalizeReactionKeys(storedKeys, MAX_CONTENT_REACTIONS);
  if (normalized.length > 0) return normalized;
  return inferDefaultReactionKeys(fallbackInput);
}
