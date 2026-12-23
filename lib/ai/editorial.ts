/**
 * Editoryal katman: kurumsal Türkçe yazım rehberi, tarih bağlamı ve
 * AI çıktısı için deterministik kalite denetimi.
 *
 * Haber, etkinlik ve rehber üreticileri aynı kuralları buradan paylaşır; böylece
 * istemler arasında çelişki (ör. bir istemde yasak olan şablon başlığın diğerinde
 * zorunlu tutulması) oluşmaz.
 */

import {
  cleanPublisherText,
  normalizeAllCapsWords,
  stripTrailingSourceAttribution,
} from "@/lib/ai/clean-publisher";

const TR_TIMEZONE = "Europe/Istanbul";

const TR_MONTH_NAMES = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
];

/** Türkiye saatine göre { year, month (0-11), day, weekday } döndürür. */
export function getIstanbulDateParts(now: Date = new Date()) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: TR_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const [y, m, d] = fmt.format(now).split("-").map((n) => parseInt(n, 10));
  const weekday = new Intl.DateTimeFormat("tr-TR", {
    timeZone: TR_TIMEZONE,
    weekday: "long",
  }).format(now);
  return { year: y, month: m - 1, day: d, weekday };
}

export function formatTurkishDate(date: Date): string {
  const p = getIstanbulDateParts(date);
  return `${p.day} ${TR_MONTH_NAMES[p.month]} ${p.year}`;
}

/**
 * Modele "bugün" bilgisini verir. Bu olmadan model yılı bilmez; "18 Ekim" gibi
 * yılsız tarihleri, "dün açıldı" gibi göreli ifadeleri yanlış çözer.
 */
