import { describe, expect, it } from "vitest";
import {
  estimateColumnReadingMinutes,
  getAuthorInitials,
  isValidColumnCategory,
  normalizeSocialHandle,
  sanitizeAuthorWebsite,
} from "@/lib/columns/categories";

describe("editorial columns & authors helpers", () => {
  it("validates column categories cleanly", () => {
    expect(isValidColumnCategory("edebiyat")).toBe(true);
    expect(isValidColumnCategory("sinema")).toBe(true);
    expect(isValidColumnCategory("tiyatro")).toBe(true);
    expect(isValidColumnCategory("sanat")).toBe(true);
    expect(isValidColumnCategory("muzik")).toBe(true);
    expect(isValidColumnCategory("deneme")).toBe(true);
    expect(isValidColumnCategory("arkeoloji")).toBe(false);
    expect(isValidColumnCategory("")).toBe(false);
    expect(isValidColumnCategory(null)).toBe(false);
  });

  it("estimates reading time with minimum 1 minute", () => {
    expect(estimateColumnReadingMinutes("")).toBe(1);
    expect(estimateColumnReadingMinutes("Kısa bir deneme.")).toBe(1);
    expect(
      estimateColumnReadingMinutes(Array(450).fill("kelime").join(" "))
    ).toBe(3);
  });

  it("computes Turkish uppercase initials safely", () => {
    expect(getAuthorInitials("Selin Karahan")).toBe("SK");
    expect(getAuthorInitials("İrem Çelik")).toBe("İÇ");
    expect(getAuthorInitials("Şebnem Öztürk Aksoy")).toBe("ŞA");
    expect(getAuthorInitials("Çağatay")).toBe("ÇA");
    expect(getAuthorInitials("")).toBe("Y");
  });

  it("normalizes Instagram and X social handles and blocks unsafe protocols", () => {
    expect(normalizeSocialHandle("@selinkarahan", "instagram")).toEqual({
      handle: "@selinkarahan",
      url: "https://www.instagram.com/selinkarahan",
    });
    expect(
      normalizeSocialHandle("https://instagram.com/selin.karahan/", "instagram")
    ).toEqual({
      handle: "@selin.karahan",
      url: "https://www.instagram.com/selin.karahan",
    });
    expect(normalizeSocialHandle("https://x.com/culturewriter", "x")).toEqual({
      handle: "@culturewriter",
      url: "https://x.com/culturewriter",
    });
    expect(normalizeSocialHandle("javascript:alert(1)", "instagram")).toBeNull();
    expect(normalizeSocialHandle("https://evil.example/foo", "instagram")).toBeNull();
    expect(normalizeSocialHandle("", "x")).toBeNull();
  });

  it("sanitizes personal websites safely", () => {
    expect(sanitizeAuthorWebsite("https://selinkarahan.com/yazilar")).toBe(
      "https://selinkarahan.com/yazilar"
    );
    expect(sanitizeAuthorWebsite("selinkarahan.com")).toBe(
      "https://selinkarahan.com/"
    );
    expect(sanitizeAuthorWebsite("javascript:alert(1)")).toBeNull();
    expect(sanitizeAuthorWebsite("data:text/html,xss")).toBeNull();
    expect(sanitizeAuthorWebsite("")).toBeNull();
  });
});
