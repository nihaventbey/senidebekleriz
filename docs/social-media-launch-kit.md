# Seni de Bekleriz — Çok Kanallı Sosyal Medya Açılış & Marka Kiti

Bu rehber **Instagram**, **X (Twitter)** ve **YouTube** hesaplarını sıfırdan kurarken tek bir görsel/editoryal kimlikle açılış yapmak, **Canva Pro Brand Kit** ayarlamak ve **API / ElevenLabs otomasyonlarını** bağlamak için hazırlanmıştır.

---

## 1. Kullanıcı Adı (Handle) Stratejisi

3 platformda aynı kullanıcı adını almak marka bilinirliği ve çapraz yönlendirme için kritiktir. Müsaitlik sırasıyla deneyin:

1. **`@senidebekleriz`** *(Birincil tercih)*
2. **`@senidebekleriztr`**
3. **`@senidebeklerizcom`**
4. **`@senidebeklerizkultur`**

> **İpucu:** Üç platformda da görünen ad (Display Name) birebir aynı olsun: **`Seni de Bekleriz | Kültür & Sanat`** (X'te karakter sınırı olursa `Seni de Bekleriz`).

---

## 2. Marka Renk Paleti & Tipografi (Canva Pro Brand Kit)

Canva Pro → **Marka (Brand)** → **Marka Kiti Oluştur** bölümüne aşağıdaki değerleri girin:

### Renkler
| Tema | Kullanım | Zemin | Kart / Yüzey | Ana Vurgu | Altın / Çerçeve | Metin | Muted |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Açık** | Haber & gündüz ajandası | `#FCFCFC` | `#F9F1E3` | `#009175` | `#A57710` | `#0A0A0A` | `#636363` |
| **Koyu Mühür** | Konser, gece, Reels/Shorts kapağı | `#060606` / `#0F172A` | `#0D0D0D` / `#1E293B` | `#15A68A` | `#FBBF24` / `#D97706` | `#FAFAFA` | `#CBD5E1` |
| **Sepya Dergi** | Tarih, arkeoloji, köşe, rehber | `#F7F1E3` | `#EFE5CF` | `#8C3F19` | `#D9C7A8` | `#2B2118` | `#665442` |

### Yazı Tipleri
- **Başlık & UI:** `Plus Jakarta Sans` (Bold / ExtraBold)
- **Edebi / Alıntı / Kültür Manşeti:** `Newsreader` (Regular / Bold / Italic)
- **Tarih, Şehir, Kategori, Etiket:** `IBM Plex Mono` (Medium / SemiBold)

### Logo
- `app/icon.svg` dosyası Canva'da yüksek çözünürlüklü PNG olarak yüklenir (açık ve koyu zemin varyantlarıyla). Not: Canva MCP `create-design` aracına doğrudan SVG verilmez, PNG dönüşümü kullanılır.

---

## 3. Canva Pro Otomatik Şablon (Autofill) Alan Şeması

Canva'da oluşturup **Marka Şablonu (Brand Template)** veya etiketli tasarım olarak kaydedeceğiniz 4 temel şablon:

1. **IG Haber Carousel (1080×1350, 5 sayfa):**
   - `badge_text`, `headline`, `summary`, `cover_image`, `slide_2_title`, `slide_2_body`, `slide_3_title`, `slide_3_body`, `slide_4_title`, `slide_4_body`, `cta_text`, `source_url`
2. **IG Story / Hafta Sonu Etkinlik (1080×1920, 1 sayfa):**
   - `city_badge`, `date_label`, `event_title`, `venue_name`, `price_badge`, `cover_image`
3. **X (Twitter) Haber & Thread Kartı (1200×675, 1 sayfa):**
   - `category_badge`, `headline`, `subtitle`, `footer_meta`, `cover_image`
4. **YouTube Thumbnail (1280×720, 1 sayfa):**
   - `badge_text`, `short_headline` *(maks. 5 kelime)*, `cover_image`

> Şablonları oluşturduktan sonra Antigravity'de `canva-template-autofill-setup` skillini çağırarak alan etiketlerini onaylayıp toplu üretim (`canva-autofill`) için hazır hale getirebilirsiniz.

---

## 4. Platform Bazlı Açılış Paketleri

### A. Instagram
- **Hesap Türü:** **İşletme (Business)** veya **İçerik Üretici (Creator)** hesabı → Meta Business Suite üzerinden bir **Facebook Sayfası**na bağlayın (Meta Graph API otomatik yayınlama için zorunlu).
- **Profil Görseli:** `320×320` (kaynak: `app/icon.svg` PNG ihracı, koyu lacivert-altın mühür).
- **Bio (150 karakter sınırı):**
  ```
  Türkiye'nin güncel kültür, sanat & etkinlik ajandası
  🎭 Tiyatro • Konser • Sergi • Arkeoloji
  📍 81 ilde hafta sonu rotaları
  👇 Güncel ajanda
  ```
- **Bağlantı:** `https://www.senidebekleriz.com`
- **7 Öne Çıkanlar (Highlights) Kapağı:**
  1. `Haberler` (`#009175` zümrüt)
  2. `Hafta Sonu` (`#A57710` altın)
  3. `Ücretsiz` (`#15A68A` turkuaz)
  4. `Sergiler` (`#8C3F19` terrakota)
  5. `Tiyatro` (`#0F172A` lacivert)
  6. `Konser` (`#060606` koyu mühür)
  7. `Rehberler` (`#EFE5CF` sepya)
- **İlk 9 Gönderilik Açılış Grid Planı (3×3 Denge):**
  - Satır 1 (Üst): `light` Haber Carousel | `dark_seal` Reels (Tanıtım) | `sepia` Antik Kent Dosyası
  - Satır 2 (Orta): `dark_seal` Bu Hafta Sonu İstanbul | `light` Kültür Manşeti | `dark_seal` Ücretsiz Etkinlikler
  - Satır 3 (Alt): `sepia` Köşe Yazısı Alıntısı | `light` Ankara/İzmir Seçkisi | `dark_seal` "Seni de Bekleriz" Manifesto

### B. X (Twitter)
- **Kapak (Header):** `1500×500` (koyu mühür zeminde sade serif slogan + site URL).
- **Bio (160 karakter sınırı):**
  ```
  Türkiye'nin kültür & sanat haberleri, arkeolojik keşifler ve 81 ilde güncel konser, tiyatro, sergi takvimi. Ücretsiz etkinlik bülteni & gezi dosyaları.
  ```
- **Sabitlenecek Tanıtım Thread'i (4 Tweet):**
  1. "Seni de Bekleriz artık X'te. Kültür-sanat gündemini gürültüsüz, reklamsız ve doğrulanmış kaynaklarla tek akışta takip etmek isteyenler için buradayız."
  2. "Her gün neler paylaşıyoruz? Arkeolojik keşifler, müze ve galeri açılışları, tarihi restorasyonlar ve kültür politikalarından özlü özetler."
  3. "Her hafta sonu: 81 ilde tiyatro, konser, sergi ve özellikle ücretsiz & halka açık kültür etkinlikleri tek listede."
  4. "Tüm rehberler ve canlı Türkiye Kültür Isı Haritası: https://www.senidebekleriz.com — Takip etmeyi ve kültür meraklısı dostlarınızı etiketlemeyi unutmayın."

### C. YouTube
- **Banner:** `2560×1440` (tüm metin ve logo ortadaki **`1546×423`** güvenli alanda).
- **Kanal Açıklaması:**
  ```
  Seni de Bekleriz; Türkiye'nin güncel kültür ve sanat haberlerini, arkeolojik keşiflerini, sergi-tiyatro-konser takvimini ve derinlemesine antik kent/müze rehberlerini derleyen bağımsız dijital kültür medyasıdır.

  Bu kanalda:
  • 60 Saniyede Kültür Haberleri (Shorts)
  • Bu Hafta Sonu Ne Var? (Şehir Ajandası)
  • Antik Kentler, Müzeler ve Kültür Dosyaları

  Canlı etkinlik takvimi ve tüm haberler: https://www.senidebekleriz.com
  ```
- **Başlangıç Oynatma Listeleri:**
  1. `60 Saniyede Kültür Haberleri`
  2. `Bu Hafta Sonu Ne Var?`
  3. `Antik Kentler & Müze Rehberi`

---

## 5. API & Otomasyon Bağlantı Kontrol Listesi

### 1. ElevenLabs (Türkçe Seslendirme — Hazır)
1. ElevenLabs panelinden → **Profile / API Keys** → yeni anahtar oluştur.
2. `.env.local` içine ekle:
   ```env
   ELEVENLABS_API_KEY=xi_...
   ELEVENLABS_VOICE_ID=...   # Opsiyonel; boş bırakılırsa hesaptaki ilk uygun ses seçilir
   ELEVENLABS_MODEL_ID=eleven_multilingual_v2
   ```
3. Dashboard `/yonetim/sosyal-medya` ekranında **"ElevenLabs Bağlı"** rozeti yeşile döner; ses listesinden Türkçe telaffuzu en doğal sesi seçebilirsiniz.

### 2. Instagram (Meta Graph API — Ücretsiz Doğrudan Yayın)
1. Meta Developers → yeni Uygulama (Business) → **Instagram Graph API** ürününü ekle.
2. `instagram_business_basic` ve `instagram_business_content_publish` izinlerini tanımla.
3. Uzun ömürlü token ve hesap ID'sini `.env.local` içine ekle (`META_PAGE_ACCESS_TOKEN`, `INSTAGRAM_BUSINESS_ACCOUNT_ID`).

### 3. Alternatif Çoklu Platform Zamanlayıcı: Postiz (`postiz-agent`)
Meta / X / YouTube onay süreçlerini tek panelden yönetmek için açık kaynak **Postiz** (self-host veya bulut) kurup `.env.local` içine `POSTIZ_API_URL` ve `POSTIZ_API_KEY` ekleyebilirsiniz.

### 4. X (Twitter) API & YouTube Data API
- **X:** Developer Portal → OAuth 1.0a (Read & Write) → `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_SECRET`.
- **YouTube:** Google Cloud Console → **YouTube Data API v3** etkinleştir → OAuth 2.0 masaüstü/web kimliği → `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN`.

---

## 6. Veritabanı Kurulumu (`033_social_media_studio.sql`)

`supabase/migrations/033_social_media_studio.sql` dosyasını Supabase Dashboard → **SQL Editor** ekranında çalıştırarak `public.social_posts` tablosunu ve admin-only RLS politikasını aktif edebilirsiniz.
