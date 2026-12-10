-- 020_literature_and_signings.sql
-- Add 'edebiyat' event_type for author signing days, literary talks & book fairs,
-- and register verified Turkish literature RSS feeds + targeted Google News queries.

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
  CHECK (event_type IN ('tiyatro', 'konser', 'sergi', 'festival', 'edebiyat', 'duyuru', 'diger'));

INSERT INTO public.discovery_sources (name, source_type, query_or_url, is_active)
SELECT src.name, src.source_type, src.query_or_url, src.is_active
FROM (
  VALUES
    ('Edebiyat Haber', 'rss', 'https://www.edebiyathaber.net/feed/', TRUE),
    ('Kayıp Rıhtım — Kitap & Edebiyat', 'rss', 'https://kayiprihtim.com/feed/', TRUE),
    ('Parşömen Edebiyat', 'rss', 'https://parsomenfanzin.com/feed/', TRUE),
    ('Google Haberler — Yazar İmza Günleri', 'google_news_rss', '"imza günü" yazar kitap Türkiye', TRUE),
    ('Google Haberler — Kitap Fuarları', 'google_news_rss', '"kitap fuarı" imza günü söyleşi Türkiye', TRUE),
    ('Google Haberler — Yazar Söyleşi & Lansman', 'google_news_rss', '"yazar söyleşisi" OR "kitap lansmanı" OR "imza ve söyleşi" Türkiye', TRUE),
    ('Google Haberler — Edebiyat Ödülleri & Yeni Kitaplar', 'google_news_rss', 'edebiyat ödülü "yeni kitap" yayınevi Türkiye', TRUE),
    ('Google Haberler — Yayınevleri Etkinlik Takvimi', 'google_news_rss', '("imza günü" OR "okuma günü") ("Can Yayınları" OR "İş Bankası Kültür" OR "Yapı Kredi Yayınları" OR "Everest" OR "İletişim")', TRUE)
) AS src(name, source_type, query_or_url, is_active)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.discovery_sources existing
  WHERE existing.query_or_url = src.query_or_url
)
ON CONFLICT (source_type, query_or_url) DO NOTHING;
