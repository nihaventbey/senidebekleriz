import { z } from "zod";

export const SUBMISSION_TYPES = [
  "icerik_kaldirma",
  "kvkk",
  "duzeltme",
  "bulten",
  "genel",
] as const;

export type SubmissionType = (typeof SUBMISSION_TYPES)[number];

export const SUBMISSION_STATUSES = [
  "new",
  "in_review",
  "resolved",
  "rejected",
] as const;

export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const SUBMISSION_PRIORITIES = ["urgent", "normal"] as const;
export type SubmissionPriority = (typeof SUBMISSION_PRIORITIES)[number];

export type SubmissionTypeMeta = {
  type: SubmissionType;
  label: string;
  shortLabel: string;
  description: string;
  requiresUrl: boolean;
  defaultPriority: SubmissionPriority;
  badgeClass: string;
};

export const SUBMISSION_TYPE_META: Record<SubmissionType, SubmissionTypeMeta> = {
  icerik_kaldirma: {
    type: "icerik_kaldirma",
    label: "İçerik Kaldırma / Telif (Uyar-Kaldır)",
    shortLabel: "İçerik Kaldırma",
    description:
      "5651 sayılı Kanun ve 5846 sayılı FSEK kapsamında telif, kaynak atfı veya yayından kaldırma bildirimi.",
    requiresUrl: true,
    defaultPriority: "urgent",
    badgeClass:
      "border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300",
  },
  kvkk: {
    type: "kvkk",
    label: "KVKK — Kişisel Veri / Haber Kaldırma",
    shortLabel: "KVKK Talebi",
    description:
      "6698 sayılı KVKK m.11 kapsamında hakkınızdaki haberin veya kişisel verilerin silinmesi, anonimleştirilmesi ya da düzeltilmesi talebi.",
    requiresUrl: true,
    defaultPriority: "urgent",
    badgeClass:
      "border-amber-500/40 bg-amber-500/12 text-amber-800 dark:text-amber-300",
  },
  duzeltme: {
    type: "duzeltme",
    label: "Haber / Etkinlik Bilgi Düzeltme",
    shortLabel: "Düzeltme",
    description:
      "Tarih, saat, mekân, isim veya içerik hatası bildirimi.",
    requiresUrl: false,
    defaultPriority: "normal",
    badgeClass:
      "border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  },
  bulten: {
    type: "bulten",
    label: "Basın Bülteni & Etkinlik Duyurusu",
    shortLabel: "Basın Bülteni",
    description:
      "Konser, sergi, tiyatro, festival veya kültür-sanat duyurusu gönderimi.",
    requiresUrl: false,
    defaultPriority: "normal",
    badgeClass:
      "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  genel: {
    type: "genel",
    label: "Genel İletişim / Yazarlık",
    shortLabel: "Genel",
    description:
      "Soru, görüş, iş birliği veya köşe yazarlığı başvurusu.",
    requiresUrl: false,
    defaultPriority: "normal",
    badgeClass:
      "border-border/80 bg-muted/60 text-muted-foreground",
  },
};

export const SUBMISSION_STATUS_META: Record<
  SubmissionStatus,
  { label: string; badgeClass: string }
> = {
  new: {
    label: "Yeni",
    badgeClass:
      "border-primary/40 bg-primary/10 text-primary",
  },
  in_review: {
    label: "İnceleniyor",
    badgeClass:
      "border-amber-500/40 bg-amber-500/12 text-amber-800 dark:text-amber-300",
  },
  resolved: {
    label: "Çözüldü",
    badgeClass:
      "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  },
  rejected: {
    label: "Reddedildi",
    badgeClass:
      "border-border/80 bg-muted text-muted-foreground",
  },
};

const QUERY_TYPE_ALIASES: Record<string, SubmissionType> = {
  "icerik-kaldirma": "icerik_kaldirma",
  icerik_kaldirma: "icerik_kaldirma",
  kaldirma: "icerik_kaldirma",
  telif: "icerik_kaldirma",
  "uyar-kaldir": "icerik_kaldirma",
  kvkk: "kvkk",
  duzeltme: "duzeltme",
  bulten: "bulten",
  etkinlik: "bulten",
  genel: "genel",
};

export function parseSubmissionTypeParam(
  raw?: string | null
): SubmissionType | null {
  if (!raw) return null;
  const key = raw.trim().toLocaleLowerCase("tr-TR");
  return QUERY_TYPE_ALIASES[key] || null;
}

const REF_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function generateReferenceCode(now = new Date()): string {
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  let rand = "";
  for (let i = 0; i < 4; i++) {
    rand += REF_ALPHABET[Math.floor(Math.random() * REF_ALPHABET.length)];
  }
  return `SDB-${yy}${mm}-${rand}`;
}

export function normalizeTargetUrl(
  raw?: string | null,
  siteUrl = "https://www.senidebekleriz.com"
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/")) {
    return `${siteUrl.replace(/\/+$/, "")}${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function isValidTargetUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/") && trimmed.length > 1) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export const contactSubmissionSchema = z
  .object({
    request_type: z.enum(SUBMISSION_TYPES, {
      message: "Lütfen geçerli bir başvuru türü seçin.",
    }),
    full_name: z
      .string()
      .trim()
      .min(2, "Ad soyad en az 2 karakter olmalıdır.")
      .max(120, "Ad soyad en fazla 120 karakter olabilir."),
    email: z
      .string()
      .trim()
      .email("Geçerli bir e-posta adresi girin.")
      .max(160, "E-posta en fazla 160 karakter olabilir."),
    phone: z
      .string()
      .trim()
      .max(40, "Telefon en fazla 40 karakter olabilir.")
      .optional()
      .or(z.literal("")),
    organization: z
      .string()
      .trim()
      .max(120, "Kurum adı en fazla 120 karakter olabilir.")
      .optional()
      .or(z.literal("")),
    target_url: z
      .string()
      .trim()
      .max(500, "Bağlantı çok uzun.")
      .optional()
      .or(z.literal("")),
    subject: z
      .string()
      .trim()
      .min(3, "Konu başlığı en az 3 karakter olmalıdır.")
      .max(180, "Konu başlığı en fazla 180 karakter olabilir."),
    message: z
      .string()
      .trim()
      .min(15, "Mesajınız en az 15 karakter olmalıdır.")
      .max(4000, "Mesajınız en fazla 4000 karakter olabilir."),
    kvkk_consent: z.boolean().refine((val) => val === true, {
      message: "Devam etmek için KVKK aydınlatma metnini onaylamanız gerekir.",
    }),
    website: z.string().optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    const meta = SUBMISSION_TYPE_META[data.request_type];
    const urlValue = (data.target_url || "").trim();

    if (meta.requiresUrl && !urlValue) {
      ctx.addIssue({
        code: "custom",
        path: ["target_url"],
        message: "Bu talep türü için ilgili içerik bağlantısı (URL) zorunludur.",
      });
      return;
    }

    if (urlValue && !isValidTargetUrl(urlValue)) {
      ctx.addIssue({
        code: "custom",
        path: ["target_url"],
        message: "Geçerli bir web bağlantısı (https://...) veya site içi yol (/haber/...) girin.",
      });
    }
  });

export type ContactSubmissionInput = z.infer<typeof contactSubmissionSchema>;

export function isHoneypotTriggered(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;
  const val = (body as Record<string, unknown>).website;
  return typeof val === "string" && val.trim().length > 0;
}

const INTERNAL_HOST_SET = new Set([
  "senidebekleriz.com",
  "www.senidebekleriz.com",
  "localhost",
  "127.0.0.1",
]);

/**
 * Maps an internal public URL submitted by a visitor directly to its admin edit screen.
 */
export function resolveAdminEditLinkFromUrl(
  rawUrl?: string | null
): { href: string; label: string } | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let pathname = "";
  if (trimmed.startsWith("/")) {
    pathname = trimmed.split(/[?#]/)[0];
  } else {
    try {
      const parsed = new URL(trimmed);
      if (!INTERNAL_HOST_SET.has(parsed.hostname.toLowerCase())) {
        return null;
      }
      pathname = parsed.pathname;
    } catch {
      return null;
    }
  }

  const newsMatch = pathname.match(/^\/haber\/([^/]+)\/?$/);
  if (newsMatch) {
    return {
      href: `/yonetim/haberler/${newsMatch[1]}/duzenle`,
      label: "Haberi Yönetimde Aç",
    };
  }

  const eventMatch = pathname.match(/^\/etkinlik\/([^/]+)\/?$/);
  if (eventMatch) {
    return {
      href: `/yonetim/etkinlikler/${eventMatch[1]}/duzenle`,
      label: "Etkinliği Yönetimde Aç",
    };
  }

  const columnMatch = pathname.match(/^\/kose\/([^/]+)\/?$/);
  if (columnMatch && columnMatch[1] !== "yazar") {
    return {
      href: `/yonetim/kose/${columnMatch[1]}/duzenle`,
      label: "Köşe Yazısını Yönetimde Aç",
    };
  }

  const articleMatch = pathname.match(/^\/blog\/([^/]+)\/?$/);
  if (articleMatch) {
    return {
      href: `/yonetim/yazilar/${articleMatch[1]}/duzenle`,
      label: "Rehberi Yönetimde Aç",
    };
  }

  return null;
}
