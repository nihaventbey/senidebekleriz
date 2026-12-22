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
  const hasToc = sections.length >= 3;

  if (!hasKeyPoints && !hasToc) {
    return null;
  }

  return (
    <div className="space-y-6">
      {hasKeyPoints ? (
        <section
          aria-label="Haberin kısa özeti ve öne çıkanlar"
          className="rounded-2xl border border-primary/20 border-l-4 border-l-primary bg-primary/[0.035] p-5 shadow-xs dark:bg-primary/[0.06] sm:p-6"
        >
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-primary/12 text-primary">
                <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-primary">
                Kısa Özet · Öne Çıkanlar
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-background/80 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground ring-1 ring-border/60">
              <Clock className="h-3 w-3" aria-hidden="true" />
              Tamamı {readingTimeMinutes} dk
            </span>
          </div>

          <ul className="space-y-2.5">
            {keyPoints.map((point, index) => (
              <li
                key={index}
                className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground sm:text-[15px]"
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/12 text-[11px] font-bold text-primary"
                >
                  {index + 1}
                </span>
                <span>{point}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-primary/15 pt-3.5">
            <a
              href="#haberin-detayi"
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground shadow-xs transition-opacity hover:opacity-90"
            >
              <span>Haberin Detayına İn</span>
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            </a>

            {hasToc && (
              <div className="flex min-w-0 max-w-full items-center gap-1.5 overflow-x-auto pb-0.5">
                <span className="shrink-0 text-[11px] font-semibold text-muted-foreground">
                  Bölümler:
                </span>
                {sections.map((section) => (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    className="shrink-0 rounded-full border border-border/70 bg-background/80 px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    {section.title}
                  </a>
                ))}
              </div>
            )}
          </div>
        </section>
      ) : (
        <nav
          aria-label="Haber bölümleri"
          className="flex flex-col gap-2.5 rounded-2xl border border-border/70 bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-center gap-2 overflow-x-auto pb-0.5">
            <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <ListTree className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Bölümler:
            </span>
            {sections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="shrink-0 rounded-full border border-border/70 bg-background px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                {section.title}
              </a>
            ))}
          </div>
          <a
            href="#haberin-detayi"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <span>Haberin Detayı</span>
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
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
