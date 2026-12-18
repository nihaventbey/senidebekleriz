export type NewsCategory =
  | "arkeoloji"
  | "restorasyon"
  | "muze_sergi"
  | "sinema"
  | "tiyatro"
  | "muzik"
  | "edebiyat"
  | "festival_haberleri"
  | "kultur_sanat"
  | "genel";

export type NewsCategoryMeta = {
  value: NewsCategory;
  label: string;
  shortLabel: string;
  emoji: string;
  badgeClass: string;
  solidColorClass: string;
  description: string;
};

export const NEWS_CATEGORIES: NewsCategoryMeta[] = [
  {
    value: "arkeoloji",
    label: "Arkeoloji & Kazı",
    shortLabel: "Arkeoloji",
    emoji: "🏛️",
    badgeClass:
      "bg-amber-500/12 text-amber-800 border-amber-500/25 dark:text-amber-300",
    solidColorClass: "bg-amber-600 text-white",
    description: "Kazı keşifleri, antik kent buluntuları ve ören yerleri",
  },
  {
    value: "restorasyon",
    label: "Tarihi Miras & Restorasyon",
    shortLabel: "Restorasyon",
    emoji: "🏰",
    badgeClass:
      "bg-stone-500/12 text-stone-700 border-stone-500/25 dark:text-stone-300",
    solidColorClass: "bg-stone-700 text-white",
    description: "Tarihi yapı restorasyonları, UNESCO, tescil ve eser iadeleri",
  },
  {
    value: "muze_sergi",
    label: "Müze & Sergi",
    shortLabel: "Müze & Sergi",
    emoji: "🖼️",
    badgeClass:
      "bg-blue-500/12 text-blue-700 border-blue-500/25 dark:text-blue-300",
    solidColorClass: "bg-blue-600 text-white",
    description: "Müze açılışları, yeni sergiler, bienal ve galeri haberleri",
  },
  {
    value: "sinema",
    label: "Sinema & Görsel Sanatlar",
    shortLabel: "Sinema",
    emoji: "🎬",
    badgeClass:
      "bg-rose-500/12 text-rose-700 border-rose-500/25 dark:text-rose-300",
    solidColorClass: "bg-rose-600 text-white",
    description: "Vizyon filmleri, yönetmenler, film festivalleri ve belgeseller",
  },
  {
    value: "tiyatro",
    label: "Tiyatro & Sahne Sanatları",
    shortLabel: "Tiyatro",
    emoji: "🎭",
    badgeClass:
      "bg-purple-500/12 text-purple-700 border-purple-500/25 dark:text-purple-300",
    solidColorClass: "bg-purple-600 text-white",
    description: "Devlet ve Şehir Tiyatroları, özel sahneler, opera, bale ve dans",
  },
  {
    value: "muzik",
    label: "Müzik & Konser",
    shortLabel: "Müzik",
    emoji: "🎵",
    badgeClass:
      "bg-sky-500/12 text-sky-700 border-sky-500/25 dark:text-sky-300",
    solidColorClass: "bg-sky-600 text-white",
    description: "Senfoni, filarmoni, konser haberleri, albüm ve müzik gündemi",
  },
  {
    value: "edebiyat",
    label: "Edebiyat & Kitap",
    shortLabel: "Edebiyat",
    emoji: "📚",
    badgeClass:
      "bg-indigo-500/12 text-indigo-700 border-indigo-500/25 dark:text-indigo-300",
    solidColorClass: "bg-indigo-600 text-white",
    description: "Yeni kitaplar, yayıncılık, edebiyat ödülleri ve yazar haberleri",
  },
  {
    value: "festival_haberleri",
    label: "Festival Gündemi",
    shortLabel: "Festival",
    emoji: "🎪",
    badgeClass:
      "bg-emerald-500/12 text-emerald-700 border-emerald-500/25 dark:text-emerald-300",
    solidColorClass: "bg-emerald-600 text-white",
    description: "Kültür Yolu, şehir festivalleri ve şenlik gelişmeleri",
  },
  {
    value: "kultur_sanat",
    label: "Kültür & Sanat",
    shortLabel: "Kültür & Sanat",
    emoji: "🎨",
    badgeClass:
      "bg-fuchsia-500/12 text-fuchsia-700 border-fuchsia-500/25 dark:text-fuchsia-300",
    solidColorClass: "bg-fuchsia-600 text-white",
    description: "Kültür politikası, bakanlık duyuruları ve disiplinlerarası haberler",
  },
  {
    value: "genel",
    label: "Genel Kültür",
    shortLabel: "Genel",
    emoji: "📰",
    badgeClass:
      "bg-slate-500/10 text-slate-700 border-slate-500/20 dark:text-slate-300",
    solidColorClass: "bg-slate-700 text-white",
    description: "Diğer kültür ve toplum haberleri",
  },
];

export const VALID_NEWS_CATEGORY_SET = new Set<NewsCategory>(
  NEWS_CATEGORIES.map((c) => c.value)
);

const NEWS_CATEGORY_MAP = new Map<string, NewsCategoryMeta>(
  NEWS_CATEGORIES.map((c) => [c.value, c])
);

export const NEWS_CATEGORY_LABELS: Record<NewsCategory, string> =
  Object.fromEntries(
    NEWS_CATEGORIES.map((c) => [c.value, `${c.emoji} ${c.label}`])
  ) as Record<NewsCategory, string>;

export const NEWS_CATEGORY_COLORS: Record<NewsCategory, string> =
  Object.fromEntries(
    NEWS_CATEGORIES.map((c) => [c.value, c.solidColorClass])
  ) as Record<NewsCategory, string>;

export function getNewsCategoryMeta(
  value?: string | null
): NewsCategoryMeta | null {
  if (!value) return null;
  return NEWS_CATEGORY_MAP.get(value) ?? null;
}

export function isValidNewsCategory(value?: string | null): value is NewsCategory {
  if (!value) return false;
  return VALID_NEWS_CATEGORY_SET.has(value as NewsCategory);
}
