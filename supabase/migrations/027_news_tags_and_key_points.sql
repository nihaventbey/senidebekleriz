-- 027_news_tags_and_key_points.sql
-- Add structured topic tags (with slug array + partial GIN index) and
-- BBC Türkçe / T24-style key summary bullet points to cultural_news.

ALTER TABLE public.cultural_news
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS tag_slugs text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS key_points text[] NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_cultural_news_tag_slugs_gin
  ON public.cultural_news USING gin (tag_slugs)
  WHERE is_published = TRUE;
