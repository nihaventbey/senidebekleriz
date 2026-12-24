"use client";

import { useEffect, useRef } from "react";
import { useReadingHistory } from "@/lib/hooks/use-reading-history";

type ReadingHistoryTrackerProps = {
  id: string;
  slug: string;
  path: string;
  title: string;
  type: "news" | "column" | "article";
  category?: string | null;
  categoryLabel?: string | null;
  citySlug?: string | null;
  cityName?: string | null;
  coverImage?: string | null;
  readingMinutes: number;
};

export function ReadingHistoryTracker(props: ReadingHistoryTrackerProps) {
  const { upsertVisit, updateProgress } = useReadingHistory();
  const lastReportedRef = useRef(0);

  useEffect(() => {
    upsertVisit({
      id: props.id,
      slug: props.slug,
      path: props.path,
      title: props.title,
      type: props.type,
      category: props.category ?? null,
      categoryLabel: props.categoryLabel ?? null,
      citySlug: props.citySlug ?? null,
      cityName: props.cityName ?? null,
      coverImage: props.coverImage ?? null,
      progress: 0,
      readingMinutes: props.readingMinutes,
    });
    lastReportedRef.current = 0;

    let rafId: number | null = null;

    function computeRatio(): number {
      const articleEl = document.querySelector<HTMLElement>(
        "[data-reading-article]"
      );
      if (articleEl) {
        const rect = articleEl.getBoundingClientRect();
        const total = Math.max(
          1,
          articleEl.offsetHeight - window.innerHeight * 0.65
        );
        return Math.min(1, Math.max(0, -rect.top / total));
      }
      const scrollable =
        document.documentElement.scrollHeight - window.innerHeight;
      return scrollable > 0
        ? Math.min(1, Math.max(0, window.scrollY / scrollable))
        : 0;
    }

    function syncProgress(force = false) {
      rafId = null;
      const pct = Math.round(computeRatio() * 100);
      if (force || pct >= lastReportedRef.current + 10 || (pct >= 90 && lastReportedRef.current < 90)) {
        lastReportedRef.current = pct;
        updateProgress(props.path, pct);
      }
    }

    function onScroll() {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => syncProgress(false));
    }

    function onPageHide() {
      syncProgress(true);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", onPageHide);
    return () => {
      syncProgress(true);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", onPageHide);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [
    props.id,
    props.slug,
    props.path,
    props.title,
    props.type,
    props.category,
    props.categoryLabel,
    props.citySlug,
    props.cityName,
    props.coverImage,
    props.readingMinutes,
    upsertVisit,
    updateProgress,
  ]);

  return null;
}
