ALTER TABLE public.cultural_news
  ADD COLUMN IF NOT EXISTS media_triage jsonb,
  ADD COLUMN IF NOT EXISTS vitrin_order integer;

ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS media_triage jsonb;

ALTER TABLE public.cultural_events
  ADD COLUMN IF NOT EXISTS vitrin_order integer;

UPDATE public.cultural_events
SET is_featured = false
WHERE is_featured = true
  AND (
    (ends_at IS NOT NULL AND ends_at < now())
    OR (ends_at IS NULL AND starts_at IS NOT NULL AND starts_at < now() - interval '1 day')
  );
