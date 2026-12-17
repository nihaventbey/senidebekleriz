import type { NewsCategory } from "@/lib/data/news";
import type { EventType } from "@/lib/events/types";

export type DiscoveryNewsCategory =
  | "sinema"
  | "arkeoloji"
  | "restorasyon"
  | "muze_sergi"
  | "edebiyat"
  | "festival_haberleri"
  | "kultur_sanat"
  | "genel";

export type DiscoveryEventCategory =
  | "konser"
  | "tiyatro"
  | "sergi"
  | "festival"
  | "sinema"
  | "edebiyat"
  | "diger";

export type DiscoveryArticleCategory =
  | "antik_kent"
  | "sehir_rotasi"
  | "muze_rehberi"
  | "diger";

export type DiscoveryCategory =
  | DiscoveryNewsCategory
  | DiscoveryEventCategory
  | DiscoveryArticleCategory;

export type DiscoveryCategoryMeta = {
  value: DiscoveryCategory;
  label: string;
  shortLabel: string;
  emoji: string;
  badgeClass: string;
  types: Array<"news" | "event" | "article">;
};

export const DISCOVERY_CATEGORIES: DiscoveryCategoryMeta[] = [
  {
    value: "sinema",
    label: "Sinema & Film",
    shortLabel: "Sinema",
    emoji: "🎬",
    badgeClass:
      "bg-rose-500/12 text-rose-700 border-rose-500/25 dark:text-rose-300",
    types: ["news", "event"],
  },
  {
    value: "edebiyat",
    label: "Edebiyat & Kitap",
    shortLabel: "Edebiyat",
    emoji: "📚",
    badgeClass:
      "bg-indigo-500/12 text-indigo-700 border-indigo-500/25 dark:text-indigo-300",
    types: ["news", "event"],
  },
  {
    value: "arkeoloji",
    label: "Arkeoloji & Kazı",
    shortLabel: "Arkeoloji",
    emoji: "🏺",
    badgeClass:
      "bg-amber-500/12 text-amber-800 border-amber-500/25 dark:text-amber-300",
    types: ["news"],
  },
  {
    value: "restorasyon",
    label: "Restorasyon & Miras",
    shortLabel: "Restorasyon",
    emoji: "🏛️",
    badgeClass:
      "bg-stone-500/12 text-stone-700 border-stone-500/25 dark:text-stone-300",
    types: ["news"],
  },
  {
    value: "muze_sergi",
    label: "Müze & Sergi",
    shortLabel: "Müze & Sergi",
    emoji: "🖼️",
    badgeClass:
      "bg-cyan-500/12 text-cyan-700 border-cyan-500/25 dark:text-cyan-300",
    types: ["news"],
  },
  {
    value: "sergi",
    label: "Sergi & Bienal",
    shortLabel: "Sergi",
    emoji: "🖼️",
    badgeClass:
      "bg-cyan-500/12 text-cyan-700 border-cyan-500/25 dark:text-cyan-300",
    types: ["event"],
  },
  {
    value: "tiyatro",
    label: "Tiyatro, Opera & Bale",
    shortLabel: "Tiyatro & Sahne",
    emoji: "🎭",
    badgeClass:
      "bg-purple-500/12 text-purple-700 border-purple-500/25 dark:text-purple-300",
    types: ["event"],
  },
  {
    value: "konser",
    label: "Konser & Müzik",
    shortLabel: "Konser",
    emoji: "🎵",
    badgeClass:
      "bg-blue-500/12 text-blue-700 border-blue-500/25 dark:text-blue-300",
    types: ["event"],
  },
  {
    value: "festival",
    label: "Festival & Şenlik",
    shortLabel: "Festival",
    emoji: "🎪",
    badgeClass:
      "bg-fuchsia-500/12 text-fuchsia-700 border-fuchsia-500/25 dark:text-fuchsia-300",
    types: ["event"],
  },
  {
    value: "festival_haberleri",
    label: "Festival Gündemi",
    shortLabel: "Festival Gündemi",
    emoji: "🎪",
    badgeClass:
      "bg-fuchsia-500/12 text-fuchsia-700 border-fuchsia-500/25 dark:text-fuchsia-300",
    types: ["news"],
  },
  {
    value: "kultur_sanat",
    label: "Sahne & Kültür Sanat",
    shortLabel: "Kültür Sanat",
    emoji: "✨",
    badgeClass:
      "bg-emerald-500/12 text-emerald-700 border-emerald-500/25 dark:text-emerald-300",
    types: ["news"],
  },
  {
    value: "antik_kent",
    label: "Antik Kent & Ören Yeri",
    shortLabel: "Antik Kent",
    emoji: "🪨",
    badgeClass:
      "bg-orange-500/12 text-orange-700 border-orange-500/25 dark:text-orange-300",
    types: ["article"],
  },
  {
    value: "sehir_rotasi",
    label: "Şehir & Gezi Rotası",
    shortLabel: "Gezi Rotası",
    emoji: "🧭",
    badgeClass:
      "bg-teal-500/12 text-teal-700 border-teal-500/25 dark:text-teal-300",
    types: ["article"],
  },
  {
    value: "muze_rehberi",
    label: "Müze & Mimari Rehberi",
    shortLabel: "Müze Rehberi",
    emoji: "🏛️",
    badgeClass:
      "bg-sky-500/12 text-sky-700 border-sky-500/25 dark:text-sky-300",
    types: ["article"],
  },
  {
    value: "genel",
    label: "Genel Kültür",
    shortLabel: "Genel",
    emoji: "📰",
    badgeClass:
      "bg-slate-500/10 text-slate-700 border-slate-500/20 dark:text-slate-300",
    types: ["news"],
  },
  {
    value: "diger",
    label: "Diğer",
    shortLabel: "Diğer",
    emoji: "📌",
    badgeClass:
      "bg-slate-500/10 text-slate-700 border-slate-500/20 dark:text-slate-300",
    types: ["event", "article"],
  },
];

