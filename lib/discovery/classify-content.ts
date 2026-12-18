import { turkeyCities } from "@/data/turkey-cities";
import { callGeminiJson } from "@/lib/ai/gemini-client";
import {
  inferDiscoveryCategory,
  normalizeDiscoveryCategory,
} from "@/lib/discovery/categories";
import { isNonEventTitle } from "@/lib/events/artist-matcher";
import type { ClassifiedDiscovery } from "@/lib/discovery/types";

const CITY_SLUGS = turkeyCities.map((c) => c.slug).join(", ");

const FALSE_POSITIVE_CITY_WORDS: Record<string, RegExp> = {
  adana: /\b(adana[nm]\w*|adanmış\w*)\b/gi,
  van: /\b(divan\w*|hayvan\w*|unvan\w*|ünvan\w*|kervan\w*|elvan\w*|revan\w*|tavan\w*|yavan\w*|havan\w*|civan\w*|ivan\w*|karavan\w*|paravan\w*)\b/gi,
  kars: /\b(karşı\w*|karsı\w*|akarsu\w*)\b/gi,
  usak: /\b(kuşak\w*|yumuşak\w*|kavuşak\w*|uşakları)\b/gi,
  ordu: /\b(sordu\w*|kordu\w*|yordu\w*|gördü\w*|bordo\w*|kordon\w*|ordusu|ordumuz|ordunun)\b/gi,
  agri: /\b(çağrı\w*|ağrısı\w*|ağrılar\w*|baş\s+ağrı\w*)\b/gi,
  mus: /\b(konuş\w*|duruş\w*|vuruş\w*|kuruluş\w*|kurtuluş\w*|doğmuş\w*|olmuş\w*|bulmuş\w*|kalmış\w*|gelmiş\w*|geçmiş\w*|almış\w*|vermiş\w*|yapmış\w*|çıkmış\w*|açılmış\w*|başlamış\w*|gümüş\w*)\b/gi,
  aydin: /\b(aydınlat\w*|aydınlık\w*|günaydın\w*)\b/gi,
};

/**
 * Safely detects one of Turkey's 81 provinces using word boundaries and Turkish suffix rules,
 * preventing false positives like "adanan" -> "adana" or "divan" -> "van".
 */
