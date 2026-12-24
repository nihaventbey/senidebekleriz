"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileWarning,
  Loader2,
  Mail,
  Send,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  SUBMISSION_TYPES,
  SUBMISSION_TYPE_META,
  parseSubmissionTypeParam,
  type SubmissionType,
} from "@/lib/submissions/config";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type SubmittedReceipt = {
  referenceCode: string;
  requestType: SubmissionType;
  email: string;
};

export function ContactSubmissionForm() {
  const searchParams = useSearchParams();

  const [requestType, setRequestType] = useState<SubmissionType>("icerik_kaldirma");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [organization, setOrganization] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [kvkkConsent, setKvkkConsent] = useState(false);
  const [website, setWebsite] = useState(""); // honeypot

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SubmittedReceipt | null>(null);

  useEffect(() => {
    const konu = parseSubmissionTypeParam(searchParams.get("konu"));
    const urlParam = searchParams.get("url");

    if (konu) {
      setRequestType(konu);
    }
    if (urlParam && urlParam.trim()) {
      setTargetUrl(urlParam.trim());
    }
  }, [searchParams]);

  const activeMeta = SUBMISSION_TYPE_META[requestType];

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    if (!kvkkConsent) {
      setErrorMessage("Devam etmek için KVKK aydınlatma metnini onaylamanız gerekir.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          request_type: requestType,
          full_name: fullName,
          email,
          phone,
          organization,
          target_url: targetUrl,
          subject,
          message,
          kvkk_consent: kvkkConsent,
          website,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const errText = data?.error || "Başvurunuz gönderilemedi.";
        setErrorMessage(errText);
        toast.error("Başvuru gönderilemedi", errText);
        return;
      }

      setReceipt({
        referenceCode: data.referenceCode,
        requestType,
        email,
      });
      toast.success("Başvurunuz alındı", `Takip kodunuz: ${data.referenceCode}`);
    } catch {
      const fallbackErr =
        "Bağlantı hatası oluştu. Lütfen tekrar deneyin veya iletisim@senidebekleriz.com adresine yazın.";
      setErrorMessage(fallbackErr);
      toast.error("Gönderim hatası", fallbackErr);
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setReceipt(null);
    setErrorMessage(null);
    setFullName("");
    setEmail("");
    setPhone("");
    setOrganization("");
    setTargetUrl("");
    setSubject("");
    setMessage("");
    setKvkkConsent(false);
    setWebsite("");
  }

  async function handleCopyReference() {
    if (!receipt?.referenceCode || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(receipt.referenceCode);
      toast.success("Takip kodu kopyalandı");
    } catch {
      // Ignore
    }
  }

  if (receipt) {
    const receiptMeta = SUBMISSION_TYPE_META[receipt.requestType];
    return (
      <div
        id="basvuru-formu"
        className="scroll-mt-24 rounded-3xl border border-emerald-500/35 bg-emerald-500/5 p-6 shadow-xs sm:p-8"
      >
        <div className="space-y-4">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <h3 className="font-serif text-2xl font-bold text-foreground">
              Başvurunuz Kaydedildi
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              <strong>{receiptMeta.label}</strong> konulu talebiniz yayın ekibimizin yönetim paneline ulaştı. Yanıtlar{" "}
              <strong>{receipt.email}</strong> adresine iletilecektir.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border/70 bg-background px-4 py-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Başvuru Takip Kodu
              </p>
              <p className="font-mono text-lg font-extrabold tracking-wide text-primary">
                {receipt.referenceCode}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyReference}
              className="ml-auto gap-1.5 text-xs"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Kopyala
            </Button>
          </div>

          <p className="text-xs text-muted-foreground">
            {receiptMeta.defaultPriority === "urgent"
              ? "İçerik kaldırma ve KVKK başvuruları öncelikli olarak (hedef 24–72 saat; KVKK m.13 uyarınca en geç 30 gün içinde) değerlendirilir."
              : "Talebiniz yayın ekibimiz tarafından en kısa sürede incelenecektir."}
          </p>

          <div className="pt-1">
            <Button type="button" variant="outline" size="sm" onClick={handleReset}>
              Yeni Başvuru Gönder
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <section
      id="basvuru-formu"
      aria-labelledby="basvuru-formu-baslik"
      className="scroll-mt-24 rounded-3xl border border-border/80 bg-card p-5 shadow-xs sm:p-7"
    >
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Doğrudan Başvuru Formu</span>
        </div>
        <h2
          id="basvuru-formu-baslik"
          className="font-serif text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
        >
          İletişim, İçerik Kaldırma &amp; KVKK Talebi
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Telif / uyar-kaldır bildirimlerinizi, 6698 sayılı KVKK kapsamındaki kişisel veri veya haber kaldırma başvurularınızı, düzeltme taleplerinizi ve basın bültenlerinizi aşağıdaki formdan doğrudan iletebilirsiniz.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
        {/* Honeypot anti-spam field */}
        <div className="hidden" aria-hidden="true">
          <label htmlFor="contact-website-hp">Web sitesi</label>
          <input
            id="contact-website-hp"
            type="text"
            name="website"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        {/* Request Type Selector */}
        <div className="space-y-2">
          <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Başvuru Türü
          </Label>
          <div className="grid gap-2 sm:grid-cols-2">
            {SUBMISSION_TYPES.map((typeKey) => {
              const meta = SUBMISSION_TYPE_META[typeKey];
              const active = requestType === typeKey;
              return (
                <button
                  key={typeKey}
                  type="button"
                  onClick={() => {
                    setRequestType(typeKey);
                    setErrorMessage(null);
                  }}
                  aria-pressed={active}
                  className={cn(
                    "flex flex-col items-start rounded-2xl border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                    active
                      ? "border-primary bg-primary/8 shadow-xs"
                      : "border-border/70 bg-background hover:border-primary/40 hover:bg-muted/30"
                  )}
                >
                  <span className="flex w-full items-center justify-between gap-2 text-xs font-bold text-foreground sm:text-[13px]">
                    <span>{meta.label}</span>
                    {meta.defaultPriority === "urgent" && (
                      <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                        Öncelikli
                      </span>
                    )}
                  </span>
                  <span className="mt-1 line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                    {meta.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Contextual Legal / Transparency Notice */}
        {requestType === "kvkk" && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>KVKK m.11 / m.13 Bilgilendirmesi:</strong> Hakkınızda yayımlanan bir içerikteki kişisel verilerin silinmesini, anonimleştirilmesini veya haberin kaldırılmasını talep edebilirsiniz. Başvurunuz öncelikli (hedef 24–72 saat; yasal süre en geç 30 gün) olarak incelenir.
            </span>
          </div>
        )}

        {requestType === "icerik_kaldirma" && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs leading-relaxed text-rose-900 dark:text-rose-200">
            <FileWarning className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>Uyar-Kaldır &amp; Editoryal Şeffaflık:</strong> Kültür-sanat haberlerimiz kamuya açık bültenler ve güvenilir basın kaynaklarından yapay zeka destekli derleme ve editör denetimiyle özgünleştirilmektedir. Telif, kaynak atfı veya kaldırma taleplerinizde ilgili sayfa bağlantısını ve gerekçenizi yazmanız halinde kayıt öncelikli olarak güncellenir veya yayından kaldırılır.
            </span>
          </div>
        )}

        {/* Identity Row */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="contact-full-name" className="text-xs font-semibold">
              Ad Soyad <span className="text-destructive">*</span>
            </Label>
            <Input
              id="contact-full-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Adınız Soyadınız"
              autoComplete="name"
              maxLength={120}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="contact-email" className="text-xs font-semibold">
              E-posta Adresi <span className="text-destructive">*</span>
            </Label>
            <Input
              id="contact-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ornek@alanadi.com"
              autoComplete="email"
              maxLength={160}
              required
            />
          </div>
        </div>

        {/* Optional Contact Row */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="contact-org" className="text-xs font-semibold">
              Kurum / Yayın / Temsil (Opsiyonel)
            </Label>
            <Input
              id="contact-org"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              placeholder="Örn: Avukat, Ajans, Sanatçı, PR"
              maxLength={120}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="contact-phone" className="text-xs font-semibold">
              Telefon (Opsiyonel)
            </Label>
            <Input
              id="contact-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+90 5xx xxx xx xx"
              autoComplete="tel"
              maxLength={40}
            />
          </div>
        </div>

        {/* Target URL */}
        <div className="space-y-1.5">
          <Label htmlFor="contact-target-url" className="text-xs font-semibold">
            İlgili Sayfa Bağlantısı (URL){" "}
            {activeMeta.requiresUrl ? (
              <span className="text-destructive">*</span>
            ) : (
              <span className="font-normal text-muted-foreground">(Opsiyonel)</span>
            )}
          </Label>
          <Input
            id="contact-target-url"
            type="url"
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            placeholder="https://www.senidebekleriz.com/haber/..."
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={500}
            required={activeMeta.requiresUrl}
          />
          {activeMeta.requiresUrl && (
            <p className="text-[11px] text-muted-foreground">
              Kaldırılmasını veya incelenmesini istediğiniz haber, etkinlik ya da yazının tam adresini girin.
            </p>
          )}
        </div>

        {/* Subject */}
        <div className="space-y-1.5">
          <Label htmlFor="contact-subject" className="text-xs font-semibold">
            Konu Başlığı <span className="text-destructive">*</span>
          </Label>
          <Input
            id="contact-subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={
              requestType === "kvkk"
                ? "Örn: Kişisel verilerin silinmesi / haber kaldırma talebi"
                : requestType === "icerik_kaldirma"
                ? "Örn: İçerik / görsel telif kaldırma talebi"
                : "Kısa ve açıklayıcı başlık"
            }
            maxLength={180}
            required
          />
        </div>

        {/* Message */}
        <div className="space-y-1.5">
          <Label htmlFor="contact-message" className="text-xs font-semibold">
            Açıklama / Talep Metni <span className="text-destructive">*</span>
          </Label>
          <Textarea
            id="contact-message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={5}
            maxLength={4000}
            placeholder={
              requestType === "kvkk"
                ? "Hangi kişisel verinizin veya içeriğin kaldırılmasını istediğinizi ve varsa kimlik/temsil ilişkinizi kısaca belirtin."
                : "Talebinizi, varsa resmi kaynak bağlantısını ve düzeltilmesini istediğiniz detayı yazın."
            }
            required
          />
          <p className="text-right text-[11px] text-muted-foreground tabular-nums">
            {message.length} / 4000
          </p>
        </div>

        {/* KVKK Consent Checkbox */}
        <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-border/70 bg-muted/25 p-3.5 text-xs leading-relaxed text-muted-foreground">
          <input
            type="checkbox"
            checked={kvkkConsent}
            onChange={(e) => setKvkkConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-primary"
            required
          />
          <span>
            Formda paylaştığım kişisel verilerin yalnızca başvurumun değerlendirilmesi ve yanıtlanması amacıyla işlenmesini kabul ediyor;{" "}
            <Link
              href="/sayfa/gizlilik-politikasi"
              className="font-semibold text-primary underline underline-offset-2"
            >
              Gizlilik Politikası ve KVKK Aydınlatma Metni
            </Link>
            &apos;ni okuduğumu beyan ediyorum.
          </span>
        </label>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-muted-foreground">
            Dilerseniz doğrudan{" "}
            <a
              href="mailto:iletisim@senidebekleriz.com"
              className="font-semibold text-primary hover:underline"
            >
              iletisim@senidebekleriz.com
            </a>{" "}
            adresine de yazabilirsiniz.
          </p>

          <Button
            type="submit"
            disabled={submitting}
            className="gap-2 px-5 font-semibold"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Gönderiliyor...</span>
              </>
            ) : (
              <>
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Başvuruyu Gönder</span>
              </>
            )}
          </Button>
        </div>
      </form>
    </section>
  );
}