const CATEGORY_MAP = new Map<string, DiscoveryCategoryMeta>(
  DISCOVERY_CATEGORIES.map((c) => [c.value, c])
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
    label: "Sinema & Film",
    emoji: "🎬",
    fallbackQueries: [
      "sinema film vizyon yönetmen Türkiye",
      '("Altın Portakal" OR "Altın Koza" OR "Filmekimi" OR "İstanbul Film Festivali") sinema',
    ],
    aliases: ["sinema"],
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
    emoji: "🏺",
    fallbackQueries: ["arkeoloji kazı antik kent buluntu Türkiye"],
    aliases: ["arkeoloji", "antik_kent"],
  },
  {
    category: "restorasyon",
    label: "Restorasyon & Miras",
    emoji: "🏛️",
    fallbackQueries: ["restorasyon tarihi eser miras müze açılış Türkiye"],
    aliases: ["restorasyon"],
  },
  {
    category: "muze_sergi",
    label: "Müze & Sergi",
    emoji: "🖼️",
    fallbackQueries: ["müze sergi bienal çağdaş sanat Türkiye"],
    aliases: ["muze_sergi", "sergi", "muze_rehberi"],
  },
  {
    category: "tiyatro",
    label: "Tiyatro, Opera & Bale",
    emoji: "🎭",
    fallbackQueries: [
      '("Devlet Tiyatroları" OR "Şehir Tiyatroları" OR opera OR bale) oyun prömiyer',
    ],
    aliases: ["tiyatro"],
  },
  {
    category: "konser",
    label: "Konser & Sahne Müziği",
    emoji: "🎵",
    fallbackQueries: ["konser filarmoni senfoni orkestra bilet Türkiye"],
    aliases: ["konser"],
  },
  {
    category: "festival_haberleri",
    label: "Festival Gündemi",
    emoji: "🎪",
    fallbackQueries: ['"Kültür Yolu Festivali" OR festival konser sergi Türkiye'],
    aliases: ["festival_haberleri", "festival"],
  },
  {
    category: "sehir_rotasi",
    label: "Gezi & Kültür Rotaları",
    emoji: "🧭",
    fallbackQueries: ['"gezilecek yerler" OR "gezi rehberi" antik kent müze Türkiye'],
    aliases: ["sehir_rotasi", "antik_kent", "muze_rehberi"],
  },
];

export function getCategoryMeta(
  category?: string | null
): DiscoveryCategoryMeta | null {
  if (!category) return null;
  return CATEGORY_MAP.get(category) ?? null;
}

