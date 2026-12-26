-- 033: Social Media Studio (Instagram, X/Twitter, YouTube)
-- Admin-only content pack queue, ElevenLabs voiceover links, Canva links, and schedule metadata.
-- Apply after 017_secure_admin_authorization.sql (relies on public.is_admin()).

BEGIN;

CREATE TABLE IF NOT EXISTS public.social_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type TEXT NOT NULL CHECK (source_type IN ('news', 'event', 'article', 'column', 'custom')),
  source_id UUID,
  source_slug TEXT,
  source_title TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('instagram', 'x', 'youtube')),
  format TEXT NOT NULL CHECK (
    format IN ('ig_feed', 'ig_carousel', 'ig_story', 'ig_reel', 'x_post', 'x_thread', 'yt_short', 'yt_video')
  ),
  theme_variant TEXT NOT NULL DEFAULT 'light' CHECK (theme_variant IN ('light', 'dark_seal', 'sepia')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'ready', 'scheduled', 'published', 'failed')),
  headline TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  hashtags TEXT[] NOT NULL DEFAULT '{}',
  slides_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  voiceover_script TEXT,
  voiceover_audio_url TEXT,
  cover_image_url TEXT,
  media_urls TEXT[] NOT NULL DEFAULT '{}',
  canva_design_url TEXT,
  scheduled_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  external_post_id TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_social_posts_status_scheduled
  ON public.social_posts (status, scheduled_at);

CREATE INDEX IF NOT EXISTS idx_social_posts_platform_created
  ON public.social_posts (platform, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_social_posts_source
  ON public.social_posts (source_type, source_id);

ALTER TABLE public.social_posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin full access social posts" ON public.social_posts;
CREATE POLICY "Admin full access social posts"
  ON public.social_posts
  FOR ALL TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

COMMIT;
