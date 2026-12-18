import {
  NEWS_CATEGORIES,
  getNewsCategoryMeta,
  type NewsCategory,
} from "@/lib/taxonomy/news-categories";
import {
  EVENT_TYPES,
  getEventTypeMeta,
  type EventType,
} from "@/lib/taxonomy/event-types";

export type DiscoveryNewsCategory = NewsCategory;
export type DiscoveryEventCategory = EventType;
export type DiscoveryCategory = NewsCategory | EventType;

export type DiscoveryCategoryMeta = {
  value: DiscoveryCategory;
  label: string;
  shortLabel: string;
  emoji: string;
  badgeClass: string;
  types: Array<"news" | "event">;
};

function toDiscoveryMetaFromNews(): DiscoveryCategoryMeta[] {
  return NEWS_CATEGORIES.map((c) => ({
    value: c.value,
    label: c.label,
    shortLabel: c.shortLabel,
    emoji: c.emoji,
    badgeClass: c.badgeClass,
    types: ["news"],
  }));
}

function toDiscoveryMetaFromEvents(): DiscoveryCategoryMeta[] {
  return EVENT_TYPES.map((t) => ({
    value: t.value,
    label: t.label,
    shortLabel: t.shortLabel,
    emoji: t.emoji,
    badgeClass: t.badgeClass,
    types: ["event"],
  }));
}

const NEWS_DISCOVERY_METAS = toDiscoveryMetaFromNews();
const EVENT_DISCOVERY_METAS = toDiscoveryMetaFromEvents();

// Merged list preserving unique values (preferring News metadata when slugs overlap like sinema/tiyatro/edebiyat)
const mergedMap = new Map<string, DiscoveryCategoryMeta>();
for (const meta of NEWS_DISCOVERY_METAS) {
  mergedMap.set(meta.value, { ...meta, types: [...meta.types] });
}
for (const meta of EVENT_DISCOVERY_METAS) {
  const existing = mergedMap.get(meta.value);
  if (existing) {
    if (!existing.types.includes("event")) {
      existing.types.push("event");
    }
  } else {
    mergedMap.set(meta.value, { ...meta, types: [...meta.types] });
  }
}

export const DISCOVERY_CATEGORIES: DiscoveryCategoryMeta[] = Array.from(
  mergedMap.values()
);

export type TargetedScanCategoryConfig = {
  category: DiscoveryCategory;
  label: string;
  emoji: string;
  fallbackQueries: string[];
  aliases: string[];
};

export const TARGETED_SCAN_CATEGORIES: TargetedScanCategoryConfig[] = [
  {
    category: "sinema",
    label: "Sinema & Görsel Sanatlar",
    emoji: "🎬",
    fallbackQueries: [
      "sinema film vizyon yönetmen Türkiye",
      '("Altın Portakal" OR "Altın Koza" OR "Filmekimi" OR "İstanbul Film Festivali") sinema',
    ],
    aliases: ["sinema"],
  },
  {
    category: "tiyatro",
    label: "Tiyatro & Sahne",
    emoji: "🎭",
    fallbackQueries: [
      '("Devlet Tiyatroları" OR "Şehir Tiyatroları" OR tiyatro OR opera OR bale) oyun prömiyer Türkiye',
    ],
    aliases: ["tiyatro"],
  },
  {
    category: "muzik",
    label: "Müzik & Konser",
    emoji: "🎵",
    fallbackQueries: [
      '("Senfoni Orkestrası" OR filarmoni OR konser OR resital OR caz) Türkiye',
    ],
    aliases: ["muzik", "konser"],
  },
  {
    category: "edebiyat",
    label: "Edebiyat & Kitap",
    emoji: "📚",
    fallbackQueries: [
      'edebiyat kitap yayınevi "yeni kitap" OR "imza günü" Türkiye',
    ],
    aliases: ["edebiyat"],
  },
  {
    category: "arkeoloji",
    label: "Arkeoloji & Kazı",
    emoji: "🏛️",
    fallbackQueries: ["arkeoloji kazı antik kent buluntu Türkiye"],
    aliases: ["arkeoloji", "antik_kent"],
  },
  {
    category: "restorasyon",
    label: "Tarihi Miras & Restorasyon",
    emoji: "🏰",
    fallbackQueries: ["restorasyon tarihi eser miras müze açılış Türkiye"],
    aliases: ["restorasyon"],
  },
  {
    category: "muze_sergi",
    label: "Müze & Sergi",
    emoji: "🖼️",
    fallbackQueries: ["müze sergi bienal çağdaş sanat Türkiye"],
    aliases: ["muze_sergi", "sergi"],
  },
  {
    category: "atolye",
    label: "Atölye, Panel & Söyleşi",
    emoji: "🧭",
    fallbackQueries: [
      '("sanat atölyesi" OR "müze atölyesi" OR "kültür paneli" OR söyleşi) Türkiye',
    ],
    aliases: ["atolye"],
  },
  {
    category: "festival_haberleri",
    label: "Festival Gündemi",
    emoji: "🎪",
    fallbackQueries: ['"Kültür Yolu Festivali" OR festival konser sergi Türkiye'],
    aliases: ["festival_haberleri", "festival"],
  },
];

