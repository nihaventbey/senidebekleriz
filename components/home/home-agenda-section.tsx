"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar, MapPin, ArrowRight } from "lucide-react";
import type { PublicEvent } from "@/lib/data/events";
import { CulturalCoverPlaceholder } from "@/components/ui/cultural-cover-placeholder";
import { parseCoverImage } from "@/lib/media/cover-position";
import { EVENT_TYPE_LABELS } from "@/lib/taxonomy/event-types";

const TYPE_FILTERS = [
  { key: "all", label: "Tümü" },
  { key: "tiyatro", label: "Tiyatro" },
  { key: "sergi", label: "Sergi" },
  { key: "konser", label: "Konser" },
  { key: "festival", label: "Festival" },
  { key: "edebiyat", label: "İmza & Söyleşi" },
] as const;

const POPULAR_CITIES = [
  { slug: "all", label: "Tüm Şehirler" },
  { slug: "istanbul", label: "İstanbul" },
  { slug: "ankara", label: "Ankara" },
  { slug: "izmir", label: "İzmir" },
  { slug: "antalya", label: "Antalya" },
  { slug: "bursa", label: "Bursa" },
] as const;

function formatDate(iso: string | null) {
  if (!iso) return "Güncel Etkinlik";
  const d = new Date(iso);
  return d.toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
  });
}

const TYPE_COLORS: Record<string, string> = {
  tiyatro: "bg-purple-600/90 text-white",
  konser: "bg-emerald-600/90 text-white",
  sergi: "bg-blue-600/90 text-white",
  festival: "bg-amber-600/90 text-white",
  duyuru: "bg-indigo-600/90 text-white",
};

export function HomeAgendaSection({ events }: { events: PublicEvent[] }) {
  const [selectedType, setSelectedType] = useState<string>("all");
  const [selectedCity, setSelectedCity] = useState<string>("all");

  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      const matchType = selectedType === "all" || e.eventType === selectedType;
      const matchCity = selectedCity === "all" || e.citySlug === selectedCity;
      return matchType && matchCity;
    });
  }, [events, selectedType, selectedCity]);

  return (
    <section className="container mx-auto px-4 py-8 sm:py-10">
      {/* Header with Title and "Tümünü Gör" Button */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
        <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
          Yaklaşan Etkinlikler
        </h2>

        <Button variant="outline" size="sm" asChild className="shrink-0 font-semibold">
          <Link href="/etkinlikler">
            <span>Tüm Etkinlikler</span>
            <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>

      {/* Interactive Filters: Genre & City Chips */}
      <div className="flex flex-col gap-3 mb-8 p-3 rounded-2xl bg-muted/30 border border-border/50">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-muted-foreground mr-1 hidden sm:inline">
            Tür:
          </span>
          {TYPE_FILTERS.map((f) => (
            <Button
              key={f.key}
              variant={selectedType === f.key ? "default" : "ghost"}
              size="sm"
              onClick={() => setSelectedType(f.key)}
              className="h-8 rounded-full text-xs font-semibold px-3"
            >
              {f.label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-border/30 pt-2.5">
          <span className="text-xs font-semibold text-muted-foreground mr-1 hidden sm:inline">
            Şehir:
          </span>
          {POPULAR_CITIES.map((c) => (
            <Button
              key={c.slug}
              variant={selectedCity === c.slug ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setSelectedCity(c.slug)}
              className="h-7 rounded-full text-xs px-2.5"
            >
              {c.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Events Card Grid */}
      {filteredEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed py-14 text-center text-muted-foreground">
          <Calendar className="h-8 w-8 mx-auto text-primary opacity-40 mb-2" />
          <p className="text-sm font-medium">Bu filtreye uygun güncel etkinlik bulunamadı.</p>
          <Button
            variant="link"
            size="sm"
            onClick={() => {
              setSelectedType("all");
              setSelectedCity("all");
            }}
            className="mt-2 text-xs"
          >
            Filtreleri Temizle
          </Button>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredEvents.slice(0, 8).map((event) => {
            const cover = parseCoverImage(event.coverImage);
            const eventHref = `/etkinlik/${event.slug}`;
            return (
            <article
              key={event.id}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xs transition-all duration-300 hover:shadow-lg hover:border-primary/40"
            >
              {/* Media Region with aspect ratio and object fit cover */}
              <Link
                href={eventHref}
                className="relative aspect-[16/10] w-full overflow-hidden bg-muted block"
                aria-label={event.title}
              >
                {cover.src ? (
                  <img
                    src={cover.src}
                    alt={event.title}
                    style={{ objectPosition: cover.objectPosition }}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    loading="lazy"
                  />
                ) : (
                  <CulturalCoverPlaceholder
                    category={EVENT_TYPE_LABELS[event.eventType] || "Etkinlik"}
                    cityName={event.cityName || undefined}
                    className="h-full w-full"
                    iconSize="sm"
                  />
                )}

                {/* Genre Badge overlay (max 1 pill) */}
                <div className="absolute top-3 left-3 z-10">
                  <Badge
                    className={`${
                      TYPE_COLORS[event.eventType] || "bg-primary text-primary-foreground"
                    } border-0 text-[11px] font-bold shadow-xs`}
                  >
                    {EVENT_TYPE_LABELS[event.eventType] || event.eventType}
                  </Badge>
                </div>
              </Link>

              {/* Card Body */}
              <div className="flex flex-1 flex-col p-4 space-y-2">
                {/* Meta details: Date & City */}
                <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                  <span className="flex items-center gap-1 text-primary">
                    <Calendar className="h-3.5 w-3.5 shrink-0" />
                    <span>{formatDate(event.startsAt)}</span>
                  </span>

                  {event.cityName && (
                    <span className="flex items-center gap-1 truncate max-w-[110px]">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span className="truncate">{event.cityName}</span>
                    </span>
                  )}
                </div>

                {/* Title */}
                <h3 className="line-clamp-2 text-base font-bold tracking-tight text-foreground group-hover:text-primary transition-colors leading-snug">
                  <Link href={eventHref} className="hover:underline block">
                    {event.title}
                  </Link>
                </h3>

                {/* Venue name if available */}
                {event.venueName && (
                  <p className="inline-flex items-center gap-1 truncate text-xs text-muted-foreground/90 font-medium">
                    <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{event.venueName}</span>
                  </p>
                )}

                {/* Summary */}
                <p className="line-clamp-2 text-xs text-muted-foreground leading-relaxed mt-auto">
                  <Link href={eventHref} className="hover:text-foreground block">
                    {event.summary || event.title}
                  </Link>
                </p>
              </div>
            </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
