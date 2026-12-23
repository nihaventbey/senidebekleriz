import { ArrowDown, Clock, ListChecks, ListTree } from "lucide-react";
import type { EditorialSection } from "@/lib/markdown-editorial";

type NewsBriefCardProps = {
  keyPoints: string[];
  sections: EditorialSection[];
  readingTimeMinutes: number;
};

export function NewsBriefCard({
  keyPoints,
  sections,
  readingTimeMinutes,
}: NewsBriefCardProps) {
  const hasKeyPoints = keyPoints.length > 0;
  const hasSections = sections.length >= 2;

  if (!hasKeyPoints && !hasSections) {
    return null;
  }

  return (
    <div className="space-y-6">
      {hasKeyPoints ? (
        <section
          aria-label="Haberin kısa özeti ve öne çıkanlar"
          className="rounded-2xl border border-primary/25 border-l-4 border-l-primary bg-primary/[0.04] p-5 shadow-xs dark:bg-primary/[0.07] sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-primary/14 text-primary">
                <ListChecks className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-xs font-extrabold uppercase tracking-[0.14em] text-primary sm:text-[13px]">
                Kısa Özet · Öne Çıkanlar
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-background/90 px-3 py-1 text-xs font-medium text-muted-foreground ring-1 ring-border/70">
              <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Tamamı {readingTimeMinutes} dk</span>
            </span>
          </div>

          <ul className="space-y-3">
            {keyPoints.map((point, index) => (
              <li
                key={index}
                className="flex items-start gap-3 text-[15px] leading-relaxed text-foreground sm:text-base"
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/14 text-xs font-bold text-primary"
                >
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">{point}</span>
              </li>
            ))}
          </ul>

          {hasSections && (
            <div className="mt-5 border-t border-primary/15 pt-4">
              <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                <ListTree className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Bu Haberde Neler Var?</span>
              </p>
              <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {sections.map((section, idx) => (
                  <li key={section.id} className="min-w-0">
                    <a
                      href={`#${section.id}`}
                      className="flex min-w-0 items-start gap-2.5 rounded-xl border border-border/70 bg-background/85 px-3 py-2 text-xs font-semibold leading-snug text-foreground transition-colors hover:border-primary/45 hover:text-primary sm:text-[13px]"
                    >
                      <span className="shrink-0 font-mono text-[11px] font-bold text-primary">
                        {String(idx + 1).padStart(2, "0")}.
                      </span>
                      <span className="min-w-0 break-words">{section.title}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-primary/15 pt-4">
            <a
              href="#haberin-detayi"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-xs transition-opacity hover:opacity-90 sm:text-[13px]"
            >
              <span>Haberin Detayına İn</span>
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </section>
      ) : (
        <nav
          aria-label="Bu haberde neler var"
          className="rounded-2xl border border-border/75 border-l-4 border-l-primary bg-muted/30 p-4 shadow-xs sm:p-5"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                <ListTree className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-xs font-extrabold uppercase tracking-[0.14em] text-foreground sm:text-[13px]">
                Bu Haberde Neler Var?
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
              <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{readingTimeMinutes} dk okuma</span>
            </span>
          </div>

          <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {sections.map((section, idx) => (
              <li key={section.id} className="min-w-0">
                <a
                  href={`#${section.id}`}
                  className="flex min-w-0 items-start gap-2.5 rounded-xl border border-border/70 bg-background px-3 py-2.5 text-xs font-semibold leading-snug text-foreground transition-colors hover:border-primary/45 hover:text-primary sm:text-[13px]"
                >
                  <span className="shrink-0 font-mono text-[11px] font-bold text-primary">
                    {String(idx + 1).padStart(2, "0")}.
                  </span>
                  <span className="min-w-0 break-words">{section.title}</span>
                </a>
              </li>
            ))}
          </ol>

          <div className="mt-3.5 border-t border-border/60 pt-3">
            <a
              href="#haberin-detayi"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground shadow-xs transition-opacity hover:opacity-90"
            >
              <span>Haberin Detayına İn</span>
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </nav>
      )}

      <div
        id="haberin-detayi"
        className="flex scroll-mt-24 items-center gap-3 pt-1"
      >
        <span className="h-px flex-1 bg-border/80" aria-hidden="true" />
        <span className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-muted-foreground">
          Haberin Detayı
        </span>
        <span className="h-px flex-1 bg-border/80" aria-hidden="true" />
      </div>
    </div>
  );
}
