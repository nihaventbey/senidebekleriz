import { describe, expect, it } from "vitest";
import {
  EMPTY_REACTION_COUNTS,
  REACTION_OPTIONS,
  isUuid,
  isValidReactionContentType,
  isValidReactionKey,
} from "@/lib/reading/reactions-config";

describe("content reactions config & validators", () => {
  it("exposes 4 distinct reaction keys initialized to zero", () => {
    expect(REACTION_OPTIONS).toHaveLength(4);
    for (const opt of REACTION_OPTIONS) {
      expect(EMPTY_REACTION_COUNTS[opt.key]).toBe(0);
      expect(isValidReactionKey(opt.key)).toBe(true);
    }
  });

  it("rejects invalid reaction keys, content types, and UUIDs", () => {
    expect(isValidReactionKey("angry")).toBe(false);
    expect(isValidReactionKey(123)).toBe(false);
    expect(isValidReactionContentType("news")).toBe(true);
    expect(isValidReactionContentType("column")).toBe(true);
    expect(isValidReactionContentType("article")).toBe(true);
    expect(isValidReactionContentType("event")).toBe(true);
    expect(isValidReactionContentType("comment")).toBe(false);
    expect(isUuid("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
  });
});
