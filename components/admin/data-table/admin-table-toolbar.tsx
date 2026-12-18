"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";

export type AdminTableStatusTab = {
  key: string;
  label: string;
  href?: string;
  active: boolean;
  onClick?: () => void;
};

type AdminTableToolbarProps = {
  statusTabs: AdminTableStatusTab[];
  searchValue: string;
  onSearchChange: (next: string) => void;
  searchPlaceholder?: string;
  extraFilterSlot?: ReactNode;
};

export function AdminTableToolbar({
  statusTabs,
  searchValue,
  onSearchChange,
  searchPlaceholder = "Başlık veya anahtar kelime ara...",
  extraFilterSlot,
}: AdminTableToolbarProps) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between rounded-2xl border bg-card p-3 shadow-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        {statusTabs.map((tab) => {
          const baseCls = `rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
            tab.active
              ? "bg-primary text-primary-foreground shadow-xs"
              : "bg-muted/60 text-muted-foreground hover:text-foreground"
          }`;

          if (tab.href) {
            return (
              <Link key={tab.key} href={tab.href} className={baseCls}>
                {tab.label}
              </Link>
            );
          }

          return (
            <button
              key={tab.key}
              type="button"
              onClick={tab.onClick}
              className={baseCls}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {extraFilterSlot}
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder={searchPlaceholder}
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            className="h-9 pl-8 pr-7 text-xs"
          />
          {searchValue && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Aramayı temizle"
              className="absolute right-2 top-2.5 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
