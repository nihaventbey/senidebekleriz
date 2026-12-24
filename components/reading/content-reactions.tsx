"use client";

import { useEffect, useState } from "react";
import {
  MAX_CONTENT_REACTIONS,
  REACTION_OPTION_MAP,
  REACTION_OPTIONS,
  isValidReactionKey,
  type ReactionContentType,
  type ReactionCounts,
  type ReactionKey,
} from "@/lib/reading/reactions-config";
import { cn } from "@/lib/utils";

type ContentReactionsBarProps = {
  contentType: ReactionContentType;
  contentId: string;
  initialCounts: ReactionCounts;
  reactionKeys?: ReactionKey[];
  className?: string;
};

function storageKeyFor(contentType: ReactionContentType, contentId: string) {
  return `sdb_reactions_${contentType}_${contentId}`;
}

export function ContentReactionsBar({
  contentType,
  contentId,
  initialCounts,
  reactionKeys,
  className,
}: ContentReactionsBarProps) {
  const [counts, setCounts] = useState<ReactionCounts>(initialCounts);
  const [selected, setSelected] = useState<Set<ReactionKey>>(new Set());
  const [poppedKey, setPoppedKey] = useState<ReactionKey | null>(null);

  const displayedOptions =
    reactionKeys && reactionKeys.length > 0
      ? Array.from(new Set(reactionKeys))
          .filter(isValidReactionKey)
          .slice(0, MAX_CONTENT_REACTIONS)
          .map((key) => REACTION_OPTION_MAP[key])
      : REACTION_OPTIONS.slice(0, MAX_CONTENT_REACTIONS);

  useEffect(() => {
    const key = storageKeyFor(contentType, contentId);
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          setSelected(new Set(arr as ReactionKey[]));
        }
      }
    } catch {
      // Ignore storage errors
    }

    // Refresh counts lightly on client so ISR cached pages reflect recent clicks
    let cancelled = false;
    fetch(
      `/api/engagement/reactions?type=${encodeURIComponent(
        contentType
      )}&id=${encodeURIComponent(contentId)}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.counts) {
          setCounts(data.counts as ReactionCounts);
        }
      })
      .catch(() => {
        // Keep initial SSR counts
      });

    return () => {
      cancelled = true;
    };
  }, [contentType, contentId]);

  async function handleToggle(key: ReactionKey) {
    const wasSelected = selected.has(key);
    const action = wasSelected ? "remove" : "add";
    const delta = wasSelected ? -1 : 1;

    // Optimistic state update
    const nextSelected = new Set(selected);
    if (wasSelected) nextSelected.delete(key);
    else nextSelected.add(key);
    setSelected(nextSelected);

    setCounts((prev) => ({
      ...prev,
      [key]: Math.max(0, (prev[key] || 0) + delta),
    }));

    if (!wasSelected) {
      setPoppedKey(key);
      window.setTimeout(() => {
        setPoppedKey((curr) => (curr === key ? null : curr));
      }, 320);
    }

    try {
      window.localStorage.setItem(
        storageKeyFor(contentType, contentId),
        JSON.stringify(Array.from(nextSelected))
      );
    } catch {
      // Ignore quota errors
    }

    try {
      const res = await fetch("/api/engagement/reactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: contentType,
          id: contentId,
          key,
          action,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data?.count === "number") {
          setCounts((prev) => ({ ...prev, [key]: data.count }));
        }
      }
    } catch {
      // Optimistic count stays in place
    }
  }

  return (
    <section
      aria-label="Okuyucu tepkileri"
      className={cn(
        "rounded-2xl border border-border/70 bg-muted/25 px-4 py-4 sm:px-5",
        className
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs font-bold tracking-tight text-foreground">
          Bu içeriği nasıl buldunuz?
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {displayedOptions.map((opt) => {
            const active = selected.has(opt.key);
            const count = counts[opt.key] || 0;
            const popping = poppedKey === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => handleToggle(opt.key)}
                aria-pressed={active}
                className={cn(
                  "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                  active
                    ? "border-primary/60 bg-primary/12 text-primary shadow-xs"
                    : "border-border/80 bg-background text-foreground hover:border-primary/40 hover:bg-primary/5"
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "text-sm leading-none transition-transform duration-200",
                    popping && "scale-125"
                  )}
                >
                  {opt.emoji}
                </span>
                <span>{opt.label}</span>
                {count > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                      active
                        ? "bg-primary/20 text-primary"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
