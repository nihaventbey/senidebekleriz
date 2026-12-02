export type ColumnCategory =
  | "edebiyat"
  | "sinema"
  | "tiyatro"
  | "sanat"
  | "muzik"
  | "deneme";

export const COLUMN_CATEGORIES: ReadonlyArray<{
  key: ColumnCategory;
  label: string;
  description: string;
}> = [
  {
    key: "edebiyat",
    label: "Edebiyat",
    description: "Roman okumaları, şiir, yazar portreleri ve kitap incelemeleri",
  },
  {
    key: "sinema",
    label: "Sinema",
    description: "Film eleştirileri, yönetmen dosyaları ve festival notları",
  },
  {
    key: "tiyatro",
    label: "Sahne & Tiyatro",
    description: "Oyun değerlendirmeleri, sahne sanatları ve reji okumaları",
  },
  {
    key: "sanat",
    label: "Sergi & Sanat",
    description: "Sergi kritikleri, plastik sanatlar ve küratoryal bakış",
  },
  {
    key: "muzik",
    label: "Müzik",
    description: "Konser izlenimleri, albüm incelemeleri ve müzik tarihi",
  },
  {
    key: "deneme",
    label: "Kültür Denemeleri",
    description: "Şehir hafızası, kültür politikaları ve düşünsel yazılar",
  },
];

export const COLUMN_CATEGORY_LABELS: Record<ColumnCategory, string> = {
  edebiyat: "Edebiyat",
  sinema: "Sinema",
  tiyatro: "Sahne & Tiyatro",
  sanat: "Sergi & Sanat",
  muzik: "Müzik",
  deneme: "Kültür Denemeleri",
};

export const COLUMN_CATEGORY_DESCRIPTIONS: Record<ColumnCategory, string> = {
  edebiyat: "Roman okumaları, şiir, yazar portreleri ve kitap incelemeleri",
  sinema: "Film eleştirileri, yönetmen dosyaları ve festival notları",
  tiyatro: "Oyun değerlendirmeleri, sahne sanatları ve reji okumaları",
  sanat: "Sergi kritikleri, plastik sanatlar ve küratoryal bakış",
  muzik: "Konser izlenimleri, albüm incelemeleri ve müzik tarihi",
  deneme: "Şehir hafızası, kültür politikaları ve düşünsel yazılar",
};

export const COLUMN_CATEGORY_BADGE_STYLES: Record<ColumnCategory, string> = {
  edebiyat: "bg-amber-600/12 text-amber-800 dark:text-amber-300 border-amber-500/25",
  sinema: "bg-rose-600/12 text-rose-800 dark:text-rose-300 border-rose-500/25",
  tiyatro: "bg-violet-600/12 text-violet-800 dark:text-violet-300 border-violet-500/25",
  sanat: "bg-emerald-600/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/25",
  muzik: "bg-sky-600/12 text-sky-800 dark:text-sky-300 border-sky-500/25",
  deneme: "bg-slate-600/12 text-slate-800 dark:text-slate-300 border-slate-500/25",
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
