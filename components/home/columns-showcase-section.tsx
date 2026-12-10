import Link from "next/link";
import { ArrowRight, Feather } from "lucide-react";
import { ColumnCard } from "@/components/columns/column-card";
import type { PublicColumn } from "@/lib/data/columns";

type Props = {
  columns: PublicColumn[];
};

export function ColumnsShowcaseSection({ columns }: Props) {
  if (!columns || columns.length === 0) return null;

  return (
    <section className="border-t border-border/50 bg-background py-10 sm:py-16">
      <div className="container mx-auto px-4">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
              <Feather className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Yazarlardan · Öykü, Gezi &amp; Deneme</span>
            </div>
            <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Köşe &amp; Dergi
            </h2>
          </div>

          <Link
            href="/kose"
            className="group inline-flex shrink-0 items-center gap-1.5 text-xs font-bold text-primary hover:underline sm:text-sm"
          >
            <span>Tüm Yazıları Gör</span>
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-1"
              aria-hidden="true"
            />
          </Link>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {columns.slice(0, 3).map((column) => (
            <ColumnCard key={column.id} column={column} />
          ))}
        </div>
      </div>
    </section>
  );
}
