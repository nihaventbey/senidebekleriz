import { turkeyCities } from "@/data/turkey-cities";
import { callGeminiJson } from "@/lib/ai/gemini-client";
import { cleanPublisherText, stripDatelineFromParagraph } from "@/lib/ai/clean-publisher";
import {
  CORPORATE_STYLE_GUIDE,
  buildDateContext,
  countWords,
  detectVerbatimCopying,
  polishMarkdown,
} from "@/lib/ai/editorial";
import { fetchUrlContent } from "@/lib/ai/fetch-url-content";
import {
  filterImageCandidatesBySize,
  resolveFallbackCulturalImage,
} from "@/lib/ai/extract-page-images";
import {
  cleanEventTitle,
  extractTurkishDates,
  extractVenueFromText,
  sanitizeEventType,
  resolveExhibitionDates,
} from "@/lib/ai/normalize-event";
import { normalizeCitySlug } from "@/lib/cities/lookup";
import { detectTurkishCityInText } from "@/lib/discovery/classify-content";
import {
  isEventTypeCheckError,
  withEventTypeCheckFallback,
} from "@/lib/events/event-payload";
import { uniqueEventSlug } from "@/lib/events/slug";
import { allocateUniqueEventSlug } from "@/lib/slug/unique-slug";
import { cleanTicketUrl } from "@/lib/events/ticket-url";
import { isNonEventTitle } from "@/lib/events/artist-matcher";
import { resolveArtistOrEventCover } from "@/lib/events/artist-image-resolver";
import { ensureStoredCoverImage } from "@/lib/storage/upload-image-from-url";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  formatSeoDescription,
  formatSeoTitle,
  SEO_LIMITS,
  stripHtmlAndBoilerplate,
} from "@/lib/seo/metadata";
import { formatSeoSummary } from "@/lib/utils";
import type { EventType } from "@/lib/events/types";

const CITY_SLUGS = turkeyCities.map((c) => c.slug).join(", ");

export type ExtractedSubEvent = {
  title: string;
  summary: string;
  description?: string;
  event_type: EventType;
  city_slug: string | null;
  venue_name: string | null;
  starts_at: string | null;
  ends_at: string | null;
  ticket_url?: string | null;
  is_free?: boolean;
  meta_title?: string | null;
  meta_description?: string | null;
};

const MULTI_EVENT_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    events: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: {
            type: "string",
            description:
              "20-60 karakter arası temiz etkinlik adı; 'biletleri' veya yayıncı eki olmadan",
          },
          summary: {
            type: "string",
            description:
              "105-155 karakter arası, 1-2 tam cümle ve noktayla biten Türkçe özet",
          },
          description: { type: "string" },
          event_type: {
            type: "string",
            enum: ["tiyatro", "konser", "sergi", "festival", "sinema", "edebiyat", "atolye", "duyuru", "diger"],
          },
          city_slug: { type: ["string", "null"] },
          venue_name: { type: ["string", "null"] },
          starts_at: { type: ["string", "null"] },
          ends_at: { type: ["string", "null"] },
          ticket_url: { type: ["string", "null"] },
          is_free: { type: "boolean" },
          meta_title: {
            type: "string",
            description:
              "35-55 karakter arası SEO başlığı; sonuna marka adı ('| Seni de Bekleriz') veya '| Etkinlik Takvimi' EKLEME",
          },
          meta_description: {
            type: "string",
            description:
              "125-155 karakter arası şehir/tarih/mekân bilgili tam cümle SEO açıklaması",
          },
        },
        required: [
          "title",
          "summary",
          "description",
          "event_type",
          "city_slug",
          "venue_name",
          "starts_at",
          "ends_at",
        ],
      },
    },
  },
  required: ["events"],
};

