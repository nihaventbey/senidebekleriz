import { Suspense } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  CalendarPlus,
  FileWarning,
  Feather,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { ContactSubmissionForm } from "@/components/about/contact-submission-form";

function FormFallback() {
  return (
    <div
      id="basvuru-formu"
      className="h-96 animate-pulse rounded-3xl border border-border/70 bg-muted/30"
    />
  );
}

/**
 * Editorial contact, takedown/KVKK submission form, press bulletin,
 * correction policy, and institutional transparency cards appended to `/sayfa/iletisim`.
 */
export function ContactEditorialSection() {
  return (
    <section
      aria-labelledby="iletisim-editoryal-baslik"
      className="mt-10 space-y-8 border-t border-border/70 pt-10"
    >
      <Suspense fallback={<FormFallback />}>
        <ContactSubmissionForm />
      </Suspense>

      <div className="space-y-2 pt-2">
        <h2
          id="iletisim-editoryal-baslik"
          className="font-serif text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
        >
          Yayın İlkeleri ve İletişim Kanalları
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          Seni de Bekleriz yayın ekibine bülten, etkinlik duyurusu, düzeltme,
          telif/kaldırma veya KVKK başvurularınızı yukarıdaki form üzerinden
          iletmeniz halinde her talep takip kodu ile kayıt altına alınır.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <article className="space-y-2 rounded-2xl border border-border/70 bg-card p-5 shadow-xs">
          <div className="inline-flex items-center gap-2 text-sm font-bold text-foreground">
            <CalendarPlus className="h-4 w-4 text-primary" aria-hidden="true" />
            <h3>Basın Bülteni ve Etkinlik Bildirimi</h3>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Tiyatro prömiyerleri, sergi açılışları, müze duyuruları, konserler,
            imza günleri ve kültür festivalleri için resmi basın bültenlerini
            tarih, mekân ve bilet/kaynak bağlantısı ile paylaşabilirsiniz.
          </p>
        </article>

        <article className="space-y-2 rounded-2xl border border-border/70 bg-card p-5 shadow-xs">
          <div className="inline-flex items-center gap-2 text-sm font-bold text-foreground">
            <FileWarning className="h-4 w-4 text-primary" aria-hidden="true" />
            <h3>Uyar-Kaldır, Telif ve KVKK</h3>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Haber, görsel telif bildirimleri veya 6698 sayılı KVKK m.11
            kapsamındaki kişisel veri/içerik kaldırma başvuruları sayfa
            bağlantısıyla iletildiğinde öncelikli olarak incelenir ve
            sonuçlandırılır.
          </p>
        </article>
      </div>

      <div className="space-y-3 rounded-2xl border border-border/70 bg-muted/30 p-5">
        <div className="inline-flex items-center gap-2 text-sm font-bold text-foreground">
          <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3>Kurumsal Sayfalar ve Yayın Künyesi</h3>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
          Yapay zeka destekli editoryal derleme sürecimiz, yayın kadromuz,
          gizlilik ilkelerimiz ve içerik sorumluluk çerçevesi hakkında detaylı
          bilgiye aşağıdaki sayfalardan ulaşabilirsiniz.
        </p>
        <div className="flex flex-wrap gap-3 pt-1 text-xs font-medium">
          <Link
            href="/sayfa/hakkimizda#kunye"
            className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background px-3 py-1.5 text-foreground transition-colors hover:border-primary/50 hover:text-primary"
          >
            <BadgeCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Yayın Künyesi &amp; Editörler
          </Link>
          <Link
            href="/kose"
            className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background px-3 py-1.5 text-foreground transition-colors hover:border-primary/50 hover:text-primary"
          >
            <Feather className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Köşe &amp; Dergi
          </Link>
          <Link
            href="/sayfa/gizlilik-politikasi"
            className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background px-3 py-1.5 text-foreground transition-colors hover:border-primary/50 hover:text-primary"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Gizlilik &amp; KVKK
          </Link>
          <Link
            href="/sayfa/kullanim-kosullari"
            className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background px-3 py-1.5 text-foreground transition-colors hover:border-primary/50 hover:text-primary"
          >
            Kullanım Koşulları &amp; Uyar-Kaldır
          </Link>
        </div>
      </div>
    </section>
  );
}
