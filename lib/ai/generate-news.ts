import { callGeminiJson, isGeminiConfigured } from "@/lib/ai/gemini-client";
import { fetchUrlContent } from "@/lib/ai/fetch-url-content";
import { formatHeadingsWithHeuristics } from "@/lib/ai/format-headings";
import {
  filterImageCandidatesBySize,
  pickCoverImageUrl,
  type ExtractedBodyImage,
} from "@/lib/ai/extract-page-images";
import {
  buildMediaTriageCandidates,
  type MediaTriageCoverSource,
  type MediaTriageMeta,
} from "@/lib/media/media-triage";
import { normalizeCitySlug } from "@/lib/cities/lookup";
import { detectTurkishCityInText } from "@/lib/discovery/classify-content";
import { ensureStoredCoverImage } from "@/lib/storage/upload-image-from-url";
import {
  formatSeoTitle,
  SEO_LIMITS,
  stripHtmlAndBoilerplate,
} from "@/lib/seo/metadata";
import { formatSeoSummary } from "@/lib/utils";
import {
  cleanPublisherText,
  cleanNewsSlug,
  stripDatelineFromParagraph,
} from "@/lib/ai/clean-publisher";
import {
  CORPORATE_STYLE_GUIDE,
  assessNewsDraft,
  buildDateContext,
  countWords,
  detectVerbatimCopying,
  formatIssuesForRevision,
  polishMarkdown,
  resolveTargetLength,
} from "@/lib/ai/editorial";

import {
  NEWS_CATEGORIES,
  VALID_NEWS_CATEGORY_SET,
  isValidNewsCategory,
  type NewsCategory,
} from "@/lib/taxonomy/news-categories";
import { normalizeKeyPoints, normalizeTags } from "@/lib/taxonomy/tags";
import {
  MAX_CONTENT_REACTIONS,
  REACTION_KEYS,
  REACTION_POOL_PROMPT_LIST,
  inferDefaultReactionKeys,
  normalizeReactionKeys,
  type ReactionKey,
} from "@/lib/reading/reactions-config";

export type NewsDepth = "standard" | "deep" | "comprehensive";

export type GenerateNewsInput = {
  topic?: string;
  sourceUrl?: string;
  cityName?: string;
  fallbackText?: string;
  coverImageHint?: string | null;
  preferredCategory?: NewsCategory | null;
  depth?: NewsDepth;
};

export type GeneratedNewsDraft = {
  title: string;
  slug: string;
  summary: string;
  content: string;
  category: NewsCategory;
  tags: string[];
  key_points: string[];
  reaction_keys: ReactionKey[];
  cover_image?: string | null;
  inline_images?: string[];
  inline_image_count?: number;
  mediaTriage?: MediaTriageMeta;
  city_slug?: string | null;
  source_name?: string | null;
  word_count?: number;
};

const VALID_CATEGORIES = VALID_NEWS_CATEGORY_SET;

const NEWS_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    title: {
      type: "string",
      description:
        "40-65 karakter arası, ajans adı ve soru/ünlem içermeyen, SEO uyumlu kurumsal Türkçe haber başlığı",
    },
    summary: {
      type: "string",
      description:
        "130-190 karakter arası, 5N1K kuralına uygun, 1-2 tam cümleden oluşan, nokta ile biten kurumsal haber spotu",
    },
    content: {
      type: "string",
      description:
        "Giriş paragrafından sonra 2-4 konuya özgü ## alt başlık ve kurumsal paragraflarla yazılmış Markdown haber metni",
    },
    category: {
      type: "string",
      enum: NEWS_CATEGORIES.map((c) => c.value),
    },
    tags: {
      type: "array",
      items: { type: "string" },
      description:
        "3-5 adet somut, aranabilir Türkçe konu etiketi (kurum, müze, antik kent, festival, yönetmen/sanatçı, akım, eser; 'haber', 'gündem', 'türkiye' gibi jenerik etiketler hariç)",
    },
    key_points: {
      type: "array",
      items: { type: "string" },
      description:
        "3-4 adet, sabırsız okuyucunun 15 saniyede haberin tamamını kavramasını sağlayan, spotu birebir tekrar etmeyen, somut bilgi (tarih/yer/isim/rakam) içeren tek cümlelik özet maddesi",
    },
    reaction_keys: {
      type: "array",
      items: {
        type: "string",
        enum: [...REACTION_KEYS],
      },
      description:
        "Haberin konusuna ve duygusal tonuna en uygun tam 4 adet benzersiz okuyucu tepki anahtarı (vefat haberinde respect/nostalgic/moving; kitapta worth_reading; skandal/hasar/sahtecilikte concerning/important; sergide/tiyatroda/konserde worth_seeing; keşifte surprising/proud)",
    },
    city_slug: {
      type: ["string", "null"],
    },
    source_name: {
      type: ["string", "null"],
    },
  },
  required: [
    "title",
    "summary",
    "content",
    "category",
    "tags",
    "key_points",
    "reaction_keys",
  ],
};