function buildMultiEventPrompt(publishedAt?: string): string {
  const dateContext = buildDateContext({ sourcePublishedAt: publishedAt });

  return `Sen Türkiye'nin kültür-sanat bülteni ve etkinlik ajandası uzmanısın.
Sana verilen metin bir aylık bülten, şehir etkinlik rehberi, festival takvimi, haftalık kültür programı, biletleme sayfası veya bir etkinlik haberidir.
Görevin bu metin içindeki TÜM TEKİL VE BAĞIMSIZ Türkiye etkinliklerini (tiyatrolar, konserler, sergiler, festivaller, operalar, baleler, atölyeler, söyleşiler) ayrıştırıp yapılandırılmış bir dizi olarak döndürmektir.

${dateContext}

${CORPORATE_STYLE_GUIDE}

Kurallar:
1. KOPYALAMA YASAĞI: Bülten metnindeki cümleleri kelimesi kelimesine kopyalamak YASAKTIR. Her etkinliğin title, summary ve description alanlarını kendi özgün kurumsal Türkçe cümlelerinle yeniden yaz. Kısaltmaları daima büyük harf yaz (AKM, CSO, SSM, IAAF, PSM, CRR, İKSV).
2. Metinde birden fazla etkinlik varsa her bir farklı etkinliği ayrı bir obje olarak çıkar (en fazla 12 adet). Metinde tek bir etkinlik veya festival haberi bile olsa onu 1 elemanlı dizi olarak çıkar; ASLA boş dizi döndürme.
3. Şehir (city_slug): Metindeki Türkiye şehrini tespit et. Şu slug'lardan biri olmalıdır: ${CITY_SLUGS} (veya null).
4. event_type: "tiyatro" | "konser" | "sergi" | "festival" | "sinema" | "edebiyat" | "atolye" | "duyuru" | "diger"
   - Dikkat: Konser ve müzik etkinliklerinde metinde "sahne alacak" geçse bile event_type MUTLAKA "konser" olmalıdır!
   - Film gösterimleri ve Sinematek seçkileri "sinema"; atölyeler, paneller ve konferanslar "atolye"; yazar imza günü ve kitap fuarları "edebiyat" olmalıdır.
5. starts_at & ends_at: ISO 8601 (YYYY-MM-DDTHH:mm:ss+03:00) formatında olmalıdır.
   - Saat yoksa tiyatro/konser için 20:00, sergi/müze için 10:00, festival için 12:00, imza günü/söyleşi ("edebiyat") için 14:00 varsay.
   - ÇOK ÖNEMLİ (SERGİLER): Sergiler 1 günde bitmez. Kapanış tarihi hiç verilmemişse açılış tarihinden en az 45 gün sonrasını ends_at yap.
6. venue_name: Etkinliğin gerçekleştiği sahne, kültür merkezi, müze veya konser mekanının tam adı (Örn: "Harbiye Cemil Topuzlu Açıkhava Tiyatrosu", "AKM Türk Telekom Opera Salonu", "CSO Ada Ankara").
7. ticket_url: YALNIZCA o spesifik etkinliğin bilet satış linki (Biletix, Passo, Biletinial, Bubilet, Mobilet vb.) varsa yaz; yoksa null yap.
8. title: 20 - 58 karakter arası net, temiz etkinlik adı (sonda nokta veya "biletleri" eki olmaz).
9. summary: Etkinlik için 105 - 155 karakter arası, tam cümle ve noktayla biten kurumsal Türkçe özet (HTML etiketi yok).
10. description: Etkinliğin içeriğini, sanatçılarını, programını ve mekan bilgisini kaynaktaki somut verilerle, kaynak metni kopyalamadan sıfırdan anlatan 2-3 paragraflık kurumsal Markdown açıklama (summary cümlesini birebir tekrarlama).
11. meta_title: 35 - 55 karakter arası SEO başlığı. Sonuna marka adı ("| Seni de Bekleriz", "| Etkinlik Takvimi") EKLEME (şablon otomatik ekler).
12. meta_description: 125 - 155 karakter arası tam cümle SEO açıklaması.
13. is_free: Etkinlik ücretsiz, halka açık, katılım serbest ise true; ücretli bilet satışı varsa false.`;
}

