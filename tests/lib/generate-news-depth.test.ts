import { describe, it, expect, vi, beforeEach } from "vitest";
import { generateNewsDraft } from "@/lib/ai/generate-news";
import { callGeminiJson, isGeminiConfigured } from "@/lib/ai/gemini-client";

vi.mock("@/lib/ai/gemini-client", () => ({
  callGeminiJson: vi.fn(),
  isGeminiConfigured: vi.fn(() => true),
}));

vi.mock("@/lib/ai/extract-page-images", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/ai/extract-page-images")>();
  return {
    ...actual,
    resolveFallbackCulturalImage: vi.fn().mockResolvedValue(null),
  };
});

vi.mock("@/lib/storage/upload-image-from-url", () => ({
  ensureStoredCoverImage: vi.fn(async (url: string | null) => url),
}));

const mockCallGeminiJson = vi.mocked(callGeminiJson);
const mockIsGeminiConfigured = vi.mocked(isGeminiConfigured);

const SOURCE_TEXT =
  "Muğla'nın Yatağan ilçesinde yer alan Stratonikeia Antik Kenti'nde yürütülen arkeolojik kazı ve restorasyon çalışmalarında Roma İmparatorluk Dönemi'ne ait 2 bin 200 yıllık antik tiyatroda önemli mimari bulgular gün yüzüne çıkarıldı. Kazı heyeti başkanı Prof. Dr. Bilal Söğüt yaptığı açıklamada sahne binasının özgün taş bloklarının belgelenerek konservasyon sürecine alındığını ve önümüzdeki yıl ziyaretçi rotasının genişletileceğini duyurdu.";

const ORIGINAL_REWRITTEN_BODY = [
  "Muğla'nın Yatağan ilçesindeki tarihi yerleşimde sürdürülen bilimsel kazılarda, Roma döneminden kalan tiyatro yapısının sahne bölümüne ilişkin yeni veriler kayıt altına alındı.",
  "## Sahne Binasında Konservasyon Aşaması",
  "Kazı Başkanı Prof. Dr. Bilal Söğüt koordinasyonundaki uzman ekipler, antik yapıya ait orijinal mermer ve kireçtaşı blokları tek tek numaralandırarak laboratuvar incelemesine taşıdı. Koruma planı çerçevesinde taşınabilir olmayan kalıntılar ise yerinde sağlamlaştırma teknikleriyle güvence altına alındı.",
  "## Ziyaretçi Güzergâhı Genişliyor",
  "Kültür ve Turizm Bakanlığı himayesindeki çalışmalar tamamlandığında, antik kenti gezen araştırmacılar ve kültür meraklıları tiyatronun orkestra ve sahne bölümlerini kesintisiz bir rota üzerinden inceleyebilecek. Bölgedeki taş işçiliği örneklerinin açık hava müzesi anlayışıyla sergilenmesi planlanıyor.",
].join("\n\n");

