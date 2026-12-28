---
name: sdb-social-studio
description: Seni de Bekleriz kültür, sanat ve etkinlik portalı için Instagram, X (Twitter) ve YouTube üçlüsünde marka uyumlu içerik (carousel, story, reel, tweet/thread, short, thumbnail), ElevenLabs Türkçe seslendirme ve hibrit Canva Pro / Next.js OG / FFmpeg video otomasyonu orkestrasyon skilli.
---

# Seni de Bekleriz — Çok Kanallı Sosyal Medya Stüdyosu

Bu skill, **Seni de Bekleriz** (`senidebekleriz.com`) sitesinde yayınlanan kültür haberleri, etkinlikler, köşe yazıları ve gezi/tarih rehberlerinden **Instagram**, **X (Twitter)** ve **YouTube** için tutarlı, yüksek kaliteli içerik paketleri üretmek ve yönetmek için tek doğruluk kaynağıdır (source of truth).

## 1. Kanal ve Format Ölçüleri

| Platform | Format | Kod Anahtarı | Çözünürlük | Oran |
| :--- | :--- | :--- | :--- | :--- |
| Instagram | Feed Gönderi | `ig_feed` | `1080×1350` | 4:5 |
| Instagram | Carousel (5 slayt) | `ig_carousel` | `1080×1350` | 4:5 |
| Instagram | Story | `ig_story` | `1080×1920` | 9:16 |
| Instagram | Reels Video | `ig_reel` | `1080×1920` | 9:16 (H.264/AAC, 30fps) |
| X (Twitter) | Tekli Kart | `x_post` | `1200×675` | 16:9 |
| X (Twitter) | Thread (3–5 tweet) | `x_thread` | `1200×675` | 16:9 |
| YouTube | Shorts Video | `yt_short` | `1080×1920` | 9:16 (H.264/AAC, 30fps) |
| YouTube | Thumbnail / Video | `yt_video` | `1280×720` | 16:9 |

## 2. Marka Renk Paleti ve Tipografi (Site ile Birebir)

3 tema desteklenir; içerik türüne göre doğru tema seçilir:

### `light` — Açık Mod (Güncel haberler, gündüz etkinlikleri, duyurular)
- Zemin: `#FCFCFC`
- Kart / Yüzey: `#F9F1E3` (sıcak krem)
- Ana Vurgu (Primary): `#009175` (zümrüt-turkuaz)
- İkincil Altın: `#A57710`
- Metin: `#0A0A0A`
- İkincil Metin (Muted): `#636363`

### `dark_seal` — Koyu Mühür Modu (Konser, gece etkinlikleri, Reels/Shorts kapağı, görselsiz yedek)
- Zemin: `#060606` / `#0F172A`
- Kart / Yüzey: `#0D0D0D` / `#1E293B`
- Ana Vurgu (Primary): `#15A68A`
- Altın Mühür: `#FBBF24` → `#D97706`
- Metin: `#FAFAFA`
- İkincil Metin (Muted): `#CBD5E1`

### `sepia` — Sepya Dergi Modu (Tarih, arkeoloji, müze dosyaları, köşe yazıları, gezi rehberleri)
- Zemin: `#F7F1E3`
- Kart / Yüzey: `#EFE5CF`
- Ana Vurgu (Primary): `#8C3F19` (terrakota)
- Çerçeve: `#D9C7A8`
- Metin: `#2B2118`
- İkincil Metin (Muted): `#665442`

### Tipografi
- **Başlık & UI:** `Plus Jakarta Sans` (Bold / ExtraBold)
- **Edebi / Alıntı / Kültür Manşeti:** `Newsreader` (Normal / Italic)
- **Tarih, Şehir, Kategori Rozeti, Saat:** `IBM Plex Mono`

## 3. Gerçek Marka Logoları ve Medya Kuralları (`AGENTS.md` Uyumlu)

- **Düz yazı marka adı yerine gerçek logo kullanılır:** Her Canva tasarımında, `next/og` sosyal kartında, köşe paylaşım kartında ve FFmpeg video slaytında Supabase `site-settings/branding.json` içindeki gerçek **Seni de Bekleriz** logoları kullanılır (yalnızca logo yüklenemezse metin fallback çalışır).
  - **Canva Pro Logo Asset ID'leri (`Seni de Bekleriz` klasörü `FAHe1CUJm6w`):**
    - Açık/sepya zemin logo (`1177×348`): `MAHfCjHnXls`
    - Koyu zemin / fotoğraf üstü logo (`1911×541`): `MAHfCkui9So`
    - Amblem / mühür ikonu (`276×348`): `MAHfCjeRRNQ`
  - **Site içi Same-Origin Logo Proxy:** `/api/brand-logo?variant=light|dark|icon`
