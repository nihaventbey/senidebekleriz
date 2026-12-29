import { callGeminiJson, isGeminiConfigured } from "@/lib/ai/gemini-client";
import { cleanPublisherText, stripDatelineFromParagraph } from "@/lib/ai/clean-publisher";
import {
  CORPORATE_STYLE_GUIDE,
  assessArticleDraft,
  buildDateContext,
  countWords,
  detectVerbatimCopying,
  formatIssuesForRevision,
  polishMarkdown,
} from "@/lib/ai/editorial";
import { fetchUrlContent } from "@/lib/ai/fetch-url-content";
import {
  filterImageCandidatesBySize,
  type ExtractedBodyImage,
} from "@/lib/ai/extract-page-images";
import {
  buildMediaTriageCandidates,
  type MediaTriageCoverSource,
  type MediaTriageMeta,
} from "@/lib/media/media-triage";
import { normalizeCitySlug } from "@/lib/cities/lookup";
import { detectTurkishCityInText } from "@/lib/discovery/classify-content";
import { slugify } from "@/lib/slugify";
import { uploadArticleImagesFromUrls } from "@/lib/storage/upload-image-from-url";
import {
  formatSeoDescription,
  formatSeoTitle,
  SEO_LIMITS,
  stripHtmlAndBoilerplate,
} from "@/lib/seo/metadata";
import { formatSeoSummary } from "@/lib/utils";
import {
  MAX_CONTENT_REACTIONS,
  REACTION_KEYS,
  REACTION_POOL_PROMPT_LIST,
  inferDefaultReactionKeys,
  normalizeReactionKeys,
  type ReactionKey,
} from "@/lib/reading/reactions-config";

export type ArticleDepth = "standard" | "deep" | "comprehensive";
export type ArticleType = "guide" | "heritage" | "list" | "tips";

type GenerateArticleInput = {
  topic: string;
  cityName?: string;
  type?: ArticleType;
  sourceUrl?: string;
  fallbackText?: string;
  depth?: ArticleDepth;
};

export type GeneratedArticle = {
  title: string;
  meta_title: string;
  excerpt: string;
  content: string;
  meta_description: string;
  reaction_keys: ReactionKey[];
  city_slug?: string | null;
  cover_image?: string | null;
  uploaded_images?: string[];
  mediaTriage?: MediaTriageMeta;
  word_count?: number;
};

type DepthTarget = {
  minWords: number;
  maxWords: number;
  minChars: number;
  maxChars: number;
  minHeadings: number;
};

const ARTICLE_DEPTH_TARGETS: Record<ArticleDepth, DepthTarget> = {
  standard: {
    minWords: 550,
    maxWords: 800,
    minChars: 3500,
    maxChars: 5000,
    minHeadings: 3,
  },
  deep: {
    minWords: 850,
    maxWords: 1300,
    minChars: 5500,
    maxChars: 8500,
    minHeadings: 4,
  },
  comprehensive: {
    minWords: 1300,
    maxWords: 1850,
    minChars: 8500,
    maxChars: 12000,
    minHeadings: 5,
  },
};

const ARTICLE_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    title: {
      type: "string",
      description:
        "35-65 karakter arası, merak uyandıran kurumsal Türkçe kültür/gezi rehberi başlığı (sonda nokta/ünlem yok)",
    },
    meta_title: {
      type: "string",
      description:
        "35-55 karakter arası SEO başlığı; sonuna marka adı ('| Seni de Bekleriz') EKLEME",
    },
    excerpt: {
      type: "string",
      description:
        "115-160 karakter arası, tam cümle ve noktayla biten dikkat çekici özet (HTML yok)",
    },
    meta_description: {
      type: "string",
      description:
        "125-155 karakter arası, arama sonuçları için tam cümle SEO açıklaması",
    },
    city_slug: {
      type: ["string", "null"],
    },
    reaction_keys: {
      type: "array",
      items: {
        type: "string",
        enum: [...REACTION_KEYS],
      },
      description:
        "Rehberin konusuna ve tonuna en uygun tam 4 adet benzersiz okuyucu tepki anahtarı",
    },
    content: { type: "string" },
  },
  required: [
    "title",
    "meta_title",
    "excerpt",
    "meta_description",
    "reaction_keys",
    "content",
  ],
};

