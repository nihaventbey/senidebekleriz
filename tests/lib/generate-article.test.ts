import { describe, it, expect, vi, beforeEach } from "vitest";
import { generateArticleDraft } from "@/lib/ai/generate-article";
import { callGeminiJson, isGeminiConfigured } from "@/lib/ai/gemini-client";

vi.mock("@/lib/ai/gemini-client", () => ({
  callGeminiJson: vi.fn(),
  isGeminiConfigured: vi.fn(() => true),
}));

vi.mock("@/lib/storage/upload-image-from-url", () => ({
  uploadArticleImagesFromUrls: vi.fn(async () => ({
    coverImage: null,
    uploadedImages: [],
  })),
}));

vi.mock("@/lib/ai/extract-page-images", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/ai/extract-page-images")>();
  return {
    ...actual,
    filterImageCandidatesBySize: vi.fn(async (urls: string[]) => urls),
  };
});

const mockCallGeminiJson = vi.mocked(callGeminiJson);
const mockIsGeminiConfigured = vi.mocked(isGeminiConfigured);

const SOURCE_TEXT =
  "Gaziantep Kültür Yolu ve Tarihi Çarşılar rotası kapsamında Zeugma Mozaik Müzesi, Bakırcılar Çarşısı, Elmacı Pazarı ve Gaziantep Kalesi çevresindeki taş hanlar her yıl yüz binlerce yerli ve yabancı kültür gezginini ağırlamaya devam ediyor. Bölgedeki geleneksel zanaat atölyeleri ve gastronomi durakları ziyaretçilere gün boyu süren kapsamlı bir şehir deneyimi sunuyor.";

function buildLongGuideMarkdown(repeat = 8): string {
  const sections = [
    "Anadolu'nun köklü zanaat ve ticaret merkezlerinden biri olan Gaziantep, taş işçiliğiyle öne çıkan hanları ve dünya çapında üne kavuşan müze koleksiyonlarıyla kültür gezginlerine çok katmanlı bir keşif rotası sunar.",
    "## Zeugma Mozaik Müzesi ve Antik Miras",
    "Fırat Havzası'ndaki kurtarma kazılarından çıkarılan Roma dönemi mozaikleri, modern müzecilik anlayışıyla tasarlanan salonlarda kronolojik bir anlatımla sergilenmektedir. Çingene Kızı mozaiği ve nehir tanrısı tasvirleri ziyaretçilere bölgenin antik dönemdeki estetik seviyesini doğrudan gözlemleme imkânı tanır.",
    "## Gaziantep Kalesi ve Tarihi Hanlar Bölgesi",
    "Şehrin merkezindeki yüksek tepeye kurulu kale çevresinde yoğunlaşan tarihi dokuda Bakırcılar Çarşısı, Zincirli Bedesten ve Gümrük Han öne çıkar. Kesme taş avluların altında sürdürülen bakır dövme, sedef kakma ve yemenicilik gibi yaşayan zanaatlar ziyaretçilerin günlük kent belleğiyle doğrudan bağ kurmasını sağlar.",
    "## Kültür Rotası İçin Ziyaret ve Planlama İpuçları",
    "Bahar ve sonbahar ayları yürüyüş rotaları için en elverişli iklim koşullarını sunarken sabah saatlerinde müzeyi gezip öğleden sonra tarihi çarşı sokaklarına geçmek dengeli bir program oluşturur. MüzeKart ile devlet müzelerine giriş yapılabilmesi çok duraklı gezi planlarını kolaylaştırır.",
    "## Yerel Mutfak Durakları ve Konaklama Önerileri",
    "Tarihi dokuya yakın restore edilmiş taş konaklarda konaklamak akşam yürüyüşlerini ve erken saat keşiflerini oldukça pratik kılar. Geleneksel kahvehaneler ve coğrafi işaretli mutfak durakları kültürel gezinin ayrılmaz bir parçasıdır.",
  ];

  // Expand to comfortably exceed deep/standard guide thresholds with distinct sentences
  const fillerParagraphs = Array.from({ length: repeat }, (_, i) =>
    `Rota planlamasında ${i + 1}. aşama olarak çevre mahallelerdeki sivil mimari örneklerini, cami avlularını ve yerel müze koleksiyonlarını bir arada değerlendirmek yürüyüş deneyimini belirgin biçimde zenginleştirir.`
  );

  return [...sections, "## Mahalle Kültürü ve Uzatma Durakları", ...fillerParagraphs].join("\n\n");
}

