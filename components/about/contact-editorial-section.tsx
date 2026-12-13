import Link from "next/link";
import {
  BadgeCheck,
  CalendarPlus,
  FileWarning,
  Feather,
  Mail,
  ShieldCheck,
} from "lucide-react";

/**
 * Editorial contact, press bulletin, correction policy, and institutional
 * transparency cards appended to the İletişim page (`/sayfa/iletisim`).
 */
export function ContactEditorialSection() {
  return (
    <section
      aria-labelledby="iletisim-editoryal-baslik"
      className="mt-12 space-y-6 border-t border-border/70 pt-10"
    >
      <div className="space-y-2">
        <h2
          id="iletisim-editoryal-baslik"
          className="font-serif text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
        >
          Yayın İlkeleri ve İletişim Kanalları
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          Seni de Bekleriz yayın ekibine bülten, etkinlik duyurusu, düzeltme
          talebi veya yazar iş birliği önerilerinizi iletebilirsiniz.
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
            <h3>Düzeltme, Güncelleme ve Telif</h3>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Haber, etkinlik saati veya mekan bilgilerindeki değişiklikleri ve
            görsel/metin telif bildirimlerini sayfa bağlantısıyla birlikte
            iletmeniz halinde kayıtlar öncelikli olarak güncellenir.
          </p>
        </article>
      </div>

      <div className="rounded-2xl border border-border/70 bg-muted/30 p-5 space-y-3">
        <div className="inline-flex items-center gap-2 text-sm font-bold text-foreground">
          <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3>Kurumsal Sayfalar ve Yayın Künyesi</h3>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
          Yayın kadromuz, gizlilik ilkelerimiz ve içerik sorumluluk çerçevesi
          hakkında detaylı bilgiye aşağıdaki sayfalardan ulaşabilirsiniz.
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
            Gizlilik Politikası
          </Link>
          <Link
            href="/sayfa/kullanim-kosullari"
            className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background px-3 py-1.5 text-foreground transition-colors hover:border-primary/50 hover:text-primary"
          >
            Kullanım Koşulları
          </Link>
        </div>
      </div>
    </section>
  );
}