export function getCategoryMeta(
  category?: string | null,
  contentType?: string | null
): DiscoveryCategoryMeta | null {
  if (!category) return null;

  if (contentType === "event") {
    const ev = getEventTypeMeta(category);
    if (ev) {
      return {
        value: ev.value,
        label: ev.label,
        shortLabel: ev.shortLabel,
        emoji: ev.emoji,
        badgeClass: ev.badgeClass,
        types: ["event"],
      };
    }
  }

  if (contentType === "news") {
    const nw = getNewsCategoryMeta(category);
    if (nw) {
      return {
        value: nw.value,
        label: nw.label,
        shortLabel: nw.shortLabel,
        emoji: nw.emoji,
        badgeClass: nw.badgeClass,
        types: ["news"],
      };
    }
  }

  return mergedMap.get(category) ?? null;
}

export function getCategoryOptionsForType(
  contentType?: string | null
): DiscoveryCategoryMeta[] {
  if (contentType === "news") {
    return NEWS_DISCOVERY_METAS;
  }
  if (contentType === "event") {
    return EVENT_DISCOVERY_METAS;
  }
  if (contentType === "article") {
    // Articles have no category column; filter by city/search instead.
    return [];
  }
  return [];
}

export function getCategoryFilterAliases(category: string): string[] {
  switch (category) {
    case "muze_sergi":
    case "sergi":
      return ["muze_sergi", "sergi"];
    case "festival_haberleri":
    case "festival":
      return ["festival_haberleri", "festival"];
    case "muzik":
    case "konser":
      return ["muzik", "konser"];
    case "arkeoloji":
      return ["arkeoloji", "antik_kent"];
    default:
      return [category];
  }
}

export function normalizeDiscoveryCategory(
  raw: string | null | undefined,
  contentType: "news" | "event" | "article"
): DiscoveryCategory | null {
  if (contentType === "article") {
    return null;
  }

  const val = (raw || "").trim().toLowerCase();

  if (contentType === "news") {
    if (val === "sergi" || val === "muze_rehberi") return "muze_sergi";
    if (val === "festival") return "festival_haberleri";
    if (val === "konser") return "muzik";
    if (val === "antik_kent") return "arkeoloji";
    if (val === "atolye") return "kultur_sanat";
    const meta = getNewsCategoryMeta(val);
    if (meta) return meta.value;
    return "genel";
  }

  // event
  if (val === "muze_sergi" || val === "muze_rehberi") return "sergi";
  if (val === "festival_haberleri") return "festival";
  if (val === "muzik") return "konser";
  if (val === "kultur_sanat" || val === "restorasyon" || val === "arkeoloji") {
    return "diger";
  }
  const meta = getEventTypeMeta(val);
  if (meta) return meta.value;
  return "diger";
}

