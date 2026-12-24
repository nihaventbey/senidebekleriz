"use client";

import { useCallback, useEffect, useState } from "react";

export type ReadingHistoryItem = {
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
  progress: number;
  readingMinutes: number;
  updatedAt: number;
};

const STORAGE_KEY = "senidebekleriz_reading_history";
const DISMISSED_KEY = "senidebekleriz_dismissed_continue";
const CHANGE_EVENT = "sdb-reading-history-changed";
const MAX_HISTORY_ITEMS = 20;

export function upsertReadingHistoryList(
  list: ReadingHistoryItem[],
  item: ReadingHistoryItem,
  maxItems = MAX_HISTORY_ITEMS
): ReadingHistoryItem[] {
  const existing = list.find((entry) => entry.path === item.path);
  const clampedProgress = Math.max(0, Math.min(100, Math.round(item.progress)));
  const merged: ReadingHistoryItem = existing
    ? {
        ...existing,
        ...item,
        progress: Math.max(existing.progress, clampedProgress),
        updatedAt: item.updatedAt,
      }
    : { ...item, progress: clampedProgress };

  return [merged, ...list.filter((entry) => entry.path !== item.path)]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, maxItems);
}

export function getContinueReadingCandidate(
  list: ReadingHistoryItem[],
  dismissedPaths?: Set<string>
): ReadingHistoryItem | null {
  const sorted = [...list].sort((a, b) => b.updatedAt - a.updatedAt);
  for (const item of sorted) {
    if (dismissedPaths?.has(item.path)) continue;
    if (item.progress >= 15 && item.progress <= 82) {
      return item;
    }
  }
  return null;
}

export function rankPersonalizedNews<
  T extends {
    slug: string;
    category?: string | null;
    citySlug?: string | null;
    cityName?: string | null;
  },
>(
  pool: T[],
  history: ReadingHistoryItem[],
  limit = 4
): { items: T[]; topLabels: string[] } {
  if (!pool.length || !history.length) {
    return { items: [], topLabels: [] };
  }

  const categoryWeights = new Map<string, { score: number; label: string }>();
  const cityWeights = new Map<string, { score: number; label: string }>();
  const finishedSlugs = new Set<string>();
  const visitedPaths = new Set<string>();

  history.slice(0, 15).forEach((entry, idx) => {
    const recencyWeight = Math.max(0.4, 1.5 - idx * 0.08);
    visitedPaths.add(entry.path);
    if (entry.progress >= 80) finishedSlugs.add(entry.slug);

    if (entry.category) {
      const prev = categoryWeights.get(entry.category);
      categoryWeights.set(entry.category, {
        score: (prev?.score || 0) + recencyWeight * 2,
        label: entry.categoryLabel || prev?.label || entry.category,
      });
    }
    if (entry.citySlug) {
      const prev = cityWeights.get(entry.citySlug);
      cityWeights.set(entry.citySlug, {
        score: (prev?.score || 0) + recencyWeight * 1.6,
        label: entry.cityName || prev?.label || entry.citySlug,
      });
    }
  });

  const scored = pool
    .filter(
      (candidate) =>
        !finishedSlugs.has(candidate.slug) &&
        !visitedPaths.has(`/haber/${candidate.slug}`)
    )
    .map((candidate) => {
      let score = 0;
      if (candidate.category) {
        score += categoryWeights.get(candidate.category)?.score || 0;
      }
      if (candidate.citySlug) {
        score += cityWeights.get(candidate.citySlug)?.score || 0;
      }
      return { candidate, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const labelCandidates: Array<{ label: string; score: number }> = [];
  for (const val of categoryWeights.values()) {
    labelCandidates.push(val);
  }
  for (const val of cityWeights.values()) {
    labelCandidates.push(val);
  }
  labelCandidates.sort((a, b) => b.score - a.score);

  const uniqueLabels: string[] = [];
  for (const c of labelCandidates) {
    if (!c.label || uniqueLabels.includes(c.label)) continue;
    uniqueLabels.push(c.label);
    if (uniqueLabels.length >= 2) break;
  }

  return {
    items: scored.slice(0, limit).map((entry) => entry.candidate),
    topLabels: uniqueLabels,
  };
}

function readHistoryFromStorage(): ReadingHistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeHistoryToStorage(list: ReadingHistoryItem[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

function readDismissedFromStorage(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(DISMISSED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

export function useReadingHistory() {
  const [history, setHistory] = useState<ReadingHistoryItem[]>([]);
  const [dismissedPaths, setDismissedPaths] = useState<Set<string>>(new Set());
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const sync = () => {
      setHistory(readHistoryFromStorage());
      setDismissedPaths(readDismissedFromStorage());
    };
    sync();
    setIsLoaded(true);

    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const upsertVisit = useCallback(
    (item: Omit<ReadingHistoryItem, "updatedAt">) => {
      const current = readHistoryFromStorage();
      const next = upsertReadingHistoryList(current, {
        ...item,
        updatedAt: Date.now(),
      });
      writeHistoryToStorage(next);
    },
    []
  );

  const updateProgress = useCallback((path: string, progress: number) => {
    const current = readHistoryFromStorage();
    const existing = current.find((entry) => entry.path === path);
    if (!existing) return;
    const clamped = Math.max(0, Math.min(100, Math.round(progress)));
    if (clamped <= existing.progress) return;
    const next = upsertReadingHistoryList(current, {
      ...existing,
      progress: clamped,
      updatedAt: Date.now(),
    });
    writeHistoryToStorage(next);
  }, []);

  const dismissContinue = useCallback((path: string) => {
    const next = readDismissedFromStorage();
    next.add(path);
    setDismissedPaths(new Set(next));
    try {
      window.localStorage.setItem(
        DISMISSED_KEY,
        JSON.stringify(Array.from(next).slice(-30))
      );
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch {
      // Ignore quota errors
    }
  }, []);

  return {
    history,
    isLoaded,
    dismissedPaths,
    upsertVisit,
    updateProgress,
    dismissContinue,
  };
}