describe("generateNewsDraft anti-copy and failure behavior", () => {
  beforeEach(() => {
    mockCallGeminiJson.mockReset();
    mockIsGeminiConfigured.mockReturnValue(true);
  });

  it("throws an explicit error instead of returning verbatim fallbackText when AI fails", async () => {
    mockCallGeminiJson.mockRejectedValue(new Error("Gemini 503 unavailable"));

    await expect(
      generateNewsDraft({
        topic: "Antik Tiyatroda Restorasyon Çalışmaları Başladı",
        fallbackText: SOURCE_TEXT,
        cityName: "Muğla",
        depth: "standard",
      })
    ).rejects.toThrow("ham kaynak metin kopyalanmadı");
  });

  it("strips agency prefixes, datelines, trailing periods, and preserves acronyms in rewritten news drafts", async () => {
    mockCallGeminiJson.mockResolvedValue({
      title: "İSTANBUL (AA) - SSM ve IAAF İş Birliğiyle Ayasofya Sergisi.",
      summary:
        "İstanbul'da SSM ve Kültür Bakanlığı koordinasyonunda hazırlanan yeni sergi sanatseverlerin ziyaretine açıldı.",
      content: `${ORIGINAL_REWRITTEN_BODY}\n\n${ORIGINAL_REWRITTEN_BODY.replace(
        "Muğla'nın Yatağan ilçesindeki",
        "Anadolu arkeolojisinin önemli merkezlerinden birinde"
      )}`,
      category: "arkeoloji",
      city_slug: "mugla",
      source_name: "Kültür Yayını",
    });

    const draft = await generateNewsDraft({
      topic: "SSM ve IAAF Sergisi",
      fallbackText: "Kısa bilgi notu.",
      cityName: "Muğla",
      depth: "standard",
    });

    expect(draft.title).toContain("SSM");
    expect(draft.title).toContain("IAAF");
    expect(draft.title.endsWith(".")).toBe(false);
    expect(draft.title).not.toContain("(AA)");
    expect(draft.slug.split("-")).not.toContain("aa");
    expect(draft.word_count).toBeGreaterThan(50);
  });

  it("automatically triggers an anti-copy revision pass when first AI output copies source text", async () => {
    const copiedFirstPass = {
      title: "Stratonikeia Antik Tiyatro Kazılarında Restorasyon",
      summary:
        "Muğla Stratonikeia Antik Kenti kazılarında Roma dönemine tarihlenen tiyatro kalıntıları konservasyona alındı.",
      content: `${SOURCE_TEXT}\n\n## Çalışmaların Ayrıntıları\n\n${SOURCE_TEXT}`,
      category: "arkeoloji",
      city_slug: "mugla",
    };

    const rewrittenSecondPass = {
      title: "Stratonikeia Antik Tiyatrosu'nda Koruma Hamlesi",
      summary:
        "Yatağan'daki antik yerleşimin tiyatro yapısında taş bloklar belgelenerek konservasyon sürecine dahil edildi.",
      content: `${ORIGINAL_REWRITTEN_BODY}\n\n## Bölgesel Kültür Turizmine Katkı\n\nYatağan çevresindeki kazı alanları, Anadolu kent yaşamının geç antik çağdaki mimari sürekliliğini belgeleyen temel noktalar arasında yer alıyor.`,
      category: "arkeoloji",
      city_slug: "mugla",
    };

    mockCallGeminiJson
      .mockResolvedValueOnce(copiedFirstPass)
      .mockResolvedValueOnce(rewrittenSecondPass);

    const draft = await generateNewsDraft({
      topic: "Stratonikeia Kazıları",
      fallbackText: SOURCE_TEXT,
      cityName: "Muğla",
      depth: "standard",
    });

    expect(mockCallGeminiJson).toHaveBeenCalledTimes(2);
    expect(draft.title).toBe("Stratonikeia Antik Tiyatrosu'nda Koruma Hamlesi");
    expect(draft.content).toContain("Sahne Binasında Konservasyon Aşaması");
  });

  it("rejects the draft when even after revision the AI output still copies source text", async () => {
    const stillCopied = {
      title: "Stratonikeia Antik Tiyatrosu Restorasyon Çalışması",
      summary:
        "Muğla'nın Yatağan ilçesinde yer alan Stratonikeia Antik Kenti'nde yürütülen arkeolojik kazı ve restorasyon çalışmaları sürüyor.",
      content: `${SOURCE_TEXT}\n\n## Kazı Süreci ve Bulgular\n\n${SOURCE_TEXT}\n\n${SOURCE_TEXT}`,
      category: "arkeoloji",
      city_slug: "mugla",
    };

    mockCallGeminiJson.mockResolvedValue(stillCopied);

    await expect(
      generateNewsDraft({
        topic: "Stratonikeia Kazıları",
        fallbackText: SOURCE_TEXT,
        cityName: "Muğla",
        depth: "standard",
      })
    ).rejects.toThrow("aşırı benzediği için reddedildi");
  });
});