const CINEMA_SIGNAL_REGEX =
  /(sinema|sinematek|film\s+festivali|kısa\s+film|uzun\s+metraj|belgesel|vizyon|yönetmen|senaryo|senarist|filmekimi|altın\s+portakal|altın\s+koza|başka\s+sinema|cannes|berlinale|venedik\s+film|oscar\s+(?:ödül|aday|tören|heykel|yarış)|box\s+office|altyazı\s+sinema|fragman|animasyon\s+filmi|gösterime\s+girecek|filmi\s+izleyiciyle|sinemalarda)/i;

const ARCHAEOLOGY_SIGNAL_REGEX =
  /(arkeoloji|arkeolojik|kazı\s+çalışma|kazıda|antik\s+kent|höyük|mozaik|lahit|tümülüs|nekropol|sikke|buluntu|gün\s+yüzüne\s+çıkar|ören\s+yeri|arkeofili)/i;

const RESTORATION_SIGNAL_REGEX =
  /(restorasyon|restore\s+edildi|konservasyon|tarihi\s+miras|tarihi\s+eser\s+iade|kültürel\s+miras|tescil\s+edildi|unesco|tarihi\s+cami|tarihi\s+konak|tarihi\s+köprü|tarihi\s+hamam)/i;

const LITERATURE_SIGNAL_REGEX =
  /(edebiyat|kitap\s+fuarı|yeni\s+kitap|yayınevi|yayıncılık|imza\s+günü|imza\s+ve\s+söyleşi|yazar\s+söyleşi|kitap\s+lansman|roman|öykü\s+kitab|şiir\s+kitab|sait\s+faik|orhan\s+kemal|yunus\s+nadi|kayıp\s+rıhtım|parşömen|edebiyat\s+haber|kitap\s+ödül)/i;

const WORKSHOP_SIGNAL_REGEX =
  /(sanat\s+atölye|müze\s+atölye|atölye\s+çalışma|kültür\s+paneli|küratör\s+turu|seminer|sempozyum|konferans|\bpanel(?:i|ler)?\b|atölye(?:si|ler|leri)?\b)/i;

const CONCERT_SIGNAL_REGEX =
  /(konser|konseri|konserleri|senfoni|filarmoni|orkestra|resital|resitali|caz\s+konser|akustik|turne|sahne\s+alacak|biletleri\s+satışta|müzik\s+festivali|solist|koro\s+konser|\bmüzik\b)/i;

const THEATRE_SIGNAL_REGEX =
  /(tiyatro|tiyatrosu|tiyatroları|opera|bale|balesi|koreograf|prömiyer|sahnelen|perde\s+aç|tek\s+perdelik|oyunu\s+izleyici|dans\s+topluluğu|biletinial|biletix)/i;

const EXHIBITION_SIGNAL_REGEX =
  /(sergi|sergisi|sergileri|müze|müzesi|müzecilik|bienal|galeri|küratör|retrospektif|koleksiyon|artcolumn|artkolik|enstalasyon|heykel\s+sergi)/i;

const FESTIVAL_SIGNAL_REGEX =
  /(kültür\s+yolu\s+festival|festival|festivali|şenlik|şenliği|karnaval)/i;

export function inferSourceDefaultCategory(source: {
  name?: string | null;
  query_or_url?: string | null;
  default_category?: string | null;
}): DiscoveryCategory | null {
  if (source.default_category && mergedMap.has(source.default_category)) {
    return source.default_category as DiscoveryCategory;
  }

  const combined = `${source.name || ""} ${source.query_or_url || ""}`;
  if (CINEMA_SIGNAL_REGEX.test(combined)) return "sinema";
  if (WORKSHOP_SIGNAL_REGEX.test(combined)) return "atolye";
  if (ARCHAEOLOGY_SIGNAL_REGEX.test(combined)) return "arkeoloji";
  if (RESTORATION_SIGNAL_REGEX.test(combined)) return "restorasyon";
  if (LITERATURE_SIGNAL_REGEX.test(combined)) return "edebiyat";
  if (CONCERT_SIGNAL_REGEX.test(combined)) return "muzik";
  if (THEATRE_SIGNAL_REGEX.test(combined)) return "tiyatro";
  if (EXHIBITION_SIGNAL_REGEX.test(combined)) return "muze_sergi";
  if (FESTIVAL_SIGNAL_REGEX.test(combined)) return "festival";

  return null;
}