export function buildDateContext(input?: {
  now?: Date;
  sourcePublishedAt?: string | null;
}): string {
  const now = input?.now || new Date();
  const p = getIstanbulDateParts(now);
  const iso = `${p.year}-${String(p.month + 1).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
  const lines = [
    `BUGÜNÜN TARİHİ: ${p.day} ${TR_MONTH_NAMES[p.month]} ${p.year}, ${p.weekday} (Türkiye saati, ISO: ${iso}).`,
  ];

  if (input?.sourcePublishedAt) {
    const pub = new Date(input.sourcePublishedAt);
    if (!Number.isNaN(pub.getTime())) {
      lines.push(
        `KAYNAĞIN YAYIN TARİHİ: ${formatTurkishDate(pub)}. Kaynaktaki "dün", "bugün", "geçen hafta", "bu akşam" gibi göreli ifadeleri bu tarihe göre mutlak tarihe çevir.`
      );
    }
  }

  lines.push(
    `Yılı belirtilmemiş tarihlerde, tarih bugünden 60 günden daha eskiye düşüyorsa bir sonraki yılı (${p.year + 1}) kullan; aksi halde ${p.year} yılını kullan.`
  );
  return lines.join("\n");
}

/**
 * Yılsız gün-ay ifadesi için yıl tahmini: bugünden 60 günden fazla geride
 * kalıyorsa (ör. Kasım'da "5 Ocak") bir sonraki yıl kabul edilir.
 */
export function inferEventYear(month: number, day: number, now: Date = new Date()): number {
  const p = getIstanbulDateParts(now);
  const today = Date.UTC(p.year, p.month, p.day);
  const candidate = Date.UTC(p.year, month, day);
  const diffDays = (candidate - today) / 86_400_000;
  return diffDays < -60 ? p.year + 1 : p.year;
}

export const CORPORATE_STYLE_GUIDE = `KURUMSAL YAZIM REHBERİ (Seni de Bekleriz Yayın İlkeleri)
1. Dil ve ton: Nesnel, üçüncü tekil şahıs haber dili. "Biz", "siz", "sizleri bekliyor", "kaçırmayın" gibi hitaplar, ünlem işareti ve reklam dili kullanılmaz.
2. Doğruluk: Yalnızca kaynakta yer alan bilgiler kullanılır. Kaynakta olmayan kişi, tarih, sayı, unvan, alıntı, mekân özelliği veya ulaşım bilgisi UYDURULMAZ. Bilgi eksikse o konu hiç yazılmaz; "bilgi verilmedi" gibi dolgu cümleleri kurulmaz.
3. Alıntılar: Yalnızca kaynakta geçen ifadeler, tırnak içinde ve konuşanın adı-unvanıyla birlikte aktarılır. Kaynakta alıntı yoksa alıntı üretilmez.
4. Özel adlar: Kurum ve kişi adları ilk geçişte tam ve unvanıyla yazılır (ör. "Kültür ve Turizm Bakanlığı", "Kazı Başkanı Doç. Dr. ..."); sonraki geçişlerde kısaltılabilir.
5. Yazım (TDK) ve Rakamlar: Tarihler "15 Kasım 2026", saatler "20.30" biçiminde; yaş, yıl, süre, adet, tutar ve ölçü verileri HER ZAMAN rakamla yazılır ("96 yaşında", "1955 yılında", "70 yıl", "1.800 yıllık" — ASLA "doksan altı" veya "bin dokuz yüz elli beş" diye yazıyla uzatılmaz). Bağlaç olan "de/da" ve soru eki "mi" ayrı yazılır; özel adlara gelen ekler kesme işaretiyle ayrılır (İstanbul'da, AKM'de); oranlar metin içinde "yüzde 25" biçiminde yazılır.
6. Cümle ve Paragraf Ritmi: Cümleler ortalama 15-25 kelime, tek ana bilgi taşır; kısa ve orta uzunlukta cümlelerle doğal bir insan ritmi kurulur. Paragraflar 2-4 cümle (yaklaşık 220-450 karakter) uzunluğunda ferah tutulur; 550 karakteri aşan "duvar paragraf" yazılmaz. Aynı bilgi farklı cümlelerle tekrarlanmaz; paragraflar birbirinin özeti olmaz.
7. Değer yargısı: "muhteşem", "eşsiz", "büyüleyici", "benzersiz", "göz kamaştırıcı" gibi övgü sıfatları ve "adeta zaman yolculuğu", "unutulmaz bir deneyim", "nefes kesen" gibi klişeler kullanılmaz. Önem vurgusu somut veriyle (yaş, boyut, ilk olma, ziyaretçi sayısı) yapılır.
8. Kapanış: Metin "Sonuç olarak", "Özetle", "Unutmamak gerekir ki" gibi kalıplarla bitirilmez; son paragraf da bilgi taşır.
9. Kaynak atfı: Ajans dateline'ı ("İSTANBUL (AA) -") ve "muhabirine konuşan" kalıpları kullanılmaz. Gerektiğinde bilginin sahibi kurum açıkça belirtilir ("Bakanlıktan yapılan açıklamaya göre").
10. Editoryal Tipografi ve Vurgu Standardı:
   - Kalın vurgu (**...**): Gözle tarayan okur için metnin kilit dönüm noktalarını (kritik tarih, önemli kurum/mekân, rekor/rakam, temel karar) ÖLÇÜLÜ biçimde vurgula (haberlerde 3-6, rehberlerde 5-9, etkinliklerde 2-4 kez). Asla tüm cümleyi kalın yapma ve başlık taklidi için kullanma.
   - İtalik (*...*): Film, kitap, roman, tiyatro oyunu, opera, bale, sergi, albüm, tablo ve dergi adları ile sanatsal/yabancı terimleri (*Hacı Murat*, *Fındıkkıran*, *retrospektif*, *prömiyer*, *enstalasyon*) italik yaz.
   - Tırnak (“...”) ve Alıntı Bloğu (>): Yalnızca kaynakta gerçekten yer alan doğrudan konuşmaları Türkçe tipografik tırnak içinde (“...”) aktar. Kaynakta güçlü ve en az bir tam cümlelik bir yetkili/sanatçı/küratör demeci varsa, metinde 1 adet öne çıkan blok alıntı (> “...” — Ad Soyad, Unvan) olarak ayrıştır. Kaynakta demeç yoksa ASLA sahte alıntı uydurma.
   - Listeler (- ): Yalnızca program akışı, ödül listesi veya rota durakları gibi gerçekten maddeleşmeyi hak eden somut bilgilerde 3-5 maddelik kısa liste kullanılabilir; dolgu listesi yasaktır.
   - Yasaklar: H1 (#), ham HTML, kalın başlık taklidi ve emoji kullanılmaz.`;

/** Kalıp/şablon alt başlıklar — hiçbir üreticide kullanılmamalı. */
export const TEMPLATE_HEADING_PATTERNS: RegExp[] = [
  /^(detaylar|gelişmeler|sonuç|özet|tarihçe|giriş|açıklamalar|önemli bilgiler|genel bilgiler)$/i,
  /^kaynak(lar|ça)?( ve (açıklamalar|detaylar))?$/i,
  /^kaynak ve detaylar$/i,
  /^program ve katılım/i,
  /^program akışı ve sanatsal etkinlikler$/i,
  /^kültürel bağlam ve öne çıkan başlıklar$/i,
  /^sergi seçkisi ve ziyaret bilgileri$/i,
  /^arkeolojik bulgular ve bilimsel inceleme$/i,
  /^restorasyon süreci ve mimari koruma$/i,
  /^etkinlik ve sahne detayları$/i,
  /^sanatçılar ve kadro$/i,
  /^mekân? ve katılım rehberi$/i,
  /^editör notu/i,
  /^(?:[a-zçğıöşü\s]{0,30}\s+)?hakkında merak edilenler$/i,
  /^(?:adayların\s+)?merak ettiği sorular$/i,
  /^merak edilenler$/i,
  /^(?:sergi\s+|bienal\s+)?(?:ziyaretçiler|katılımcılar) için pratik bilgiler$/i,
  /detayları$/i,
  /^gelişmeler ve /i,
];

export const CLICHE_PATTERNS: RegExp[] = [
  /\badeta\b/i,
  /büyüleyici/i,
  /göz kamaştır/i,
  /unutulmaz bir (deneyim|akşam|gece|yolculuk)/i,
  /zaman yolculuğu/i,
  /nefes kesen/i,
  /\beşsiz bir\b/i,
  /kaçırılmaması gereken/i,
  /kaçırmayın/i,
  /sizleri bekliyor/i,
  /dört gözle/i,
  /hiç şüphesiz/i,
  /\bsonuç olarak\b/i,
  /\bözetle\b/i,
  /unutmamak gerekir/i,
  /muhteşem/i,
  /büyülü bir/i,
  /ruhunu (yansıt|taşı)/i,
];

const AGENCY_IN_TITLE = /\b(AA|İHA|IHA|DHA|ANKA|Anadolu Ajansı|Reuters|AFP|Hürriyet|Sabah|Milliyet|Sözcü|Habertürk)\b/;
const PLACEHOLDER_PATTERN = /(\[[^\]]{2,40}\]\(?(?!http)|lorem ipsum|XXX|\{\{|\bTODO\b|\[(şehir|tarih|isim|mekan|mekân)\])/i;

export function countWords(text: string): number {
  return (text || "").split(/\s+/).filter(Boolean).length;
}

function normalizeForShingles(text: string): string[] {
  return (text || "")
    .toLocaleLowerCase("tr-TR")
    .replace(/[#*_>`"'“”‘’«»()\[\]]/g, " ")
    .replace(/[^a-z0-9çğıöşüâîû\s]/gi, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * İçeriğin kaynaktan birebir kopyalanma oranı (6 kelimelik dizilerin örtüşmesi).
 * 0 = tamamen özgün, 1 = tamamen kopya.
 */
export function measureCopyRatio(content: string, source: string, n = 6): number {
  const c = normalizeForShingles(content);
  const s = normalizeForShingles(source);
  if (c.length < n || s.length < n) return 0;
  const sourceSet = new Set<string>();
  for (let i = 0; i <= s.length - n; i++) sourceSet.add(s.slice(i, i + n).join(" "));
  let total = 0;
  let shared = 0;
  for (let i = 0; i <= c.length - n; i++) {
    total += 1;
    if (sourceSet.has(c.slice(i, i + n).join(" "))) shared += 1;
  }
  return total === 0 ? 0 : shared / total;
}

/**
 * İçerikte (tırnak içi doğrudan alıntılar hariç) kaynak metinle ardışık birebir
 * örtüşen en uzun kelime dizisinin uzunluğunu döndürür.
 */
export function findLongestVerbatimRun(content: string, source: string): number {
  const withoutQuotes = (content || "").replace(/[“"][^”"]{0,400}[”"]/g, " ");
  const c = normalizeForShingles(withoutQuotes);
  const s = normalizeForShingles(source);
  if (c.length === 0 || s.length === 0) return 0;

  const positions = new Map<string, number[]>();
  for (let j = 0; j < s.length; j++) {
    const word = s[j];
    const list = positions.get(word);
    if (list) list.push(j);
    else positions.set(word, [j]);
  }

  let best = 0;
  let active = new Map<number, number>();
  for (let i = 0; i < c.length; i++) {
    const word = c[i];
    const idxList = positions.get(word);
    if (!idxList) {
      active = new Map();
      continue;
    }
    const next = new Map<number, number>();
    for (const j of idxList) {
      const len = (active.get(j - 1) || 0) + 1;
      next.set(j, len);
      if (len > best) best = len;
    }
    active = next;
  }

  return best;
}

export type VerbatimCopyCheck = {
  copyRatio: number;
  longestRun: number;
  isCopied: boolean;
  isBorderline: boolean;
};

/**
 * Üretilen metnin kaynak metinden birebir kopyalanıp kopyalanmadığını denetler.
 * Kısa özet/başlık (<25 kelime) girdilerinde yanlış pozitif üretmez.
 */
export function detectVerbatimCopying(
  content: string,
  source?: string
): VerbatimCopyCheck {
  if (!source) {
    return { copyRatio: 0, longestRun: 0, isCopied: false, isBorderline: false };
  }
  const cWords = normalizeForShingles(content);
  const sWords = normalizeForShingles(source);
  if (cWords.length < 18 || sWords.length < 18) {
    return { copyRatio: 0, longestRun: 0, isCopied: false, isBorderline: false };
  }

  const copyRatio = measureCopyRatio(content, source, 6);
  const longestRun = findLongestVerbatimRun(content, source);
  const isCopied = copyRatio > 0.25 || longestRun >= 14;
  const isBorderline = isCopied || copyRatio > 0.16 || longestRun >= 10;
  return {
    copyRatio: Math.round(copyRatio * 100) / 100,
    longestRun,
    isCopied,
    isBorderline,
  };
}

/**
 * Kaynak metnin zenginliğine göre Google SEO ve Türk okuru için hedef uzunluk.
 * Kaynak kısa olsa bile taban hedef en az 360 kelime (~2.600 karakter) tutulur.
 */
export function resolveTargetLength(
  requested: { min: number; max: number },
  sourceWordCount: number
): { min: number; max: number; thinSource: boolean } {
  const safeFloorMin = requested.min < 300 ? requested.min : 360;
  if (sourceWordCount < 150) {
    return {
      min: Math.max(safeFloorMin, Math.min(380, requested.min)),
      max: Math.max(520, Math.min(560, requested.max)),
      thinSource: true,
    };
  }
  if (sourceWordCount < 300) {
    return {
      min: Math.max(safeFloorMin, Math.min(420, requested.min)),
      max: Math.max(560, Math.min(620, requested.max)),
      thinSource: true,
    };
  }
  const cap = Math.max(550, Math.round(sourceWordCount * 1.5));
  return {
    min: Math.max(safeFloorMin, Math.min(requested.min, Math.round(cap * 0.75))),
    max: Math.min(requested.max, Math.max(600, cap)),
    thinSource: false,
  };
}

const NARRATIVE_HEADING_VERB_REGEX =
  /\b(dedi|belirtti|söyledi|devam\s+etti|gösterdi|ediyoruz|hedefliyoruz|şöyle\s+konuştu|bulundu|açıkladı|katıldı|sona\s+erdi|başladı|açıldı|yapıldı|planlıyoruz)\b/i;

function normalizeTitleComparisonKey(text: string): string {
  return (text || "")
    .toLocaleLowerCase("tr-TR")
    .replace(/[^a-z0-9çğıöşü]/g, "");
}

function convertStraightQuotesInMarkdown(md: string): string {
  // Protect fenced code blocks, inline code spans, and markdown images/links
  return md
    .split(/(```[\s\S]*?```|`[^`\n]+`|!\[[^\]]*\]\([^)]+\)|\[[^\]]*\]\([^)]+\))/g)
    .map((segment, index) => {
      // Odd indices are protected spans
      if (index % 2 === 1 || !segment.includes('"')) return segment;

      return segment
        .split(/\n{2,}/)
        .map((block) => {
          if (!block.includes('"')) return block;
          let inQuote = false;
          let out = "";
          for (let i = 0; i < block.length; i += 1) {
            const ch = block[i];
            if (ch === '"') {
              if (!inQuote) {
                out += "“";
                inQuote = true;
              } else {
                out += "”";
                inQuote = false;
              }
            } else {
              out += ch;
            }
          }
          // If an odd/unmatched quote stayed open at block end, keep safe by reverting only if single
          return out;
        })
        .join("\n\n");
    })
    .join("");
}

/** Model çıktısındaki biçim kusurlarını deterministik olarak düzeltir. */
export function polishMarkdown(
  md: string,
  title?: string,
  sourceName?: string
): string {
  if (!md) return "";
  let out = md
    .replace(/\r\n/g, "\n")
    // Strip WordPress / HTML comments
    .replace(/<!--[\s\S]*?-->/g, "")
    // Strip active tags first
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "")
    // Preserve semantic editorial formatting from HTML before stripping remaining HTML tags
    .replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner: string) => {
      const cleaned = inner
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/p>/gi, "\n")
        .replace(/<\/?[a-z][a-z0-9-]*(?:\s+[^>]*)?>/gi, "")
        .trim();
      if (!cleaned) return "";
      const quotedLines = cleaned
        .split(/\n+/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => `> ${l}`)
        .join("\n");
      return `\n\n${quotedLines}\n\n`;
    })
    .replace(
      /<(?:strong|b)\b[^>]*>([^<\n]{2,120})<\/(?:strong|b)>/gi,
      (_, inner: string) => {
        const t = inner.trim();
        return t ? `**${t}**` : "";
      }
    )
    .replace(
      /<(?:em|i)\b[^>]*>([^<\n]{2,120})<\/(?:em|i)>/gi,
      (_, inner: string) => {
        const t = inner.trim();
        return t ? `*${t}*` : "";
      }
    )
    // Convert block/break HTML tags into Markdown newlines before stripping remaining HTML
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|section|article|li|h[1-6])>/gi, "\n\n")
    .replace(/<a\b[^>]*>([\s\S]*?)<\/a>/gi, "$1")
    .replace(/<\/?[a-z][a-z0-9-]*(?:\s+[^>]*)?>/gi, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&ndash;/gi, "–")
    .replace(/&mdash;/gi, "—")
    .replace(/&rsquo;/gi, "’")
    .replace(/&lsquo;/gi, "‘")
    .replace(/&rdquo;/gi, "”")
    .replace(/&ldquo;/gi, "“")
    .replace(/&hellip;/gi, "…")
    .replace(/&#(\d+);/g, (_, code) => {
      const n = parseInt(code, 10);
      return Number.isFinite(n) && n > 0 ? String.fromCodePoint(n) : "";
    });

  // Başlığın içerikte H1 / ilk satır olarak tekrarlanması
  out = out.replace(/^\s*#\s+[^\n]+\n+/, (m) => {
    if (!title) return "";
    return m.toLocaleLowerCase("tr-TR").includes(title.slice(0, 20).toLocaleLowerCase("tr-TR")) ? "" : m;
  });
  // Kalan H1 ve H4+ başlıkları H2/H3'e çek
  out = out.replace(/^#[ \t]+/gm, "## ").replace(/^#{4,6}[ \t]+/gm, "### ");
  // "**Başlık**" tek satırlık kalın başlık taklidini H2'ye çevir
  out = out.replace(/^\*\*([^*\n]{6,90})\*\*[ \t]*$/gm, "## $1");
  // Başlık içindeki kalın işaretleri ve sondaki iki noktayı temizle (satır sonu \n korunmalı!)
  out = out.replace(/^(#{2,3})[ \t]+\**([^*\n:]+?):?\**:?[ \t]*$/gm, "$1 $2");
  // Ajans dateline'ı ile başlayan paragraflar
  out = out.replace(
    /^[A-ZÇĞİÖŞÜ][A-ZÇĞİÖŞÜa-zçğıöşü\s]{1,24}\s*\((AA|İHA|IHA|DHA|ANKA)\)\s*[-–—:]+\s*/gm,
    ""
  );

  // First demote narrative-sentence headings so they are not treated as orphan headings
  const normTitle = title ? normalizeTitleComparisonKey(cleanPublisherText(title)) : "";
  const blocks = out.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const seen = new Set<string>();
  const unique: string[] = [];

  for (const b of blocks) {
    if (
      /^(?:Etkinlik Adı|Başlangıç Tarihi \(ISO\)|Bitiş Tarihi \(ISO\)|Mekân \/ Sahne|Şehir \/ Konum|Bilet Bağlantısı):/i.test(
        b
      )
    ) {
      continue;
    }
    const hMatch = b.match(/^(#{2,3})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1];
      const rawH = hMatch[2].replace(/\*\*/g, "").replace(/:+\s*$/, "").trim();
      const cleanedH = normalizeAllCapsWords(cleanPublisherText(rawH));
      const normH = normalizeTitleComparisonKey(cleanedH);

      // Drop template headings, tiny stubs, or headings repeating the article title
      if (
        !cleanedH ||
        cleanedH.length < 8 ||
        TEMPLATE_HEADING_PATTERNS.some((p) => p.test(cleanedH)) ||
        (normTitle.length >= 16 && (normH === normTitle || normH.includes(normTitle)))
      ) {
        continue;
      }

      // If an HTML heading tag captured a narrative sentence or quote, demote it to a normal paragraph
      if (
        /[.…?!]$/.test(cleanedH) ||
        /^["“‘(\[]/.test(cleanedH) ||
        NARRATIVE_HEADING_VERB_REGEX.test(cleanedH) ||
        cleanedH.length > 95
      ) {
        const key = cleanedH.toLocaleLowerCase("tr-TR").replace(/\s+/g, " ").slice(0, 160);
        if (!seen.has(key)) {
          seen.add(key);
          unique.push(cleanedH);
        }
        continue;
      }

      // Never place a heading before the introductory lead paragraph
      if (unique.length === 0) {
        continue;
      }

      // Collapse consecutive headings by keeping the more specific latest heading
      if (/^#{2,3}\s/.test(unique[unique.length - 1])) {
        unique.pop();
      }

      unique.push(`${level} ${cleanedH}`);
      continue;
    }

    const key = b.toLocaleLowerCase("tr-TR").replace(/\s+/g, " ").slice(0, 160);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(b);
  }

  // Sonda başlık kalmışsa (altı boş) at
  while (unique.length > 0 && /^#{2,3}\s/.test(unique[unique.length - 1])) unique.pop();

  const joined = unique.join("\n\n").replace(/[ \t]+\n/g, "\n").trim();
  const stripped = stripTrailingSourceAttribution(joined, title, sourceName);
  return convertStraightQuotesInMarkdown(stripped);
}

export type QualityIssue = {
  code: string;
  severity: "critical" | "minor";
  message: string;
};

export type QualityReport = {
  score: number;
  passed: boolean;
  wordCount: number;
  copyRatio: number;
  issues: QualityIssue[];
};

function headingTexts(md: string): string[] {
  return Array.from(md.matchAll(/^#{2,3}\s+(.+)$/gm)).map((m) => m[1].trim());
}

function buildReport(issues: QualityIssue[], wordCount: number, copyRatio: number): QualityReport {
  const penalty = issues.reduce((acc, i) => acc + (i.severity === "critical" ? 25 : 8), 0);
  const score = Math.max(0, 100 - penalty);
  return {
    score,
    passed: !issues.some((i) => i.severity === "critical") && score >= 60,
    wordCount,
    copyRatio: Math.round(copyRatio * 100) / 100,
    issues,
  };
}

function commonTextIssues(content: string, sourceText: string | undefined): {
  issues: QualityIssue[];
  copyRatio: number;
} {
  const issues: QualityIssue[] = [];

  const clicheHits = CLICHE_PATTERNS.filter((p) => p.test(content)).length;
  if (clicheHits >= 3) {
    issues.push({ code: "cliches", severity: "critical", message: `${clicheHits} adet klişe/övgü kalıbı kullanılmış` });
  } else if (clicheHits > 0) {
    issues.push({ code: "cliches", severity: "minor", message: `${clicheHits} adet klişe/övgü kalıbı kullanılmış` });
  }

  const templateHeadings = headingTexts(content).filter((h) =>
    TEMPLATE_HEADING_PATTERNS.some((p) => p.test(h))
  );
  if (templateHeadings.length > 0) {
    issues.push({
      code: "template_headings",
      severity: "critical",
      message: `Şablon alt başlık: ${templateHeadings.map((h) => `"${h}"`).join(", ")}`,
    });
  }

  if (/<\/?[a-z][^>]*>/i.test(content)) {
    issues.push({ code: "raw_html", severity: "minor", message: "Metinde ham HTML etiketi var" });
  }
  if (PLACEHOLDER_PATTERN.test(content)) {
    issues.push({ code: "placeholder", severity: "critical", message: "Metinde doldurulmamış yer tutucu var" });
  }
  // Alıntı dışındaki ünlemler reklam dilidir
  const withoutQuotes = content.replace(/[“"][^”"]{0,300}[”"]/g, " ");
  if (/[a-zçğıöşü0-9]!(\s|$)/i.test(withoutQuotes)) {
    issues.push({ code: "exclamation", severity: "minor", message: "Ünlem işareti kullanılmış (reklam dili)" });
  }

  const copyCheck = detectVerbatimCopying(content, sourceText);
  const copyRatio = copyCheck.copyRatio;
  if (copyCheck.isCopied) {
    issues.push({
      code: "copied",
      severity: "critical",
      message: `Metin kaynaktan birebir kopya (%${Math.round(copyRatio * 100)} örtüşme, en uzun ardışık ${copyCheck.longestRun} kelime)`,
    });
  } else if (copyCheck.isBorderline) {
    issues.push({
      code: "copied",
      severity: "minor",
      message: `Metin kaynakla fazla örtüşüyor (%${Math.round(copyRatio * 100)}, en uzun ardışık ${copyCheck.longestRun} kelime)`,
    });
  }

  return { issues, copyRatio };
}

export function checkEditorialTypography(
  content: string,
  minWordsForFormattingCheck: number
): QualityIssue[] {
  const issues: QualityIssue[] = [];
  if (!content) return issues;

  const wc = countWords(content);
  const strongCount = (content.match(/\*\*[^*\n]{2,120}\*\*/g) || []).length;
  const italicCount = (content.match(/(?<!\*)\*(?!\*)([^*\n]{2,120})\*(?!\*)/g) || []).length;
  const quoteCount = (content.match(/^>\s+/gm) || []).length;

  if (wc >= minWordsForFormattingCheck && strongCount === 0 && italicCount === 0 && quoteCount === 0) {
    issues.push({
      code: "flat_typography",
      severity: "minor",
      message:
        "Metin tamamen düz; eser adlarında *italik*, kilit verilerde ölçülü **kalın** vurgu ve varsa gerçek demeçte alıntı kullanılmalı",
    });
  }

  const hasWallParagraph = content
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .some(
      (b) =>
        b.length > 680 &&
        !/^(?:#{1,3}\s|>|[-*+]\s|\d+\.\s|!\[)/.test(b)
    );

  if (hasWallParagraph) {
    issues.push({
      code: "wall_of_text",
      severity: "minor",
      message: "680 karakteri aşan duvar paragraf var; 2-4 cümlelik akıcı paragraflara bölünmeli",
    });
  }

  return issues;
}

export function assessNewsDraft(
  draft: { title: string; summary: string; content: string },
  opts: { sourceText?: string; minWords: number }
): QualityReport {
  const title = (draft.title || "").trim();
  const summary = (draft.summary || "").trim();
  const content = draft.content || "";
  const wordCount = countWords(content);
  const { issues, copyRatio } = commonTextIssues(content, opts.sourceText);

  if (title.length < 35 || title.length > 72) {
    issues.push({ code: "title_length", severity: "minor", message: `Başlık ${title.length} karakter (hedef 40-65)` });
  }
  if (AGENCY_IN_TITLE.test(title)) {
    issues.push({ code: "title_agency", severity: "critical", message: "Başlıkta ajans/yayın adı var" });
  }
  if (/\?\s*$/.test(title) || /!\s*$/.test(title)) {
    issues.push({ code: "title_clickbait", severity: "minor", message: "Başlık soru/ünlem ile bitiyor" });
  }
  if (summary.length < 110) {
    issues.push({ code: "summary_short", severity: "minor", message: `Spot ${summary.length} karakter (hedef 130-190)` });
  } else if (summary.length > 210) {
    issues.push({ code: "summary_long", severity: "minor", message: `Spot ${summary.length} karakter (hedef 130-190)` });
  }
  if (summary && !/[.…]$/.test(summary)) {
    issues.push({ code: "summary_punct", severity: "minor", message: "Spot nokta ile bitmiyor" });
  }
  if (wordCount < Math.round(opts.minWords * 0.7)) {
    issues.push({
      code: "too_short",
      severity: "critical",
      message: `Metin ${wordCount} kelime (en az ${opts.minWords} bekleniyor)`,
    });
  } else if (wordCount < opts.minWords) {
    issues.push({ code: "short", severity: "minor", message: `Metin ${wordCount} kelime (hedef en az ${opts.minWords})` });
  }
  if (opts.minWords >= 250 && content.length < 2200) {
    issues.push({
      code: "chars_too_short",
      severity: content.length < 1600 ? "critical" : "minor",
      message: `Metin ${content.length} karakter (hedef 2.600-4.200 karakter)`,
    });
  }
  const headings = headingTexts(content);
  if (wordCount >= 320 && headings.length < 2) {
    issues.push({ code: "few_headings", severity: "minor", message: `Yalnızca ${headings.length} alt başlık var` });
  }
  if (/^#{1,3}\s/.test(content.trim())) {
    issues.push({ code: "no_lead", severity: "critical", message: "Metin giriş paragrafı yerine başlıkla başlıyor" });
  }
  if (summary && content.includes(summary.slice(0, 120)) && summary.length > 80) {
    issues.push({ code: "lead_equals_summary", severity: "minor", message: "Giriş paragrafı spotun birebir kopyası" });
  }
  issues.push(...checkEditorialTypography(content, 220));

  return buildReport(issues, wordCount, copyRatio);
}

export function assessEventDraft(
  draft: {
    title: string;
    summary?: string | null;
    description?: string | null;
    starts_at?: string | null;
    ends_at?: string | null;
    city_slug?: string | null;
  },
  opts: { sourceText?: string; now?: Date } = {}
): QualityReport {
  const title = (draft.title || "").trim();
  const description = draft.description || "";
  const wordCount = countWords(description);
  const { issues, copyRatio } = commonTextIssues(description, opts.sourceText);
  const now = (opts.now || new Date()).getTime();

  if (title.length < 15 || title.length > 68) {
    issues.push({
      code: "title_length",
      severity: "minor",
      message: `Etkinlik başlığı ${title.length} karakter (hedef 20-60)`,
    });
  }
  if (/[.!?]\s*$/.test(title)) {
    issues.push({
      code: "title_punct",
      severity: "minor",
      message: "Etkinlik başlığı nokta/ünlem/soru işareti ile bitmemelidir",
    });
  }
  if (AGENCY_IN_TITLE.test(title)) {
    issues.push({
      code: "title_agency",
      severity: "critical",
      message: "Etkinlik başlığında ajans/yayın adı var",
    });
  }
  if (/\s+(?:biletleri|bileti|bilet\s*al)\s*$/i.test(title)) {
    issues.push({
      code: "title_ticket_suffix",
      severity: "minor",
      message: "Etkinlik başlığında bilet satış eki var",
    });
  }

  if (!draft.starts_at && !draft.ends_at) {
    issues.push({ code: "no_date", severity: "critical", message: "Etkinlik tarihi tespit edilemedi" });
  } else {
    const end = new Date(draft.ends_at || draft.starts_at || "").getTime();
    if (!Number.isNaN(end) && end < now - 12 * 3_600_000) {
      issues.push({ code: "past_event", severity: "critical", message: "Etkinlik tarihi geçmiş" });
    }
  }
  if (!draft.city_slug) {
    issues.push({ code: "no_city", severity: "minor", message: "Şehir tespit edilemedi" });
  }
  if (wordCount < 55) {
    issues.push({
      code: "too_short",
      severity: "critical",
      message: `Etkinlik açıklaması ${wordCount} kelime (en az 95 kelime olmalı)`,
    });
  } else if (wordCount < 95) {
    issues.push({
      code: "thin_description",
      severity: "minor",
      message: `Etkinlik açıklaması ${wordCount} kelime (hedef 180-300 kelime)`,
    });
  }
  if (!draft.summary || draft.summary.trim().length < 50) {
    issues.push({ code: "summary_short", severity: "minor", message: "Özet çok kısa" });
  }
  issues.push(...checkEditorialTypography(description, 140));

  return buildReport(issues, wordCount, copyRatio);
}

export function assessArticleDraft(
  draft: { title: string; excerpt: string; content: string },
  opts: {
    sourceText?: string;
    minWords: number;
    minChars: number;
    minHeadings?: number;
  }
): QualityReport {
  const title = (draft.title || "").trim();
  const excerpt = (draft.excerpt || "").trim();
  const content = draft.content || "";
  const wordCount = countWords(content);
  const { issues, copyRatio } = commonTextIssues(content, opts.sourceText);
  const minHeadings = opts.minHeadings ?? 3;

  if (title.length < 35 || title.length > 72) {
    issues.push({
      code: "title_length",
      severity: "minor",
      message: `Rehber başlığı ${title.length} karakter (hedef 35-65)`,
    });
  }
  if (AGENCY_IN_TITLE.test(title)) {
    issues.push({
      code: "title_agency",
      severity: "critical",
      message: "Rehber başlığında ajans/yayın adı var",
    });
  }
  if (/[?!.]\s*$/.test(title)) {
    issues.push({
      code: "title_clickbait",
      severity: "minor",
      message: "Rehber başlığı soru/ünlem/nokta ile bitmemelidir",
    });
  }
  if (excerpt.length < 100) {
    issues.push({
      code: "excerpt_short",
      severity: "minor",
      message: `Özet ${excerpt.length} karakter (hedef 115-160)`,
    });
  } else if (excerpt.length > 175) {
    issues.push({
      code: "excerpt_long",
      severity: "minor",
      message: `Özet ${excerpt.length} karakter (hedef 115-160)`,
    });
  }
  if (excerpt && !/[.…]$/.test(excerpt)) {
    issues.push({
      code: "excerpt_punct",
      severity: "minor",
      message: "Özet nokta ile bitmiyor",
    });
  }

  if (wordCount < Math.round(opts.minWords * 0.7)) {
    issues.push({
      code: "too_short",
      severity: "critical",
      message: `Rehber metni ${wordCount} kelime (en az ${opts.minWords} kelime hedefleniyor)`,
    });
  } else if (wordCount < opts.minWords) {
    issues.push({
      code: "short",
      severity: "minor",
      message: `Rehber metni ${wordCount} kelime (hedef en az ${opts.minWords} kelime)`,
    });
  }
  if (content.length < opts.minChars) {
    issues.push({
      code: "chars_too_short",
      severity:
        content.length < Math.round(opts.minChars * 0.75) ? "critical" : "minor",
      message: `Rehber metni ${content.length} karakter (hedef en az ${opts.minChars} karakter)`,
    });
  }

  const headings = headingTexts(content);
  if (headings.length < minHeadings) {
    issues.push({
      code: "few_headings",
      severity: headings.length < 2 ? "critical" : "minor",
      message: `Yalnızca ${headings.length} alt başlık var (en az ${minHeadings} konuya özgü ## başlık olmalı)`,
    });
  }
  if (/^#{1,3}\s/.test(content.trim())) {
    issues.push({
      code: "no_lead",
      severity: "critical",
      message: "Rehber metni giriş paragrafı yerine başlıkla başlıyor",
    });
  }
  if (excerpt && content.includes(excerpt.slice(0, 110)) && excerpt.length > 75) {
    issues.push({
      code: "lead_equals_excerpt",
      severity: "minor",
      message: "Giriş paragrafı özetin birebir kopyası",
    });
  }
  if (
    !/(müze|antik|mimari|tarih|rota|ziyaret|müzekart|saat|mahalle|sanat|kültür)/i.test(
      content
    )
  ) {
    issues.push({
      code: "thin_cultural_depth",
      severity: "minor",
      message: "Rehberde somut tarihsel, mimari veya pratik ziyaret bağlamı zayıf",
    });
  }
  issues.push(...checkEditorialTypography(content, 220));

  return buildReport(issues, wordCount, copyRatio);
}

export function formatIssuesForRevision(report: QualityReport): string {
  return report.issues.map((i) => `- ${i.message}`).join("\n");
}
