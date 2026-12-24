"use client";

import { useBookmarks, type BookmarkItem } from "@/lib/hooks/use-bookmarks";
import { getBookmarkConfig } from "@/lib/bookmarks/bookmark-config";
import { Button } from "@/components/ui/button";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type Props = {
  item: BookmarkItem;
  variant?: "default" | "outline" | "ghost" | "secondary";
  size?: "default" | "sm" | "lg" | "icon";
  className?: string;
};

export function BookmarkButton({
  item,
  variant = "outline",
  size = "sm",
  className,
}: Props) {
  const { isBookmarked, toggleBookmark, isLoaded } = useBookmarks();
  const bookmarked = isLoaded && isBookmarked(item.id);
  const config = getBookmarkConfig(item.type);

  function handleClick() {
    toggleBookmark(item);
    if (!bookmarked) {
      toast.success(config.addedToast, `"${item.title}" kaydedildi.`);
    } else {
      toast.info(config.removedToast, `"${item.title}" listeden çıkarıldı.`);
    }
  }

  return (
    <Button
      variant={bookmarked ? "default" : variant}
      size={size}
      onClick={handleClick}
      aria-pressed={bookmarked}
      className={cn(
        "gap-1.5 transition-all",
        bookmarked
          ? "bg-primary text-primary-foreground hover:bg-primary/90 border-primary shadow-sm"
          : "hover:text-primary hover:border-primary/40",
        className
      )}
      title={bookmarked ? config.removedToast : config.addLabel}
    >
      {bookmarked ? (
        <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Bookmark className="h-4 w-4" aria-hidden="true" />
      )}
      <span>{bookmarked ? "Kaydedildi" : config.addLabel}</span>
    </Button>
  );
}