export function getCategoryOptionsForType(
  contentType?: string | null
): DiscoveryCategoryMeta[] {
  if (contentType === "news") {
    return DISCOVERY_CATEGORIES.filter((c) => c.types.includes("news"));
  }
  if (contentType === "event") {
    return DISCOVERY_CATEGORIES.filter((c) => c.types.includes("event"));
  }
  if (contentType === "article") {
    return DISCOVERY_CATEGORIES.filter((c) => c.types.includes("article"));
  }
  // When viewing all types together, show unique clean chips avoiding duplicate diger/sergi noise
  return DISCOVERY_CATEGORIES.filter(
    (c) => !["diger", "muze_rehberi"].includes(c.value)
  );
}

export function getCategoryFilterAliases(category: string): string[] {
  switch (category) {
    case "muze_sergi":
    case "sergi":
      return ["muze_sergi", "sergi"];
    case "festival_haberleri":
    case "festival":
      return ["festival_haberleri", "festival"];
    case "arkeoloji":
      return ["arkeoloji", "antik_kent"];
    default:
      return [category];
  }
}

export function normalizeDiscoveryCategory(
  raw: string | null | undefined,
  contentType: "news" | "event" | "article"
): DiscoveryCategory {
  const val = (raw || "").trim().toLowerCase();

  if (contentType === "news") {
    if (val === "sergi") return "muze_sergi";
    if (val === "festival") return "festival_haberleri";
    if (val === "tiyatro" || val === "konser") return "kultur_sanat";
    if (val === "antik_kent") return "arkeoloji";
    if (val === "muze_rehberi") return "muze_sergi";
    const meta = CATEGORY_MAP.get(val);
    if (meta && meta.types.includes("news")) {
      return meta.value as DiscoveryNewsCategory;
    }
    return "genel";
  }

  if (contentType === "event") {
    if (val === "muze_sergi" || val === "muze_rehberi") return "sergi";
    if (val === "festival_haberleri") return "festival";
    if (val === "kultur_sanat") return "diger";
    const meta = CATEGORY_MAP.get(val);
    if (meta && meta.types.includes("event")) {
      return meta.value as DiscoveryEventCategory;
    }
    return "diger";
  }

  // article
  if (val === "arkeoloji") return "antik_kent";
  if (val === "muze_sergi" || val === "sergi") return "muze_rehberi";
  const meta = CATEGORY_MAP.get(val);
  if (meta && meta.types.includes("article")) {
    return meta.value as DiscoveryArticleCategory;
  }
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

const CONCERT_SIGNAL_REGEX =
  /(konser|konseri|konserleri|senfoni|filarmoni|orkestra|resital|resitali|caz\s+konser|akustik|turne|sahne\s+alacak|biletleri\s+satışta|müzik\s+festivali|solist|koro\s+konser)/i;

const THEATRE_SIGNAL_REGEX =
  /(tiyatro|tiyatrosu|tiyatroları|opera|bale|balesi|koreograf|prömiyer|sahnelen|perde\s+aç|tek\s+perdelik|oyunu\s+izleyici|dans\s+topluluğu|biletinial|biletix)/i;

const EXHIBITION_SIGNAL_REGEX =
  /(sergi|sergisi|sergileri|müze|müzesi|müzecilik|bienal|galeri|küratör|retrospektif|koleksiyon|artcolumn|artkolik|enstalasyon|heykel\s+sergi)/i;

const FESTIVAL_SIGNAL_REGEX =
  /(kültür\s+yolu\s+festival|festival|festivali|şenlik|şenliği|karnaval|bianel)/i;

export function inferSourceDefaultCategory(source: {
  name?: string | null;
  query_or_url?: string | null;
  default_category?: string | null;
}): DiscoveryCategory | null {
  if (source.default_category && CATEGORY_MAP.has(source.default_category)) {
    return source.default_category as DiscoveryCategory;
  }

  const combined = `${source.name || ""} ${source.query_or_url || ""}`;
  if (CINEMA_SIGNAL_REGEX.test(combined)) return "sinema";
  if (ARCHAEOLOGY_SIGNAL_REGEX.test(combined)) return "arkeoloji";
  if (RESTORATION_SIGNAL_REGEX.test(combined)) return "restorasyon";
  if (LITERATURE_SIGNAL_REGEX.test(combined)) return "edebiyat";
  if (CONCERT_SIGNAL_REGEX.test(combined)) return "konser";
  if (THEATRE_SIGNAL_REGEX.test(combined)) return "tiyatro";
  if (EXHIBITION_SIGNAL_REGEX.test(combined)) return "muze_sergi";
  if (FESTIVAL_SIGNAL_REGEX.test(combined)) return "festival";
  if (/(gezilecek yerler|gezi kültür|gezi rehber)/i.test(combined)) {
    return "sehir_rotasi";
  }

  return null;
}

export function inferDiscoveryCategory(input: {
  title: string;
  snippet?: string | null;
  sourceName?: string | null;
  contentType: "news" | "event" | "article";
  sourceDefaultCategory?: string | null;
}): DiscoveryCategory {
  const titleAndSource = `${input.title || ""} ${input.sourceName || ""}`;
  const fullText = `${input.title || ""} ${input.snippet || ""} ${input.sourceName || ""}`;

  // 1. Cinema has highest priority so film/director news never falls into generic kultur_sanat
  if (
    CINEMA_SIGNAL_REGEX.test(titleAndSource) ||
    /\b(sinema|yönetmen|belgesel|vizyon|film festivali|kısa film|filmekimi|cannes|berlinale)\b/i.test(
      fullText
    )
  ) {
    return normalizeDiscoveryCategory("sinema", input.contentType);
  }

  // 2. Evergreen travel / guide articles
  if (input.contentType === "article") {
    if (ARCHAEOLOGY_SIGNAL_REGEX.test(fullText)) return "antik_kent";
    if (/(müze|saray|cami|kilise|konak|mimari|kale)/i.test(fullText)) {
      return "muze_rehberi";
    }
    if (/(gezi|gezilecek|rota|tur|seyahat|rehber)/i.test(fullText)) {
      return "sehir_rotasi";
    }
    return normalizeDiscoveryCategory(input.sourceDefaultCategory, "article");
  }

  // 3. Literature & Author signings / Books
  if (LITERATURE_SIGNAL_REGEX.test(fullText)) {
    return normalizeDiscoveryCategory("edebiyat", input.contentType);
  }

  // 4. Archaeology & Restoration
  if (ARCHAEOLOGY_SIGNAL_REGEX.test(fullText)) {
    return normalizeDiscoveryCategory("arkeoloji", input.contentType);
  }
  if (RESTORATION_SIGNAL_REGEX.test(fullText)) {
    return normalizeDiscoveryCategory("restorasyon", input.contentType);
  }

  // 5. Performing arts / Music / Theatre / Exhibitions / Festivals
  if (input.contentType === "news" && FESTIVAL_SIGNAL_REGEX.test(input.title || "")) {
    return "festival_haberleri";
  }
  if (THEATRE_SIGNAL_REGEX.test(fullText)) {
    return normalizeDiscoveryCategory("tiyatro", input.contentType);
  }
  if (CONCERT_SIGNAL_REGEX.test(fullText)) {
    return normalizeDiscoveryCategory("konser", input.contentType);
  }
  if (EXHIBITION_SIGNAL_REGEX.test(fullText)) {
    return normalizeDiscoveryCategory("muze_sergi", input.contentType);
  }
  if (FESTIVAL_SIGNAL_REGEX.test(fullText)) {
    return normalizeDiscoveryCategory("festival_haberleri", input.contentType);
  }

  // 6. Fallback to explicit source default category or safe generic default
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
    case "sinema":
    case "arkeoloji":
    case "restorasyon":
    case "muze_sergi":
    case "edebiyat":
    case "kultur_sanat":
    case "festival_haberleri":
    case "genel":
      return cat;
    case "sergi":
    case "muze_rehberi":
      return "muze_sergi";
    case "festival":
      return "festival_haberleri";
    case "tiyatro":
    case "konser":
      return "kultur_sanat";
    case "antik_kent":
      return "arkeoloji";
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
    case "edebiyat":
    case "diger":
      return cat;
    case "muze_sergi":
    case "muze_rehberi":
      return "sergi";
    case "festival_haberleri":
      return "festival";
    default:
      return null;
  }
}