export function inferDiscoveryCategory(input: {
  title: string;
  snippet?: string | null;
  sourceName?: string | null;
  contentType: "news" | "event" | "article";
  sourceDefaultCategory?: string | null;
}): DiscoveryCategory | null {
  if (input.contentType === "article") {
    return null;
  }

  const titleAndSource = `${input.title || ""} ${input.sourceName || ""}`;
  const fullText = `${input.title || ""} ${input.snippet || ""} ${input.sourceName || ""}`;

  // 1. Cinema has highest priority
  if (
    CINEMA_SIGNAL_REGEX.test(titleAndSource) ||
    /\b(sinema|yönetmen|belgesel|vizyon|film festivali|kısa film|filmekimi|cannes|berlinale)\b/i.test(
      fullText
    )
  ) {
    return normalizeDiscoveryCategory("sinema", input.contentType);
  }

  // 2. Literature & Author signings / Books
  if (LITERATURE_SIGNAL_REGEX.test(fullText)) {
    return normalizeDiscoveryCategory("edebiyat", input.contentType);
  }

  // 3. Archaeology & Restoration (news-focused)
  if (ARCHAEOLOGY_SIGNAL_REGEX.test(fullText)) {
    return normalizeDiscoveryCategory("arkeoloji", input.contentType);
  }
  if (RESTORATION_SIGNAL_REGEX.test(fullText)) {
    return normalizeDiscoveryCategory("restorasyon", input.contentType);
  }

  // 4. Workshops & Panels (for events)
  if (input.contentType === "event" && WORKSHOP_SIGNAL_REGEX.test(fullText)) {
    return "atolye";
  }

  // 5. Festivals in news headlines
  if (
    input.contentType === "news" &&
    FESTIVAL_SIGNAL_REGEX.test(input.title || "")
  ) {
    return "festival_haberleri";
  }

  // 6. Performing arts, Music/Concerts, Exhibitions, Festivals
  if (THEATRE_SIGNAL_REGEX.test(fullText)) {
    return normalizeDiscoveryCategory("tiyatro", input.contentType);
  }
  if (CONCERT_SIGNAL_REGEX.test(fullText)) {
    return normalizeDiscoveryCategory(
      input.contentType === "news" ? "muzik" : "konser",
      input.contentType
    );
  }
  if (EXHIBITION_SIGNAL_REGEX.test(fullText)) {
    return normalizeDiscoveryCategory("muze_sergi", input.contentType);
  }
  if (FESTIVAL_SIGNAL_REGEX.test(fullText)) {
    return normalizeDiscoveryCategory("festival_haberleri", input.contentType);
  }

  // 7. Fallback to explicit source default category or safe generic default
  if (input.sourceDefaultCategory) {
    return normalizeDiscoveryCategory(
      input.sourceDefaultCategory,
      input.contentType
    );
  }

  return input.contentType === "event" ? "diger" : "kultur_sanat";
}

export function mapDiscoveryCategoryToNewsCategory(
  cat?: string | null
): NewsCategory | null {
  switch (cat) {
    case "arkeoloji":
    case "restorasyon":
    case "muze_sergi":
    case "sinema":
    case "tiyatro":
    case "muzik":
    case "edebiyat":
    case "kultur_sanat":
    case "festival_haberleri":
    case "genel":
      return cat;
    case "sergi":
      return "muze_sergi";
    case "festival":
      return "festival_haberleri";
    case "konser":
      return "muzik";
    case "atolye":
      return "kultur_sanat";
    default:
      return null;
  }
}

export function mapDiscoveryCategoryToEventType(
  cat?: string | null
): EventType | null {
  switch (cat) {
    case "tiyatro":
    case "konser":
    case "sergi":
    case "festival":
    case "sinema":
    case "edebiyat":
    case "atolye":
    case "duyuru":
    case "diger":
      return cat;
    case "muze_sergi":
      return "sergi";
    case "festival_haberleri":
      return "festival";
    case "muzik":
      return "konser";
    default:
      return null;
  }
}
