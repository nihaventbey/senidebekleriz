import { describe, expect, it } from "vitest";
import {
  MAX_QUOTE_LENGTH,
  MIN_QUOTE_LENGTH,
  cleanSelectedQuoteText,
  getSafeSelectionRect,
  isRangeWithinProse,
} from "@/lib/reading/selection-utils";

describe("selection-utils (drop-cap & long quote handling)", () => {
  it("accepts quotes between 12 and 900 chars including 434-char drop-cap selections", () => {
    expect(MIN_QUOTE_LENGTH).toBe(12);
    expect(MAX_QUOTE_LENGTH).toBe(900);

    expect(cleanSelectedQuoteText("kısa")).toBeNull();
    expect(cleanSelectedQuoteText("   on bir hr   ")).toBeNull();
    expect(cleanSelectedQuoteText("Tam on iki h")).toBe("Tam on iki h");

    const dropCapSample =
      "İnsanlar, bir şey söylediğinde her şeyi söylediğini sanıyor. Oysa bu daha girizgâh bile değil. " +
      "Birçok şey insanın içinde kalıyor. Bir büyüye dönüşür de tesiri hiç geçmez diye söyleyemiyorsun. " +
      "Ben de bildiğim diğer tüm yöntemleri deniyorum şu günlerde. Üzerinden çokça zaman geçse de " +
      "içimden geçenler hiç dile gelmeyecek. Hiç su yüzüne çıkmayacak ama biz yine de halletmiş olacağız. " +
      "Çünkü ben böyleyim; geçinmeye gönüllüyüm.";
    expect(dropCapSample.length).toBeGreaterThan(360);
    expect(dropCapSample.length).toBeLessThan(900);
    expect(cleanSelectedQuoteText(dropCapSample)).toBe(dropCapSample);

    expect(cleanSelectedQuoteText("a".repeat(901))).toBeNull();
  });

  it("computes union bounding rect from getClientRects even when getBoundingClientRect is zeroed", () => {
    const fakeRange = {
      getClientRects: () =>
        [
          { top: 120, left: 40, right: 90, bottom: 195, width: 50, height: 75 },
          { top: 122, left: 95, right: 620, bottom: 148, width: 525, height: 26 },
          { top: 158, left: 95, right: 640, bottom: 184, width: 545, height: 26 },
        ] as unknown as DOMRectList,
      getBoundingClientRect: () =>
        ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }) as DOMRect,
    };

    const rect = getSafeSelectionRect(fakeRange);
    expect(rect).toEqual({
      top: 120,
      bottom: 195,
      left: 40,
      width: 600,
      height: 75,
    });
  });

  it("detects ranges intersecting prose even when commonAncestorContainer is lifted above it", () => {
    const proseNode = {} as Node;
    const insideStart = {} as Node;
    const outsideAncestor = {} as Node;

    const container = {
      contains: (node: Node | null) => node === proseNode || node === insideStart,
    };

    const range = {
      commonAncestorContainer: outsideAncestor,
      startContainer: outsideAncestor,
      endContainer: outsideAncestor,
      intersectsNode: () => true,
    };

    expect(isRangeWithinProse(range, container)).toBe(true);

    const disjointRange = {
      commonAncestorContainer: outsideAncestor,
      startContainer: outsideAncestor,
      endContainer: outsideAncestor,
      intersectsNode: () => false,
    };

    expect(isRangeWithinProse(disjointRange, container)).toBe(false);
  });
});
