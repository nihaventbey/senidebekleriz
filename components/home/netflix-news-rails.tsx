"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Building2,
  Film,
  Frame,
  Landmark,
  MapPin,
  Palette,
  Ticket,
  type LucideIcon,
} from "lucide-react";
import type { PublicNewsArticle, NewsCategory } from "@/lib/data/news";
import { CulturalCoverPlaceholder } from "@/components/ui/cultural-cover-placeholder";
import { parseCoverImage } from "@/lib/media/cover-position";

type Props = {
  groupedNews: Record<string, PublicNewsArticle[]>;
};

type CategoryConfig = {
  key: NewsCategory;
  title: string;
  shortTitle: string;
  icon: LucideIcon;
  description: string;
};

const ORDERED_CATEGORIES: CategoryConfig[] = [
  {
    key: "arkeoloji",
    title: "Arkeoloji & Kazı Gündemi",
    shortTitle: "Arkeoloji",
    icon: Landmark,
    description:
      "Anadolu'nun kadim topraklarından son arkeolojik keşifler ve antik kent kazıları",
  },
  {
    key: "restorasyon",
    title: "Tarihi Miras & Restorasyon",
    shortTitle: "Restorasyon",
    icon: Building2,
    description:
      "Külliyeler, taş konaklar, kaleler ve tarihi eserlerin ihya ve koruma süreçleri",
  },
  {
    key: "sinema",
    title: "Sinema & Görsel Sanatlar",
    shortTitle: "Sinema",
    icon: Film,
    description:
      "Festival ödülleri, vizyon tahlilleri, usta yönetmenler ve sinematek dünyası",
  },
  {
    key: "edebiyat",
    title: "Edebiyat & Kitap Dünyası",
    shortTitle: "Edebiyat",
    icon: BookOpen,
    description:
      "Yeni çıkan kitaplar, edebiyat ödülleri, yayıncılık gündemi ve yazar söyleşileri",
  },
  {
    key: "muze_sergi",
    title: "Müze, Sergi & Bienal",
    shortTitle: "Müze & Sergi",
    icon: Frame,
    description:
      "Türkiye'nin seçkin galerileri, müze koleksiyonları ve güncel bienal programları",
  },
  {
    key: "kultur_sanat",
    title: "Kültür & Sanat Dünyası",
    shortTitle: "Kültür & Sanat",
    icon: Palette,
    description:
      "Edebiyat, tiyatro, opera ve kültür politikalarından derinlikli haberler",
  },
  {
    key: "festival_haberleri",
    title: "Festival Gündemi",
    shortTitle: "Festivaller",
    icon: Ticket,
    description:
      "Kültür Yolu Festivalleri, şenlikler ve uluslararası sanat buluşmaları",
  },
];

function formatDate(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
  });
}

