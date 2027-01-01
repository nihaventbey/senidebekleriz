-- Allow 'expired' status in discovered_content and add expiry audit columns on cultural_news
ALTER TABLE public.discovered_content
  DROP CONSTRAINT IF EXISTS discovered_content_status_check;

ALTER TABLE public.discovered_content
  ADD CONSTRAINT discovered_content_status_check
  CHECK (status IN ('pending_review', 'imported', 'rejected', 'expired'));

CREATE INDEX IF NOT EXISTS idx_discovered_content_expired
  ON public.discovered_content (discovered_at DESC)
  WHERE status = 'expired';

ALTER TABLE public.cultural_news
  ADD COLUMN IF NOT EXISTS time_expired_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS detected_dates JSONB;

CREATE INDEX IF NOT EXISTS idx_cultural_news_time_expired
  ON public.cultural_news (time_expired_at DESC)
  WHERE time_expired_at IS NOT NULL;
