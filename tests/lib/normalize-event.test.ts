import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  cleanEventTitle,
  normalizeFeedItem,
  normalizeUrlContent,
} from "@/lib/ai/normalize-event";
import { callGeminiJson, isGeminiConfigured } from "@/lib/ai/gemini-client";
import type { RawFeedItem } from "@/lib/events/types";

vi.mock("@/lib/ai/gemini-client", () => ({
  callGeminiJson: vi.fn(),
  isGeminiConfigured: vi.fn(() => true),
}));

const mockCallGeminiJson = vi.mocked(callGeminiJson);
const mockIsGeminiConfigured = vi.mocked(isGeminiConfigured);

const sampleItem: RawFeedItem = {
  title: "Ankara Devlet Opera ve Balesi Konseri",
  link: "https://www.kultur.gov.tr/haber/opera",
  description: "CSO konser duyurusu",
  sourceName: "Kültür Bakanlığı",
  pubDate: "Mon, 01 Jul 2026 10:00:00 GMT",
};

const SOURCE_EVENT_TEXT =
  "İstanbul Atatürk Kültür Merkezi Türk Telekom Opera Salonu ev sahipliğinde gerçekleştirilecek olan özel senfoni gecesinde dünyaca tanınan solistler sahneye çıkarak klasik müzik repertuvarının seçkin eserlerini seslendirecek. Etkinlik kapsamında dinleyicilere akustik düzenlemeler ve genç orkestra üyelerinin eşlik edeceği iki bölümlük zengin bir konser programı sunulacak.";

const REWRITTEN_EVENT_DESC = [
  "Atatürk Kültür Merkezi Opera Salonu, klasik müzik repertuvarından seçkin eserlerin yer aldığı senfonik bir konsere ev sahipliği yapıyor.",
  "## Repertuvar ve Orkestra Kadrosu",
  "İki bölümden oluşan programda konuk solistler ile genç orkestra sanatçıları aynı sahneyi paylaşarak oda müziği ve senfonik düzenlemeleri dinleyicilerle buluşturacak.",
  "## Sahne ve Katılım Bilgileri",
  "İstanbul'daki kültür sanat ajandası kapsamında düzenlenen konserin kapı açılış saatleri ve koltuk düzeni resmi bilet platformu üzerinden ilan ediliyor.",
].join("\n\n");

