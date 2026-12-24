"use client";

import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  MAX_CONTENT_REACTIONS,
  REACTION_OPTIONS,
  inferDefaultReactionKeys,
  type ReactionContentType,
  type ReactionKey,
} from "@/lib/reading/reactions-config";
import { cn } from "@/lib/utils";

type ReactionKeysPickerProps = {
  value: ReactionKey[];
  onChange: (next: ReactionKey[]) => void;
  contentType?: ReactionContentType;
  category?: string | null;
  title?: string | null;
  summary?: string | null;
  name?: string;
};

export function ReactionKeysPicker({
  value,
  onChange,
  contentType = "news",
  category,
  title,
  summary,
  name = "reaction_keys",
}: ReactionKeysPickerProps) {
  function handleToggle(key: ReactionKey) {
    if (value.includes(key)) {
      onChange(value.filter((k) => k !== key));
      return;
    }
    if (value.length >= MAX_CONTENT_REACTIONS) {
      return;
    }
    onChange([...value, key]);
  }

  function handleAutoSuggest() {
    onChange(
      inferDefaultReactionKeys({
        contentType,
        category,
        title,
        summary,
      })
    );
  }

  return (
    <div className="space-y-2.5 border-t border-border/60 pt-3">
      <input type="hidden" name={name} value={JSON.stringify(value)} />

      <div className="flex items-center justify-between gap-2">
        <div className="space-y-0.5">
          <Label className="text-xs font-semibold">
            Okuyucu Tepkileri ({value.length}/{MAX_CONTENT_REACTIONS})
          </Label>
          <p className="text-[10px] leading-snug text-muted-foreground">
            İçeriğin tonuna uygun en fazla {MAX_CONTENT_REACTIONS} tepki seçin. Boş bırakılırsa otomatik önerilir.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleAutoSuggest}
          className="h-7 shrink-0 gap-1 px-2 text-[11px] font-medium"
        >
          <Sparkles className="h-3 w-3 text-primary" aria-hidden="true" />
          <span>Otomatik Öner</span>
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Okuyucu tepki seçici">
        {REACTION_OPTIONS.map((opt) => {
          const active = value.includes(opt.key);
          const disabled = !active && value.length >= MAX_CONTENT_REACTIONS;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => handleToggle(opt.key)}
              disabled={disabled}
              aria-pressed={active}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                active
                  ? "border-primary/60 bg-primary/12 text-primary font-semibold"
                  : disabled
                  ? "cursor-not-allowed border-border/50 bg-muted/30 text-muted-foreground/50"
                  : "border-border/75 bg-background text-foreground hover:border-primary/40 hover:bg-primary/5"
              )}
            >
              <span aria-hidden="true" className="text-xs leading-none">
                {opt.emoji}
              </span>
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