function buildTypeBlueprint(type: ArticleType): string {
  if (type === "heritage") {
    return `REHBER FORMATI — ANTİK KENT & MÜZE DOSYASI:
- Giriş (2 dolu paragraf): Mekânı Türkiye ve Anadolu kültür tarihindeki eşsiz konumuyla, okuru atmosferin içine çeken somut detaylarla tanıt.
- Kuruluş ve Uygarlık Katmanları: Kentin veya yapının hangi uygarlıklara ev sahipliği yaptığını, hangi yüzyıllarda dönüştüğünü akıcı anlatımla kur.
- Mimari Doku, Öne Çıkan Yapılar ve Eserler: Tiyatro, agora, tapınak, mozaik, koleksiyon salonları veya taş işçiliği gibi somut yapıları ayrı alt başlıklar altında canlandır.
- Kazı/Koruma Hikâyesi ve Ziyaret Planı: Restorasyon veya kazı geçmişini, yılın hangi dönemlerinde rahat gezilebileceğini, Müzekart uyumluluğunu ve yakın çevredeki tamamlayıcı durakları pratik biçimde aktar.`;
  }

  if (type === "list" || type === "tips") {
    return `REHBER FORMATI — ROTA & GEZİLECEK DURAKLAR REHBERİ:
- Giriş (2 dolu paragraf): Rotanın kapsamını, kimler için ideal olduğunu ve bölgenin kültürel dokusunu anlatan güçlü bir açılış kur.
- Durak Durak Keşif Güzergâhı: Her ana durağı veya mahalleyi kendine özgü ve merak uyandıran bir "## ..." alt başlığı altında işle; her durakta mimari özellik, tarihsel arka plan ve görülecek detayı ver.
- Ritim ve Ziyaret Planlaması: Duraklar arası yürüyüş/ulaşım mantığını, günün saatlerine göre sıralamayı, Müzekart ve çevre kültür duraklarını somut ve uygulanabilir biçimde toparla.`;
  }

  return `REHBER FORMATI — ŞEHİR & KÜLTÜR REHBERİ:
- Giriş (2 dolu paragraf): Okuru doğrudan şehrin veya bölgenin kültürel ruhuna ve tarihsel kimliğine sokan, kuru ansiklopedi dilinden uzak güçlü bir editoryal açılış yap.
- Tarihsel Katmanlar ve Kültürel Kimlik: Bölgeyi şekillendiren dönemleri, zanaatları ve kültür mirasını canlı biçimde anlat.
- Mimari Doku, Müzeler ve Öne Çıkan Duraklar: Her ana durak kümesini veya mirası kendi özgün "## ..." alt başlığı altında, görsel ve tarihsel ayrıntılarla kur.
- Sokak Deneyimi, Müzekart ve Ziyaret İpuçları: Semt yürüyüş rotaları, yerel kültür durakları ve ziyaret planlama önerileriyle rehberi pratik ve doyurucu biçimde tamamla.`;
}

