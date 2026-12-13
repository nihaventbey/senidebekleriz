-- Künye Yönetimi (masthead_members) + Haber/Etkinlik Yazar Ataması (author_id)
-- Apply after 019_columns_and_authors.sql (relies on public.authors and public.is_admin()).
BEGIN;

CREATE TABLE IF NOT EXISTS public.masthead_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID REFERENCES public.authors(id) ON DELETE SET NULL,
  display_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  group_title TEXT,
  bio TEXT,
  avatar_url TEXT,
  external_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_masthead_members_author_id
  ON public.masthead_members (author_id)
  WHERE author_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_masthead_members_active_order
  ON public.masthead_members (is_active, sort_order ASC, created_at ASC);

ALTER TABLE public.masthead_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read active masthead members" ON public.masthead_members;
CREATE POLICY "Allow public read active masthead members"
  ON public.masthead_members FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);

DROP POLICY IF EXISTS "Admin full access masthead members" ON public.masthead_members;
CREATE POLICY "Admin full access masthead members"
  ON public.masthead_members FOR ALL TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- Optional editorial attribution for news and events
ALTER TABLE public.cultural_news
  ADD COLUMN IF NOT EXISTS author_id UUID REFERENCES public.authors(id) ON DELETE SET NULL;

ALTER TABLE public.cultural_events
  ADD COLUMN IF NOT EXISTS author_id UUID REFERENCES public.authors(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_cultural_news_author_id
  ON public.cultural_news (author_id)
  WHERE author_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_cultural_events_author_id
  ON public.cultural_events (author_id)
  WHERE author_id IS NOT NULL;

-- Idempotent initial masthead seed from existing active authors
INSERT INTO public.masthead_members (
  author_id,
  display_name,
  role_title,
  group_title,
  bio,
  avatar_url,
  sort_order,
  is_active
)
SELECT
  a.id,
  seed.display_name,
  seed.role_title,
  seed.group_title,
  a.bio,
  a.avatar_url,
  seed.sort_order,
  TRUE
FROM (
  VALUES
    ('resul-yilmaz', 'Resul Yılmaz', 'Site Sahibi', 'Site Sahibi', 0),
    ('melike-yilmaz', 'Melike Yılmaz', 'Haber ve Etkinlik Editörü', 'Haber ve Etkinlik Editörleri', 1),
    ('gokcen-ates', 'Gökçen Ateş', 'Haber ve Etkinlik Editörü', 'Haber ve Etkinlik Editörleri', 2)
) AS seed(author_slug, display_name, role_title, group_title, sort_order)
LEFT JOIN public.authors a ON a.slug = seed.author_slug
WHERE NOT EXISTS (SELECT 1 FROM public.masthead_members);

COMMIT;
