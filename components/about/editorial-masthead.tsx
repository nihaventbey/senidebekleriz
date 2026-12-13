import Link from "next/link";
import { ArrowUpRight, BookOpen, Feather, Mail } from "lucide-react";
import { AuthorAvatar } from "@/components/columns/author-avatar";
import { Badge } from "@/components/ui/badge";
import {
  groupMastheadEntries,
  type PublicMastheadEntry,
} from "@/lib/about/masthead";
import { cn } from "@/lib/utils";

type EditorialMastheadProps = {
  entries: PublicMastheadEntry[];
};

function MastheadEntryCard({
  entry,
  featured,
}: {
  entry: PublicMastheadEntry;
  featured: boolean;
}) {
  const cardClasses = cn(
    "@container relative rounded-2xl border border-border/70 bg-card p-5 shadow-xs transition-[border-color,box-shadow]",
    entry.href &&
      "hover:border-primary/40 hover:shadow-md has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-primary",
    featured &&
      "bg-gradient-to-br from-amber-500/[0.06] via-card to-card p-6"
  );

  const linkClasses =
    "transition-colors hover:text-primary after:absolute after:inset-0 focus-visible:outline-none";

  return (
    <li>
      <article className={cardClasses}>
        <div className="flex flex-col gap-4 @sm:flex-row @sm:items-start">
          <AuthorAvatar
            name={entry.displayName}
            avatarUrl={entry.avatarUrl}
            size={featured ? "lg" : "md"}
          />
          <div className="min-w-0 flex-1 space-y-2">
            <header className="space-y-1.5">
              <Badge
                variant={featured ? "default" : "secondary"}
                className="text-[11px] font-semibold"
              >
                {entry.roleTitle}
              </Badge>
              <h4 className="font-serif text-lg font-bold tracking-tight text-foreground @sm:text-xl">
                {entry.href ? (
                  entry.isExternal ? (
                    <a
                      href={entry.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={linkClasses}
                    >
                      {entry.displayName}
                    </a>
                  ) : (
                    <Link href={entry.href} className={linkClasses}>
                      {entry.displayName}
                    </Link>
                  )
                ) : (
                  <span>{entry.displayName}</span>
                )}
              </h4>
            </header>

            {entry.specialty && (
              <p className="text-xs font-medium text-muted-foreground">
                {entry.specialty}
              </p>
            )}

            {entry.bio && (
              <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                {entry.bio}
              </p>
            )}

            <footer className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                {entry.columnCount > 0
                  ? `${entry.columnCount} yayınlanmış yazı`
                  : "Yayın ekibi"}
              </span>
              {entry.href && (
                <span className="inline-flex items-center gap-1 font-medium text-primary">
                  {entry.authorSlug ? "Yazar sayfası" : "Profil bağlantısı"}
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              )}
            </footer>
          </div>
        </div>
      </article>
    </li>
  );
}

/**
 * Editorial masthead ("Künye") displayed on the Hakkımızda page,
 * supporting both linked author profiles and independent team members.
 */
export function EditorialMasthead({ entries }: EditorialMastheadProps) {
  if (entries.length === 0) return null;

  const groups = groupMastheadEntries(entries);

  return (
    <section
      id="kunye"
      aria-labelledby="kunye-baslik"
      className="mt-14 space-y-8 border-t border-border/70 pt-10"
    >
      <div className="space-y-2">
        <h2
          id="kunye-baslik"
          className="font-serif text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
        >
          Künye
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          Seni de Bekleriz yayın ekibi ve yazar kadrosu. Yazar profillerine
          tıklayarak ilgili kişinin köşe yazılarına, haberlerine ve
          etkinliklerine ulaşabilirsiniz.
        </p>
      </div>

      {groups.map((group, groupIndex) => {
        const singleFeatured = groupIndex === 0 && group.members.length === 1;
        return (
          <div key={group.title ?? `ungrouped-${groupIndex}`} className="space-y-3">
            {group.title && (
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {group.title}
              </h3>
            )}
            <ul
              role="list"
              className={cn(
                singleFeatured ? "space-y-4" : "grid gap-4 sm:grid-cols-2"
              )}
            >
              {group.members.map((entry) => (
                <MastheadEntryCard
                  key={entry.id}
                  entry={entry}
                  featured={singleFeatured}
                />
              ))}
            </ul>
          </div>
        );
      })}

      <div className="flex flex-wrap items-center gap-4 border-t border-border/50 pt-5 text-sm">
        <Link
          href="/kose"
          className="inline-flex items-center gap-1.5 font-medium text-primary transition-colors hover:underline"
        >
          <Feather className="h-4 w-4" aria-hidden="true" />
          Köşe &amp; Dergi yazılarını incele
        </Link>
        <Link
          href="/sayfa/iletisim"
          className="inline-flex items-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline"
        >
          <Mail className="h-4 w-4" aria-hidden="true" />
          İletişim
        </Link>
      </div>
    </section>
  );
}