function buildArticleSystemPrompt(
  depth: ArticleDepth = "deep",
  type: ArticleType = "guide",
  thinSource = false
): string {
  const target = ARTICLE_DEPTH_TARGETS[depth];
  const thinNote = thinSource
    ? `\n- KISA KAYNAK ZENGİNLEŞTİRMESİ: Verilen kaynak metin kısa olduğu için; kaynaktaki tüm somut verileri koruyup uydurma gişe saati, bilet fiyatı veya sahte alıntı EKLEMEDEN, bahsedilen şehrin, antik kentin, müzenin veya yapının doğrulanmış tarihsel, mimari ve coğrafi arka planını işleyerek metni ${target.minChars.toLocaleString("tr-TR")} - ${target.maxChars.toLocaleString("tr-TR")} karakter (${target.minWords} - ${target.maxWords} kelime) bandında dolu ve akıcı biçimde kurgula.`
    : "";

  return `Sen Türkiye odaklı kıdemli bir kültür araştırmacısı, şehir tarihçisi ve dergi gezi editörüsün. "Seni de Bekleriz" (senidebekleriz.com) portalı için yüksek editoryal değerde, dolu, merak uyandıran ve güvenilir Türkçe kültür-gezi rehberleri yazıyorsun.

${buildDateContext()}

HEDEF UZUNLUK VE YAPI:
- Hedef Uzunluk: ${target.minWords} - ${target.maxWords} kelime (${target.minChars.toLocaleString("tr-TR")} - ${target.maxChars.toLocaleString("tr-TR")} karakter). Kısa geçiştirmeler veya yüzeysel özetler kabul edilmez.
- En az ${target.minHeadings} adet konuya, semte, döneme veya yapıya özgü özgün "## [Alt Başlık]" kullan. Her alt başlığın altında en az 2 doyurucu paragraf yer alsın.${thinNote}

${buildTypeBlueprint(type)}

${CORPORATE_STYLE_GUIDE}

EK REHBER KURALLARI:
- BAŞLIK VE SEO ALANLARI:
  * title: 35 - 65 karakter arası, merak uyandıran ama abartısız kurumsal rehber başlığı (Örn: "Stratonikeia Antik Kenti: Mermer Sokaklarda İki Bin Yıllık Yolculuk"). Sonda nokta, soru işareti veya ünlem bulunmaz.
  * meta_title: 35 - 55 karakter arası SEO başlığı; sonuna "| Seni de Bekleriz" EKLEME (şablon otomatik ekler).
  * excerpt: 115 - 160 karakter arası, okuru yazıyı okumaya davet eden, tam cümle ve noktayla biten kurumsal özet.
  * meta_description: 125 - 155 karakter arası, şehir ve ana durak ipuçlarını taşıyan Google arama açıklaması.
  * city_slug: Rehber belli bir Türkiye iline aitse küçük harfli Türkçe slug'ını (ör. "mugla", "istanbul", "mardin") yaz; Türkiye geneli ise null bırak.
  * reaction_keys: Aşağıdaki 14 tepki havuzundan bu rehberin tonuna en uygun tam 4 benzersiz anahtar seç:
${REACTION_POOL_PROMPT_LIST}
- ANLATIM KALİTESİ VE TİPOGRAFİ: Kuru listeleme veya tur broşürü klişeleri ("cennetten bir köşe", "büyüleyici güzellik", "kaçırmayın") yerine; taş işçiliği, dönem geçişleri, müze seçkileri ve şehir dokusu üzerinden okurun zihninde sahne kuran somut, nitelikli bir dergi anlatımı kur. Paragrafları 2-4 cümleyle ferah tut. Mimari/sanatsal terimleri ve eser adlarını *italik* yaz; öne çıkan 5-9 kritik durak, dönem veya pratik bilgiyi ölçülü biçimde **kalın** vurgula. Gerekli yerlerde (rota durakları, pratik öneriler) 3-5 maddelik kısa "- " listesi kullanabilirsin.
- Markdown formatında yaz (giriş paragrafından sonra ## konuya özgü alt başlıklar ve doyurucu paragraflar). Giriş paragrafının üstüne başlık koyma ve excerpt cümlesini girişte birebir tekrarlama.
- ŞABLON BAŞLIK YASAĞI: Asla "Tarihsel Köken ve Dönem Bilgileri", "Mimari ve Sanatsal Özellikler", "Detaylı Şehir Kültürü ve Gezi Tavsiyeleri", "Editör Notu", "Kaynakça", "Sonuç", "Detaylar", "Genel Bilgiler" gibi kalıp şablon alt başlıklar kullanma; her alt başlık anlatılan mekâna veya şehre özel olsun.
- KOPYALAMA YASAĞI: Kaynak metindeki cümleleri veya paragrafları kelimesi kelimesine kopyalama; somut verileri koruyarak tüm anlatımı sıfırdan kendi cümlelerinle inşa et.`;
}

const URL_SYSTEM_APPEND = `
URL kaynağı verildiğinde:
- Sayfadaki doğrulanmış bilgileri (mekan, mimari, tarihi dönem, eserler, konum) eksiksiz koru; kaynakta olmayan uydurma saat/fiyat bilgisi ekleme.
- Eğer kaynak "kulturportali.gov.tr" veya valilik/bakanlık sitesi ise: Resmi bürokratik dili akıcı, kurumsal ve rehber niteliğinde bir kültür dosyasına dönüştür.`;

