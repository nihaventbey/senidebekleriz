-- 035_verified_culture_rss_sources.sql
-- Seed 23 verified Turkish culture, art, cinema, theatre, music, architecture,
-- archaeology, and literature discovery sources (19 direct RSS + 4 Google News RSS).
-- Deactivate dead feeds, normalize Gazete Oksijen Sanat query, and backfill
-- default_category = 'edebiyat' on literature Google News sources.

INSERT INTO public.discovery_sources (name, source_type, query_or_url, is_active, default_category)
SELECT src.name, src.source_type, src.query_or_url, src.is_active, src.default_category
FROM (
  VALUES
    -- Direct RSS feeds (19)
    ('Arkeofili', 'rss', 'https://arkeofili.com/feed/', TRUE, 'arkeoloji'),
    ('ArtDog Istanbul', 'rss', 'https://artdogistanbul.com/feed/', TRUE, 'muze_sergi'),
    ('Argonotlar', 'rss', 'https://argonotlar.com/feed/', TRUE, 'muze_sergi'),
    ('Unlimited Rag', 'rss', 'https://www.unlimitedrag.com/blog-feed.xml', TRUE, 'muze_sergi'),
    ('Sanatatak', 'rss', 'https://sanatatak.com/feed/', TRUE, 'muze_sergi'),
    ('Arkitera', 'rss', 'https://www.arkitera.com/feed/', TRUE, 'restorasyon'),
    ('Manifold', 'rss', 'https://manifold.press/rss', TRUE, 'kultur_sanat'),
    ('Fil''m Hafızası', 'rss', 'https://filmhafizasi.com/feed/', TRUE, 'sinema'),
    ('Beyazperde Haberler', 'rss', 'https://www.beyazperde.com/rss/haberler.xml', TRUE, 'sinema'),
    ('Mimesis Dergi', 'rss', 'https://mimesis-dergi.org/feed/', TRUE, 'tiyatro'),
    ('Tiyatro Dergisi', 'rss', 'https://tiyatrodergisi.com.tr/feed/', TRUE, 'tiyatro'),
    ('Sanattan Yansımalar', 'rss', 'https://www.sanattanyansimalar.com/rss.xml', TRUE, 'muzik'),
    ('Cazkolik', 'rss', 'https://cazkolik.com/rss', TRUE, 'muzik'),
    ('Litera Edebiyat', 'rss', 'https://www.literaedebiyat.com/blog-feed.xml', TRUE, 'edebiyat'),
    ('Sanat Kritik', 'rss', 'https://sanatkritik.com/feed/', TRUE, 'edebiyat'),
    ('Anadolu Ajansı — Kültür', 'rss', 'https://www.aa.com.tr/tr/rss/default?cat=kultur', TRUE, 'kultur_sanat'),
    ('BirGün Kültür Sanat', 'rss', 'https://www.birgun.net/rss/kategori/kultur-sanat-11', TRUE, 'kultur_sanat'),
    ('Kitaptan Sanattan', 'rss', 'https://kitaptansanattan.com/feed/', TRUE, 'edebiyat'),
    ('Kültür.İstanbul', 'rss', 'https://kultur.istanbul/feed/', TRUE, 'festival'),

    -- Targeted Google News RSS queries (4)
    ('Arkeolojik Haber', 'google_news_rss', 'site:arkeolojikhaber.com', TRUE, 'arkeoloji'),
    ('Box Office Türkiye', 'google_news_rss', 'site:boxofficeturkiye.com/haber', TRUE, 'sinema'),
    (
      'TRT 2 & TRT Kültür Sanat',
      'google_news_rss',
      '("TRT 2" OR "TRT Sanat" OR site:trt2.com.tr OR site:trthaber.com/haber/kultur-sanat) (sergi OR konser OR tiyatro OR sinema OR kültür OR sanat)',
      TRUE,
      'kultur_sanat'
    ),
    (
      'İstanbul Müzeleri & İKSV',
      'google_news_rss',
      '(site:istanbulmodern.org OR site:peramuzesi.org.tr OR site:saltonline.org OR site:iksv.org) (sergi OR gösterim OR bienal OR festival)',
      TRUE,
      'muze_sergi'
    )
) AS src(name, source_type, query_or_url, is_active, default_category)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.discovery_sources existing
  WHERE existing.query_or_url = src.query_or_url
)
ON CONFLICT (source_type, query_or_url) DO NOTHING;

-- Deactivate dead / retired RSS sources
UPDATE public.discovery_sources
SET is_active = FALSE
WHERE query_or_url ILIKE '%parsomenfanzin.com%'
   OR query_or_url ILIKE '%gazeteduvar.com.tr/rss/kultur-sanat%';

-- Normalize Gazete Oksijen Sanat query (guard against unique conflict)
UPDATE public.discovery_sources AS target
SET query_or_url = 'site:gazeteoksijen.com/sanat'
WHERE target.query_or_url ILIKE '%site:gazeteoksijen.com/sanat%'
  AND target.query_or_url <> 'site:gazeteoksijen.com/sanat'
  AND NOT EXISTS (
    SELECT 1
    FROM public.discovery_sources AS existing
    WHERE existing.source_type = target.source_type
      AND existing.query_or_url = 'site:gazeteoksijen.com/sanat'
  );

-- Backfill default_category for literature Google News sources
UPDATE public.discovery_sources
SET default_category = 'edebiyat'
WHERE default_category IS NULL
  AND source_type = 'google_news_rss'
  AND (
    name ILIKE '%Yazar İmza Günleri%'
    OR name ILIKE '%Yazar Söyleşi & Lansman%'
    OR name ILIKE '%Yayınevleri Etkinlik Takvimi%'
  );