describe("generateArticleDraft editorial depth, anti-copy & revision behavior", () => {
  beforeEach(() => {
    mockCallGeminiJson.mockReset();
    mockIsGeminiConfigured.mockReturnValue(true);
  });

  it("throws an explicit error instead of falling back to verbatim text when AI fails", async () => {
    mockIsGeminiConfigured.mockReturnValue(false);
    mockCallGeminiJson.mockRejectedValue(new Error("Gemini 401 unauthorized"));

    await expect(
      generateArticleDraft({
        topic: "Gaziantep Tarihi Çarşılar ve Müze Rehberi",
        fallbackText: SOURCE_TEXT,
        cityName: "Gaziantep",
        type: "guide",
        depth: "deep",
      })
    ).rejects.toThrow("ham kaynak metin kopyalanmadı");
  });

  it("generates a clean deep guide draft with SEO lengths, detected city_slug, and word count", async () => {
    mockCallGeminiJson.mockResolvedValue({
      title: "Gaziantep Gezi Rehberi: Zeugma, Kale ve Tarihi Hanlar.",
      meta_title: "Gaziantep Gezi Rehberi | Zeugma ve Tarihi Hanlar",
      excerpt:
        "Gaziantep'in Zeugma Mozaik Müzesi'nden Bakırcılar Çarşısı'na uzanan kapsamlı kültür ve tarih rotasını keşfedin.",
      meta_description:
        "Gaziantep gezi rehberi: Zeugma Mozaik Müzesi, Gaziantep Kalesi, tarihi hanlar ve müze ziyaret ipuçları.",
      content: buildLongGuideMarkdown(16),
      city_slug: null,
    });

    const draft = await generateArticleDraft({
      topic: "Gaziantep Kültür ve Müze Rehberi",
      cityName: "Gaziantep",
      type: "guide",
      depth: "deep",
    });

    expect(draft.title.endsWith(".")).toBe(false);
    expect(draft.title.length).toBeLessThanOrEqual(70);
    expect(draft.excerpt.length).toBeGreaterThanOrEqual(80);
    expect(draft.excerpt.length).toBeLessThanOrEqual(170);
    expect(draft.city_slug).toBe("gaziantep");
    expect(draft.word_count).toBeGreaterThan(200);
    expect(draft.content).toContain("## Zeugma Mozaik Müzesi");
  });

  it("triggers automatic revision pass when initial draft copies source text or is too short", async () => {
    const copiedShortFirstPass = {
      title: "Gaziantep Kültür Rotası",
      excerpt: "Kısa özet.",
      content: `${SOURCE_TEXT}\n\n## Tarihi Çarşılar\n\n${SOURCE_TEXT}`,
      city_slug: "gaziantep",
    };

    const revisedDeepPass = {
      title: "Çanakkale Troya ve Gelibolu Tarihi Miras Rotası",
      meta_title: "Çanakkale Troya ve Miras Rotası",
      excerpt:
        "Troya Antik Kenti, Troya Müzesi ve Gelibolu Yarımadası'nı kapsayan derinlemesine tarih ve kültür rehberi.",
      meta_description:
        "Çanakkale'nin UNESCO mirası Troya, antik ören yerleri ve tarihi yarımada rotası hakkında kapsamlı gezi rehberi.",
      content: buildLongGuideMarkdown(10).replace(/Gaziantep/g, "Çanakkale"),
      city_slug: "canakkale",
    };

    mockCallGeminiJson
      .mockResolvedValueOnce(copiedShortFirstPass)
      .mockResolvedValueOnce(revisedDeepPass);

    const draft = await generateArticleDraft({
      topic: "Çanakkale Troya Rehberi",
      fallbackText: SOURCE_TEXT,
      type: "heritage",
      depth: "standard",
    });

    expect(mockCallGeminiJson).toHaveBeenCalledTimes(2);
    expect(draft.title).toBe("Çanakkale Troya ve Gelibolu Tarihi Miras Rotası");
    expect(draft.city_slug).toBe("canakkale");
  });

  it("rejects the article draft when even the revised pass copies source text verbatim", async () => {
    const copiedDraft = {
      title: "Gaziantep Tarihi Çarşılar ve Zeugma Mozaik Rotası",
      excerpt:
        "Gaziantep'in kültür noktaları, müzeleri ve tarihi çarşı duraklarını bir araya getiren gezi notları.",
      content: `${SOURCE_TEXT}\n\n## Müze ve Çarşılar\n\n${SOURCE_TEXT}\n\n## Zanaat Durakları\n\n${SOURCE_TEXT}\n\n## Ziyaret Planı\n\n${SOURCE_TEXT}`,
      city_slug: "gaziantep",
    };

    mockCallGeminiJson.mockResolvedValue(copiedDraft);

    await expect(
      generateArticleDraft({
        topic: "Gaziantep Gezi Rehberi",
        fallbackText: SOURCE_TEXT,
        type: "list",
        depth: "standard",
      })
    ).rejects.toThrow("aşırı benzediği için reddedildi");
  });
});