function sanitizeArticleFields(
  raw: Partial<GeneratedArticle>,
  fallbackTopic: string,
  rawPageText: string,
  inputCityName?: string
) {
  let cleanTitle = cleanPublisherText(
    stripHtmlAndBoilerplate(raw.title || fallbackTopic)
  )
    .replace(/[.!?:;–—-]+$/g, "")
    .trim();
  if (cleanTitle.length > SEO_LIMITS.articleTitle.hardMax) {
    cleanTitle =
      (
        formatSeoTitle(cleanTitle, SEO_LIMITS.articleTitle.hardMax) ||
        cleanTitle
      )
        .replace(/[.!?:;–—-]+$/g, "")
        .trim();
  }
  if (!cleanTitle) {
    cleanTitle = fallbackTopic;
  }

  let cleanExcerpt = formatSeoSummary(
    stripDatelineFromParagraph(
      cleanPublisherText(stripHtmlAndBoilerplate(raw.excerpt || cleanTitle))
    ),
    SEO_LIMITS.articleExcerpt.max
  );
  if (cleanExcerpt && !/[.!?]$/.test(cleanExcerpt)) {
    cleanExcerpt = cleanExcerpt.replace(/[…,;:\-–—]+$/, "").trim() + ".";
  }

  const polishedContent = polishMarkdown(raw.content || "", cleanTitle);

  const citySlug =
    normalizeCitySlug(raw.city_slug) ||
    normalizeCitySlug(inputCityName) ||
    normalizeCitySlug(
      detectTurkishCityInText(`${cleanTitle} ${cleanExcerpt} ${rawPageText}`)
    );

  const normalizedReactions = normalizeReactionKeys(
    raw.reaction_keys,
    MAX_CONTENT_REACTIONS
  );
  const resolvedReactionKeys =
    normalizedReactions.length >= 2
      ? normalizedReactions
      : inferDefaultReactionKeys({
          contentType: "article",
          title: cleanTitle,
          summary: cleanExcerpt,
        });

  return {
    cleanTitle,
    cleanExcerpt: cleanExcerpt || cleanTitle,
    polishedContent,
    citySlug,
    reaction_keys: resolvedReactionKeys,
  };
}

