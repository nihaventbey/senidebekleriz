import { callGeminiJson, isGeminiConfigured } from "@/lib/ai/gemini-client";
import { cleanPublisherText, stripDatelineFromParagraph } from "@/lib/ai/clean-publisher";
import {
  CORPORATE_STYLE_GUIDE,
  buildDateContext,
  countWords,
  detectVerbatimCopying,
  polishMarkdown,
} from "@/lib/ai/editorial";
import { fetchUrlContent } from "@/lib/ai/fetch-url-content";
import { filterImageCandidatesBySize } from "@/lib/ai/extract-page-images";
import { slugify } from "@/lib/slugify";
import { uploadArticleImagesFromUrls } from "@/lib/storage/upload-image-from-url";
import {
  formatSeoDescription,
  formatSeoTitle,
  SEO_LIMITS,
  stripHtmlAndBoilerplate,
} from "@/lib/seo/metadata";
import { formatSeoSummary } from "@/lib/utils";

export type ArticleDepth = "standard" | "deep" | "comprehensive";

type GenerateArticleInput = {
  topic: string;
  cityName?: string;
  type?: "guide" | "list" | "tips";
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
  cover_image?: string | null;
  uploaded_images?: string[];
  word_count?: number;
};

const ARTICLE_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    title: {
      type: "string",
      description:
        "35-65 karakter arası, kurumsal ve açıklayıcı Türkçe kültür/gezi rehberi başlığı",
    },
    meta_title: {
      type: "string",
      description:
        "35-55 karakter arası SEO başlığı; sonuna marka adı ('| Seni de Bekleriz') EKLEME",
    },
    excerpt: {
      type: "string",
      description:
        "115-160 karakter arası, tam cümle ve noktayla biten özet (HTML yok)",
    },
    meta_description: {
      type: "string",
      description:
        "125-155 karakter arası, arama sonuçları için tam cümle SEO açıklaması",
    },
    content: { type: "string" },
  },
  required: ["title", "meta_title", "excerpt", "meta_description", "content"],
};

function buildArticleSystemPrompt(depth: ArticleDepth = "deep"): string {
  const depthGuide = {
    standard:
      "Hedef uzunluk: 500 - 750 kelime. Konuya özgü 3-4 özgün alt başlık ve somut ziyaret/kültür bilgileri.",
    deep: `Hedef uzunluk: 800 - 1300 kelime.
İçerikte şu unsurları konuya ve şehre özgü, doğal ve somut alt başlıklar (## ...) altında işle:
- Giriş ve mekânın/konunun şehir için kültürel ve tarihsel önemi (2 kapsamlı paragraf)
- Tarihsel arka plan, dönemler ve arkeolojik/tarihî bağlam (2-3 paragraf)
- Mimari doku, sanatsal özellikler ve öne çıkan bölümler/eserler (2-3 paragraf)
- Ziyaret deneyimi, çevre kültür durakları ve pratik ziyaretçi bilgileri (2-3 paragraf)`,
    comprehensive: `Hedef uzunluk: 1300 - 2000 kelime.
Kapsamlı bir kültür-gezi dosyası niteliğinde; konuya ve mekâna özgü özgün alt başlıklar (## ...) altında tarihsel arka planı, mimari ve sanatsal incelemeyi, adım adım keşif güzergâhını ve ziyaretçi bilgilerini ayrıntılı paragraflarla inşa et.`,
  };

  return `Sen Türkiye odaklı kıdemli bir kültür araştırmacısı ve gezi editörüsün. "Seni de Bekleriz" (senidebekleriz.com) portalı için kurumsal, somut bilgiye dayalı, derinlikli Türkçe kültür ve gezi rehberleri üretiyorsun.

${buildDateContext()}

${depthGuide[depth]}

${CORPORATE_STYLE_GUIDE}

EK REHBER KURALLARI:
- BAŞLIK VE SEO ALANLARI:
  * title: 35 - 65 karakter arası kurumsal, açıklayıcı rehber başlığı.
  * meta_title: 35 - 55 karakter arası SEO başlığı; sonuna "| Seni de Bekleriz" EKLEME (şablon otomatik ekler).
  * excerpt: 115 - 160 karakter arası, tam cümleyle ve noktayla biten özet.
  * meta_description: 125 - 155 karakter arası Google arama açıklaması.
- Markdown formatında yaz (giriş paragrafından sonra ## konuya özgü alt başlıklar ve doyurucu paragraflar).
- ŞABLON BAŞLIK YASAĞI: Asla "Tarihsel Köken ve Dönem Bilgileri", "Mimari ve Sanatsal Özellikler", "Detaylı Şehir Kültürü ve Gezi Tavsiyeleri", "Editör Notu", "Kaynakça", "Sonuç" gibi basmakalıp şablon alt başlıklar kullanma; her alt başlık anlatılan antik kente, müzeye veya şehre özel olsun.
- Kaynak metni kelimesi kelimesine kopyalama; somut verileri koruyarak editoryal derinlikle yeniden yaz.`;
}

