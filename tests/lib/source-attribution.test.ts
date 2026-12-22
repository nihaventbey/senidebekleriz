import { describe, expect, it } from "vitest";
import {
  cleanSourceDisplayName,
  isPrimaryOfficialSourceUrl,
} from "@/lib/news/source-attribution";

describe("source-attribution", () => {
  it("allows primary official institutional, municipal, university, museum, and festival domains", () => {
    expect(isPrimaryOfficialSourceUrl("https://www.ktb.gov.tr/duyuru")).toBe(true);
    expect(isPrimaryOfficialSourceUrl("https://www.tekirdag.bel.tr/haber/123")).toBe(true);
    expect(isPrimaryOfficialSourceUrl("https://www.trabzon.bel.tr/etkinlik")).toBe(true);
    expect(isPrimaryOfficialSourceUrl("https://haber.istanbul.edu.tr/kazilar")).toBe(true);
    expect(isPrimaryOfficialSourceUrl("https://www.iksv.org/tr/haberler")).toBe(true);
    expect(isPrimaryOfficialSourceUrl("https://bienal.iksv.org/tr")).toBe(true);
    expect(isPrimaryOfficialSourceUrl("https://www.peramuzesi.org.tr/sergi")).toBe(true);
    expect(isPrimaryOfficialSourceUrl("https://kulturyolufestivali.com/program")).toBe(true);
  });

  it("blocks secondary newspapers, agencies, aggregators, ticketing sites, and unsafe schemes", () => {
    expect(isPrimaryOfficialSourceUrl("https://www.hurriyet.com.tr/kultur-sanat")).toBe(false);
    expect(isPrimaryOfficialSourceUrl("https://www.ntv.com.tr/sanat/123")).toBe(false);
    expect(isPrimaryOfficialSourceUrl("https://www.trthaber.com/haber/kultur")).toBe(false);
    expect(isPrimaryOfficialSourceUrl("https://t24.com.tr/kultur-sanat")).toBe(false);
    expect(isPrimaryOfficialSourceUrl("https://news.google.com/rss/articles/abc")).toBe(false);
    expect(isPrimaryOfficialSourceUrl("https://biletinial.com/tr-tr/tiyatro")).toBe(false);
    expect(isPrimaryOfficialSourceUrl("javascript:alert(1)")).toBe(false);
    expect(isPrimaryOfficialSourceUrl(null)).toBe(false);
  });

  it("cleans generic aggregator names while preserving real publisher names", () => {
    expect(cleanSourceDisplayName("Google Haberler")).toBeNull();
    expect(cleanSourceDisplayName("google news")).toBeNull();
    expect(cleanSourceDisplayName("   ")).toBeNull();
    expect(cleanSourceDisplayName("  Kültür ve Turizm Bakanlığı  ")).toBe(
      "Kültür ve Turizm Bakanlığı"
    );
  });
});