export function NetflixNewsRails({ groupedNews }: Props) {
  const activeCategories = ORDERED_CATEGORIES.filter(
    (c) => (groupedNews[c.key]?.length || 0) > 0
  );

  const [selectedKey, setSelectedKey] = useState<NewsCategory>(
    activeCategories[0]?.key || "arkeoloji"
  );

  if (activeCategories.length === 0) {
    return null;
  }

  const activeConfig =
    activeCategories.find((c) => c.key === selectedKey) || activeCategories[0];
  const items = groupedNews[activeConfig.key] || [];
  const leadItem = items[0];
  const gridItems = items.slice(1, 7);
  const ActiveIcon = activeConfig.icon;

  return (
    <section className="container mx-auto px-4 py-8 sm:py-10 space-y-6">
      {/* Section Header */}
      <div className="flex flex-col gap-3 border-b border-border/50 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Kültür &amp; Sanat Vitrini
          </span>
          <h2 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
            Kategorilerine Göre Kültür Gündemi
          </h2>
          <p className="max-w-2xl text-xs text-muted-foreground sm:text-sm">
            {activeConfig.description}
          </p>
        </div>

        <Link
          href={`/haberler?kategori=${activeConfig.key}`}
          className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-primary hover:underline sm:text-sm"
        >
          <span>Tüm {activeConfig.shortTitle} Haberleri</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Category Switcher Tabs (All active categories accessible) */}
      <div
        role="tablist"
        aria-label="Kültür haber kategorileri"
        className="flex gap-2 overflow-x-auto pb-1 scrollbar-none"
      >
        {activeCategories.map((cat) => {
          const isSelected = cat.key === activeConfig.key;
          const Icon = cat.icon;
          const count = groupedNews[cat.key]?.length || 0;
          return (
            <button
              key={cat.key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedKey(cat.key)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                isSelected
                  ? "border-primary bg-primary text-primary-foreground shadow-xs"
                  : "border-border/70 bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{cat.shortTitle}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none ${
                  isSelected
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Category Editorial Showcase */}
      <div
        role="tabpanel"
        aria-label={activeConfig.title}
        className="space-y-6"
      >
        {/* Lead Feature Story */}
        {leadItem && (() => {
          const leadCover = parseCoverImage(leadItem.coverImage);
          const leadHref = `/haber/${leadItem.slug}`;
          return (
            <article className="group grid overflow-hidden rounded-3xl border border-border/70 bg-card shadow-xs transition-all hover:border-primary/40 hover:shadow-md lg:grid-cols-12">
              <Link
                href={leadHref}
                className="relative block aspect-[16/10] w-full overflow-hidden bg-muted lg:col-span-7 lg:aspect-auto lg:min-h-[300px]"
                aria-label={leadItem.title}
              >
                {leadCover.src ? (
                  <img
                    src={leadCover.src}
                    alt={leadItem.title}
                    style={{ objectPosition: leadCover.objectPosition }}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    loading="lazy"
                  />
                ) : (
                  <CulturalCoverPlaceholder
                    category={activeConfig.shortTitle}
                    cityName={leadItem.cityName || undefined}
                    className="h-full w-full"
                    iconSize="lg"
                  />
                )}
              </Link>

              <div className="flex flex-col justify-center space-y-3 p-5 sm:p-7 lg:col-span-5 lg:p-8">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 font-bold text-primary">
                    <ActiveIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    {activeConfig.shortTitle}
                  </span>
                  {leadItem.cityName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" aria-hidden="true" />
                        {leadItem.cityName}
                      </span>
                    </>
                  )}
                  <span className="ml-auto tabular-nums">
                    {formatDate(leadItem.publishedAt)}
                  </span>
                </div>

                <h3 className="text-xl font-extrabold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary sm:text-2xl">
                  <Link href={leadHref} className="hover:underline block">
                    {leadItem.title}
                  </Link>
                </h3>

                <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                  <Link href={leadHref} className="hover:text-foreground block">
                    {leadItem.summary}
                  </Link>
                </p>
              </div>
            </article>
          );
        })()}

        {/* Clean Responsive Grid */}
        {gridItems.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {gridItems.map((item) => {
              const itemCover = parseCoverImage(item.coverImage);
              const itemHref = `/haber/${item.slug}`;
              return (
                <article
                  key={item.id}
                  className="group/card flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xs transition-all duration-300 hover:border-primary/40 hover:shadow-md"
                >
                  <Link
                    href={itemHref}
                    className="relative block aspect-video w-full overflow-hidden bg-muted"
                    aria-label={item.title}
                  >
                    {itemCover.src ? (
                      <img
                        src={itemCover.src}
                        alt={item.title}
                        style={{ objectPosition: itemCover.objectPosition }}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover/card:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <CulturalCoverPlaceholder
                        category={activeConfig.shortTitle}
                        cityName={item.cityName || undefined}
                        className="h-full w-full"
                        iconSize="sm"
                      />
                    )}
                  </Link>

                  <div className="flex flex-1 flex-col gap-1.5 p-4">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-muted-foreground">
                      {item.cityName ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-primary">
                          <MapPin className="h-3 w-3" aria-hidden="true" />
                          {item.cityName}
                        </span>
                      ) : (
                        <span className="font-semibold text-primary">
                          {activeConfig.shortTitle}
                        </span>
                      )}
                      <span className="ml-auto tabular-nums">
                        {formatDate(item.publishedAt)}
                      </span>
                    </div>

                    <h4 className="line-clamp-2 text-sm font-bold leading-snug tracking-tight text-foreground transition-colors group-hover/card:text-primary sm:text-base">
                      <Link href={itemHref} className="hover:underline block">
                        {item.title}
                      </Link>
                    </h4>

                    <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      <Link href={itemHref} className="hover:text-foreground block">
                        {item.summary}
                      </Link>
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