function stripRawHtmlFromMarkdown(md: string): string {
  return md
    .replace(/<a\b[^>]*>([\s\S]*?)<\/a>/gi, "$1")
    .replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner: string) => {
      const cleaned = inner
        .replace(/<\/?[a-z][a-z0-9-]*(?:\s+[^>]*)?>/gi, "")
        .trim();
      return cleaned
        ? `\n\n${cleaned.split(/\n+/).map((l) => l.trim()).filter(Boolean).map((l) => `> ${l}`).join("\n")}\n\n`
        : "";
    })
    .replace(
      /<(?:strong|b)\b[^>]*>([^<\n]{2,140})<\/(?:strong|b)>/gi,
      (_, inner: string) => (inner.trim() ? `**${inner.trim()}**` : "")
    )
    .replace(
      /<(?:em|i)\b[^>]*>([^<\n]{2,140})<\/(?:em|i)>/gi,
      (_, inner: string) => (inner.trim() ? `*${inner.trim()}*` : "")
    )
    .replace(
      /<\/?(?:div|span|p|font|center|table|tr|td|th|tbody|thead|iframe|script|style|ins|b|i|u|strong|em|br|hr)\b[^>]*>/gi,
      ""
    )
    .replace(/&nbsp;/gi, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function inferNewsCategory(
  text: string
): GeneratedNewsDraft["category"] {
  const lower = text.toLocaleLowerCase("tr-TR");
  // Check exhibition/museum and festival BEFORE archaeology when explicit ("sergisi açıldı", "festivali")
  if (
    /\b(sergi|sergisi|bienal|küratör|retrospektif|çağdaş sanat)\b/.test(lower) &&
    !/\b(kazı|höyük|nekropol|tümülüs)\b/.test(lower)
  ) {
    return "muze_sergi";
  }
  if (
    /(arkeoloji|kazı|antik kent|höyük|lahit|mozaik|kemik flüt|idol|buluntu|tümülüs|nekropol|yazıt|sikke|ören yeri)/.test(
      lower
    )
  ) {
    return "arkeoloji";
  }
  if (
    /(restorasyon|onarı|ihya|rölöve|konservasyon|vakıflar|taş konak|medrese|külliye|han|hamam)/.test(
      lower
    )
  ) {
    return "restorasyon";
  }
  if (/(müze|galeri|koleksiyon)/.test(lower)) {
    return "muze_sergi";
  }
  if (
    /(sinema|film|yönetmen|senaryo|vizyon|altın portakal|altın koza|berlinale|cannes|kısa film|belgesel|gişe|sinematek|animasyon)/.test(
      lower
    )
  ) {
    return "sinema";
  }
  if (
    /(tiyatro|opera|bale|prömiyer|sahne sanatları|devlet tiyatroları|şehir tiyatroları|koreografi|dans topluluğu)/.test(
      lower
    )
  ) {
    return "tiyatro";
  }
  if (
    /(senfoni|filarmoni|orkestra|konser|resital|koro|caz|müzik dünyası|albüm)/.test(
      lower
    )
  ) {
    return "muzik";
  }
  if (
    /(edebiyat|kitap|yazar|roman|şiir|öykü|yayınevi|yayıncılık|imza günü|kitap fuarı|sait faik|orhan kemal|yunus nadi|cevdet kudret|sedat simavi|attilâ ilhan|nobel edebiyat|booker|baskı|çeviri ödülü)/.test(
      lower
    )
  ) {
    return "edebiyat";
  }
  if (/(festival|kültür yolu|şenlik|karnaval)/.test(lower)) {
    return "festival_haberleri";
  }
  return "kultur_sanat";
}

const DEPTH_WORD_RANGES: Record<NewsDepth, { min: number; max: number }> = {
  standard: { min: 380, max: 550 },
  deep: { min: 550, max: 750 },
  comprehensive: { min: 750, max: 1050 },
};

function buildSystemPrompt(
  depth: NewsDepth,
  targetRange: { min: number; max: number; thinSource: boolean },
  dateContext: string
): string {
  const targetCharNote =
    depth === "standard"
      ? "2.600 - 4.200 karakter"
      : depth === "deep"
      ? "4.000 - 5.500 karakter"
      : "5.500 - 7.500 karakter";

  const lengthInstruction = targetRange.thinSource
    ? `HEDEF UZUNLUK: ${targetRange.min} - ${targetRange.max} kelime (${targetCharNote}). Kaynak bülten kısa olduğu için; kaynaktaki tüm somut verileri (kişi, kurum, eser, şehir, tarih) eksiksiz koruyarak ve uydurma saat, bilet fiyatı veya sahte alıntı EKLEMEDEN, haberde adı geçen antik kentin, müzenin, tarihi yapının, festivalin veya kültür kurumunun doğrulanmış tarihsel/kültürel arka planını ve Türkiye kültür-sanat hayatındaki önemini işleyerek metni ${targetCharNote} bandında doyurucu biçimde kurgula.`
    : `HEDEF UZUNLUK: ${targetRange.min} - ${targetRange.max} kelime (${targetCharNote}, ${depth} derinlik). Ne yüzeysellikten sığ ne de okuru yoracak yapay soru-cevap dolgularıyla şişirilmiş; Google Discover ve Türk okuru için dengeli, bilgi yoğunluğu yüksek ve akıcı bir kültür-sanat haberi hazırla.`;

  return `Sen Türkiye'nin kültür, sanat, tarih ve arkeoloji yayını "Seni de Bekleriz"in (senidebekleriz.com) kıdemli baş editörü ve kültür gazetecisisin.
Görevin: Verilen kaynak içerikten hareketle, ajans kopyacılığından uzak, edebi ciddiyet, yüksek editoryal kalite ve kurumsal gazetecilik standartlarında özgün bir Türkçe haber hazırlamaktır.

${dateContext}

${lengthInstruction}

${CORPORATE_STYLE_GUIDE}

═══════════════════════════════════════════════════════════════════
HABER MİMARİSİ VE ALAN KURALLARI
═══════════════════════════════════════════════════════════════════

1. BAĞLAM ANALİZİ VE GÜRÜLTÜYÜ TEMİZLEME:
   - Kaynak metin web sitelerinden kazınmış olabilir; içindeki arayüz kalıntılarını, başka şehirlere ait yan haberleri, reklamları, sosyal medya/web sitesi yönlendirme cümlelerini ("detaylı bilgi için ... sitesine/Instagram hesabına...") ve metin sonundaki gazete/ajans imzalarını tamamen ayıkla.
   - SADECE haberin ana kültür, sanat, arkeoloji, restorasyon, müze, sinema, edebiyat/kitap veya festival konusunu işle.
   - Kaynak metindeki somut verileri (yer adları, tarihler, kişi isimleri, kazı başkanı, müze adı, eser ismi, kullanılan teknikler, katılım koşulları) EKSİKSİZ koru; kaynakta olmayan alıntı veya sayısal veri uydurma.
   - Kaynaktaki cümleleri kelimesi kelimesine kopyalama; tüm paragrafları bağımsız kültür yayını üslubuyla yeniden kurgula.

2. BAŞLIK (title):
   - 42 - 62 karakter arası (Google arama sonuçlarında kesilmeyecek net uzunlukta), doğrudan, bilgilendirici, kurumsal Türkçe başlık.
   - Kaynak sayfanın başlığını kelimesi kelimesine kopyalama; aynı olguyu daha net, özgün ve editoryal bir kurguyla yeniden başlıklandır.
   - Doğru Türkçe büyük/küçük harf kuralı uygula (kısaltmalar HER ZAMAN büyük harf: SSM, IAAF, AKM, CSO, İKSV, BM, TDK, UNESCO).
   - Başlık sonuna ASLA nokta (.), ünlem (!), soru işareti (?) veya ajans/gazete adı ("AA", "İHA", "DHA", "ANKA", "TRT", "Küçük Saat", "NTV Haber", "Hürriyet") koyma.
   - Haberin somut kültürel değerini etken çatıyla verir (Örn: "Stratonikeia'da 1800 Yıllık Roma Mozaiği Gün Yüzüne Çıktı").

3. 5N1K HABER SPOTU (summary):
   - 130 - 190 karakter arası, 5N1K kuralına uygun (Ne, Nerede, Kim, Ne Zaman, Nasıl/Niçin), 1-2 akıcı ve tam Türkçe cümleden oluşan, sonu mutlaka nokta ile biten haber spotu (HTML etiketi içermez).
   - Ajans dateline'ı ("ANTALYA, (DHA) -") veya kaynak adı içermez.

4. HABER METNİ VE ALT BAŞLIKLAR (content):
   - GİRİŞ PARAGRAFI: Habere bağlamı kuran güçlü bir giriş paragrafıyla başla. Giriş paragrafının üstüne başlık KOYMA ve "summary" alanını kelimesi kelimesine tekrarlama.
   - TEMATİK ALT BAŞLIKLAR: Girişten sonra haberin farklı boyutlarını, sanatsal/tarihsel derinliğini ve yetkili açıklamalarını ele alan 2 veya 3 adet "## [Konuya Özgü Alt Başlık]" kullan.
   - PARAGRAF RİTMİ VE İNSAN KALEMİ: Her alt başlığın altında 2-3 ferah paragraf (her biri 2-4 cümle, ~220-450 karakter) yer alsın; 550 karakteri aşan duvar paragraf yazma. Yaş, yıl, tarih ve sayıları HER ZAMAN rakamla yaz (96 yaşında, 1955 yılında, 70 yıl).
   - EDİTORYAL TİPOGRAFİ:
     * 3 ila 6 kilit dönüm noktasında ölçülü **kalın** vurgu kullan (kritik tarih, kurum, ödül, rakam — tüm cümleyi kalın yapma).
     * Eser, film, kitap, oyun, sergi, albüm adları ile sanatsal/yabancı kavramları (*retrospektif*, *prömiyer*, *enstalasyon*) *italik* yaz.
     * Kaynakta gerçek bir doğrudan demeç varsa Türkçe tipografik tırnak (“...”) kullan; en güçlü tam cümlelik tek bir demeci > “...” — Ad Soyad, Unvan blok alıntısı olarak öne çıkar (kaynakta yoksa ASLA uydurma).
   - KESİN YASAKLAR:
     * Metnin sonuna "Kaynak:", "**Kaynak:**", "## Kaynak ve Detaylar", gazete/ajans adı, site linki veya "@instagram" yönlendirmesi EKLEME (kaynak kutusu arayüzde ayrı gösterilir).
     * Yapay SSS ("## Merak Edilenler", "## ... Hakkında Merak Edilenler") veya kalıp şablon başlıklar ("## Detaylar", "## Gelişmeler", "## Sonuç", "## Program Akışı ve Sanatsal Etkinlikler", "## Kültürel Bağlam ve Öne Çıkan Başlıklar") KESİNLİKLE KULLANMA.

5. KONU ETİKETLERİ (tags) VE HIZLI ÖZET MADDELERİ (key_points) — BBC Türkçe / T24 Standardı:
   - tags: 3 ila 5 adet somut ve aranabilir Türkçe konu etiketi üret (müze, antik kent, festival, kültür kurumu, sanatçı/yönetmen, edebiyat akımı, önemli eser adı). KRİTİK: Her etiket MUTLAKA haber metninin içinde birebir geçen bir ifade olmalıdır (site içi otomatik linkleme bu ifadeler üzerinden çalışır). Tekrarlı ya da jenerik kelimeleri ("haber", "gündem", "türkiye", "kültür", "sanat", "son dakika") KESİNLİKLE kullanma.
   - key_points: Sabırsız okuyucu için 3 ila 4 adet, tek cümlelik, birbirini ve spotu tekrar etmeyen, somut veri içeren (ne oldu, nerede, ne zaman, öne çıkan rakam/isim/sonuç) özet maddesi yaz. Her madde nokta ile bitmeli.

6. OKUYUCU TEPKİLERİ (reaction_keys) — İçerik Tonuna Uygun 4 Seçim:
   - Aşağıdaki 14 tepki havuzundan bu haberin konusuna ve duygusal tonuna EN UYGUN tam 4 benzersiz anahtar seç:
${REACTION_POOL_PROMPT_LIST}
   - Ton kuralları: Kitap/edebiyat haberinde "worth_seeing" (Gidilesi/İzlenesi) yerine "worth_reading" (Okunası) seç. Vefat/anma haberinde asla "exciting" veya "worth_seeing" seçme; "respect", "nostalgic", "moving", "inspiring" kullan. Sahtecilik, tahribat, kapanma veya tartışma haberlerinde "concerning", "surprising", "important", "informative" kullan.`;
}

function sanitizeGeneratedNewsFields(
  raw: Partial<GeneratedNewsDraft>,
  fallbackTopic: string,
  rawPageText: string,
  inputCityName?: string,
  detectedSiteName?: string
) {
  let cleanTitle = cleanPublisherText(
    stripHtmlAndBoilerplate(raw.title || fallbackTopic)
  )
    .replace(/[.!?:;–—-]+$/g, "")
    .trim();
  if (cleanTitle.length > SEO_LIMITS.newsTitle.hardMax) {
    cleanTitle =
      (
        formatSeoTitle(cleanTitle, SEO_LIMITS.newsTitle.hardMax) || cleanTitle
      )
        .replace(/[.!?:;–—-]+$/g, "")
        .trim();
  }

  const resolvedSourceName = raw.source_name?.trim() || detectedSiteName || null;

  // Clean each paragraph of datelines, publisher suffixes, and raw HTML
  const cleanedLines = stripRawHtmlFromMarkdown(raw.content || "")
    .split(/\n{2,}/)
    .map((block) => {
      const trimmed = block.trim();
      if (/^#{1,4}\s+/.test(trimmed)) {
        const hText = cleanPublisherText(trimmed.replace(/^#{1,4}\s+/, ""));
        return hText ? `## ${hText}` : "";
      }
      return stripDatelineFromParagraph(trimmed);
    })
    .filter(Boolean);

  let cleanContent = polishMarkdown(
    cleanedLines.join("\n\n"),
    cleanTitle,
    resolvedSourceName || undefined
  );
  if (!/^#{2,3}\s+/m.test(cleanContent)) {
    cleanContent = formatHeadingsWithHeuristics(cleanContent, cleanTitle);
    cleanContent = polishMarkdown(
      cleanContent,
      cleanTitle,
      resolvedSourceName || undefined
    );
  }

  let cleanSummary = formatSeoSummary(
    stripDatelineFromParagraph(
      cleanPublisherText(stripHtmlAndBoilerplate(raw.summary || cleanTitle))
    ),
    195
  );
  if (cleanSummary && !/[.!?]$/.test(cleanSummary)) {
    cleanSummary = cleanSummary.replace(/[…,;:\-–—]+$/, "").trim() + ".";
  }

  // If the first paragraph of content is identical to summary, drop the duplicate first paragraph
  // when there are enough remaining paragraphs
  const contentBlocks = cleanContent.split(/\n{2,}/).filter(Boolean);
  if (contentBlocks.length >= 3) {
    const firstNorm = contentBlocks[0]
      .toLocaleLowerCase("tr-TR")
      .replace(/[^a-z0-9çğıöşü]/g, "");
    const sumNorm = cleanSummary
      .toLocaleLowerCase("tr-TR")
      .replace(/[^a-z0-9çğıöşü]/g, "");
    if (firstNorm && sumNorm && firstNorm === sumNorm) {
      cleanContent = polishMarkdown(
        contentBlocks.slice(1).join("\n\n"),
        cleanTitle,
        resolvedSourceName || undefined
      );
    }
  }

  const category = isValidNewsCategory(raw.category as string)
    ? (raw.category as GeneratedNewsDraft["category"])
    : inferNewsCategory(`${cleanTitle} ${rawPageText}`);

  const resolvedCitySlug =
    normalizeCitySlug(raw.city_slug) ||
    normalizeCitySlug(inputCityName) ||
    normalizeCitySlug(detectTurkishCityInText(`${cleanTitle} ${cleanSummary} ${rawPageText}`));

  const normalizedTags = normalizeTags(raw.tags);
  const normalizedKeyPoints = normalizeKeyPoints(raw.key_points);
  const normalizedReactions = normalizeReactionKeys(
    raw.reaction_keys,
    MAX_CONTENT_REACTIONS
  );
  const resolvedReactionKeys =
    normalizedReactions.length >= 2
      ? normalizedReactions
      : inferDefaultReactionKeys({
          contentType: "news",
          category,
          title: cleanTitle,
          summary: cleanSummary,
        });

  return {
    cleanTitle,
    cleanSummary,
    cleanContent,
    category,
    tags: normalizedTags.tags,
    key_points: normalizedKeyPoints,
    reaction_keys: resolvedReactionKeys,
    resolvedCitySlug,
    sourceName: resolvedSourceName,
  };
}

export async function generateNewsDraft(
  input: GenerateNewsInput
): Promise<GeneratedNewsDraft> {
  let topic = cleanPublisherText((input.topic || "").trim());
  let sourceBlock = "";
  let fetchedImages: string[] = [];
  let fetchedBodyImages: ExtractedBodyImage[] = [];
  let fetchedOgImages: string[] = [];
  let fetchedJsonLdImages: string[] = [];
  let rawPageText = "";
  let detectedSiteName: string | undefined;
  let publishedAt: string | undefined;

  if (input.sourceUrl?.trim()) {
    try {
      const fetched = await fetchUrlContent(input.sourceUrl.trim(), {
        maxTextLength: 16000,
        fallbackText: input.fallbackText,
        minTextLength: 40,
      });

      detectedSiteName = fetched.siteName;
      publishedAt = fetched.publishedAt;

      if (!topic && fetched.pageTitle) {
        topic = cleanPublisherText(fetched.pageTitle);
      }

      rawPageText = fetched.pageText || "";
      fetchedOgImages = fetched.ogImageUrls || [];
      fetchedJsonLdImages = fetched.jsonLdImageUrls || [];
      fetchedImages = await filterImageCandidatesBySize(fetched.imageUrls);
      fetchedBodyImages = fetched.bodyImages || [];

      sourceBlock = [
        `Kaynak URL: ${fetched.url}`,
        fetched.siteName ? `Kaynak Kurum / Yayın: ${fetched.siteName}` : null,
        fetched.pageTitle
          ? `Orijinal Sayfa Başlığı: ${cleanPublisherText(fetched.pageTitle)}`
          : null,
        `Sayfa İçeriği:\n${fetched.pageText}`,
      ]
        .filter(Boolean)
        .join("\n\n");
    } catch {
      rawPageText = stripDatelineFromParagraph((input.fallbackText || "").trim());
      if (rawPageText) {
        sourceBlock = `Kaynak URL: ${input.sourceUrl}\n\nKaynak Metin / Özet:\n${rawPageText}`;
      }
    }
  } else if (input.fallbackText) {
    rawPageText = stripDatelineFromParagraph(input.fallbackText.trim());
    sourceBlock = `Kaynak Metin:\n${rawPageText}`;
  }

  if (!topic) {
    topic = "Kültür ve Sanat Haberi";
  }

  const requestedDepth: NewsDepth = input.depth || "standard";
  const sourceWordCount = countWords(rawPageText || topic);
  const targetRange = resolveTargetLength(
    DEPTH_WORD_RANGES[requestedDepth],
    sourceWordCount
  );
  const dateContext = buildDateContext({ sourcePublishedAt: publishedAt });
  const systemPrompt = buildSystemPrompt(requestedDepth, targetRange, dateContext);

  const userPrompt = [
    topic !== "Kültür ve Sanat Haberi" ? `Haber Konusu / Odak: ${topic}` : null,
    input.cityName ? `İlgili Şehir: ${input.cityName}` : null,
    input.preferredCategory && isValidNewsCategory(input.preferredCategory)
      ? `Tercih Edilen Kategori: ${input.preferredCategory}`
      : null,
    sourceBlock ||
      "Türkiye kültür ve sanat gündemine uygun, somut bilgilere dayalı kurumsal bir haber metni oluştur.",
    `EDİTÖRYAL YÖNERGE:
- Kaynak içeriğin ana kültür-sanat konusunu kavra; sayfa arayüzünden sızmış reklam, siyaset, magazin veya başka şehirlere ait yan haberleri tamamen ele.
- Ajans dateline'larını ("İSTANBUL (AA) -", "ANTALYA, (DHA) -") ve ajans atıflarını metne KESİNLİKLE sokma; doğrudan bağımsız kültür medyası diliyle kurumsal bir haber metni ve 5N1K özeti üret.
- Kaynaktaki cümleleri birebir kopyalama; tüm cümleleri özgün ve kurumsal Türkçe ile yeniden yaz.
- Metni giriş paragrafından sonra 2 ila 4 adet konuya özgü '## [Tematik Alt Başlık]' ile bölümlendirerek yaz; şablon başlıklar kullanma.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  let candidateCoverImage: string | null =
    pickCoverImageUrl(fetchedImages) || input.coverImageHint || null;

  try {
    let parsed = await callGeminiJson<GeneratedNewsDraft>({
      systemPrompt,
      userPrompt,
      temperature: 0.35,
      maxOutputTokens: 8192,
      thinking: "low",
      responseSchema: NEWS_RESPONSE_SCHEMA,
    });

    let sanitized = sanitizeGeneratedNewsFields(
      parsed,
      topic,
      rawPageText,
      input.cityName,
      detectedSiteName
    );

    const report = assessNewsDraft(
      {
        title: sanitized.cleanTitle,
        summary: sanitized.cleanSummary,
        content: sanitized.cleanContent,
      },
      {
        sourceText: rawPageText,
        minWords: targetRange.min,
      }
    );

    const copyCheck = detectVerbatimCopying(sanitized.cleanContent, rawPageText);
    const hasTitleIssues = report.issues.some(
      (i) =>
        i.code === "title_length" ||
        i.code === "title_agency" ||
        i.code === "title_clickbait"
    );

    // Self-healing revision pass on editorial defects, verbatim copying, title issues, or short length
    const needsRevision =
      !report.passed ||
      copyCheck.isBorderline ||
      report.wordCount < 280 ||
      sanitized.cleanContent.length < 2200 ||
      hasTitleIssues;

    if (needsRevision && isGeminiConfigured()) {
      try {
        const antiCopyNotice = copyCheck.isBorderline
          ? "KRİTİK UYARI: Önceki taslak kaynak metinden cümleler kopyaladığı için reddedildi. Her paragrafı ve başlığı tamamen yeni cümle kurgusuyla, farklı söz dizimiyle sıfırdan yaz; tırnak dışı hiçbir cümleyi kaynaktaki sırayla aktarma."
          : null;

        const revisionPrompt = [
          userPrompt,
          antiCopyNotice,
          `ÖNCEKİ TASLAKTA TESPİT EDİLEN EDİTÖRYAL SORUNLAR:\n${
            report.issues.length > 0
              ? formatIssuesForRevision(report)
              : `- Metin şu an ${sanitized.cleanContent.length} karakter (${report.wordCount} kelime); hedef 2.600 - 4.200 karakter (${targetRange.min} - ${targetRange.max} kelime) bandına dengeli biçimde ulaştırılmalıdır.`
          }`,
          `Önceki Başlık: ${sanitized.cleanTitle}\nÖnceki Spot: ${sanitized.cleanSummary}\nÖnceki Metin:\n${sanitized.cleanContent}`,
          `GÖREV: Yukarıdaki sorunları gidererek başlığı 42-62 karakter (sonda nokta olmadan) kurgula; haberi 2.600 - 4.200 karakter bandında, giriş paragrafıyla başlayan, 2-3 konuya özgü "## Alt Başlık" içeren, 2-4 cümlelik ferah paragraflarla, rakamla yaş/yıl yazımıyla, ölçülü **kalın** vurgu ve eser adlarında *italik* ile (kaynakta gerçek demeç varsa > “...” alıntı bloğuyla), sonunda kaynak/yayıncı adı bulunmayan, tamamen özgün bir kültür haberi olarak sun.`,
        ]
          .filter(Boolean)
          .join("\n\n");

        const revised = await callGeminiJson<GeneratedNewsDraft>({
          systemPrompt,
          userPrompt: revisionPrompt,
          temperature: copyCheck.isBorderline ? 0.55 : 0.35,
          maxOutputTokens: 8192,
          thinking: "low",
          timeoutMs: 25_000,
          responseSchema: NEWS_RESPONSE_SCHEMA,
        });

        const revisedSanitized = sanitizeGeneratedNewsFields(
          revised,
          topic,
          rawPageText,
          input.cityName,
          detectedSiteName
        );
        const revisedReport = assessNewsDraft(
          {
            title: revisedSanitized.cleanTitle,
            summary: revisedSanitized.cleanSummary,
            content: revisedSanitized.cleanContent,
          },
          { sourceText: rawPageText, minWords: targetRange.min }
        );
        const revCopy = detectVerbatimCopying(
          revisedSanitized.cleanContent,
          rawPageText
        );

        const shouldAdopt = copyCheck.isBorderline
          ? revCopy.copyRatio < copyCheck.copyRatio ||
            revCopy.longestRun < copyCheck.longestRun ||
            (!revCopy.isCopied && copyCheck.isCopied)
          : revisedReport.score > report.score ||
            countWords(revisedSanitized.cleanContent) >=
              countWords(sanitized.cleanContent);

        if (shouldAdopt) {
          sanitized = revisedSanitized;
        }
      } catch (revErr) {
        console.warn(
          "[generateNewsDraft] revision pass skipped:",
          revErr instanceof Error ? revErr.message : revErr
        );
      }
    }

    const finalCopy = detectVerbatimCopying(sanitized.cleanContent, rawPageText);
    if (
      countWords(rawPageText) >= 40 &&
      (finalCopy.copyRatio > 0.32 || finalCopy.longestRun >= 18)
    ) {
      throw new Error(
        `AI çıktısı kaynak metne aşırı benzediği için reddedildi (%${Math.round(
          finalCopy.copyRatio * 100
        )} örtüşme, ${finalCopy.longestRun} kelime).`
      );
    }

    const newsSlug = cleanNewsSlug(sanitized.cleanTitle);

    const rawCoverCandidate = candidateCoverImage;
    // Per AGENTS.md §6: never fall back to blind Wikipedia/Wikimedia auto-covers.
    // Leave cover_image null when no verified source image exists so CulturalCoverPlaceholder renders.
    const storedCoverImage = rawCoverCandidate
      ? await ensureStoredCoverImage(rawCoverCandidate, "news", newsSlug)
      : null;

    let coverSource: MediaTriageCoverSource = "none";
    if (storedCoverImage && rawCoverCandidate) {
      if (fetchedOgImages.includes(rawCoverCandidate)) {
        coverSource = "og";
      } else if (fetchedJsonLdImages.includes(rawCoverCandidate)) {
        coverSource = "jsonld";
      } else if (input.coverImageHint && rawCoverCandidate === input.coverImageHint) {
        coverSource = "manual";
      } else {
        coverSource = "body";
      }
    }

    const candidates = buildMediaTriageCandidates({
      ogUrls: fetchedOgImages,
      jsonLdUrls: fetchedJsonLdImages,
      bodyImages: fetchedBodyImages,
      extraUrls: fetchedImages,
      coverUrl: rawCoverCandidate,
    });

    const mediaTriage: MediaTriageMeta = {
      reviewed_at: null,
      cover_source: coverSource,
      ...(candidates.length > 0 ? { candidates } : {}),
    };

    // Never auto-inject unverified inline images into news drafts; expose candidates in mediaTriage.
    const finalContent = sanitized.cleanContent;
    const wordCount = countWords(finalContent);

    return {
      title: sanitized.cleanTitle,
      slug: newsSlug,
      summary: sanitized.cleanSummary,
      content: finalContent,
      category: sanitized.category,
      tags: sanitized.tags,
      key_points: sanitized.key_points,
      reaction_keys: sanitized.reaction_keys,
      cover_image: storedCoverImage,
      inline_images: [],
      inline_image_count: 0,
      mediaTriage,
      city_slug: sanitized.resolvedCitySlug,
      source_name: sanitized.sourceName,
      word_count: wordCount,
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error("[generateNewsDraft] AI üretimi başarısız:", reason);
    throw new Error(
      `AI haber üretimi başarısız oldu (ham kaynak metin kopyalanmadı): ${reason}`
    );
  }
}
