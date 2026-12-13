import Link from "next/link";
import { ArrowUpRight, BookOpen, Feather, Mail } from "lucide-react";
import { AuthorAvatar } from "@/components/columns/author-avatar";
import { Badge } from "@/components/ui/badge";
import {
  buildMastheadSections,
  type MastheadMember,
} from "@/lib/about/masthead";
import type { PublicAuthor } from "@/lib/data/authors";
import { cn } from "@/lib/utils";

type EditorialMastheadProps = {
  authors: PublicAuthor[];
};

function MastheadAuthorCard({ member }: { member: MastheadMember }) {
  const { author, mastheadRole, group, href } = member;
  const isOwner = group === "owner";

  return (
    <li>
      <article
        className={cn(
          "@container relative rounded-2xl border border-border/70 bg-card p-5 shadow-xs transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-primary",
          isOwner &&
            "bg-gradient-to-br from-amber-500/[0.06] via-card to-card p-6"
        )}
      >
        <div className="flex flex-col gap-4 @sm:flex-row @sm:items-start">
          <AuthorAvatar
            name={author.name}
            avatarUrl={author.avatarUrl}
            size={isOwner ? "lg" : "md"}
          />
          <div className="min-w-0 flex-1 space-y-2">
            <header className="space-y-1.5">
              <Badge
                variant={isOwner ? "default" : "secondary"}
                className="text-[11px] font-semibold"
              >
                {mastheadRole}
              </Badge>
              <h4 className="font-serif text-lg font-bold tracking-tight text-foreground @sm:text-xl">
                <Link
                  href={href}
                  className="transition-colors hover:text-primary after:absolute after:inset-0 focus-visible:outline-none"
                >
                  {author.name}
                </Link>
              </h4>
            </header>

            {author.specialty && (
              <p className="text-xs font-medium text-muted-foreground">
                {author.specialty}
              </p>
            )}

            {author.bio && (
              <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                {author.bio}
              </p>
            )}

            <footer className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                {author.columnCount > 0
                  ? `${author.columnCount} yayınlanmış yazı`
                  : "Yayın ekibi"}
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-primary">
                Yazar sayfası
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </footer>
          </div>
        </div>
      </article>
    </li>
  );
}

function MastheadGroupSection({
  title,
  members,
  featuredSingleColumn = false,
}: {
  title: string;
  members: MastheadMember[];
  featuredSingleColumn?: boolean;
}) {
  if (members.length === 0) return null;

  return (
    <div className="space-y-3">
      <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {title}
      </h3>
      <ul
        role="list"
        className={cn(
          featuredSingleColumn
            ? "space-y-4"
            : "grid gap-4 sm:grid-cols-2"
        )}
      >
        {members.map((member) => (
          <MastheadAuthorCard key={member.author.id} member={member} />
        ))}
      </ul>
    </div>
  );
}

/**
 * Editorial masthead ("Künye") displayed on the Hakkımızda page,
 * listing the owner, editors, and active contributors with links to their author pages.
 */
export function EditorialMasthead({ authors }: EditorialMastheadProps) {
  if (authors.length === 0) return null;

  const { owners, editors, contributors } = buildMastheadSections(authors);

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
          Seni de Bekleriz yayın ekibi ve yazar kadrosu. Profillere dokunarak
          yazarların tüm yazılarına ulaşabilirsiniz.
        </p>
      </div>

      <MastheadGroupSection
        title="Site Sahibi"
        members={owners}
        featuredSingleColumn
      />

      <MastheadGroupSection
        title="Haber ve Etkinlik Editörleri"
        members={editors}
      />

      <MastheadGroupSection
        title="Yazar Kadrosu"
        members={contributors}
      />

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
