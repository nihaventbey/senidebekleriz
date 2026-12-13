"use client";

import { useId, useMemo, useRef, useState } from "react";
import { CalendarDays, Feather, Newspaper } from "lucide-react";
import { ColumnCard } from "@/components/columns/column-card";
import { EventListCard } from "@/components/events/event-card";
import { NewsCard } from "@/components/news/news-card";
import type { PublicColumn } from "@/lib/data/columns";
import type { PublicEvent } from "@/lib/data/events";
import type { PublicNewsArticle } from "@/lib/data/news";
import { cn } from "@/lib/utils";

type TabId = "columns" | "news" | "events";

type AuthorProfileTabsProps = {
  columns: PublicColumn[];
  news: PublicNewsArticle[];
  events: PublicEvent[];
};

export function AuthorProfileTabs({
  columns,
  news,
  events,
}: AuthorProfileTabsProps) {
  const baseId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const availableTabs = useMemo(() => {
    const list: Array<{
      id: TabId;
      label: string;
      count: number;
      icon: typeof Feather;
    }> = [
      {
        id: "columns",
        label: "Köşe Yazıları",
        count: columns.length,
        icon: Feather,
      },
    ];
    if (news.length > 0) {
      list.push({
        id: "news",
        label: "Haberler",
        count: news.length,
        icon: Newspaper,
      });
    }
    if (events.length > 0) {
      list.push({
        id: "events",
        label: "Etkinlikler",
        count: events.length,
        icon: CalendarDays,
      });
    }
    return list;
  }, [columns.length, news.length, events.length]);

  const initialTab: TabId =
    columns.length > 0
      ? "columns"
      : news.length > 0
        ? "news"
        : events.length > 0
          ? "events"
          : "columns";

  const [activeTab, setActiveTab] = useState<TabId>(initialTab);
  const effectiveTab = availableTabs.some((t) => t.id === activeTab)
    ? activeTab
    : initialTab;

  const showTabs = availableTabs.length > 1;

  function handleTabKeyDown(
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight") {
      nextIndex = (index + 1) % availableTabs.length;
    } else if (e.key === "ArrowLeft") {
      nextIndex = (index - 1 + availableTabs.length) % availableTabs.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = availableTabs.length - 1;
    }

    if (nextIndex === null) return;
    e.preventDefault();
    const target = availableTabs[nextIndex];
    if (target) {
      setActiveTab(target.id);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-serif text-2xl font-bold tracking-tight sm:text-3xl">
          {showTabs
            ? "Yazarın Katkıları"
            : "Yazarın Yazıları"}
        </h2>

        {showTabs && (
          <div
            role="tablist"
            aria-label="Yazar içerik sekmeleri"
            className="inline-flex flex-wrap gap-1.5 rounded-xl border border-border/70 bg-muted/40 p-1"
          >
            {availableTabs.map((tab, idx) => {
              const Icon = tab.icon;
              const selected = effectiveTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={`${baseId}-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`${baseId}-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                    selected
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                      selected
                        ? "bg-primary/15 text-primary"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {effectiveTab === "columns" && (
        <div
          id={`${baseId}-panel-columns`}
          role={showTabs ? "tabpanel" : undefined}
          aria-labelledby={showTabs ? `${baseId}-tab-columns` : undefined}
        >
          {columns.length === 0 ? (
            <div className="space-y-2 rounded-3xl border border-dashed border-border/80 bg-muted/20 px-6 py-14 text-center">
              <Feather
                className="mx-auto h-8 w-8 text-muted-foreground"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-foreground">
                Bu yazarın henüz yayınlanmış köşe yazısı bulunmuyor.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {columns.map((column) => (
                <ColumnCard key={column.id} column={column} />
              ))}
            </div>
          )}
        </div>
      )}

      {effectiveTab === "news" && news.length > 0 && (
        <div
          id={`${baseId}-panel-news`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-news`}
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {news.map((item) => (
            <NewsCard key={item.id} news={item} />
          ))}
        </div>
      )}

      {effectiveTab === "events" && events.length > 0 && (
        <div
          id={`${baseId}-panel-events`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-events`}
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {events.map((event) => (
            <EventListCard key={event.id} event={event} />
          ))}
        </div>
      )}
    </section>
  );
}
