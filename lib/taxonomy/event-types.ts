export type EventType =
  | "tiyatro"
  | "konser"
  | "sergi"
  | "festival"
  | "sinema"
  | "edebiyat"
  | "atolye"
  | "duyuru"
  | "diger";

export type EventTypeMeta = {
  value: EventType;
  label: string;
  shortLabel: string;
  emoji: string;
  badgeClass: string;
  solidColorClass: string;
  canonicalHub: boolean;
  heading: string;
  seoTitle: string;
  seoDescription: string;
  aliases: string[];
};

export const EVENT_TYPES: EventTypeMeta[] = [
  {
    value: "tiyatro",
    label: "Tiyatro & Sahne",
    shortLabel: "Tiyatro",
    emoji: "🎭",
    badgeClass:
      "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300",
    solidColorClass: "bg-purple-600 text-white",
    canonicalHub: true,
    heading: "Tiyatro & Sahne Sanatları",
    seoTitle: "Tiyatro Oyunları & Sahne Sanatları Takvimi",
    seoDescription:
      "Devlet Tiyatroları, Şehir Tiyatroları ve özel sahnelerin güncel tiyatro oyunları, opera-bale gösterileri ve bilet bilgileri.",
    aliases: ["tiyatro", "tiyatrolar"],
  },
  {
    value: "konser",
    label: "Konser & Müzik",
    shortLabel: "Konser",
    emoji: "🎵",
    badgeClass:
      "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300",
    solidColorClass: "bg-blue-600 text-white",
    canonicalHub: true,
    heading: "Konserler & Canlı Müzik",
    seoTitle: "Konser ve Canlı Müzik Etkinlikleri Takvimi",
    seoDescription:
      "Türkiye genelinde klasik müzik, caz, senfoni ve canlı performans konser takvimi ve biletleri.",
    aliases: ["konser", "konserler"],
  },
  {
    value: "sergi",
    label: "Sergi & Müze",
    shortLabel: "Sergi",
    emoji: "🖼️",
    badgeClass:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300",
    solidColorClass: "bg-amber-600 text-white",
    canonicalHub: true,
    heading: "Sergiler & Müze Etkinlikleri",
    seoTitle: "Güncel Sergi ve Müze Etkinlikleri Takvimi",
    seoDescription:
      "Türkiye genelindeki güncel resim, heykel, çağdaş sanat sergileri, müze açılışları ve galeri etkinlikleri takvimi.",
    aliases: ["sergi", "sergiler"],
  },
  {
    value: "festival",
    label: "Festival & Şenlik",
    shortLabel: "Festival",
    emoji: "🎪",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300",
    solidColorClass: "bg-emerald-600 text-white",
    canonicalHub: true,
    heading: "Festivaller & Şenlikler",
    seoTitle: "Kültür Yolu & Şehir Festivalleri Takvimi",
    seoDescription:
      "Türkiye Kültür Yolu Festivalleri, müzik, tiyatro ve şehir kültür-sanat şenlikleri programı.",
    aliases: ["festival", "festivaller"],
  },
  {
    value: "sinema",
    label: "Sinema & Gösterim",
    shortLabel: "Sinema",
    emoji: "🎬",
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300",
    solidColorClass: "bg-rose-600 text-white",
    canonicalHub: true,
    heading: "Sinema Gösterimleri & Film Festivalleri",
    seoTitle: "Sinema Gösterimleri, Sinematek & Film Festivalleri Takvimi",
    seoDescription:
      "Türkiye genelinde film festivalleri, Sinematek seçkileri, açık hava sinema gösterimleri ve belgesel programları.",
    aliases: ["sinema", "film-gosterimi"],
  },
  {
    value: "edebiyat",
    label: "İmza Günü & Edebiyat",
    shortLabel: "İmza & Edebiyat",
    emoji: "📚",
    badgeClass:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300",
    solidColorClass: "bg-indigo-600 text-white",
    canonicalHub: true,
    heading: "İmza Günleri & Edebiyat Buluşmaları",
    seoTitle: "Yazar İmza Günleri, Söyleşiler & Kitap Fuarları",
    seoDescription:
      "Türkiye genelindeki yazar imza günleri, kitap lansmanları, edebiyat söyleşileri ve kitap fuarları takvimi.",
    aliases: ["edebiyat", "imza-gunleri", "imza-gunu", "soylesi", "kitap-fuari"],
  },
  {
    value: "atolye",
    label: "Atölye, Panel & Söyleşi",
    shortLabel: "Atölye & Panel",
    emoji: "🧭",
    badgeClass:
      "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300",
    solidColorClass: "bg-teal-600 text-white",
    canonicalHub: true,
    heading: "Atölyeler, Paneller & Kültür Söyleşileri",
    seoTitle: "Sanat Atölyeleri, Paneller ve Müze Eğitim Programları",
    seoDescription:
      "Müze atölyeleri, kültür-sanat panelleri, küratörlü turlar, seminer ve konferans etkinlikleri takvimi.",
    aliases: ["atolye", "atolyeler", "panel"],
  },
  {
    value: "duyuru",
    label: "Duyuru & Çağrı",
    shortLabel: "Duyuru",
    emoji: "📢",
    badgeClass:
      "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300",
    solidColorClass: "bg-orange-600 text-white",
    canonicalHub: false,
    heading: "Kültür & Sanat Duyuruları",
    seoTitle: "Kültür Sanat Açık Çağrıları & Yarışma Duyuruları",
    seoDescription:
      "Kültür ve sanat kurumlarının açık çağrıları, yarışma başvuruları ve resmi duyuruları.",
    aliases: ["duyuru"],
  },
  {
    value: "diger",
    label: "Diğer Kültür",
    shortLabel: "Diğer",
    emoji: "✨",
    badgeClass:
      "bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-900/60 dark:text-slate-300 dark:border-slate-700",
    solidColorClass: "bg-slate-700 text-white",
    canonicalHub: false,
    heading: "Diğer Kültür Etkinlikleri",
    seoTitle: "Kültür & Sanat Etkinlikleri",
    seoDescription: "Türkiye genelindeki kültür ve sanat etkinlikleri.",
    aliases: ["diger"],
  },
];

export const VALID_EVENT_TYPE_SET = new Set<EventType>(
  EVENT_TYPES.map((t) => t.value)
);

export const CANONICAL_EVENT_HUB_SLUGS: EventType[] = EVENT_TYPES.filter(
  (t) => t.canonicalHub
).map((t) => t.value);

const EVENT_TYPE_MAP = new Map<string, EventTypeMeta>(
  EVENT_TYPES.map((t) => [t.value, t])
);

export const EVENT_TYPE_LABELS: Record<EventType, string> = Object.fromEntries(
  EVENT_TYPES.map((t) => [t.value, t.shortLabel])
) as Record<EventType, string>;

export const EVENT_TYPE_COLORS: Record<EventType, string> = Object.fromEntries(
  EVENT_TYPES.map((t) => [t.value, t.solidColorClass])
) as Record<EventType, string>;

export function getEventTypeMeta(value?: string | null): EventTypeMeta | null {
  if (!value) return null;
  return EVENT_TYPE_MAP.get(value) ?? null;
}

export function isValidEventType(value?: string | null): value is EventType {
  if (!value) return false;
  return VALID_EVENT_TYPE_SET.has(value as EventType);
}
