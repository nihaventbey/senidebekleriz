-- 025_discovery_categories_and_sources.sql
-- Add sub-category indexing for discovered_content, default_category for discovery_sources,
-- backfill raw_payload->>'category' into category column, and seed cinema discovery sources.

ALTER TABLE public.discovered_content
  ADD COLUMN IF NOT EXISTS category TEXT;

ALTER TABLE public.discovery_sources
  ADD COLUMN IF NOT EXISTS default_category TEXT;

CREATE INDEX IF NOT EXISTS idx_discovered_content_pending_filter
  ON public.discovered_content (content_type, category, discovered_at DESC)
  WHERE status = 'pending_review';

CREATE INDEX IF NOT EXISTS idx_discovered_content_status_category
  ON public.discovered_content (status, category, discovered_at DESC);

-- Sync any categories already written into raw_payload
UPDATE public.discovered_content
SET category = raw_payload->>'category'
WHERE category IS NULL
  AND raw_payload IS NOT NULL
  AND raw_payload ? 'category'
  AND NULLIF(raw_payload->>'category', '') IS NOT NULL;

-- Assign default_category to existing sources where unset
UPDATE public.discovery_sources
SET default_category = CASE
  WHEN name ILIKE '%sinema%' OR name ILIKE '%altyazı%' THEN 'sinema'
  WHEN name ILIKE '%arkeoloji%' OR query_or_url ILIKE '%arkeoloji%' THEN 'arkeoloji'
  WHEN name ILIKE '%restorasyon%' OR query_or_url ILIKE '%restorasyon%' THEN 'restorasyon'
  WHEN name ILIKE '%edebiyat%' OR name ILIKE '%kitap%' OR name ILIKE '%imza%' OR name ILIKE '%kayıp rıhtım%' OR name ILIKE '%parşömen%' THEN 'edebiyat'
  WHEN name ILIKE '%tiyatro%' OR name ILIKE '%opera%' OR name ILIKE '%bale%' OR name ILIKE '%sahne%' THEN 'tiyatro'
  WHEN name ILIKE '%orkestra%' OR name ILIKE '%passo%' OR name ILIKE '%konser%' THEN 'konser'
  WHEN name ILIKE '%biletix%' OR name ILIKE '%biletinial%' THEN 'tiyatro'
  WHEN name ILIKE '%müze%' OR name ILIKE '%sergi%' OR name ILIKE '%artcolumn%' OR name ILIKE '%artkolik%' THEN 'muze_sergi'
  WHEN name ILIKE '%festival%' OR name ILIKE '%kültür yolu%' THEN 'festival'
  WHEN name ILIKE '%gezi%' THEN 'sehir_rotasi'
  ELSE default_category
END
WHERE default_category IS NULL;

-- Seed 4 targeted cinema & film discovery sources
INSERT INTO public.discovery_sources (name, source_type, query_or_url, is_active, default_category)
SELECT src.name, src.source_type, src.query_or_url, src.is_active, src.default_category
FROM (
  VALUES
    (
      'Google Haberler — Türk Sineması & Vizyon Haberleri',
      'google_news_rss',
      'sinema film vizyon yönetmen Türkiye',
      TRUE,
      'sinema'
    ),
    (
      'Google Haberler — Türkiye Film Festivalleri',
      'google_news_rss',
      '("Altın Portakal" OR "Altın Koza" OR "Filmekimi" OR "İstanbul Film Festivali" OR "Ankara Film Festivali") sinema film',
      TRUE,
      'sinema'
    ),
    (
      'Google Haberler — Belgesel, Kısa Film & Sinematek',
      'google_news_rss',
      '(belgesel OR "kısa film" OR sinematek OR "bağımsız sinema") Türkiye',
      TRUE,
      'sinema'
    ),
    (
      'Google Haberler — Dünya Sineması & Ödüller (TR)',
      'google_news_rss',
      '(Cannes OR Berlinale OR Venedik OR Oscar) (sinema OR film OR yönetmen) Türkiye',
      TRUE,
      'sinema'
    )
) AS src(name, source_type, query_or_url, is_active, default_category)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.discovery_sources existing
  WHERE existing.query_or_url = src.query_or_url
)
ON CONFLICT (source_type, query_or_url) DO NOTHING;