const URL_SYSTEM_APPEND = `
URL kaynağı verildiğinde:
- Sayfadaki doğrulanmış bilgileri (mekan, mimari, tarihi dönem, eserler, konum) eksiksiz koru; kaynakta olmayan uydurma saat/fiyat bilgisi ekleme.
- Eğer kaynak "kulturportali.gov.tr" veya valilik/bakanlık sitesi ise: Resmi bürokratik dili akıcı, kurumsal ve rehber niteliğinde bir kültür dosyasına dönüştür.`;

function injectInlineImages(
  content: string,
  imageUrls: string[],
  title: string
): string {
  if (imageUrls.length === 0) return content;
  if (/!\[[^\]]*\]\([^)]+\)/.test(content.split("\n").slice(0, 12).join("\n"))) {
    return content;
  }

  const inlineBlocks = imageUrls
    .slice(1, 5)
    .map((url) => `![${title}](${url})`)
    .join("\n\n");

  if (!inlineBlocks) return content;

  const lines = content.split("\n");
  const firstHeadingIndex = lines.findIndex((line) => /^##\s+/.test(line));
  if (firstHeadingIndex === -1) {
    return `${content}\n\n${inlineBlocks}`;
  }

  lines.splice(firstHeadingIndex + 1, 0, "", inlineBlocks, "");
  return lines.join("\n");
}

function replaceSourceImageUrls(
  content: string,
  sourceUrls: string[],
  uploadedUrls: string[]
): string {
  let result = content;

  for (let i = 0; i < sourceUrls.length && i < uploadedUrls.length; i++) {
    const from = sourceUrls[i];
    const to = uploadedUrls[i];
    if (!from || !to || from === to) continue;
    result = result.split(from).join(to);
  }

  return result;
}