export function detectTurkishCityInText(rawText: string): string | null {
  if (!rawText) return null;
  let text = rawText.toLocaleLowerCase("tr");

  for (const c of turkeyCities) {
    let candidateText = text;
    const fpRegex = FALSE_POSITIVE_CITY_WORDS[c.slug];
    if (fpRegex) {
      candidateText = candidateText.replace(fpRegex, " ");
    }

    const cityNameLower = c.name.toLocaleLowerCase("tr");
    const escapedName = cityNameLower.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    // Match exact city name or city name with apostrophe/locative/ablative suffixes ('da, 'de, 'ta, 'te, 'dan, 'den, 'a, 'e, 'ya, 'ye, 'nın, 'nin, 'lı, 'li, ilinde, ili)
    const boundaryRegex = new RegExp(
      `(?:^|[^a-zçğıöşü0-9])${escapedName}(?:['’][a-zçğıöşü]{1,5}|\\s+ili\\b|\\s+ilinde\\b|\\s+büyükşehir\\b|\\s+belediyesi\\b|\\s+valiliği\\b|\\s+müzesi\\b|\\s+kalesi\\b|\\s+antik\\b|(?:da|de|ta|te|dan|den|ya|ye|nda|nde))?(?=$|[^a-zçğıöşü0-9])`,
      "i"
    );

    if (boundaryRegex.test(candidateText)) {
      return c.slug;
    }
  }

  // Also check iconic districts/landmarks that unambiguously map to a city
  if (/\b(haydarpaşa|beyoğlu|kadıköy|beşiktaş|üsküdar|zeytinburnu|fatih|harbiye|galataport|sakıp sabancı müzesi|pera müzesi|rahmi koç müzesi|topkapı|ayasofya|sultanahmet)\b/i.test(text)) {
    return "istanbul";
  }
  if (/\b(cso ada|çankaya|ulus|anadolu medeniyetleri|etnografya müzesi|cerModern)\b/i.test(text)) {
    return "ankara";
  }
  if (/\b(efes antik|bergama|çeşme|urla|konak|alsancak|karşıyaka|basmane|bornova|dikili)\b/i.test(text)) {
    return "izmir";
  }
  if (/\b(aspendos|perge|side antik|alanya|kaş|kemer|kaleiçi|patara|lyrbe)\b/i.test(text)) {
    return "antalya";
  }
  if (/\b(troya|assos|gelibolu|bozcaada|gökçeada)\b/i.test(text)) {
    return "canakkale";
  }
  if (/\b(göbeklitepe|karahantepe|harran|balıklıgöl)\b/i.test(text)) {
    return "sanliurfa";
  }
  if (/\b(zeugma|rumkale)\b/i.test(text)) {
    return "gaziantep";
  }
  if (/\b(kapadokya|ürgüp|göreme|avanos|derinkuyu)\b/i.test(text)) {
    return "nevsehir";
  }
  if (/\b(bodrum|marmaris|fethiye|datça|stratonikeia|knidos)\b/i.test(text)) {
    return "mugla";
  }
  if (/\b(sümela)\b/i.test(text)) {
    return "trabzon";
  }
  if (/\b(nemrut)\b/i.test(text)) {
    return "adiyaman";
  }
  if (/\b(sagalassos|kibyra)\b/i.test(text)) {
    return "burdur";
  }
  if (/\b(hierapolis|pamukkale|laodikeia)\b/i.test(text)) {
    return "denizli";
  }
  if (/\b(ani ören|ani harabeleri|sarıkamış)\b/i.test(text)) {
    return "kars";
  }
  if (/\b(ahlat|nemrut krater)\b/i.test(text)) {
    return "bitlis";
  }
  if (/\b(akdamar)\b/i.test(text)) {
    return "van";
  }
  if (/\b(midyat|dara antik|deyru'z-zafaran)\b/i.test(text)) {
    return "mardin";
  }
  if (/\b(hasankeyf)\b/i.test(text)) {
    return "batman";
  }
  if (/\b(hattuşa|alacahöyük)\b/i.test(text)) {
    return "corum";
  }
  if (/\b(gordion|pazaryeri)\b/i.test(text)) {
    return "ankara";
  }

  return null;
}

const POSITIVE_CULTURAL_DOMAIN_REGEX =
  /(arkeoloji|arkeolojik|kazı|antik kent|höyük|mozaik|lahit|tümülüs|nekropol|restorasyon|restore|konservasyon|müze|müzesi|müzecilik|sergi|sergisi|bienal|festival|festivali|kültür yolu|tiyatro|tiyatrosu|devlet tiyatroları|opera|bale|senfoni|filarmoni|orkestra|konser|konseri|resital|sinema|sinematek|film|yönetmen|belgesel|vizyon|kısa film|senaryo|filmekimi|cannes|berlinale|venedik film|oscar|fragman|animasyon|sinefil|altyazı|altın portakal|altın koza|film festivali|kültür merkezi|kültürel miras|tarihi eser|kültür ve turizm bakanlığı|unesco|kültür sanat|edebiyat|kitap|yazar|imza günü|kitap fuarı|yayınevi|yayıncılık|söyleşi|lansman|şiir|öykü|edebiyat ödülü|gezi rehberi|gezilecek yerler)/i;

/**
 * Checks whether an item is commercial artwork marketplace spam, non-Turkey foreign news,
 * personal essay/autobiography/review, brand PR, or non-cultural noise.
 */
export function isRejectedNonTurkishOrCommercialContent(input: {
  title: string;
  snippet?: string;
  sourceUrl?: string;
  sourceName?: string;
}): boolean {
  const title = input.title || "";
  const snippet = input.snippet || "";
  const url = (input.sourceUrl || "").toLowerCase();
  const source = (input.sourceName || "").toLowerCase();
  const titleLower = title
    .replace(/İ/g, "i")
    .replace(/I/g, "ı")
    .toLocaleLowerCase("tr-TR")
    .trim();
  const combined = `${title} ${snippet}`
    .replace(/İ/g, "i")
    .replace(/I/g, "ı")
    .toLocaleLowerCase("tr-TR");

  // 1. Commercial art marketplaces, painting sales pages, commercial bookstore product pages, e-commerce catalogs, YouTube video links
  if (
    url.includes("artmajeur.com") ||
    url.includes("saatchiart.com") ||
    url.includes("artsy.net/artwork") ||
    url.includes("etsy.com") ||
    url.includes("trendyol.com") ||
    url.includes("hepsiburada.com") ||
    url.includes("kitapyurdu.com") ||
    url.includes("idefix.com") ||
    url.includes("bkmkitap.com") ||
    url.includes("dr.com.tr/kitap") ||
    url.includes("amazon.com.tr") ||
    url.includes("kidega.com") ||
    url.includes("pandora.com.tr/kitap") ||
    url.includes("youtube.com/watch") ||
    url.includes("youtube.com/shorts") ||
    url.includes("youtu.be/") ||
    source.includes("artmajeur") ||
    /,\s*(tablo|resim|heykel|çizim|fotoğraf|baskı|dijital sanat)\s+[^,]+\s+tarafından/i.test(
      title
    )
  ) {
    return true;
  }

  // 2. Generic category index pages, ticketing homepages, or opinion columns without a specific cultural event/news
  if (
    /^kültür[- ]sanat haberleri/i.test(titleLower) ||
    /\/(kultur-sanat|sanat|etkinlikler)\/?$/i.test(url) ||
    /(maç biletleri,\s*konser biletleri|aradığın tüm maç biletleri)/i.test(combined) ||
    /\|\s*[^|]*köşe yazısı\s*$/i.test(titleLower) ||
    /\bliste şov\b/i.test(titleLower)
  ) {
    return true;
  }

  // 3. Crime, politics, sports, finance, accidents, war/conflict
  if (
    /\b(cinayet|gözaltına alındı|tutuklandı|uyuşturucu|asayiş|trafik kazası|yaralandı|öldürüldü|silahlı kavga|hırsızlık|dolandırıcılık|sarı kart|kırmızı kart|süper lig|penaltı|gol krallığı|borsa istanbul|dolar kuru|faiz kararı|ara seçimler|kongre'nin kontrolü|oy verme başladı|soykırım|bomba|saldırı|terör)\b/i.test(
      combined
    )
  ) {
    return true;
  }

  // 4. Strict domain guard: Reject autobiographies, memoirs, personal/literary essays,
  // individual book/album reviews, playlists, death anniversaries, fashion PR, and non-heritage oddities
  if (
    /(?:^|[\s"'“(])(otobiyografi|hatırat|anı kitabı|çocukluk,\s*suçluluk ve büyümek üzerine|birbirimizi hiç göremeyecekmişiz|üzerine bir deneme)(?=$|[\s.,;:!?…"'’”)])/i.test(
      combined
    ) ||
    /:\s*[^:]+,\s*[^:]+\s+ve\s+[^:]+\s+üzerine$/i.test(titleLower) ||
    /(?:^|[\s"'“(])(çocukluk|suçluluk|yalnızlık|büyümek)\s+üzerine$/i.test(
      titleLower
    ) ||
    /(?:^|[\s"'“(])(kitap incelemesi|roman incelemesi|haftanın (?:diğer )?yeni müzikleri|çalma listesi)(?=$|[\s.,;:!?…"'’”)])/i.test(
      combined
    ) ||
    /(?:^|[\s"'“(])(?:yaşa takılanlar|ne dinlesek|ne izlesek)\s*\??:/i.test(
      combined
    ) ||
    /(?:^|[\s"'“(])(vefatının üzerinden \d+ yıl geçti|ölümünün \d+\.?\s*yıl\s*dönümü|aramızdan ayrılışının \d+|kimdir,\s*hayatı ve eserleri)/i.test(
      combined
    ) ||
    /^(ne var ne yok\??|oyuncular sendikası soruyor\s*:)/i.test(titleLower) ||
    /(?:^|[\s"'“(])(tuvalden podyuma|unutulmaz defileler|moda haftası defilesi|god[iı]va,\s*\d+\.\s*y[iı]l[iı]n[iı])(?=$|[\s.,;:!?…"'’”)])/i.test(
      combined
    ) ||
    /(insan siluetindeki taşlar|belediye başkanı istanbul['’]a hayran kaldı)/i.test(
      combined
    )
  ) {
    return true;
  }

  // 5. Foreign-only news check:
  // If it mentions foreign countries/cities (Baku, Azerbaijan, Germany, USA, Ukraine, Syria, Finland, UK/London, Kazakhstan, etc.)
  // AND has NO Turkish city and NO mention of Türkiye / Türk / Anadolu, reject it!
  const detectedCity = detectTurkishCityInText(combined);
  const mentionsTurkey =
    Boolean(detectedCity) ||
    /\b(türkiye|türkiye'de|türkiye'nin|türkiye'ye|türkiye'den|anadolu|osmanlı|selçuklu|hitit|urartu|frig|likya|kültür ve turizm bakanlığı|devlet tiyatroları|devlet opera)\b/i.test(
      combined
    );

  const mentionsForeignLocation =
    /\b(bakü|baku|azerbaycan|almanya|almanya'da|ukrayna|suriye|suriye'de|finlandiya|isveç|norveç|fransa|fransa'da|paris'te|londra'da|frieze london|ingiltere'de|abd'de|amerika'da|new york'ta|rusya'da|moskova'da|iran'da|tahran'da|mısır'da|kahire'de|yunanistan'da|atina'da|italya'da|roma'da|ispanya'da|madrid'de|hollanda'da|amsterdam'da|belçika'da|avusturya'da|viyana'da|çekya|polonya|macaristan|kazakistan|kaljır|özbekistan|kırgızistan|türkmenistan|gürcistan|tiflis|erivan|bağdat|şam|beyrut|gazze|filistin|israil|japonya|tokyo|çin'de|pekin|hindistan|brezilya|arjantin'de|kanada'da|avustralya'da)\b/i.test(
      combined
    );

  const mentionsMajorCinemaCulture =
    /(altyazı\s+sinema|başka\s+sinema|filmekimi|altın\s+portakal|altın\s+koza|sinematek|vizyona\s+girecek|vizyonda)/i.test(
      `${combined} ${source}`
    ) ||
    (/(sinema|film|yönetmen|belgesel|vizyon)/i.test(combined) &&
      /\b(cannes|berlinale|venedik|oscar|bafta|locarno|saraybosna|san sebastian)\b/i.test(
        combined
      ));

  if (mentionsForeignLocation && !mentionsTurkey && !mentionsMajorCinemaCulture) {
    return true;
  }

  return false;
}

const SYSTEM_PROMPT = `Sen Türkiye kültür, sanat ve turizm platformu (Seni de Bekleriz) için uzman bir içerik sınıflandırıcısısın.
Haber başlığı, kaynak ve özetine bakarak içeriği en uygun türe sınıflandır.

ÇOK ÖNEMLİ COĞRAFİ VE PROJE BAĞLAMI FİLTRESİ:
- Platformumuz YALNIZCA TÜRKİYE sınırları içindeki veya doğrudan Türkiye ile bağlantılı kültür, sanat, arkeoloji, müze, sergi, konser, tiyatro, edebiyat, kitap/imza günü, festival ve gezi içeriklerini yayınlar.
- Bakü, Azerbaycan, ABD, Almanya, İngiltere, Fransa, Finlandiya, Ukrayna, Suriye, Kazakistan vb. yabancı ülkelerdeki yerel etkinlikleri/haberleri (Türkiye ile doğrudan bir bağı yoksa) KESİNLİKLE content_type: "skip" olarak işaretle!
- Otobiyografi, hatırat, kişisel/felsefi denemeler ("... Üzerine"), tekil yabancı müzik albüm incelemeleri, çalma listeleri ("Ne dinlesek?"), vefat yıldönümü/biyografi anmaları, soru-cevap söyleşi köşeleri, moda defileleri ve ticari marka PR kutlamalarını KESİNLİKLE content_type: "skip" olarak işaretle!
- Online kitap satış/e-ticaret ürün sayfalarını (Kitapyurdu, İdefix, D&R ürün linkleri) ve sanat galerilerinin tekil tablo/heykel/ürün satış sayfalarını ("... Tablo ... tarafından") KESİNLİKLE content_type: "skip" olarak işaretle!
- Siyaset, seçimler, savaş/çatışma, asayiş, spor ve magazin haberlerini KESİNLİKLE content_type: "skip" olarak işaretle!

Kategori Kuralları:
1. 📰 KÜLTÜR HABERİ (content_type: "news"):
   - Türkiye'deki arkeolojik kazı keşifleri ve buluntuları ("bulundu", "gün yüzüne çıkarıldı", "kazı çalışmaları")
   - Türkiye'deki restorasyon başlama/tamamlanma haberleri ("restore edildi", "açılışı yapıldı")
   - Kültür ve Turizm Bakanlığı açıklamaları, tescil kararları, ödüller, Türkiye'ye tarihi eser iadesi haberleri
   - Türkiye'deki müze ve kültür merkezi açılışları, yerel kültür politikası haberleri
   - Türkiye edebiyat dünyasından yeni kitap/yayın haberleri, edebiyat ödülleri ve yayıncılık gelişmeleri

2. 🎭 KÜLTÜR ETKİNLİĞİ (content_type: "event"):
   - Türkiye'de belirli bir gelecek/güncel tarih aralığında sahnelenen tiyatro, konser, opera, bale
   - Türkiye'deki tarihli festival, sergi açılışı, film festivali, atölye, yazar imza günü, kitap lansmanı, edebiyat söyleşisi ve kitap fuarı takvimi
   - Bilet, mekan, seans veya program içeren canlı performans duyuruları ve aylık/haftalık şehir etkinlik bültenleri

3. 🗺️ GEZİ REHBERİ & DERLEME (content_type: "article"):
   - Türkiye'deki zamansız (evergreen) gezi rehberleri ("... Gezilecek Yerler", "... Gezi Rehberi")
   - Türkiye'deki şehir, rota, antik kent veya müze tanıtım makaleleri

4. 🚫 ATLA / İLGİSİZ (content_type: "skip"):
   - Otobiyografi, deneme, kitap/albüm incelemesi, vefat yıldönümü, marka PR, moda defilesi, Türkiye dışı haberler, tablo satış sayfaları, siyaset, asayiş, spor, magazin

- category: İçerik tipine göre tek bir alt kategori slug'ı seç:
  * news için: 'arkeoloji' | 'restorasyon' | 'muze_sergi' | 'sinema' | 'tiyatro' | 'muzik' | 'edebiyat' | 'festival_haberleri' | 'kultur_sanat' | 'genel'
  * event için: 'tiyatro' | 'konser' | 'sergi' | 'festival' | 'sinema' | 'edebiyat' | 'atolye' | 'duyuru' | 'diger'
  * article için: null
  * skip için: null
- city_slug: Türkiye'nin 81 ilinden biri (örn: 'istanbul', 'adiyaman', 'sanliurfa') veya tespit edilemezse null: ${CITY_SLUGS}
- confidence: 0.0 ile 1.0 arası güven puanı

Yanıt yalnızca geçerli JSON formatında olmalıdır:
{"content_type":"news","category":"arkeoloji","city_slug":"adiyaman","confidence":0.95}`;

export function heuristicClassify(input: {
  title: string;
  snippet?: string;
  sourceUrl?: string;
  sourceName?: string;
  defaultCategory?: string | null;
}): ClassifiedDiscovery {
  if (isRejectedNonTurkishOrCommercialContent(input)) {
    return {
      content_type: "skip",
      category: null,
      city_slug: null,
      confidence: 0.98,
    };
  }

  const titleLower = (input.title || "")
    .replace(/İ/g, "i")
    .replace(/I/g, "ı")
    .toLocaleLowerCase("tr-TR");
  const text = `${input.title} ${input.snippet || ""}`
    .replace(/İ/g, "i")
    .replace(/I/g, "ı")
    .toLocaleLowerCase("tr-TR");
  const detectedCity = detectTurkishCityInText(text);

  // Require positive Turkish cultural / heritage / arts domain signal
  if (!POSITIVE_CULTURAL_DOMAIN_REGEX.test(text)) {
    return {
      content_type: "skip",
      category: null,
      city_slug: null,
      confidence: 0.9,
    };
  }

  // 1. Evergreen guide / route articles
  const isArticle =
    /(gezilecek yerler|gezi rehberi|gezi rotası|keşif rotası|müzesi rehberi|nasıl gidilir)/.test(
      text
    );
  if (isArticle) {
    return {
      content_type: "article",
      category: inferDiscoveryCategory({
        title: input.title,
        snippet: input.snippet,
        sourceName: input.sourceName,
        contentType: "article",
        sourceDefaultCategory: input.defaultCategory,
      }),
      city_slug: detectedCity,
      confidence: 0.88,
    };
  }

  // 2. Clearly news reports (archaeology, restoration, completed/past-tense events, minister statements, awards, book releases, cinema releases)
  const isStrongNews =
    /(kazı|arkeoloji|arkeolojik|antik kent|höyük|restorasyon|restore edildi|konservasyon|gün yüzüne|iade edildi|tescil|ödüller sahiplerini buldu|ödül aldı|ödülü aldı|ödül kazandı|ödüller verildi|ödülleri verildi|edebiyat ödülü|sait faik|orhan kemal|yunus nadi|cevdet kudret|sedat simavi|nobel edebiyat|yayımlandı|raflarda|sona erdi|son buldu|kapanış yaptı|perdesini kapattı|perde kapattı|dolu final|senfonik final|muhteşem final|görkemli final|unutulmaz final|coşkulu final|final yaptı|salon doldu|dakikalarca sürdü|ayakta alkışlandı|alkışlandı|büyüledi|coşturdu|damga vurdu|yankı uyandırdı|sahnedeydi|yönetimine devrediliyor|ziyaretçi rekoru|müze ve sergi alanı oluyor|merkezlerine dönüşecek|sahne aldı|gösteri yaptı|hayranlarıyla buluştu|kutladı|vizyona giriyor|vizyonda|fragmanı yayınlandı|kısa film yarışması)/.test(
      titleLower
    ) || /^bakan\s+[a-zçğıöşü]+\s*:/.test(titleLower);

  if (isStrongNews) {
    return {
      content_type: "news",
      category: inferDiscoveryCategory({
        title: input.title,
        snippet: input.snippet,
        sourceName: input.sourceName,
        contentType: "news",
        sourceDefaultCategory: input.defaultCategory,
      }),
      city_slug: detectedCity,
      confidence: 0.9,
    };
  }

  // 3. Concrete upcoming/active cultural events, exhibitions, or author signings (must appear in title and pass isNonEventTitle)
  const isTitleEvent =
    !isNonEventTitle(input.title) &&
    /(sergi|sergisi|sergileri|konser|konseri|konserleri|festival|festivali|tiyatro|tiyatrosu|bale|opera|resital|resitali|prömiyer|etkinlik takvimi|etkinlik programı|etkinlik ajandası|turnesi|şenlik|imza günü|imza ve söyleşi|imza programı|kitap fuarı|yazar söyleşisi|kitap lansmanı)/.test(
      titleLower
    );

  const resolvedType: "news" | "event" = isTitleEvent ? "event" : "news";

  return {
    content_type: resolvedType,
    category: inferDiscoveryCategory({
      title: input.title,
      snippet: input.snippet,
      sourceName: input.sourceName,
      contentType: resolvedType,
      sourceDefaultCategory: input.defaultCategory,
    }),
    city_slug: detectedCity,
    confidence: 0.85,
  };
}

function normalizeClassifiedContentType(
  rawType: string | undefined,
  title: string
): ClassifiedDiscovery["content_type"] {
  const validTypes = ["news", "event", "article", "skip"] as const;
  let contentType: ClassifiedDiscovery["content_type"] = validTypes.includes(
    rawType as any
  )
    ? (rawType as ClassifiedDiscovery["content_type"])
    : "news";

  // Guard: If AI classified a completed news headline, non-event, or minister statement as "event", downgrade to "news"
  if (contentType === "event") {
    const t = (title || "")
      .replace(/İ/g, "i")
      .replace(/I/g, "ı")
      .toLocaleLowerCase("tr-TR");
    if (
      isNonEventTitle(title) ||
      ((t.includes("sona erdi") ||
        t.includes("dolu final") ||
        t.includes("ödüller sahiplerini buldu") ||
        t.includes("yönetimine devrediliyor") ||
        /^bakan\s+[a-zçğıöşü]+\s*:/.test(t)) &&
        !t.includes("sergi"))
    ) {
      contentType = "news";
    }
  }

  return contentType;
}

export async function classifyDiscoveryItem(input: {
  title: string;
  snippet: string;
  sourceName: string;
  sourceUrl?: string;
  defaultCategory?: string | null;
}): Promise<ClassifiedDiscovery> {
  if (isRejectedNonTurkishOrCommercialContent(input)) {
    return {
      content_type: "skip",
      category: null,
      city_slug: null,
      confidence: 0.99,
    };
  }

  try {
    const userPrompt = [
      `Kaynak: ${input.sourceName}`,
      input.sourceUrl ? `URL: ${input.sourceUrl}` : null,
      `Başlık: ${input.title}`,
      `Özet: ${input.snippet.slice(0, 1500)}`,
    ]
      .filter(Boolean)
      .join("\n");

    const parsed = await callGeminiJson<ClassifiedDiscovery>({
      systemPrompt: SYSTEM_PROMPT,
      userPrompt,
      temperature: 0.1,
      tier: "fast",
      thinking: "minimal",
    });

    const contentType = normalizeClassifiedContentType(
      parsed.content_type,
      input.title
    );

    const verifiedCity =
      detectTurkishCityInText(`${input.title} ${input.snippet}`) ||
      parsed.city_slug ||
      null;

    const resolvedCategory =
      contentType === "skip"
        ? null
        : parsed.category
        ? normalizeDiscoveryCategory(parsed.category, contentType)
        : inferDiscoveryCategory({
            title: input.title,
            snippet: input.snippet,
            sourceName: input.sourceName,
            contentType,
            sourceDefaultCategory: input.defaultCategory,
          });

    return {
      content_type: contentType,
      category: resolvedCategory,
      city_slug: contentType === "skip" ? null : verifiedCity,
      confidence: parsed.confidence ?? 0.7,
    };
  } catch {
    return heuristicClassify(input);
  }
}

export type BatchClassifyInput = {
  id: string | number;
  title: string;
  snippet: string;
  sourceName: string;
  sourceUrl?: string;
  defaultCategory?: string | null;
};

const BATCH_SYSTEM_PROMPT = `Sen Türkiye kültür, sanat, tarih ve turizm platformu (Seni de Bekleriz) için uzman bir içerik sınıflandırıcısısın.
Sana verilen içerik listesini incele ve her bir öğeyi JSON dizisi olarak sınıflandır.

ÇOK ÖNEMLİ FİLTRE KURALLARI:
- YALNIZCA TÜRKİYE İLE İLGİLİ (veya Türk vizyon / uluslararası büyük sinema ödülleri / kültür gündemiyle doğrudan ilgili) içerikleri kabul et!
- Otobiyografi, hatırat, kişisel/felsefi denemeler ("... Üzerine"), tekil kitap/roman/yabancı müzik albüm incelemeleri, çalma listeleri ("Ne dinlesek?"), vefat yıldönümü/biyografi anmaları, soru-cevap köşeleri, moda defileleri ve ticari marka PR kutlamalarını KESİNLİKLE content_type: "skip" yap!
- Sanat galerilerinin veya ArtMajeur gibi sitelerin tablo/heykel/ürün satış sayfalarını ("... Tablo ... tarafından") KESİNLİKLE content_type: "skip" yap!
- Siyasi seçimler, parti tartışmaları, savaş/çatışma, asayiş, spor ve magazin haberlerini KESİNLİKLE content_type: "skip" yap!

Kategori Kuralları:
1. 📰 KÜLTÜR HABERİ (content_type: "news"):
   - sinema: Vizyon, yönetmen, film festivali haberleri, belgesel, kısa film
   - tiyatro: Devlet/Şehir Tiyatroları, özel tiyatrolar, opera, bale, sahne haberleri
   - muzik: Senfoni, filarmoni, orkestra, konser ve müzik gündemi haberleri
   - arkeoloji: Kazı keşifleri, antik kent buluntuları
   - restorasyon: Restorasyon, tarihi miras, eser iadesi, tescil
   - muze_sergi: Müze ve sergi haberleri
   - edebiyat: Yeni kitaplar, yayıncılık, edebiyat ödülleri
   - festival_haberleri: Festival haberleri ve değerlendirmeleri
   - kultur_sanat: Kültür politikası ve genel sanat haberleri
   - genel: Diğer kültür haberleri
2. 🎭 KÜLTÜR ETKİNLİĞİ (content_type: "event"):
   - tiyatro, konser, sergi, festival, sinema (film gösterimi/festivali), edebiyat (imza günü, kitap fuarı, söyleşi), atolye (sanat atölyesi, panel, konferans, küratör turu), duyuru, diger
3. 🗺️ GEZİ REHBERİ & DERLEME (content_type: "article"): category: null
4. 🚫 ATLA / İLGİSİZ (content_type: "skip"): category: null

Kurallar:
- city_slug: Türkiye'nin 81 ilinden biri (örn: 'istanbul', 'adiyaman', 'sanliurfa') veya tespit edilemezse null: ${CITY_SLUGS}
- confidence: 0.0 ile 1.0 arası güven puanı

Yanıt SADECE JSON dizisi formatında olmalıdır:
[
  {"id": 0, "content_type": "news", "category": "sinema", "city_slug": "istanbul", "confidence": 0.95}
]`;

export async function classifyDiscoveryBatch(
  items: BatchClassifyInput[]
): Promise<Map<string | number, ClassifiedDiscovery>> {
  const result = new Map<string | number, ClassifiedDiscovery>();
  if (items.length === 0) return result;

  // Pre-filter obvious non-Turkish or commercial items before calling AI
  const remainingItems: BatchClassifyInput[] = [];
  for (const item of items) {
    if (isRejectedNonTurkishOrCommercialContent(item)) {
      result.set(item.id, {
        content_type: "skip",
        category: null,
        city_slug: null,
        confidence: 0.99,
      });
    } else {
      remainingItems.push(item);
    }
  }

  if (remainingItems.length === 0) return result;

  const userPrompt = JSON.stringify(
    remainingItems.map((item) => ({
      id: item.id,
      source: item.sourceName,
      title: item.title,
      snippet: (item.snippet || "").slice(0, 300),
    })),
    null,
    2
  );

  try {
    const parsed = await callGeminiJson<
      Array<{
        id: string | number;
        content_type: string;
        category?: string | null;
        city_slug?: string | null;
        confidence?: number;
      }>
    >({
      systemPrompt: BATCH_SYSTEM_PROMPT,
      userPrompt,
      temperature: 0.1,
      tier: "fast",
      thinking: "minimal",
    });

    if (Array.isArray(parsed)) {
      for (const entry of parsed) {
        const orig = remainingItems.find((r) => r.id === entry.id);
        const contentType = normalizeClassifiedContentType(
          entry.content_type,
          orig?.title || ""
        );

        const verifiedCity = orig
          ? detectTurkishCityInText(`${orig.title} ${orig.snippet}`) ||
            entry.city_slug ||
            null
          : entry.city_slug ?? null;

        const deterministicCat = orig
          ? inferDiscoveryCategory({
              title: orig.title,
              snippet: orig.snippet,
              sourceName: orig.sourceName,
              contentType: contentType === "skip" ? "news" : contentType,
              sourceDefaultCategory: orig.defaultCategory,
            })
          : null;

        const resolvedCategory =
          contentType === "skip"
            ? null
            : deterministicCat === "sinema"
            ? "sinema"
            : entry.category
            ? normalizeDiscoveryCategory(entry.category, contentType)
            : deterministicCat;

        result.set(entry.id, {
          content_type: contentType,
          category: resolvedCategory,
          city_slug: contentType === "skip" ? null : verifiedCity,
          confidence:
            typeof entry.confidence === "number" ? entry.confidence : 0.75,
        });
      }
    }
  } catch {
    for (const item of remainingItems) {
      result.set(item.id, heuristicClassify(item));
    }
    return result;
  }

  // Fill in any missed items with heuristics
  for (const item of remainingItems) {
    if (!result.has(item.id)) {
      result.set(item.id, heuristicClassify(item));
    }
  }

  return result;
}
