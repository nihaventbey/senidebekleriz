"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { parseCoverImage } from "@/lib/media/cover-position";
import { cn } from "@/lib/utils";

type NextArticlePillProps = {
  title: string;
  href: string;
  categoryLabel?: string | null;
  coverImage?: string | null;
};

export function NextArticlePill({
  title,
  href,
  categoryLabel,
  coverImage,
}: NextArticlePillProps) {
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (dismissed) return;
    let rafId: number | null = null;

    function measure() {
      rafId = null;
      const articleEl = document.querySelector<HTMLElement>("[data-reading-article]");
      if (articleEl) {
        const rect = articleEl.getBoundingClientRect();
        const total = Math.max(1, articleEl.offsetHeight - window.innerHeight * 0.65);
        const passed = -rect.top;
        setVisible(passed / total >= 0.85);
      } else {
        const scrollable =
          document.documentElement.scrollHeight - window.innerHeight;
        setVisible(scrollable > 200 && window.scrollY / scrollable >= 0.85);
      }
    }

    function onScroll() {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(measure);
    }

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [dismissed]);

  if (dismissed || !visible) return null;

  const cover = parseCoverImage(coverImage ?? null);

  return (
    <aside
      data-next-article-pill="true"
      aria-label="Sıradaki önerilen haber"
      className={cn(
        "fixed inset-x-3 bottom-4 z-30 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[21rem]",
        "animate-in fade-in slide-in-from-bottom-3 duration-250"
      )}
    >
      <div className="flex items-center gap-2.5 rounded-2xl border border-border/80 bg-background/95 p-2 shadow-xl backdrop-blur-md">
        <Link
          href={href}
          className="group flex min-w-0 flex-1 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          {cover.src ? (
            <span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-border/60 bg-muted">
              <img
                src={cover.src}
                alt=""
                aria-hidden="true"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </span>
          ) : (
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-primary">
              <span>Sıradaki</span>
              {categoryLabel ? <span className="text-muted-foreground">· {categoryLabel}</span> : null}
              <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </p>
            <p className="truncate text-xs font-bold leading-snug text-foreground group-hover:text-primary">
              {title}
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Sıradaki haber önerisini kapat"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