describe("normalize-event anti-copy, title cleanup, and failure behavior", () => {
  beforeEach(() => {
    mockCallGeminiJson.mockReset();
    mockIsGeminiConfigured.mockReturnValue(true);
  });

  describe("cleanEventTitle", () => {
    it("strips ticketing suffixes, trailing periods, publisher brands, and preserves acronyms", () => {
      expect(cleanEventTitle("SSM'de IAAF ve PSM Özel Konser Biletleri.")).toBe(
        "SSM'de IAAF ve PSM Özel Konser"
      );
      expect(
        cleanEventTitle(
          "Fazıl Say - Geleneksel Yıl Sonu Konseri | Biletix - Resmi Biletix Sitesi"
        )
      ).toBe("Fazıl Say - Geleneksel Yıl Sonu Konseri");
      expect(cleanEventTitle("A".repeat(90)).length).toBeLessThanOrEqual(68);
    });
  });

  describe("normalizeFeedItem", () => {
    it("returns normalized draft from Gemini response", async () => {
      mockCallGeminiJson.mockResolvedValue({
        title: "Ankara Devlet Opera Konseri",
        summary: "CSO Ada Ankara'da özel konser gerçekleştirilecek.",
        description: REWRITTEN_EVENT_DESC,
        event_type: "konser",
        city_slug: "ankara",
        venue_name: "CSO Ada",
        starts_at: "2026-07-15T20:00:00.000Z",
        ends_at: null,
        is_cultural_event: true,
        confidence: 0.92,
      });

      const result = await normalizeFeedItem(sampleItem);

      expect(result.is_cultural_event).toBe(true);
      expect(result.event_type).toBe("konser");
      expect(result.city_slug).toBe("ankara");
      expect(result.summary.length).toBeLessThanOrEqual(160);
      expect(mockCallGeminiJson).toHaveBeenCalledOnce();
    });

    it("falls back to RSS title when Gemini omits title and truncates summary to 160 chars", async () => {
      mockCallGeminiJson.mockResolvedValue({
        title: "",
        summary: "a".repeat(200),
        description: "CSO Ada Ankara konseri sanatseverlerle buluşuyor.",
        event_type: "duyuru",
        city_slug: null,
        venue_name: null,
        starts_at: null,
        ends_at: null,
        is_cultural_event: true,
        confidence: 0.8,
      });

      const result = await normalizeFeedItem(sampleItem);
      expect(result.title).toBe(sampleItem.title);
      expect(result.summary.length).toBe(160);
    });

    it("throws an explicit error instead of returning raw fallback when Gemini fails", async () => {
      mockCallGeminiJson.mockRejectedValue(new Error("Gemini timeout"));

      await expect(normalizeFeedItem(sampleItem)).rejects.toThrow(
        "ham kaynak metin kopyalanmadı"
      );
    });
  });

  describe("normalizeUrlContent", () => {
    it("triggers an anti-copy revision pass when first pass copies source pageText", async () => {
      mockCallGeminiJson
        .mockResolvedValueOnce({
          title: "AKM Özel Senfoni Gecesi Biletleri.",
          summary: "İstanbul AKM'de senfoni konseri düzenlenecek.",
          description: SOURCE_EVENT_TEXT,
          event_type: "konser",
          city_slug: "istanbul",
          venue_name: "AKM Türk Telekom Opera Salonu",
          starts_at: "2026-12-20T20:00:00+03:00",
          ends_at: null,
          is_cultural_event: true,
          confidence: 0.9,
        })
        .mockResolvedValueOnce({
          title: "AKM Senfoni Gecesi",
          summary:
            "İstanbul Atatürk Kültür Merkezi Opera Salonu iki bölümlük senfonik konser programına ev sahipliği yapıyor.",
          description: REWRITTEN_EVENT_DESC,
          event_type: "konser",
          city_slug: "istanbul",
          venue_name: "AKM Türk Telekom Opera Salonu",
          starts_at: "2026-12-20T20:00:00+03:00",
          ends_at: null,
          is_cultural_event: true,
          confidence: 0.95,
        });

      const result = await normalizeUrlContent({
        url: "https://example.com/akm-konser",
        pageTitle: "AKM Özel Konser",
        pageText: SOURCE_EVENT_TEXT,
      });

      expect(mockCallGeminiJson).toHaveBeenCalledTimes(2);
      expect(result.title).toBe("AKM Senfoni Gecesi");
      expect(result.description).toContain("Repertuvar ve Orkestra Kadrosu");
    });

    it("rejects event when Gemini throws or output remains verbatim copied", async () => {
      mockCallGeminiJson.mockRejectedValue(new Error("503 unavailable"));

      await expect(
        normalizeUrlContent({
          url: "https://example.com/akm-konser",
          pageTitle: "AKM Özel Konser",
          pageText: SOURCE_EVENT_TEXT,
        })
      ).rejects.toThrow("ham kaynak metin kopyalanmadı");

      mockCallGeminiJson.mockReset();
      mockCallGeminiJson.mockResolvedValue({
        title: "AKM Senfoni Konseri",
        summary: "İstanbul AKM'de klasik müzik konseri gerçekleştirilecek.",
        description: SOURCE_EVENT_TEXT,
        event_type: "konser",
        city_slug: "istanbul",
        venue_name: "AKM Türk Telekom Opera Salonu",
        starts_at: "2026-12-20T20:00:00+03:00",
        ends_at: null,
        is_cultural_event: true,
        confidence: 0.9,
      });

      await expect(
        normalizeUrlContent({
          url: "https://example.com/akm-konser",
          pageTitle: "AKM Özel Konser",
          pageText: SOURCE_EVENT_TEXT,
        })
      ).rejects.toThrow("yeterince ayrışmadığı için reddedildi");
    });
  });
});
