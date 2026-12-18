"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

type AdminBulkActionBarProps = {
  selectedCount: number;
  entityLabel?: string;
  onClearSelection: () => void;
  children: ReactNode;
};

export function AdminBulkActionBar({
  selectedCount,
  entityLabel = "kayıt",
  onClearSelection,
  children,
}: AdminBulkActionBarProps) {
  if (selectedCount <= 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/8 px-4 py-2.5 shadow-xs animate-in fade-in slide-in-from-top-1">
      <div className="flex items-center gap-2 text-xs font-bold text-primary">
        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] text-primary-foreground">
          {selectedCount}
        </span>
        <span>{entityLabel} seçildi</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {children}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onClearSelection}
          className="h-7 text-xs text-muted-foreground"
        >
          Vazgeç
        </Button>
      </div>
    </div>
  );
}
