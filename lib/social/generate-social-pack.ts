import {
  callGeminiJson,
  isGeminiConfigured,
  toGeminiResponseSchema,
} from "@/lib/ai/gemini-client";
import {
  pickRecommendedTheme,
  type SocialSlide,
  type SocialSourceType,
  type SocialThemeVariant,
} from "@/lib/social/brand-kit";
import { slugify } from "@/lib/slugify";

export type SocialPackInput = {
  sourceType: SocialSourceType;
  title: string;
  summary?: string | null;
  content?: string | null;
  category?: string | null;
  cityName?: string | null;
  url: string;
  dateLabel?: string | null;
  venueName?: string | null;
  isFree?: boolean | null;
};

export type SocialPackResult = {
  recommendedTheme: SocialThemeVariant;
  usedAi: boolean;
  instagram: {
    hookHeadline: string;
    carouselSlides: SocialSlide[];
    caption: string;
    hashtags: string[];
    storyHeadline: string;
    storyCta: string;
  };
  x: {
    singleTweet: string;
    threadTweets: string[];
    hashtags: string[];
  };
  youtube: {
    shortsTitle: string;
    shortsDescription: string;
    tags: string[];
    voiceoverScript: string;
    thumbnailHeadline: string;
  };
};

function stripMarkdown(input: string): string {
  return input
    .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#>*_`~]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function truncateText(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > maxLen * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

function buildBaseHashtags(input: SocialPackInput): string[] {
  const tags = new Set<string>(["#SeniDeBekleriz", "#KültürSanat"]);
  if (input.cityName) {
    const cityTag = input.cityName.replace(/[^a-zA-ZçğıöşüÇĞİÖŞÜ0-9]/g, "");
    if (cityTag) tags.add(`#${cityTag}`);
  }
  if (input.category) {
    const catSlug = slugify(input.category).replace(/-/g, "");
    if (catSlug && catSlug !== "genel" && catSlug !== "diger") {
      tags.add(`#${input.category.replace(/[^a-zA-ZçğıöşüÇĞİÖŞÜ0-9]/g, "")}`);
    }
  }
  if (input.isFree) tags.add("#ÜcretsizEtkinlik");
  if (input.sourceType === "news") tags.add("#KültürHaberleri");
  if (input.sourceType === "event") tags.add("#EtkinlikTakvimi");
  if (input.sourceType === "article") tags.add("#GeziRehberi");
  if (input.sourceType === "column") tags.add("#KöşeYazısı");
  return Array.from(tags).slice(0, 8);
}

function normalizeHashtag(tag: string): string {
  const cleaned = tag.trim().replace(/\s+/g, "");
  if (!cleaned) return "";
  return cleaned.startsWith("#") ? cleaned : `#${cleaned}`;
}

export function generateSocialPackFallback(input: SocialPackInput): SocialPackResult {
  const theme = pickRecommendedTheme(input.sourceType, input.category);
  const rawSummary = stripMarkdown(input.summary || input.content || input.title);
  const sentences = rawSummary
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);

  const badgeParts = [input.cityName, input.category?.toUpperCase()].filter(Boolean);
  const badge = badgeParts.join(" · ") || "KÜLTÜR & SANAT";
  const detailLine = [input.dateLabel, input.venueName, input.isFree ? "Ücretsiz" : null]
    .filter(Boolean)
    .join(" · ");

  const slide1Title = truncateText(input.title, 78);
  const slide2Body = truncateText(sentences[0] || rawSummary, 160);
  const slide3Body = truncateText(
    sentences[1] || detailLine || `Detaylar ve güncel program ${input.url} adresinde.`,
    160
  );
  const slide4Body = truncateText(
    sentences[2] ||
      (input.venueName
        ? `${input.venueName} adresindeki program ve erişim bilgileri için sitemizi inceleyin.`
        : "Türkiye genelindeki güncel kültür, sanat ve etkinlik takvimini takip edin."),
    160
  );

  const hashtags = buildBaseHashtags(input);
  const xTags = hashtags.slice(0, 3);
  const singleTweet = truncateText(
    `${input.title}${detailLine ? ` — ${detailLine}` : ""}`,
    240
  );

  const shortWords = input.title.split(/\s+/).filter(Boolean).slice(0, 5).join(" ");
  const voiceoverParts = [
    input.cityName ? `${input.cityName} gündeminden öne çıkan kültür başlığı:` : "Günün kültür başlığı:",
    `${input.title}.`,
    sentences[0] || truncateText(rawSummary, 180),
    detailLine ? `Etkinlik bilgileri: ${detailLine}.` : "",
    "Tüm ayrıntılar ve haftalık kültür ajandası için senidebekleriz nokta com adresini ziyaret edebilirsiniz.",
  ].filter(Boolean);

  return {
    recommendedTheme: theme,
    usedAi: false,
    instagram: {
      hookHeadline: slide1Title,
      carouselSlides: [
        { badge, title: slide1Title, body: detailLine || truncateText(slide2Body, 110) },
        { badge: "01 · ÖZET", title: "Ne oldu?", body: slide2Body },
        {
          badge: "02 · DETAY",
          title: input.dateLabel ? "Tarih ve yer" : "Öne çıkanlar",
          body: slide3Body,
        },
        { badge: "03 · NOT", title: "Bilmeniz gerekenler", body: slide4Body },
        {
          badge: "SENİ DE BEKLERİZ",
          title: "Güncel ajanda profilde",
          body: `Kaydet, paylaş ve detaylara ulaş: ${input.url}`,
        },
      ],
      caption: [
        input.title,
        "",
        slide2Body,
        detailLine ? `\n${detailLine}` : "",
        `\nDetaylar: ${input.url}`,
      ]
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim(),
      hashtags,
      storyHeadline: truncateText(input.title, 62),
      storyCta: input.isFree ? "Ücretsiz Programı Gör" : "Detayları İncele",
    },
    x: {
      singleTweet,
      threadTweets: [
        truncateText(`1/3 ${input.title}`, 265),
        truncateText(`2/3 ${slide2Body}${detailLine ? ` (${detailLine})` : ""}`, 265),
        truncateText(`3/3 Kaynak ve tüm ayrıntılar: ${input.url}`, 265),
      ],
      hashtags: xTags,
    },
    youtube: {
      shortsTitle: truncateText(`${input.title} | Kültür Gündemi`, 92),
      shortsDescription: [
        input.title,
        "",
        slide2Body,
        detailLine ? `\n${detailLine}` : "",
        `\nTüm detaylar: ${input.url}`,
        "",
        hashtags.slice(0, 5).join(" "),
      ]
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim(),
      tags: hashtags.map((h) => h.replace(/^#/, "")),
      voiceoverScript: voiceoverParts.join(" "),
      thumbnailHeadline: shortWords.toUpperCase(),
    },
  };
}

const SOCIAL_PACK_SCHEMA = toGeminiResponseSchema({
  type: "object",
  properties: {
    recommendedTheme: { type: "string", enum: ["light", "dark_seal", "sepia"] },
    instagram: {
      type: "object",
      properties: {
        hookHeadline: { type: "string" },
        carouselSlides: {
          type: "array",
          items: {
            type: "object",
            properties: {
              badge: { type: "string" },
              title: { type: "string" },
              body: { type: "string" },
            },
            required: ["badge", "title", "body"],
          },
        },
        caption: { type: "string" },
        hashtags: { type: "array", items: { type: "string" } },
        storyHeadline: { type: "string" },
        storyCta: { type: "string" },
      },
      required: [
        "hookHeadline",
        "carouselSlides",
        "caption",
        "hashtags",
        "storyHeadline",
        "storyCta",
      ],
    },
    x: {
      type: "object",
      properties: {
        singleTweet: { type: "string" },
        threadTweets: { type: "array", items: { type: "string" } },
        hashtags: { type: "array", items: { type: "string" } },
      },
      required: ["singleTweet", "threadTweets", "hashtags"],
    },
    youtube: {
      type: "object",
      properties: {
        shortsTitle: { type: "string" },
        shortsDescription: { type: "string" },
        tags: { type: "array", items: { type: "string" } },
        voiceoverScript: { type: "string" },
        thumbnailHeadline: { type: "string" },
      },
      required: [
        "shortsTitle",
        "shortsDescription",
        "tags",
        "voiceoverScript",
        "thumbnailHeadline",
      ],
    },
  },
  required: ["recommendedTheme", "instagram", "x", "youtube"],
});

export async function generateSocialPack(
  input: SocialPackInput
): Promise<SocialPackResult> {
  if (!isGeminiConfigured()) {
    return generateSocialPackFallback(input);
  }

  const trimmedContent = stripMarkdown(input.content || "").slice(0, 2200);
  const systemPrompt = [
    "Sen 'Seni de Bekleriz' adlı bağımsız Türkiye kültür-sanat ve etkinlik portalının sosyal medya editörüsün.",
    "Görev: Verilen içerikten Instagram (5 slaytlık carousel + story), X (tekli tweet + 3–4 tweetlik thread) ve YouTube (Shorts metadata + ElevenLabs Türkçe seslendirme metni + thumbnail başlığı) paketi üret.",
    "Dil ve ton kuralları:",
    "- Yalın, bilgili, modern bir Türkçe kültür dergisi dili kullan.",
    "- 'Büyüleyici', 'eşsiz bir yolculuk', 'unutulmaz deneyim', 'hazır mısınız?', 'gelin keşfedelim' gibi yapay klişeleri ASLA kullanma.",
    "- Sadece verilen gerçek bilgilere dayan; tarih, mekan, ücret veya kişi bilgisi uydurma.",
    "- Instagram carouselTam olarak 5 slayt olsun: 1. Kapak/Hook, 2. Özet, 3. Öne Çıkan Detay, 4. Tarih/Bağlam, 5. CTA.",
    "- Her X tweeti en fazla 265 karakter olsun.",
    "- YouTube voiceoverScript 45–80 kelime arasında, kısaltmasız, konuşma ritmine uygun, doğal noktalama işaretleriyle yazılsın. Site adını 'senidebekleriz nokta com' olarak telaffuz edilebilir yaz.",
    "- thumbnailHeadline en fazla 5 vurucu kelime olsun.",
    "- Tema seçimi: tarih/arkeoloji/müze/edebiyat/köşe -> sepia; konser/müzik/gece/opera/sinema -> dark_seal; güncel haber/genel -> light.",
  ].join("\n");

  const userPrompt = JSON.stringify(
    {
      sourceType: input.sourceType,
      title: input.title,
      summary: input.summary || "",
      category: input.category || "",
      cityName: input.cityName || "",
      dateLabel: input.dateLabel || "",
      venueName: input.venueName || "",
      isFree: input.isFree ?? null,
      url: input.url,
      contentExcerpt: trimmedContent,
    },
    null,
    2
  );

  try {
    const raw = await callGeminiJson<Omit<SocialPackResult, "usedAi">>({
      systemPrompt,
      userPrompt,
      responseSchema: SOCIAL_PACK_SCHEMA,
      temperature: 0.45,
      maxOutputTokens: 2800,
      thinking: "low",
      timeoutMs: 35000,
      deadlineMs: 60000,
      tier: "quality",
    });

    const recommendedTheme: SocialThemeVariant =
      raw.recommendedTheme === "dark_seal" ||
      raw.recommendedTheme === "sepia" ||
      raw.recommendedTheme === "light"
        ? raw.recommendedTheme
        : pickRecommendedTheme(input.sourceType, input.category);

    const slides = Array.isArray(raw.instagram?.carouselSlides)
      ? raw.instagram.carouselSlides.slice(0, 6).map((s) => ({
          badge: String(s.badge || "KÜLTÜR & SANAT").trim(),
          title: truncateText(String(s.title || input.title), 82),
          body: truncateText(String(s.body || ""), 200),
        }))
      : [];

    const fallback = generateSocialPackFallback(input);

    return {
      recommendedTheme,
      usedAi: true,
      instagram: {
        hookHeadline: truncateText(raw.instagram?.hookHeadline || input.title, 82),
        carouselSlides: slides.length >= 3 ? slides : fallback.instagram.carouselSlides,
        caption: String(raw.instagram?.caption || fallback.instagram.caption).trim(),
        hashtags: (raw.instagram?.hashtags || fallback.instagram.hashtags)
          .map(normalizeHashtag)
          .filter(Boolean)
          .slice(0, 10),
        storyHeadline: truncateText(
          raw.instagram?.storyHeadline || fallback.instagram.storyHeadline,
          70
        ),
        storyCta: truncateText(raw.instagram?.storyCta || "Detayları Gör", 36),
      },
      x: {
        singleTweet: truncateText(
          raw.x?.singleTweet || fallback.x.singleTweet,
          268
        ),
        threadTweets: (raw.x?.threadTweets?.length
          ? raw.x.threadTweets
          : fallback.x.threadTweets
        )
          .slice(0, 5)
          .map((t) => truncateText(String(t), 268)),
        hashtags: (raw.x?.hashtags || fallback.x.hashtags)
          .map(normalizeHashtag)
          .filter(Boolean)
          .slice(0, 4),
      },
      youtube: {
        shortsTitle: truncateText(
          raw.youtube?.shortsTitle || fallback.youtube.shortsTitle,
          96
        ),
        shortsDescription: String(
          raw.youtube?.shortsDescription || fallback.youtube.shortsDescription
        ).trim(),
        tags: (raw.youtube?.tags || fallback.youtube.tags)
          .map((t) => String(t).replace(/^#/, "").trim())
          .filter(Boolean)
          .slice(0, 12),
        voiceoverScript: String(
          raw.youtube?.voiceoverScript || fallback.youtube.voiceoverScript
        ).trim(),
        thumbnailHeadline: truncateText(
          raw.youtube?.thumbnailHeadline || fallback.youtube.thumbnailHeadline,
          48
        ),
      },
    };
  } catch (err) {
    console.warn("generateSocialPack falling back to deterministic template:", err);
    return generateSocialPackFallback(input);
  }
}
