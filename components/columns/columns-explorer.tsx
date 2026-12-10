"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Feather, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AuthorAvatar } from "@/components/columns/author-avatar";
import { ColumnCard } from "@/components/columns/column-card";
import {
  COLUMN_CATEGORIES,
  type ColumnCategory,
} from "@/lib/columns/categories";
import type { PublicAuthor } from "@/lib/data/authors";
import type { PublicColumn } from "@/lib/data/columns";

type ColumnsExplorerProps = {
  initialColumns: PublicColumn[];
  authors: PublicAuthor[];
  initialCategory?: string;
};

export function ColumnsExplorer({
  initialColumns,
  authors,
  initialCategory = "all",
}: ColumnsExplorerProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [selectedAuthorId, setSelectedAuthorId] = useState<string>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr-TR");
    return initialColumns.filter((col) => {
      if (selectedCategory !== "all" && col.category !== selectedCategory) {
        return false;
      }
      if (selectedAuthorId !== "all" && col.author?.id !== selectedAuthorId) {
        return false;
      }
      if (q) {
        const hay = `${col.title} ${col.subtitle || ""} ${col.summary} ${
          col.author?.name || ""
        }`.toLocaleLowerCase("tr-TR");
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialColumns, selectedCategory, selectedAuthorId, query]);

  const showLeadSplit =
    selectedCategory === "all" &&
    selectedAuthorId === "all" &&
    !query.trim() &&
    filtered.length > 0;

  const leadColumn = showLeadSplit
    ? filtered.find((c) => c.isFeatured) || filtered[0]
    : null;
  const gridColumns = leadColumn
    ? filtered.filter((c) => c.id !== leadColumn.id)
    : filtered;

  return (
    <div className="space-y-10">
      {/* Yazar Ekibi Şeridi (varsa) */}
      {authors.length > 0 && (
        <section aria-label="Köşe yazarları" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Yazarlarımız
            </h2>
            {selectedAuthorId !== "all" && (
              <button
                type="button"
                onClick={() => setSelectedAuthorId("all")}
                className="text-xs font-semibold text-primary hover:underline"
              >
                Tüm Yazarları Göster
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2.5">
            {authors.map((author) => {
              const active = selectedAuthorId === author.id;
              return (
                <div
                  key={author.id}
                  className={`inline-flex items-center gap-2 rounded-full border px-2 py-1.5 pr-3 text-xs transition-colors ${
                    active
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border/70 bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedAuthorId(active ? "all" : author.id)
                    }
                    className="inline-flex items-center gap-2 text-left"
                  >
                    <AuthorAvatar
                      name={author.name}
                      avatarUrl={author.avatarUrl}
                      size="sm"
                    />
                    <span className="font-semibold text-foreground">
                      {author.name}
                    </span>
                  </button>
                  <Link
                    href={`/kose/yazar/${author.slug}`}
                    className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground hover:bg-primary/15 hover:text-primary"
                    title={`${author.name} yazar profili`}
                  >
                    Profil
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Kategori Filtreleri ve Arama */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-card p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              selectedCategory === "all"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            Tümü ({initialColumns.length})
          </button>
          {COLUMN_CATEGORIES.map((cat) => {
            const count = initialColumns.filter(
              (c) => c.category === (cat.key as ColumnCategory)
            ).length;
            const active = selectedCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setSelectedCategory(cat.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {cat.label}
                {count > 0 ? ` (${count})` : ""}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-64">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Yazı veya yazar ara..."
            aria-label="Köşe yazılarında ara"
            className="h-9 pl-9 pr-8 text-xs"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Aramayı temizle"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Liste / Boş Durum */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border/80 bg-muted/20 px-6 py-16 text-center space-y-3">
          <Feather className="mx-auto h-9 w-9 text-muted-foreground" aria-hidden="true" />
          <h2 className="text-lg font-bold text-foreground">
            {initialColumns.length === 0
              ? "Köşe & Dergi bölümü yakında ilk yazılarıyla açılıyor"
              : "Seçilen filtrelere uygun yazı bulunamadı"}
          </h2>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            {initialColumns.length === 0
              ? "Özgün öyküler, kişisel gezi yazıları, denemeler ile edebiyat, sinema ve kültür yazıları çok yakında bu alanda yayınlanacak."
              : "Farklı bir kategori veya arama kelimesi deneyebilirsiniz."}
          </p>
          {initialColumns.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedCategory("all");
                setSelectedAuthorId("all");
                setQuery("");
              }}
            >
              Filtreleri Sıfırla
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {leadColumn && <ColumnCard column={leadColumn} variant="featured" />}

          {gridColumns.length > 0 && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {gridColumns.map((column) => (
                <ColumnCard key={column.id} column={column} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
