import { getAuthorInitials } from "@/lib/columns/categories";
import { parseCoverImage } from "@/lib/media/cover-position";
import { cn } from "@/lib/utils";

type AuthorAvatarProps = {
  name: string;
  avatarUrl?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
};

const SIZE_CLASSES: Record<NonNullable<AuthorAvatarProps["size"]>, string> = {
  sm: "h-8 w-8 text-xs",
  md: "h-11 w-11 text-sm",
  lg: "h-16 w-16 text-lg sm:h-20 sm:w-20 sm:text-xl",
};

export function AuthorAvatar({
  name,
  avatarUrl,
  size = "sm",
  className,
}: AuthorAvatarProps) {
  const parsed = parseCoverImage(avatarUrl);
  const sizeClass = SIZE_CLASSES[size];

  if (parsed.src) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={parsed.src}
        alt={name}
        data-lightbox-ignore
        style={{ objectPosition: parsed.objectPosition }}
        className={cn(
          "aspect-square shrink-0 rounded-full border border-border/70 bg-muted object-cover",
          sizeClass,
          className
        )}
        loading="lazy"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex aspect-square shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/10 font-bold tracking-tight text-primary",
        sizeClass,
        className
      )}
    >
      {getAuthorInitials(name)}
    </span>
  );
}