export async function generateArticleDraft(
  input: GenerateArticleInput
): Promise<GeneratedArticle> {
  let topic = cleanPublisherText(input.topic.trim());
  let sourceBlock: string | null = null;
  let rawPageText = "";
  let fetchedImages: string[] = [];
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

  const userPrompt = [
    `Konu: ${topic}`,
    input.cityName ? `Şehir: ${input.cityName}` : null,
    `Yazı türü: ${input.type || "guide"}`,
    sourceBlock
      ? `${sourceBlock}\n\nYukarıdaki kaynak referans alınarak kurumsal ve özgün bir kültür/gezi rehberi oluştur.`
      : "Türkiye kültür, tarih ve sanat portalı için özgün ve kurumsal bir kültür rehberi oluştur.",
  ]
    .filter(Boolean)
    .join("\n\n");

  const mediaPromise =
    fetchedImages.length > 0
      ? uploadArticleImagesFromUrls(fetchedImages, slugHint, { maxImages: 8 })
      : Promise.resolve({ coverImage: null, uploadedImages: [] as string[] });

  const requestedDepth: ArticleDepth = input.depth || "deep";
  const systemPrompt = buildArticleSystemPrompt(requestedDepth);
  const effectiveSystem = sourceBlock
    ? `${systemPrompt}\n${URL_SYSTEM_APPEND}`
    : systemPrompt;

  let parsed: Omit<GeneratedArticle, "cover_image" | "uploaded_images">;
  try {
    parsed = await callGeminiJson<Omit<GeneratedArticle, "cover_image" | "uploaded_images">>({
      systemPrompt: effectiveSystem,
      userPrompt,
      temperature: sourceBlock ? 0.4 : 0.55,
      maxOutputTokens: 8192,
      thinking: "low",
      responseSchema: ARTICLE_RESPONSE_SCHEMA,
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error("[generateArticleDraft] AI üretimi başarısız:", reason);
    throw new Error(
      `AI kültür yazısı üretilemedi (ham kaynak metin kopyalanmadı): ${reason}`
    );
  }

  let cleanTitle =
    cleanPublisherText(stripHtmlAndBoilerplate(parsed.title || topic))
      .replace(/[.!?:;–—-]+$/g, "")
      .trim() || topic;
  let polishedContent = polishMarkdown(parsed.content, cleanTitle);

  if (countWords(rawPageText) >= 35) {
    const copyCheck = detectVerbatimCopying(polishedContent, rawPageText);
    if (copyCheck.isBorderline && isGeminiConfigured()) {
      try {
        const revised = await callGeminiJson<
          Omit<GeneratedArticle, "cover_image" | "uploaded_images">
        >({
          systemPrompt: effectiveSystem,
          userPrompt: [
            userPrompt,
            `KRİTİK UYARI: Önceki taslak kaynak metinden cümleler kopyaladığı için reddedildi (%${Math.round(
              copyCheck.copyRatio * 100
            )} örtüşme). Başlığı, özeti ve rehber metnini kaynaktaki cümleleri aktarmadan, tamamen özgün kurumsal Türkçe ile sıfırdan yaz.`,
            `Önceki Metin:\n${polishedContent}`,
          ].join("\n\n"),
          temperature: 0.55,
          maxOutputTokens: 8192,
          thinking: "low",
          timeoutMs: 25_000,
          responseSchema: ARTICLE_RESPONSE_SCHEMA,
        });
        const revTitle =
          cleanPublisherText(stripHtmlAndBoilerplate(revised.title || topic))
            .replace(/[.!?:;–—-]+$/g, "")
            .trim() || cleanTitle;
        const revContent = polishMarkdown(revised.content, revTitle);
        const revCopy = detectVerbatimCopying(revContent, rawPageText);
        if (
          revContent.length >= 200 &&
          (revCopy.copyRatio < copyCheck.copyRatio ||
            revCopy.longestRun < copyCheck.longestRun)
        ) {
          parsed = revised;
          cleanTitle = revTitle;
          polishedContent = revContent;
        }
      } catch (revErr) {
        console.warn(
          "[generateArticleDraft] anti-copy revision skipped:",
          revErr instanceof Error ? revErr.message : revErr
        );
      }
    }

    const finalCopy = detectVerbatimCopying(polishedContent, rawPageText);
    if (finalCopy.copyRatio > 0.35 || finalCopy.longestRun >= 18) {
      throw new Error(
        `AI kültür yazısı kaynak metne aşırı benzediği için reddedildi (%${Math.round(
          finalCopy.copyRatio * 100
        )} örtüşme).`
      );
    }
  }

  const media = await mediaPromise;

  const contentWithMappedUrls = replaceSourceImageUrls(
    polishedContent,
    fetchedImages,
    media.uploadedImages
  );

  const contentWithImages = injectInlineImages(
    contentWithMappedUrls,
    media.uploadedImages,
    cleanTitle
  );

  const wordCount = countWords(contentWithImages);
  const cleanExcerpt = formatSeoSummary(
    stripDatelineFromParagraph(
      cleanPublisherText(stripHtmlAndBoilerplate(parsed.excerpt || cleanTitle))
    ),
    160
  );

  return {
    title: cleanTitle,
    meta_title: formatSeoTitle(
      parsed.meta_title || cleanTitle,
      SEO_LIMITS.metaTitle.max
    ),
    excerpt: cleanExcerpt || cleanTitle,
    meta_description: formatSeoDescription(
      stripDatelineFromParagraph(
        cleanPublisherText(
          stripHtmlAndBoilerplate(
            parsed.meta_description || cleanExcerpt || cleanTitle
          )
        )
      ),
      SEO_LIMITS.metaDescription.max
    ),
    content: contentWithImages,
    cover_image: media.coverImage,
    uploaded_images: media.uploadedImages,
    word_count: wordCount,
  };
}
