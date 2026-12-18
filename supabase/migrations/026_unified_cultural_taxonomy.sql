-- 026_unified_cultural_taxonomy.sql
-- Expand cultural_events_event_type_check to support 'sinema' and 'atolye',
-- and seed targeted discovery sources for theatre news, music/symphony news, and workshops.

DO $$
DECLARE
  c_name text;
BEGIN
  FOR c_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.cultural_events'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%event_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.cultural_events DROP CONSTRAINT IF EXISTS %I', c_name);
  END LOOP;
END $$;

ALTER TABLE public.cultural_events
  ADD CONSTRAINT cultural_events_event_type_check
  CHECK (event_type IN (
    'tiyatro',
    'konser',
    'sergi',
    'festival',
    'sinema',
    'edebiyat',
    'atolye',
    'duyuru',
    'diger'
  ));

INSERT INTO public.discovery_sources (name, source_type, query_or_url, is_active, default_category)
SELECT src.name, src.source_type, src.query_or_url, src.is_active, src.default_category
FROM (
  VALUES
    (
      'Google Haberler — Tiyatro, Opera & Bale Haberleri',
      'google_news_rss',
      '("Devlet Tiyatroları" OR "Şehir Tiyatroları" OR tiyatro OR opera OR bale) (prömiyer OR oyun OR sahne OR sezon) Türkiye',
      TRUE,
      'tiyatro'
    ),
    (
      'Google Haberler — Klasik Müzik, Senfoni & Konser Gündemi',
      'google_news_rss',
      '("Senfoni Orkestrası" OR filarmoni OR caz OR konser OR resital) (salon OR sahne OR müzik) Türkiye',
      TRUE,
      'muzik'
    ),
    (
      'Google Haberler — Sanat Atölyeleri, Panel & Söyleşiler',
      'google_news_rss',
      '("sanat atölyesi" OR "müze atölyesi" OR "kültür paneli" OR "küratör turu") Türkiye',
      TRUE,
      'atolye'
    )
) AS src(name, source_type, query_or_url, is_active, default_category)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.discovery_sources existing
  WHERE existing.query_or_url = src.query_or_url
)
ON CONFLICT (source_type, query_or_url) DO NOTHING;
