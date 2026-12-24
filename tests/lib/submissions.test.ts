import { describe, expect, it } from "vitest";
import {
  contactSubmissionSchema,
  generateReferenceCode,
  isHoneypotTriggered,
  normalizeTargetUrl,
  parseSubmissionTypeParam,
  resolveAdminEditLinkFromUrl,
} from "@/lib/submissions/config";

describe("submissions config & validation", () => {
  it("validates required fields, target_url rules, and KVKK consent", () => {
    // Missing target_url for kvkk must fail
    const kvkkNoUrl = contactSubmissionSchema.safeParse({
      request_type: "kvkk",
      full_name: "Ayşe Demir",
      email: "ayse@example.com",
      subject: "Haber kaldırma talebi",
      message: "Hakkımda yayımlanan bu haberin kaldırılmasını talep ediyorum.",
      kvkk_consent: true,
    });
    expect(kvkkNoUrl.success).toBe(false);

    // Missing target_url for icerik_kaldirma must fail
    const takedownNoUrl = contactSubmissionSchema.safeParse({
      request_type: "icerik_kaldirma",
      full_name: "Mehmet Kaya",
      email: "mehmet@example.com",
      subject: "Telif bildirimi",
      message: "Görselin izinsiz kullanıldığını düşünüyorum, lütfen kaldırın.",
      kvkk_consent: true,
    });
    expect(takedownNoUrl.success).toBe(false);

    // Valid KVKK request with relative or full URL succeeds
    const kvkkOk = contactSubmissionSchema.safeParse({
      request_type: "kvkk",
      full_name: "Ayşe Demir",
      email: "ayse@example.com",
      target_url: "https://www.senidebekleriz.com/haber/ornek-haber-123456",
      subject: "Kişisel veri silme talebi",
      message: "6698 sayılı KVKK m.11 kapsamında haberdeki kişisel verilerimin silinmesini istiyorum.",
      kvkk_consent: true,
    });
    expect(kvkkOk.success).toBe(true);

    // General inquiry does NOT require target_url
    const generalOk = contactSubmissionSchema.safeParse({
      request_type: "genel",
      full_name: "Deniz Yılmaz",
      email: "deniz@example.com",
      subject: "Yazarlık başvurusu",
      message: "Merhaba, edebiyat alanında köşe yazısı katkısı sunmak istiyorum.",
      kvkk_consent: true,
    });
    expect(generalOk.success).toBe(true);

    // False KVKK consent must fail
    const noConsent = contactSubmissionSchema.safeParse({
      request_type: "genel",
      full_name: "Deniz Yılmaz",
      email: "deniz@example.com",
      subject: "Yazarlık başvurusu",
      message: "Merhaba, edebiyat alanında köşe yazısı katkısı sunmak istiyorum.",
      kvkk_consent: false,
    });
    expect(noConsent.success).toBe(false);
  });

  it("generates unambiguous reference codes and parses query aliases", () => {
    const code = generateReferenceCode(new Date("2026-12-25T00:00:00Z"));
    expect(code).toMatch(/^SDB-2612-[2-9A-HJ-NP-Z]{4}$/);

    expect(parseSubmissionTypeParam("icerik-kaldirma")).toBe("icerik_kaldirma");
    expect(parseSubmissionTypeParam("telif")).toBe("icerik_kaldirma");
    expect(parseSubmissionTypeParam("kvkk")).toBe("kvkk");
    expect(parseSubmissionTypeParam("duzeltme")).toBe("duzeltme");
    expect(parseSubmissionTypeParam("bulten")).toBe("bulten");
    expect(parseSubmissionTypeParam("unknown")).toBeNull();
  });

  it("normalizes target URLs and detects honeypot spam", () => {
    expect(normalizeTargetUrl("/haber/test-123", "https://www.senidebekleriz.com")).toBe(
      "https://www.senidebekleriz.com/haber/test-123"
    );
    expect(normalizeTargetUrl("javascript:alert(1)")).toBeNull();
    expect(isHoneypotTriggered({ website: "http://spam.example" })).toBe(true);
    expect(isHoneypotTriggered({ website: "" })).toBe(false);
  });

  it("maps internal content URLs directly to admin edit paths", () => {
    expect(
      resolveAdminEditLinkFromUrl("https://www.senidebekleriz.com/haber/ornek-123")
    ).toEqual({
      href: "/yonetim/haberler/ornek-123/duzenle",
      label: "Haberi Yönetimde Aç",
    });

    expect(
      resolveAdminEditLinkFromUrl("https://senidebekleriz.com/etkinlik/konser-1")
    ).toEqual({
      href: "/yonetim/etkinlikler/konser-1/duzenle",
      label: "Etkinliği Yönetimde Aç",
    });

    expect(resolveAdminEditLinkFromUrl("/kose/sessiz-yazi")).toEqual({
      href: "/yonetim/kose/sessiz-yazi/duzenle",
      label: "Köşe Yazısını Yönetimde Aç",
    });

    expect(resolveAdminEditLinkFromUrl("/blog/tokat-rehberi")).toEqual({
      href: "/yonetim/yazilar/tokat-rehberi/duzenle",
      label: "Rehberi Yönetimde Aç",
    });

    expect(resolveAdminEditLinkFromUrl("/kose/yazar/resul-yilmaz")).toBeNull();
    expect(resolveAdminEditLinkFromUrl("https://example.com/haber/dis-site")).toBeNull();
  });
});