export async function generateArticleDraft(
  input: GenerateArticleInput
): Promise<GeneratedArticle> {
  let topic = cleanPublisherText(input.topic.trim());
  let sourceBlock: string | null = null;
  let rawPageText = "";
  let fetchedImages: string[] = [];
  let fetchedBodyImages: ExtractedBodyImage[] = [];
  let fetchedOgImages: string[] = [];
  let fetchedJsonLdImages: string[] = [];
  let slugHint = slugify(topic || "draft");

  if (input.sourceUrl?.trim()) {
    try {
      const fetched = await fetchUrlContent(input.sourceUrl.trim(), {
        maxTextLength: 14000,
        fallbackText: input.fallbackText,
        minTextLength: input.fallbackText && input.fallbackText.length >= 40 ? 40 : 80,
      });

      if (!topic) {
        topic = cleanPublisherText(fetched.pageTitle || new URL(fetched.url).hostname);
      }

      slugHint = slugify(topic);
      rawPageText = fetched.pageText || "";
      fetchedOgImages = fetched.ogImageUrls || [];
      fetchedJsonLdImages = fetched.jsonLdImageUrls || [];
      fetchedBodyImages = fetched.bodyImages || [];
      fetchedImages = await filterImageCandidatesBySize(fetched.imageUrls);

      sourceBlock = [
        `Kaynak URL: ${fetched.url}`,
        fetched.pageTitle ? `Sayfa başlığı: ${cleanPublisherText(fetched.pageTitle)}` : null,
        `Sayfa metni (referans; cümleleri KOPYALAMA): ${fetched.pageText}`,
      ]
        .filter(Boolean)
        .join("\n");
    } catch {
      const fallback = [topic, stripDatelineFromParagraph(input.fallbackText || "")]
        .filter(Boolean)
        .join("\n\n")
        .trim();

      if (fallback.length < 40) {
        throw new Error("Sayfadan yeterli metin çıkarılamadı");
      }

      rawPageText = fallback;
      sourceBlock = [
        `Kaynak URL: ${input.sourceUrl.trim()}`,
        topic ? `Başlık: ${topic}` : null,
        `Kaynak özeti: ${fallback}`,
      ]
        .filter(Boolean)
        .join("\n");
    }
  } else if (input.fallbackText) {
    rawPageText = stripDatelineFromParagraph(input.fallbackText.trim());
  }

  if (!topic) {
    throw new Error("Konu veya kaynak URL gerekli");
  }

  const requestedType: ArticleType = input.type || "guide";
  const requestedDepth: ArticleDepth = input.depth || "deep";
  const target = ARTICLE_DEPTH_TARGETS[requestedDepth];
  const thinSource = !rawPageText || countWords(rawPageText) < 250;

  const userPrompt = [
    `Konu: ${topic}`,
    input.cityName ? `Şehir: ${input.cityName}` : null,
    `Rehber Formatı: ${requestedType}`,
    sourceBlock
      ? `${sourceBlock}\n\nYukarıdaki kaynak referans alınarak kurumsal, dolu ve özgün bir kültür/gezi rehberi oluştur.`
      : "Türkiye kültür, tarih ve sanat portalı için somut bilgilere dayanan, dolu ve dikkat çekici bir kültür/gezi rehberi oluştur.",
  ]
    .filter(Boolean)
    .join("\n\n");

  const coverCandidate = fetchedImages.slice(0, 1);
  const mediaPromise =
    coverCandidate.length > 0
      ? uploadArticleImagesFromUrls(coverCandidate, slugHint, { maxImages: 1 })
      : Promise.resolve({ coverImage: null, uploadedImages: [] as string[] });

  const systemPrompt = buildArticleSystemPrompt(
    requestedDepth,
    requestedType,
    thinSource
  );
  const effectiveSystem = sourceBlock
    ? `${systemPrompt}\n${URL_SYSTEM_APPEND}`
    : systemPrompt;

  let parsed: Omit<GeneratedArticle, "cover_image" | "uploaded_images">;
  try {
    parsed = await callGeminiJson<Omit<GeneratedArticle, "cover_image" | "uploaded_images">>({
      systemPrompt: effectiveSystem,
      userPrompt,
      temperature: sourceBlock ? 0.42 : 0.55,
      maxOutputTokens: 8192,
      thinking: "low",
      timeoutMs: 30_000,
      responseSchema: ARTICLE_RESPONSE_SCHEMA,
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error("[generateArticleDraft] AI üretimi başarısız:", reason);
    throw new Error(
      `AI kültür yazısı üretilemedi (ham kaynak metin kopyalanmadı): ${reason}`
    );
  }

  let sanitized = sanitizeArticleFields(
    parsed,
    topic,
    rawPageText,
    input.cityName
  );
  const report = assessArticleDraft(
    {
      title: sanitized.cleanTitle,
      excerpt: sanitized.cleanExcerpt,
      content: sanitized.polishedContent,
    },
    {
      sourceText: rawPageText,
      minWords: target.minWords,
      minChars: target.minChars,
      minHeadings: target.minHeadings,
    }
  );
  const copyCheck = detectVerbatimCopying(sanitized.polishedContent, rawPageText);
  const headingCount = (sanitized.polishedContent.match(/^#{2,3}\s+/gm) || [])
    .length;

  const needsRevision =
    !report.passed ||
    copyCheck.isBorderline ||
    report.wordCount < target.minWords ||
    sanitized.polishedContent.length < target.minChars ||
    headingCount < target.minHeadings;

  if (needsRevision && isGeminiConfigured()) {
    try {
      const antiCopyNotice = copyCheck.isBorderline
        ? `KRİTİK UYARI: Önceki taslak kaynak metinden cümleler kopyaladığı için reddedildi (%${Math.round(
            copyCheck.copyRatio * 100
          )} örtüşme, en uzun ardışık ${
            copyCheck.longestRun
          } kelime). Başlığı, özeti ve tüm paragrafları kaynak cümlelerini aktarmadan sıfırdan yaz.`
        : null;

      const revised = await callGeminiJson<
        Omit<GeneratedArticle, "cover_image" | "uploaded_images">
      >({
        systemPrompt: effectiveSystem,
        userPrompt: [
          userPrompt,
          antiCopyNotice,
          report.issues.length > 0
            ? `ÖNCEKİ TASLAKTA TESPİT EDİLEN EDİTÖRYAL EKSİKLER:\n${formatIssuesForRevision(
                report
              )}`
            : null,
          `Önceki Başlık: ${sanitized.cleanTitle}\nÖnceki Özet: ${sanitized.cleanExcerpt}\nÖnceki Metin (${sanitized.polishedContent.length} kr, ${report.wordCount} kelime):\n${sanitized.polishedContent}`,
          `GÖREV: Yukarıdaki eksikleri ve kalite notlarını gidererek rehberi ${target.minChars.toLocaleString(
            "tr-TR"
          )} - ${target.maxChars.toLocaleString("tr-TR")} karakter (${
            target.minWords
          } - ${target.maxWords} kelime) bandında, en az ${
            target.minHeadings
          } adet konuya özgü "## Alt Başlık" içeren, okuru çeken kurumsal ve tamamen özgün bir kültür/gezi rehberi olarak yeniden kurgula.`,
        ]
          .filter(Boolean)
          .join("\n\n"),
        temperature: copyCheck.isBorderline ? 0.55 : 0.4,
        maxOutputTokens: 8192,
        thinking: "low",
        timeoutMs: 30_000,
        responseSchema: ARTICLE_RESPONSE_SCHEMA,
      });

      const revSanitized = sanitizeArticleFields(
        revised,
        topic,
        rawPageText,
        input.cityName
      );
      const revReport = assessArticleDraft(
        {
          title: revSanitized.cleanTitle,
          excerpt: revSanitized.cleanExcerpt,
          content: revSanitized.polishedContent,
        },
        {
          sourceText: rawPageText,
          minWords: target.minWords,
          minChars: target.minChars,
          minHeadings: target.minHeadings,
        }
      );
      const revCopy = detectVerbatimCopying(
        revSanitized.polishedContent,
        rawPageText
      );

      const shouldAdopt = copyCheck.isBorderline
        ? revSanitized.polishedContent.length >= 250 &&
          (revCopy.copyRatio < copyCheck.copyRatio ||
            revCopy.longestRun < copyCheck.longestRun ||
            (!revCopy.isCopied && copyCheck.isCopied))
        : revReport.score > report.score ||
          (revReport.score >= report.score &&
            revSanitized.polishedContent.length >
              sanitized.polishedContent.length);

      if (shouldAdopt) {
        parsed = revised;
        sanitized = revSanitized;
      }
    } catch (revErr) {
      console.warn(
        "[generateArticleDraft] revision pass skipped:",
        revErr instanceof Error ? revErr.message : revErr
      );
    }
  }

  if (countWords(rawPageText) >= 35) {
    const finalCopy = detectVerbatimCopying(sanitized.polishedContent, rawPageText);
    if (finalCopy.copyRatio > 0.35 || finalCopy.longestRun >= 18) {
      throw new Error(
        `AI kültür yazısı kaynak metne aşırı benzediği için reddedildi (%${Math.round(
          finalCopy.copyRatio * 100
        )} örtüşme).`
      );
    }
  }

  const media = await mediaPromise;
  const rawCoverUrl = coverCandidate[0] || null;

  let coverSource: MediaTriageCoverSource = "none";
  if (media.coverImage && rawCoverUrl) {
    if (fetchedOgImages.includes(rawCoverUrl)) {
      coverSource = "og";
    } else if (fetchedJsonLdImages.includes(rawCoverUrl)) {
      coverSource = "jsonld";
    } else {
      coverSource = "body";
    }
  }

  // Strictly use bodyImages (never whole-page fetchedImages) for inline candidates,
  // and keep drafts clean by default (0 auto-inject) so the editor reviews in MediaTriagePanel.
  const candidates = buildMediaTriageCandidates({
    ogUrls: fetchedOgImages,
    jsonLdUrls: fetchedJsonLdImages,
    bodyImages: fetchedBodyImages,
    coverUrl: rawCoverUrl,
  });

  const mediaTriage: MediaTriageMeta = {
    reviewed_at: null,
    cover_source: coverSource,
    ...(candidates.length > 0 ? { candidates } : {}),
  };

  const finalContent = sanitized.polishedContent;
  const wordCount = countWords(finalContent);

  return {
    title: sanitized.cleanTitle,
    meta_title: formatSeoTitle(
      parsed.meta_title || sanitized.cleanTitle,
      SEO_LIMITS.metaTitle.max
    ),
    excerpt: sanitized.cleanExcerpt,
    meta_description: formatSeoDescription(
      stripDatelineFromParagraph(
        cleanPublisherText(
          stripHtmlAndBoilerplate(
            parsed.meta_description ||
              sanitized.cleanExcerpt ||
              sanitized.cleanTitle
          )
        )
      ),
      SEO_LIMITS.metaDescription.max
    ),
    content: finalContent,
    reaction_keys: sanitized.reaction_keys,
    city_slug: sanitized.citySlug,
    cover_image: media.coverImage,
    uploaded_images: media.uploadedImages,
    mediaTriage,
    word_count: wordCount,
  };
}
