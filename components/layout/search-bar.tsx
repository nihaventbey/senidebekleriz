"use client";

import { Search } from "lucide-react";
import { useSearch } from "@/components/layout/search-provider";

type SearchBarProps = {
  variant?: "trigger" | "hero";
  compact?: boolean;
  className?: string;
};

export function SearchBar({
  variant = "trigger",
  compact = false,
  className,
}: SearchBarProps) {
  const { openSearch } = useSearch();

  if (variant === "hero") {
    return (
      <button
        type="button"
        onClick={openSearch}
        className={`flex h-12 w-full items-center gap-3 rounded-xl border border-border/60 bg-background/80 px-4 text-left text-base shadow-sm backdrop-blur transition-colors hover:bg-background ${className || ""}`}
      >
        <Search className="h-5 w-5 shrink-0 text-muted-foreground" />
        <span className="flex-1 text-muted-foreground">
          Haber, etkinlik, köşe yazısı veya şehir ara...
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={openSearch}
      aria-label="Site içi arama"
      className={`flex items-center rounded-lg border border-border/60 bg-muted/50 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground ${
        compact
          ? "h-8 w-8 justify-center px-0 sm:w-auto sm:gap-2 sm:px-2.5"
          : "h-9 gap-2 px-3"
      } ${className || ""}`}
    >
      <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline">Ara...</span>
    </button>
  );
}