export async function extractEventsFromBulletin(input: {
  url: string;
  fallbackTitle?: string;
  fallbackText?: string;
  sourceName?: string;
  coverImageHint?: string | null;
}): Promise<{
  extractedCount: number;
  events: Array<{
    id: string;
    title: string;
    slug: string;
    date: string | null;
  }>;
}> {
  let pageText = input.fallbackText || "";
  let imageUrls: string[] = [];
  let publishedAt: string | undefined;

  try {
    const fetched = await fetchUrlContent(input.url, {
      maxTextLength: 16000,
      fallbackText: input.fallbackText,
      minTextLength: 20,
    });
    pageText = fetched.pageText || pageText;
    publishedAt = fetched.publishedAt;
    imageUrls = await filterImageCandidatesBySize(fetched.imageUrls);
  } catch (err) {
    console.warn("fetchUrlContent in extractEventsFromBulletin fallback:", err);
  }

  const combinedFallback = [input.fallbackTitle, input.fallbackText, pageText]
    .filter(Boolean)
    .join("\n\n")
    .trim();

  if (pageText.length < 30) {
    pageText = combinedFallback || input.url;
  }

  const defaultCitySlug = detectTurkishCityInText(combinedFallback);

  const userPrompt = [
    `Bülten / Kaynak URL: ${input.url}`,
    input.fallbackTitle ? `Başlık: ${input.fallbackTitle}` : null,
    defaultCitySlug ? `Tespit Edilen Şehir İpucu: ${defaultCitySlug}` : null,
    `Bülten Metni:\n${pageText.slice(0, 12000)}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  let parsedEvents: ExtractedSubEvent[] = [];

  try {
    const response = await callGeminiJson<any>({
      systemPrompt: buildMultiEventPrompt(publishedAt),
      userPrompt,
      temperature: 0.3,
      maxOutputTokens: 8192,
      thinking: "low",
      responseSchema: MULTI_EVENT_SCHEMA,
    });

    if (Array.isArray(response)) {
      parsedEvents = response;
    } else if (response && typeof response === "object") {
      parsedEvents =
        response.events ||
        response.etkinlikler ||
        response.items ||
        response.data ||
        response.sub_events ||
        [];
    }
  } catch (aiErr) {
    const reason = aiErr instanceof Error ? aiErr.message : String(aiErr);
    throw new Error(
      `AI bülten etkinlik ayrıştırması başarısız oldu (ham kaynak metin kopyalanmadı): ${reason}`
    );
  }

  if (!Array.isArray(parsedEvents) || parsedEvents.length === 0) {
    throw new Error(
      "AI bültenden özgün bir kültür etkinliği ayrıştıramadı (ham kaynak metin kopyalanmadı)."
    );
  }

  // Only pre-upload genuine page images (NEVER inject Wikimedia fallback before resolveArtistOrEventCover!)
  if (imageUrls.length === 0 && input.coverImageHint) {
    imageUrls = [input.coverImageHint];
  }

  const storedCoversPool = (
    await Promise.all(
      imageUrls.slice(0, 3).map((imgUrl, idx) =>
        ensureStoredCoverImage(
          imgUrl,
          "events",
          `${uniqueEventSlug(input.fallbackTitle || "etkinlik")}-${idx}`
        )
      )
    )
  ).filter((u): u is string => Boolean(u));

  const savedEvents: Array<{
    id: string;
    title: string;
    slug: string;
    date: string | null;
  }> = [];
  let lastError: Error | null = null;

  for (let i = 0; i < parsedEvents.length; i++) {
    const item = parsedEvents[i];
    if (!item || !item.title) continue;

    const cleanItemTitle = cleanEventTitle(item.title);
    if (!cleanItemTitle || isNonEventTitle(cleanItemTitle)) {
      console.warn("Skipping non-event title from bulletin:", item.title);
      continue;
    }

    const baseSlug = uniqueEventSlug(cleanItemTitle);
    const resolvedCity =
      normalizeCitySlug(item.city_slug) ||
      normalizeCitySlug(
        detectTurkishCityInText(
          `${cleanItemTitle} ${item.venue_name || ""} ${item.summary || ""}`
        )
      ) ||
      normalizeCitySlug(defaultCitySlug);

    const slug = await allocateUniqueEventSlug(cleanItemTitle, {
      citySlug: resolvedCity,
    });

    const safeEventType: EventType = sanitizeEventType(
      item.event_type,
      `${cleanItemTitle} ${item.summary || ""}`,
      cleanItemTitle
    );

    // If there are multiple events from a bulletin, the bulletin's cover image
    // is almost always a generic flyer or municipal building. Do NOT copy it to all sub-events!
    const isMultiEventBulletin = parsedEvents.length > 1;
    let storedCover = await resolveArtistOrEventCover({
      title: cleanItemTitle,
      summary: item.summary,
      event_type: safeEventType,
      sourceCover: isMultiEventBulletin ? null : storedCoversPool[0] || null,
      slug,
    });

    if (!storedCover && safeEventType !== "konser") {
      const fallbackImg = await resolveFallbackCulturalImage({
        title: cleanItemTitle,
        cityName: item.city_slug || defaultCitySlug,
        category: "kultur_sanat",
      });
      storedCover = await ensureStoredCoverImage(fallbackImg, "events", slug);
    }

    const cleanedTicket = cleanTicketUrl(item.ticket_url, input.url);

    const subSourceUrl = `${input.url}#sub-${baseSlug}`;

    // Check if this subSourceUrl was already extracted before
    const { data: existingSub } = await supabaseAdmin
      .from("cultural_events")
      .select("id, title, slug, starts_at")
      .eq("source_url", subSourceUrl)
      .maybeSingle();

    if (existingSub) {
      savedEvents.push({
        id: existingSub.id,
        title: existingSub.title,
        slug: existingSub.slug,
        date: existingSub.starts_at,
      });
      continue;
    }

    const itemDates = extractTurkishDates(
      `${cleanItemTitle} ${item.summary || ""} ${item.description || ""}`
    );
    const resolvedDates = resolveExhibitionDates(
      safeEventType,
      item.starts_at || itemDates.starts_at,
      item.ends_at || itemDates.ends_at
    );

    const cleanSummary = formatSeoSummary(
      stripDatelineFromParagraph(
        cleanPublisherText(
          stripHtmlAndBoilerplate(item.summary || cleanItemTitle)
        )
      ),
      160
    );
    const cleanDescription = polishMarkdown(
      stripDatelineFromParagraph(item.description || ""),
      cleanItemTitle
    );

    if (!cleanDescription) {
      console.warn("Skipping sub-event with empty AI description:", cleanItemTitle);
      continue;
    }

    if (countWords(pageText) >= 35) {
      const subCopy = detectVerbatimCopying(cleanDescription, pageText);
      if (subCopy.copyRatio > 0.35 || subCopy.longestRun >= 18) {
        console.warn(
          `Skipping sub-event copying source (${Math.round(subCopy.copyRatio * 100)}%):`,
          cleanItemTitle
        );
        continue;
      }
    }

    const insertRow = {
      title: cleanItemTitle,
      slug,
      summary: cleanSummary,
      description: cleanDescription || null,
      event_type: safeEventType,
      status: "pending_review",
      source_name: input.sourceName || "Kültür Bülteni",
      source_url: subSourceUrl,
      ticket_url: cleanedTicket,
      city_slug: resolvedCity,
      venue_name:
        item.venue_name ||
        extractVenueFromText(`${cleanItemTitle} ${item.description || ""}`) ||
        null,
      starts_at: resolvedDates.starts_at,
      ends_at: resolvedDates.ends_at,
      cover_image: storedCover,
      meta_title: formatSeoTitle(
        item.meta_title || cleanItemTitle,
        SEO_LIMITS.metaTitle.max
      ),
      meta_description: formatSeoDescription(
        item.meta_description || cleanSummary || cleanItemTitle,
        SEO_LIMITS.metaDescription.max
      ),
      raw_payload: {
        extracted_from_bulletin: true,
        bulletin_url: input.url,
        original_sub_index: i + 1,
        is_free: Boolean(item.is_free),
      },
      updated_at: new Date().toISOString(),
    };

    let { data, error } = await supabaseAdmin
      .from("cultural_events")
      .insert(insertRow)
      .select("id, title, slug, starts_at")
      .single();

    if (error && isEventTypeCheckError(error)) {
      const retryRes = await supabaseAdmin
        .from("cultural_events")
        .insert(withEventTypeCheckFallback(insertRow))
        .select("id, title, slug, starts_at")
        .single();
      data = retryRes.data;
      error = retryRes.error;
    }

    if (!error && data) {
      savedEvents.push({
        id: data.id,
        title: data.title,
        slug: data.slug,
        date: data.starts_at,
      });
    } else if (error) {
      console.error(`Sub-event insert failed [${cleanItemTitle}]:`, error);
      lastError = new Error(error.message);
    }
  }

  if (savedEvents.length === 0) {
    throw new Error(
      lastError
        ? `Etkinlikler kaydedilemedi: ${lastError.message}`
        : "Bültendeki etkinlikler özgün biçimde yeniden yazılamadığı için reddedildi."
    );
  }

  return {
    extractedCount: savedEvents.length,
    events: savedEvents,
  };
}
