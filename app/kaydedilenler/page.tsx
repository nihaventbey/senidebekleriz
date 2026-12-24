"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useBookmarks } from "@/lib/hooks/use-bookmarks";
import { useReadingHistory } from "@/lib/hooks/use-reading-history";
import {
  MAX_BOOKMARK_NOTE_LENGTH,
  buildAgendaShareText,
  buildEventIcsContent,
  getBookmarkConfig,
  getBookmarkDetailUrl,
  getStatusFilterLabels,
  isBookmarkDone,
  matchesBookmarkTypeFilter,
  type BookmarkItem,
  type BookmarkStatusFilter,
  type BookmarkTypeFilter,
} from "@/lib/bookmarks/bookmark-config";
import { parseCoverImage } from "@/lib/media/cover-position";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Feather,
  MapPin,
  Newspaper,
  Pencil,
  Share2,
  Sparkles,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

function formatEventDateShort(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function isEventPast(iso: string | null | undefined): boolean {
  if (!iso) return false;
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return false;
  return ms < Date.now();
}

function TypeBadgeIcon({ type }: { type: BookmarkItem["type"] }) {
  if (type === "event") {
    return <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />;
  }
  if (type === "column") {
    return <Feather className="h-3 w-3 shrink-0" aria-hidden="true" />;
  }
  if (type === "article") {
    return <Compass className="h-3 w-3 shrink-0" aria-hidden="true" />;
  }
  if (type === "place" || type === "city") {
    return <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />;
  }
  return <Newspaper className="h-3 w-3 shrink-0" aria-hidden="true" />;
}

export default function BookmarksPage() {
  const {
    bookmarks,
    isLoaded,
    stats,
    removeBookmark,
    toggleDone,
    updateNote,
  } = useBookmarks();
  const { history } = useReadingHistory();

  const [typeFilter, setTypeFilter] = useState<BookmarkTypeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<BookmarkStatusFilter>("all");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const historyByPath = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of history) {
      map.set(entry.path, entry.progress);
    }
    return map;
  }, [history]);

  const typeScopedItems = useMemo(
    () => bookmarks.filter((item) => matchesBookmarkTypeFilter(item, typeFilter)),
    [bookmarks, typeFilter]
  );

  const typePendingCount = useMemo(
    () => typeScopedItems.filter((item) => !isBookmarkDone(item)).length,
    [typeScopedItems]
  );
  const typeDoneCount = typeScopedItems.length - typePendingCount;

  const filteredBookmarks = useMemo(() => {
    return typeScopedItems.filter((item) => {
      if (statusFilter === "pending") return !isBookmarkDone(item);
      if (statusFilter === "done") return isBookmarkDone(item);
      return true;
    });
  }, [typeScopedItems, statusFilter]);

  if (!isLoaded) {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <div className="animate-pulse space-y-4">
          <div className="mx-auto h-8 w-56 rounded-lg bg-muted" />
          <div className="mx-auto h-4 w-72 rounded-lg bg-muted" />
        </div>
      </div>
    );
  }

  let badgeTitle = "Kültür Meraklısı";
  let badgeTone = "bg-primary/10 text-primary border-primary/30";
  if (stats.doneCount >= 10 || stats.total >= 15) {
    badgeTitle = "Kültür & Sanat Tutkunu";
    badgeTone =
      "bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/30";
  } else if (stats.doneCount >= 5 || stats.total >= 8) {
    badgeTitle = "Düzenli Kültür Takipçisi";
    badgeTone =
      "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30";
  }

  const statusLabels = getStatusFilterLabels(typeFilter);

  function handleShareAgenda() {
    const shareText = buildAgendaShareText(
      bookmarks,
      stats,
      badgeTitle,
      typeof window !== "undefined"
        ? window.location.origin
        : "https://www.senidebekleriz.com"
    );
    if (navigator.clipboard) {
      navigator.clipboard
        .writeText(shareText)
        .then(() => {
          toast.success(
            "Özet kopyalandı",
            "Ajanda ve okuma listesi özetinizi paylaşabilirsiniz."
          );
        })
        .catch(() => {
          toast.error("Kopyalanamadı", "Tarayıcı pano erişimine izin vermedi.");
        });
    }
  }

  function handleDownloadIcs(item: BookmarkItem) {
    const ics = buildEventIcsContent(
      item,
      typeof window !== "undefined"
        ? window.location.origin
        : "https://www.senidebekleriz.com"
    );
    if (!ics) {
      toast.error("Takvim dosyası oluşturulamadı", "Etkinlik tarih bilgisi eksik.");
      return;
    }

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${item.slug || "etkinlik"}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success("Takvim dosyası indirildi", "Google, Apple veya Outlook takviminize ekleyebilirsiniz.");
  }

  function startNoteEdit(item: BookmarkItem) {
    setEditingNoteId(item.id);
    setNoteDraft(item.note || "");
  }

  function commitNoteEdit(id: string) {
    updateNote(id, noteDraft);
    setEditingNoteId(null);
    setNoteDraft("");
    toast.success("Not güncellendi");
  }

  function cancelNoteEdit() {
    setEditingNoteId(null);
    setNoteDraft("");
  }

  return (
    <div className="min-h-screen pb-20">
      {/* Header Banner */}
      <section className="border-b bg-gradient-to-b from-primary/5 via-background to-background py-10 md:py-14">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge
                variant="outline"
                className={cn("gap-1.5 px-3 py-1 text-xs font-semibold sm:text-sm", badgeTone)}
              >
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                {badgeTitle}
              </Badge>
              <Badge variant="secondary" className="text-xs tabular-nums">
                {stats.total} Kayıt
              </Badge>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl md:text-5xl">
              Kültür Ajandam &amp; Okuma Listem
            </h1>
            <p className="text-sm text-muted-foreground sm:text-base md:text-lg">
              Kaydettiğiniz etkinlikleri takviminize alın; haber, köşe yazısı ve gezi rehberlerinizi okuma listenizden kaldığınız yerden sürdürün.
            </p>

            <div className="pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={handleShareAgenda}
                className="gap-2 border-primary/30 hover:bg-primary/5"
              >
                <Share2 className="h-4 w-4 text-primary" aria-hidden="true" />
                Özetimi Paylaş
              </Button>
            </div>
          </div>

          {/* 4 Meaningful KPI Cards */}
          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <div className="rounded-xl border border-border/70 bg-card p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <BookOpen className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Okuma Listem</span>
              </div>
              <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-foreground">
                {stats.readingTotal}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                {stats.readingPendingCount} okunacak · {stats.readingDoneCount} okundu
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-card p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Calendar className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                <span>Etkinlik Ajandam</span>
              </div>
              <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-foreground">
                {stats.agendaTotal}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                {stats.agendaPendingCount} gidilecek · {stats.agendaDoneCount} katıldım
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-card p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>Tamamlananlar</span>
              </div>
              <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                {stats.doneCount}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Okuduklarım &amp; katıldıklarım
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-card p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>Takip Edilen Şehirler</span>
              </div>
              <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                {stats.uniqueCities.length}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                {stats.uniqueCities.length > 0
                  ? stats.uniqueCities.slice(0, 3).join(", ")
                  : "Henüz şehir etiketi yok"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <section className="container mx-auto px-4 py-8">
        {/* Two-Layer Non-Conflicting Filters */}
        <div className="mb-8 space-y-3 border-b border-border/70 pb-5">
          {/* Layer 1: Type tabs */}
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="İçerik türü filtresi">
            <Button
              variant={typeFilter === "all" ? "default" : "outline"}
              size="sm"
              onClick={() => setTypeFilter("all")}
              className="tabular-nums"
            >
              Tümü ({stats.total})
            </Button>
            <Button
              variant={typeFilter === "events" ? "default" : "outline"}
              size="sm"
              onClick={() => setTypeFilter("events")}
              className="gap-1.5 tabular-nums"
            >
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              Etkinlikler ({stats.agendaTotal})
            </Button>
            <Button
              variant={typeFilter === "news" ? "default" : "outline"}
              size="sm"
              onClick={() => setTypeFilter("news")}
              className="gap-1.5 tabular-nums"
            >
              <Newspaper className="h-3.5 w-3.5" aria-hidden="true" />
              Haberler ({stats.countsByType.news})
            </Button>
            <Button
              variant={typeFilter === "columns" ? "default" : "outline"}
              size="sm"
              onClick={() => setTypeFilter("columns")}
              className="gap-1.5 tabular-nums"
            >
              <Feather className="h-3.5 w-3.5" aria-hidden="true" />
              Köşe Yazıları ({stats.countsByType.column})
            </Button>
            <Button
              variant={typeFilter === "articles" ? "default" : "outline"}
              size="sm"
              onClick={() => setTypeFilter("articles")}
              className="gap-1.5 tabular-nums"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              Gezi Rehberleri ({stats.countsByType.article})
            </Button>
          </div>

          {/* Layer 2: Status pills (scoped to selected type) */}
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Durum filtresi">
            <span className="mr-1 text-xs font-medium text-muted-foreground">Durum:</span>
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              aria-pressed={statusFilter === "all"}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold transition-colors tabular-nums",
                statusFilter === "all"
                  ? "border-primary/60 bg-primary/12 text-primary"
                  : "border-border/70 bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
              )}
            >
              {statusLabels.all} ({typeScopedItems.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("pending")}
              aria-pressed={statusFilter === "pending"}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold transition-colors tabular-nums",
                statusFilter === "pending"
                  ? "border-primary/60 bg-primary/12 text-primary"
                  : "border-border/70 bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
              )}
            >
              {statusLabels.pending} ({typePendingCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("done")}
              aria-pressed={statusFilter === "done"}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition-colors tabular-nums",
                statusFilter === "done"
                  ? "border-emerald-500/60 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                  : "border-border/70 bg-background text-muted-foreground hover:border-emerald-500/40 hover:text-foreground"
              )}
            >
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              {statusLabels.done} ({typeDoneCount})
            </button>
          </div>
        </div>

        {/* Empty State */}
        {filteredBookmarks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/80 bg-muted/15 px-6 py-14 text-center">
            <Sparkles className="mx-auto mb-3 h-9 w-9 text-primary/60" aria-hidden="true" />
            {bookmarks.length === 0 ? (
              <>
                <h2 className="text-lg font-bold text-foreground">
                  Henüz kayıtlı içeriğiniz yok
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
                  Etkinlikleri takvim planınıza, haberleri, köşe yazılarını ve gezi rehberlerini okuma listenize kaydetmek için &ldquo;Kaydet&rdquo; butonuna basabilirsiniz.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                  <Button asChild size="sm">
                    <Link href="/etkinlikler">Etkinlikler</Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/haberler">Kültür Haberleri</Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/kose">Köşe Yazıları</Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/blog">Gezi Rehberleri</Link>
                  </Button>
                </div>
              </>
            ) : (
              <>
                <h2 className="text-lg font-bold text-foreground">
                  Bu filtreye uygun kayıt bulunamadı
                </h2>
                <p className="mx-auto mt-1 text-sm text-muted-foreground">
                  Farklı bir tür veya durum seçerek diğer kayıtlarınızı görüntüleyebilirsiniz.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-5"
                  onClick={() => {
                    setTypeFilter("all");
                    setStatusFilter("all");
                  }}
                >
                  Filtreleri Sıfırla
                </Button>
              </>
            )}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredBookmarks.map((item) => {
              const config = getBookmarkConfig(item.type);
              const done = isBookmarkDone(item);
              const detailUrl = getBookmarkDetailUrl(item);
              const cover = parseCoverImage(item.coverImage);
              const badgeText = item.categoryLabel || config.badgeLabel;
              const isReadingItem = config.group === "reading";
              const readProgress = isReadingItem
                ? historyByPath.get(detailUrl) ?? 0
                : 0;
              const hasResumeProgress =
                isReadingItem && !done && readProgress >= 15 && readProgress < 85;
              const looksFinished =
                isReadingItem && !done && readProgress >= 85;
              const formattedStart =
                item.type === "event" ? formatEventDateShort(item.startsAt) : null;
              const eventPast =
                item.type === "event" && isEventPast(item.startsAt);
              const canExportIcs =
                item.type === "event" && Boolean(formattedStart) && !eventPast;
              const eventLocation = [item.cityName, item.venueName]
                .filter(Boolean)
                .join(" · ");
              const isEditingNote = editingNoteId === item.id;

              return (
                <Card
                  key={item.id}
                  className={cn(
                    "group relative flex flex-col overflow-hidden border-border/70 transition-all hover:border-primary/40 hover:shadow-md",
                    done && "bg-muted/20"
                  )}
                >
                  {/* Thumbnail with parseCoverImage positioning */}
                  <Link
                    href={detailUrl}
                    className="relative block aspect-[16/10] w-full overflow-hidden bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                  >
                    {cover.src ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={cover.src}
                        alt={item.title}
                        style={{ objectPosition: cover.objectPosition }}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-muted">
                        <Sparkles className="h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
                      </div>
                    )}

                    <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
                      <Badge
                        variant="secondary"
                        className="gap-1 bg-background/90 text-[11px] font-semibold text-foreground shadow-xs backdrop-blur-xs"
                      >
                        <TypeBadgeIcon type={item.type} />
                        <span>{badgeText}</span>
                      </Badge>
                      {eventPast && (
                        <Badge
                          variant="outline"
                          className="border-amber-500/40 bg-amber-500/90 text-[11px] font-semibold text-white shadow-xs"
                        >
                          Geçmiş
                        </Badge>
                      )}
                    </div>
                  </Link>

                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => removeBookmark(item.id)}
                    className="absolute right-2.5 top-2.5 h-7 w-7 rounded-full bg-background/85 text-muted-foreground shadow-xs backdrop-blur-xs hover:bg-destructive hover:text-destructive-foreground"
                    title="Kayıtlardan kaldır"
                    aria-label={`${item.title} kaydını kaldır`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>

                  <CardContent className="flex flex-1 flex-col gap-3 p-4">
                    {/* Type-Appropriate Meta Row */}
                    <div className="space-y-1.5">
                      {item.type === "column" && (
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-muted-foreground">
                          {item.authorName && (
                            <span className="inline-flex items-center gap-1 font-semibold text-primary">
                              <Feather className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{item.authorName}</span>
                            </span>
                          )}
                          {item.readingMinutes && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>~{item.readingMinutes} dk</span>
                            </span>
                          )}
                        </div>
                      )}

                      {item.type === "event" && (formattedStart || eventLocation) && (
                        <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                          {formattedStart && (
                            <span className="inline-flex items-center gap-1 font-semibold text-primary">
                              <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{formattedStart}</span>
                            </span>
                          )}
                          {eventLocation && (
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">{eventLocation}</span>
                            </span>
                          )}
                        </div>
                      )}

                      {item.type !== "column" &&
                        item.type !== "event" &&
                        (item.cityName || item.readingMinutes) && (
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                            {item.cityName && (
                              <span className="inline-flex items-center gap-1 font-medium text-primary">
                                <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span>{item.cityName}</span>
                              </span>
                            )}
                            {item.readingMinutes && (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span>~{item.readingMinutes} dk</span>
                              </span>
                            )}
                          </div>
                        )}

                      <h3 className="line-clamp-2 text-base font-bold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary">
                        <Link href={detailUrl}>{item.title}</Link>
                      </h3>
                    </div>

                    {/* Reading Progress Bar (synced from ReadingHistory) */}
                    {hasResumeProgress && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground tabular-nums">
                          <span>Okuma ilerlemesi</span>
                          <span className="font-semibold text-primary">%{readProgress}</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary transition-all"
                            style={{ width: `${readProgress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {looksFinished && (
                      <p className="inline-flex w-fit items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Tamamlandı görünüyor — &ldquo;{config.doneLabel}&rdquo; işaretleyebilirsiniz
                      </p>
                    )}

                    {/* Optional Personal Note */}
                    {isEditingNote ? (
                      <div className="flex items-center gap-1.5">
                        <Input
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              commitNoteEdit(item.id);
                            } else if (e.key === "Escape") {
                              cancelNoteEdit();
                            }
                          }}
                          maxLength={MAX_BOOKMARK_NOTE_LENGTH}
                          placeholder="Kısa notunuz (ör. bilet al, tekrar oku)"
                          className="h-8 text-xs"
                          autoFocus
                        />
                        <Button
                          type="button"
                          size="icon"
                          variant="default"
                          onClick={() => commitNoteEdit(item.id)}
                          aria-label="Notu kaydet"
                          className="h-8 w-8 shrink-0"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={cancelNoteEdit}
                          aria-label="Not düzenlemeyi iptal et"
                          className="h-8 w-8 shrink-0"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    ) : item.note ? (
                      <button
                        type="button"
                        onClick={() => startNoteEdit(item)}
                        className="group/note flex w-full items-start justify-between gap-2 rounded-lg border border-border/60 bg-muted/40 px-2.5 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                        title="Notu düzenle"
                      >
                        <span className="inline-flex min-w-0 items-start gap-1.5">
                          <StickyNote className="mt-0.5 h-3 w-3 shrink-0 text-primary/70" aria-hidden="true" />
                          <span className="line-clamp-2 break-words">{item.note}</span>
                        </span>
                        <Pencil className="mt-0.5 h-3 w-3 shrink-0 opacity-50 group-hover/note:opacity-100" aria-hidden="true" />
                      </button>
                    ) : null}

                    {/* Footer Actions */}
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          size="sm"
                          variant={done ? "secondary" : "outline"}
                          onClick={() => toggleDone(item.id)}
                          aria-pressed={done}
                          className={cn(
                            "h-7 gap-1 px-2.5 text-xs font-semibold",
                            done &&
                              "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                          )}
                        >
                          <CheckCircle2
                            className={cn(
                              "h-3.5 w-3.5",
                              done
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-muted-foreground"
                            )}
                            aria-hidden="true"
                          />
                          <span>{done ? `${config.doneLabel} ✓` : config.pendingLabel}</span>
                        </Button>

                        {canExportIcs && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDownloadIcs(item)}
                            className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-primary"
                            title="Takvime Ekle (.ics)"
                            aria-label={`${item.title} etkinliğini takvime ekle`}
                          >
                            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="hidden sm:inline">Takvim</span>
                          </Button>
                        )}

                        {!item.note && !isEditingNote && (
                          <button
                            type="button"
                            onClick={() => startNoteEdit(item)}
                            className="inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            title="Kişisel not ekle"
                          >
                            <StickyNote className="h-3 w-3" aria-hidden="true" />
                            <span>Not</span>
                          </button>
                        )}
                      </div>

                      <Button
                        asChild
                        size="sm"
                        variant="ghost"
                        className="h-7 gap-1 px-2 text-xs font-bold text-primary"
                      >
                        <Link href={detailUrl}>
                          {hasResumeProgress ? "Devam Et" : "İncele"}
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