- **Tekrarlayan jenerik stok konser görseli kesinlikle yasaktır.** (`concert-rock.webp` vb.)
- Kapak URL'leri mutlaka `parseCoverImage(rawUrl).src` ile `#pos=X,Y` hash'inden arındırılarak kullanılır.
- Doğrulanmış otantik görsel yoksa `cover_image_url` `null` bırakılır ve **`dark_seal`** temasında mühürlü tipografik kart üretilir (`CulturalCoverPlaceholder` dili).
- Satori (`next/og`) görselleri WebP'yi güvenilir decode edemediği için kart üretim hattında kaynak görseller `sharp` ile JPEG'e çevrilir.

## 4. Türkçe Editoryal Ton & Anti-AI Kuralları

- "Büyüleyici", "eşsiz bir yolculuk", "unutulmaz deneyim", "hazır mısınız?", "gelin birlikte keşfedelim" gibi klişe AI kalıpları **yasaktır**.
- Doğrudan bilgi veren, sıcak ama ölçülü kültür dergisi dili kullanılır.
- **X (Twitter):** Her tweet en fazla **270 karakter** (link için pay bırakılır).
- **YouTube Shorts / Reels Seslendirme:** 15–35 saniye aralığında **45–80 kelime**, kısaltmasız, konuşma diline uygun, noktalama işaretleriyle doğal duraklamalı Türkçe metin.

## 5. Hibrit Üretim İş Akışı

1. **Günlük hızlı akış (Dashboard — `/yonetim/sosyal-medya`):**
   - Kaynak içerik seçilir (`cultural_news`, `cultural_events`, `articles`, `editorial_columns`).
   - Gemini ile tek çağrıda 3 platform paketi (`instagram`, `x`, `youtube`) üretilir.
   - `/api/admin/social/render-card` (`next/og`) ile anında PNG önizleme/indirme ve Supabase `media` bucket'ına kayıt yapılır.
   - ElevenLabs (`eleven_multilingual_v2`, `language_code: "tr"`) ile Türkçe MP3 seslendirme üretilip `social/audio/` altına kaydedilir.
   - `npm run social:render-video -- --post-id=<uuid>` komutu ile FFmpeg Ken Burns + xfade + AAC sesli 1080×1920 MP4 üretilir.

2. **Özel kampanya & elle ince ayar (Canva Pro MCP):**
   - Yüklü Canva eklentisi skillerini kullan:
     - Tekli gönderi/carousel: `canva-instagram-post`
     - Çok formatlı kampanya: `canva-social-media-campaign`
     - Şablon etiketleme & toplu üretim: `canva-template-autofill-setup`, `canva-autofill`, `canva-bulk-create`
     - Platform boyutlandırma: `canva-resize-for-social-media`
   - Üretilen Canva tasarım URL'si dashboard'daki `canva_design_url` alanına kaydedilir.

3. **Yayınlama & Zamanlama:**
   - İçerikler `social_posts` tablosunda `draft` → `ready` → `scheduled` → `published` akışıyla takip edilir.
   - Çoklu kanal zamanlama için `postiz-agent` CLI/MCP veya doğrudan Meta Graph API / X API / YouTube Data API bağlanır.

## 6. Site MCP Araçları (`/api/mcp`)

Antigravity oturumlarından en güncel yayınları çekmek için:
- `list_latest_news` (`limit`, `category`)
- `list_upcoming_events` (`limit`, `city`, `is_free`)
- `search` (`q`)
- `list_places` (`city`, `category`, `page`, `limit`)

## 7. Kullanılan Tamamlayıcı Global Skiller

- `jakeschincariol/instagram-agent-skill` (Instagram strateji, hook, carousel, caption, humanizer)
- `remotion-dev/skills` (React tabanlı programatik video)
- `anthropics/skills@canvas-design` (Müze/sergi afişi kalitesinde tipografik görseller)
- `digitalsamba/agent-video-toolkit@ffmpeg` (FFmpeg kurgu ve H.264/AAC paketleme)
- `elevenlabs/skills@text-to-speech`, `sound-effects` (Türkçe TTS ve ses tasarımı)
- `composiohq/awesome-claude-skills@twitter-algorithm-optimizer` (X algoritma uyumlu thread)
- `kostja94/marketing-skills@youtube-seo` (YouTube başlık, açıklama, etiket)
- `gitroomhq/postiz-agent@postiz` (Açık kaynak çoklu kanal zamanlama)
