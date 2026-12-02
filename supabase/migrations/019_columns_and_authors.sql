-- Köşe & İnceleme Yazıları + Yazar Ekibi (max ~10 yazar desteği)
-- Apply after 017_secure_admin_authorization.sql (relies on public.is_admin()).
BEGIN;

CREATE TABLE IF NOT EXISTS public.authors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  role_title TEXT NOT NULL DEFAULT 'Kültür & Sanat Yazarı',
  bio TEXT,
  avatar_url TEXT,
  specialty TEXT,
  website_url TEXT,
  instagram_handle TEXT,
  x_handle TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.editorial_columns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  subtitle TEXT,
  summary TEXT,
  content TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'edebiyat'
    CHECK (category IN ('edebiyat', 'sinema', 'tiyatro', 'sanat', 'muzik', 'deneme')),
  author_id UUID REFERENCES public.authors(id) ON DELETE SET NULL,
  cover_image TEXT,
  meta_title TEXT,
  meta_description TEXT,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes (including explicit FK index and partial published indexes)
CREATE INDEX IF NOT EXISTS idx_authors_active_order
  ON public.authors (is_active, sort_order ASC, name ASC);

CREATE INDEX IF NOT EXISTS idx_editorial_columns_author_id
  ON public.editorial_columns (author_id);

CREATE INDEX IF NOT EXISTS idx_editorial_columns_published
  ON public.editorial_columns (published_at DESC)
  WHERE is_published = TRUE;

CREATE INDEX IF NOT EXISTS idx_editorial_columns_featured
  ON public.editorial_columns (published_at DESC)
  WHERE is_published = TRUE AND is_featured = TRUE;

CREATE INDEX IF NOT EXISTS idx_editorial_columns_category_pub
  ON public.editorial_columns (category, published_at DESC)
  WHERE is_published = TRUE;

-- Row Level Security
ALTER TABLE public.authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_columns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read active authors" ON public.authors;
CREATE POLICY "Allow public read active authors"
  ON public.authors FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);

DROP POLICY IF EXISTS "Admin full access authors" ON public.authors;
CREATE POLICY "Admin full access authors"
  ON public.authors FOR ALL TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Allow public read published editorial columns" ON public.editorial_columns;
CREATE POLICY "Allow public read published editorial columns"
  ON public.editorial_columns FOR SELECT TO anon, authenticated
  USING (is_published = TRUE);

DROP POLICY IF EXISTS "Admin full access editorial columns" ON public.editorial_columns;
CREATE POLICY "Admin full access editorial columns"
  ON public.editorial_columns FOR ALL TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

COMMIT;
