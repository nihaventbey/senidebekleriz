export type ColumnCategory =
  | "oyku"
  | "gezi"
  | "deneme"
  | "edebiyat"
  | "sinema"
  | "tiyatro"
  | "sanat"
  | "muzik";

export const COLUMN_CATEGORIES: ReadonlyArray<{
  key: ColumnCategory;
  label: string;
  description: string;
}> = [
  {
    key: "oyku",
    label: "Öykü",
    description: "Yazarlarımızdan özgün kısa öyküler, anlatılar ve kurgu metinler",
  },
  {
    key: "gezi",
    label: "Gezi Yazısı",
    description: "Kişisel yolculuk notları, şehir gözlemleri ve edebi seyahat izlenimleri",
  },
  {
    key: "deneme",
    label: "Deneme & Köşe",
    description: "Hayata, şehir hafızasına ve kültüre dair kişisel denemeler ve köşe yazıları",
  },
  {
    key: "edebiyat",
    label: "Edebiyat & Şiir",
    description: "Kitap okumaları, şiir, yazar portreleri ve edebi çözümlemeler",
  },
  {
    key: "sinema",
    label: "Sinema",
    description: "Film yazıları, yönetmen dosyaları ve festival izlenimleri",
  },
  {
    key: "tiyatro",
    label: "Sahne & Tiyatro",
    description: "Oyun izlenimleri, sahne sanatları ve reji notları",
  },
  {
    key: "sanat",
    label: "Sergi & Sanat",
    description: "Sergi notları, plastik sanatlar ve görsel kültür yazıları",
  },
  {
    key: "muzik",
    label: "Müzik",
    description: "Konser izlenimleri, albüm notları ve müzik kültürü",
  },
];

export const COLUMN_CATEGORY_LABELS: Record<ColumnCategory, string> = {
  oyku: "Öykü",
  gezi: "Gezi Yazısı",
  deneme: "Deneme & Köşe",
  edebiyat: "Edebiyat & Şiir",
  sinema: "Sinema",
  tiyatro: "Sahne & Tiyatro",
  sanat: "Sergi & Sanat",
  muzik: "Müzik",
};

export const COLUMN_CATEGORY_DESCRIPTIONS: Record<ColumnCategory, string> = {
  oyku: "Yazarlarımızdan özgün kısa öyküler, anlatılar ve kurgu metinler",
  gezi: "Kişisel yolculuk notları, şehir gözlemleri ve edebi seyahat izlenimleri",
  deneme: "Hayata, şehir hafızasına ve kültüre dair kişisel denemeler ve köşe yazıları",
  edebiyat: "Kitap okumaları, şiir, yazar portreleri ve edebi çözümlemeler",
  sinema: "Film yazıları, yönetmen dosyaları ve festival izlenimleri",
  tiyatro: "Oyun izlenimleri, sahne sanatları ve reji notları",
  sanat: "Sergi notları, plastik sanatlar ve görsel kültür yazıları",
  muzik: "Konser izlenimleri, albüm notları ve müzik kültürü",
};

export const COLUMN_CATEGORY_BADGE_STYLES: Record<ColumnCategory, string> = {
  oyku: "bg-orange-600/12 text-orange-800 dark:text-orange-300 border-orange-500/25",
  gezi: "bg-teal-600/12 text-teal-800 dark:text-teal-300 border-teal-500/25",
  deneme: "bg-slate-600/12 text-slate-800 dark:text-slate-300 border-slate-500/25",
  edebiyat: "bg-amber-600/12 text-amber-800 dark:text-amber-300 border-amber-500/25",
  sinema: "bg-rose-600/12 text-rose-800 dark:text-rose-300 border-rose-500/25",
  tiyatro: "bg-violet-600/12 text-violet-800 dark:text-violet-300 border-violet-500/25",
  sanat: "bg-emerald-600/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/25",
  muzik: "bg-sky-600/12 text-sky-800 dark:text-sky-300 border-sky-500/25",
};

const VALID_CATEGORY_SET = new Set<string>(COLUMN_CATEGORIES.map((c) => c.key));

export function isValidColumnCategory(
  val?: string | null
): val is ColumnCategory {
  return Boolean(val && VALID_CATEGORY_SET.has(val));
}

export function estimateColumnReadingMinutes(content: string): number {
  const words = (content || "").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export function getAuthorInitials(name: string): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Y";
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toLocaleUpperCase("tr-TR");
  }
  const first = parts[0][0] || "";
  const last = parts[parts.length - 1][0] || "";
  return `${first}${last}`.toLocaleUpperCase("tr-TR");
}

export function normalizeSocialHandle(
  raw?: string | null,
  platform: "instagram" | "x" = "instagram"
): { handle: string; url: string } | null {
  const trimmed = (raw || "").trim();
  if (!trimmed) return null;

  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return null;
  }

  let candidate = trimmed;

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return null;
      }
      const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
      const allowedHosts =
        platform === "instagram"
          ? ["instagram.com"]
          : ["x.com", "twitter.com"];
      if (!allowedHosts.includes(host)) {
        return null;
      }
      const seg = parsed.pathname.split("/").filter(Boolean)[0] || "";
      candidate = seg;
    } catch {
      return null;
    }
  } else if (/^[a-z0-9-]+\.[a-z]{2,}/i.test(trimmed)) {
    // Reject non-URL strings starting with arbitrary domains/paths unless handled cleanly
    const cleanHost = trimmed.replace(/^www\./i, "");
    const match = cleanHost.match(/^(?:instagram\.com|x\.com|twitter\.com)\/([^/?#]+)/i);
    if (match?.[1]) {
      candidate = match[1];
    } else {
      return null;
    }
  }

  const handle = candidate.replace(/^@+/, "").replace(/[/?#].*$/, "").trim();
  if (!handle || !/^[A-Za-z0-9._-]{1,40}$/.test(handle)) {
    return null;
  }

  const base =
    platform === "instagram" ? "https://www.instagram.com" : "https://x.com";
  return {
    handle: `@${handle}`,
    url: `${base}/${handle}`,
  };
}

export function sanitizeAuthorWebsite(raw?: string | null): string | null {
  const trimmed = (raw || "").trim();
  if (!trimmed) return null;

  const withProto = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)
      ? `https://${trimmed}`
      : "";
  if (!withProto) return null;

  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
