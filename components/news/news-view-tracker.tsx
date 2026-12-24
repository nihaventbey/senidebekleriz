"use client";

import { useEffect } from "react";

type NewsViewTrackerProps = {
  newsId: string;
};

export function NewsViewTracker({ newsId }: NewsViewTrackerProps) {
  useEffect(() => {
    if (!newsId) return;
    const sessionKey = `sdb_viewed_news_${newsId}`;
    try {
      if (window.sessionStorage.getItem(sessionKey)) return;
    } catch {
      // Proceed even if sessionStorage is unavailable
    }

    const timer = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem(sessionKey, "1");
      } catch {
        // Ignore storage errors
      }
      fetch("/api/engagement/view", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newsId }),
        keepalive: true,
      }).catch(() => {
        // Silent analytics failure
      });
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [newsId]);

  return null;
}
