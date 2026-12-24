import { describe, expect, it } from "vitest";
import {
  EMPTY_REACTION_COUNTS,
  MAX_CONTENT_REACTIONS,
  REACTION_OPTION_MAP,
  REACTION_OPTIONS,
  inferDefaultReactionKeys,
  isUuid,
  isValidReactionContentType,
  isValidReactionKey,
  normalizeReactionKeys,
  resolveContentReactionKeys,
} from "@/lib/reading/reactions-config";

describe("content reactions config & validators", () => {
  it("exposes 14 distinct curated reaction keys initialized to zero", () => {
    expect(REACTION_OPTIONS).toHaveLength(14);
    const seen = new Set<string>();
    for (const opt of REACTION_OPTIONS) {
      expect(seen.has(opt.key)).toBe(false);
      seen.add(opt.key);
      expect(REACTION_OPTION_MAP[opt.key]).toEqual(opt);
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

  it("normalizes arrays, JSON strings, and CSV strings with dedupe and cap", () => {
    expect(
      normalizeReactionKeys([
        "worth_reading",
        "invalid_key",
        "worth_reading",
        "informative",
        "thoughtful",
        "loved",
        "exciting",
      ])
    ).toEqual(["worth_reading", "informative", "thoughtful", "loved"]);

    expect(
      normalizeReactionKeys('["respect","nostalgic","moving","inspiring"]')
    ).toEqual(["respect", "nostalgic", "moving", "inspiring"]);

    expect(
      normalizeReactionKeys("concerning, surprising, informative, important")
    ).toEqual(["concerning", "surprising", "informative", "important"]);

    expect(normalizeReactionKeys(null)).toEqual([]);
    expect(normalizeReactionKeys("")).toEqual([]);
    expect(MAX_CONTENT_REACTIONS).toBe(4);
  });

  it("infers context-aware reaction sets for tone and category", () => {
    // Book / literature news should NOT show "worth_seeing"
    const bookSet = inferDefaultReactionKeys({
      contentType: "news",
      category: "edebiyat",
      title: "Yeni Roman Kısa Listeye Kaldı",
      summary: "Yazarın son kitabı raflarda yerini aldı.",
    });
    expect(bookSet).toEqual(["worth_reading", "informative", "thoughtful", "loved"]);
    expect(bookSet).not.toContain("worth_seeing");

    // Obituary / loss tone overrides category
    const obituarySet = inferDefaultReactionKeys({
      contentType: "news",
      category: "tiyatro",
      title: "Usta Oyuncu 84 Yaşında Hayatını Kaybetti",
      summary: "Sanat dünyası usta ismi sonsuzluğa uğurladı.",
    });
    expect(obituarySet).toEqual(["respect", "nostalgic", "inspiring", "moving"]);
    expect(obituarySet).not.toContain("exciting");

    // Controversy / forgery tone overrides category
    const forgerySet = inferDefaultReactionKeys({
      contentType: "news",
      category: "muze_sergi",
      title: "Müzede Sahte Tablo Skandalı Ortaya Çıktı",
      summary: "Koleksiyondaki eserler hakkında soruşturma başlatıldı.",
    });
    expect(forgerySet).toEqual(["concerning", "surprising", "informative", "important"]);

    // Exhibition / stage news suggests worth_seeing
    const exhibitionSet = inferDefaultReactionKeys({
      contentType: "news",
      category: "muze_sergi",
      title: "İstanbul'da Yeni Çağdaş Sanat Sergisi Açıldı",
    });
    expect(exhibitionSet).toEqual(["worth_seeing", "exciting", "inspiring", "loved"]);

    // Column defaults to reading-oriented reactions
    const columnSet = inferDefaultReactionKeys({
      contentType: "column",
      category: "edebiyat",
      title: "Kış Akşamlarında Şehir",
    });
    expect(columnSet).toEqual(["thoughtful", "worth_reading", "moving", "loved"]);
  });

  it("prefers valid stored reaction keys and falls back when empty or invalid", () => {
    expect(
      resolveContentReactionKeys(["proud", "nostalgic", "moving", "respect"], {
        contentType: "news",
        category: "edebiyat",
      })
    ).toEqual(["proud", "nostalgic", "moving", "respect"]);

    expect(
      resolveContentReactionKeys([], {
        contentType: "news",
        category: "edebiyat",
        title: "Edebiyat Fuarı Başladı",
      })
    ).toEqual(["worth_reading", "informative", "thoughtful", "loved"]);

    expect(
      resolveContentReactionKeys(["unknown"], {
        contentType: "article",
        title: "Kapadokya Gezi Rehberi",
      })
    ).toEqual(["worth_seeing", "informative", "inspiring", "loved"]);
  });
});
