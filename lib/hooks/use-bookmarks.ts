"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import {
  MAX_BOOKMARK_NOTE_LENGTH,
  computeBookmarkStats,
  normalizeBookmarkItem,
  type BookmarkItem,
  type BookmarkStatus,
  type BookmarkType,
} from "@/lib/bookmarks/bookmark-config";

export type { BookmarkItem, BookmarkStatus, BookmarkType };

const STORAGE_KEY = "senidebekleriz_bookmarks";
const CHANGE_EVENT = "sdb-bookmarks-changed";

export function useBookmarks() {
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const sync = useCallback(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const normalized = parsed
            .map(normalizeBookmarkItem)
            .filter((entry): entry is BookmarkItem => entry !== null);
          setBookmarks(normalized);
        } else {
          setBookmarks([]);
        }
      } else {
        setBookmarks([]);
      }
    } catch (err) {
      console.error("Error reading bookmarks:", err);
      setBookmarks([]);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    sync();

    function handleStorage(e: StorageEvent) {
      if (e.key === STORAGE_KEY) sync();
    }

    window.addEventListener("storage", handleStorage);
    window.addEventListener(CHANGE_EVENT, sync);

    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(CHANGE_EVENT, sync);
    };
  }, [sync]);

  function saveBookmarks(items: BookmarkItem[]) {
    setBookmarks(items);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch (err) {
      console.error("Error saving bookmarks:", err);
    }
  }

  function addBookmark(
    item: BookmarkItem,
    defaultStatus: BookmarkStatus = "bucketlist"
  ) {
    if (bookmarks.some((b) => b.id === item.id)) return;
    const normalized = normalizeBookmarkItem({
      ...item,
      status: item.status || defaultStatus,
      savedAt: item.savedAt || new Date().toISOString(),
    });
    if (!normalized) return;
    saveBookmarks([normalized, ...bookmarks]);
  }

  function removeBookmark(id: string) {
    saveBookmarks(bookmarks.filter((b) => b.id !== id));
  }

  function toggleBookmark(item: BookmarkItem) {
    if (bookmarks.some((b) => b.id === item.id)) {
      removeBookmark(item.id);
    } else {
      addBookmark(item);
    }
  }

  function updateStatus(id: string, status: BookmarkStatus) {
    saveBookmarks(
      bookmarks.map((b) => (b.id === id ? { ...b, status } : b))
    );
  }

  function toggleDone(id: string) {
    saveBookmarks(
      bookmarks.map((b) =>
        b.id === id
          ? {
              ...b,
              status: b.status === "visited" ? "bucketlist" : "visited",
            }
          : b
      )
    );
  }

  function updateNote(id: string, note: string) {
    const cleaned = note.trim().slice(0, MAX_BOOKMARK_NOTE_LENGTH) || null;
    saveBookmarks(
      bookmarks.map((b) => (b.id === id ? { ...b, note: cleaned } : b))
    );
  }

  function isBookmarked(id: string): boolean {
    return bookmarks.some((b) => b.id === id);
  }

  function getItemStatus(id: string): BookmarkStatus | null {
    const item = bookmarks.find((b) => b.id === id);
    return item?.status || null;
  }

  const stats = useMemo(() => computeBookmarkStats(bookmarks), [bookmarks]);

  return {
    bookmarks,
    isLoaded,
    stats,
    addBookmark,
    removeBookmark,
    toggleBookmark,
    updateStatus,
    toggleDone,
    updateNote,
    isBookmarked,
    getItemStatus,
    visitedCount: stats.doneCount,
    bucketlistCount: stats.pendingCount,
  };
}
