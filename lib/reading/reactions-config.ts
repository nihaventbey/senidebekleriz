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
  { key: "worth_seeing", emoji: "🎭", label: "Gidilesi / İzlenesi" },
  { key: "loved", emoji: "❤️", label: "Beğendim" },
] as const;

export type ReactionKey = (typeof REACTION_OPTIONS)[number]["key"];

export type ReactionCounts = Record<ReactionKey, number>;

export const EMPTY_REACTION_COUNTS: ReactionCounts = {
  inspiring: 0,
  thoughtful: 0,
  worth_seeing: 0,
  loved: 0,
};

const VALID_CONTENT_TYPE_SET = new Set<string>(REACTION_CONTENT_TYPES);
const VALID_REACTION_KEY_SET = new Set<string>(
  REACTION_OPTIONS.map((o) => o.key)
);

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
