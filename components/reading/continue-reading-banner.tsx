"use client";

import Link from "next/link";
import { ArrowRight, Clock, X } from "lucide-react";
import {
  getContinueReadingCandidate,
  useReadingHistory,
} from "@/lib/hooks/use-reading-history";
import { parseCoverImage } from "@/lib/media/cover-position";
import { cn } from "@/lib/utils";

type ContinueReadingBannerProps = {
  className?: string;
};

export function ContinueReadingBanner({ className }: ContinueReadingBannerProps) {
  const { history, isLoaded, dismissedPaths, dismissContinue } =
    useReadingHistory();

  if (!isLoaded) return null;

  const candidate = getContinueReadingCandidate(history, dismissedPaths);
  if (!candidate) return null;

  const cover = parseCoverImage(candidate.coverImage ?? null);

  return (
    <section
      aria-label="Kaldığın yerden devam et"
      className={cn("container mx-auto px-4 pt-5 pb-1", className)}
    >
      <div className="flex items-center gap-3 rounded-2xl border border-primary/25 bg-primary/[0.04] p-3 shadow-xs transition-colors hover:border-primary/40 sm:gap-4 sm:p-3.5">
        <Link
          href={candidate.path}
          className="group flex min-w-0 flex-1 items-center gap-3"
        >
          {cover.src ? (
            <span className="h-12 w-16 shrink-0 overflow-hidden rounded-xl border border-border/60 bg-muted sm:h-14 sm:w-20">
              <img
                src={cover.src}
                alt=""
                aria-hidden="true"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </span>
          ) : (
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <Clock className="h-4 w-4" aria-hidden="true" />
            </span>
          )}

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-primary">
                Kaldığın Yerden Devam Et
              </span>
              {candidate.categoryLabel && (
                <span className="text-[11px] font-medium text-muted-foreground">
                  · {candidate.categoryLabel}
                </span>
              )}
              <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                %{candidate.progress}
              </span>
            </div>

            <p className="truncate text-sm font-bold text-foreground group-hover:text-primary">
              {candidate.title}
            </p>

            <div className="h-1 w-full max-w-xs overflow-hidden rounded-full bg-border/60">
              <div
                style={{ width: `${candidate.progress}%` }}
                className="h-full rounded-full bg-primary transition-all"
              />
            </div>
          </div>

          <span className="hidden shrink-0 items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground sm:inline-flex">
            Devam Et
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </Link>

        <button
          type="button"
          onClick={() => dismissContinue(candidate.path)}
          aria-label="Kaldığın yerden devam et bandını gizle"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
