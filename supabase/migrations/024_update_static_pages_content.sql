-- Tekil sabit sayfaların (Hakkımızda, Kullanım Koşulları, Gizlilik Politikası, İletişim, Misyon, Vizyon)
-- güncel yayın mimarisine göre (Haberler, Köşe, Etkinlik Takvimi, 81 İl & Gezi Rehberleri) güncellenmesi.
BEGIN;

UPDATE public.pages
SET
  title = 'Hakkımızda',
  meta_title = 'Hakkımızda | Seni de Bekleriz',
  meta_description = 'Seni de Bekleriz; kültür-sanat haberleri, özgün köşe yazıları, etkinlik takvimi ve 81 il kültür-gezi rehberleri sunan bağımsız dijital kültür medyasıdır.',
  content = $$<p><strong>Seni de Bekleriz</strong>; kültür ve sanat haberlerini, yazarların kaleminden özgün köşe yazılarını, güncel etkinlik takvimini ve Türkiye'nin dört bir yanından kültür-gezi rehberlerini bir araya getiren bağımsız bir dijital kültür medyasıdır.</p>
<p>Gündelik magazin gürültüsünün ve tıklama odaklı haberciliğin uzağında; arkeolojiye, edebiyata, sinemaya, tiyatroya, müzelere ve şehir hafızasına odaklanan nitelikli içerikler üretmeyi ve okurlara yol göstermeyi amaçlıyoruz.</p>
<h2>Neler Yayınlıyoruz?</h2>
<ul>
<li><strong>Kültür &amp; Sanat Haberleri:</strong> Arkeolojik kazılar, tarihi miras restorasyonları, müze ve galeri açılışları, edebiyat gündemi ve festival gelişmelerini doğrulanmış kaynaklarla aktarıyoruz.</li>
<li><strong>Köşe:</strong> Yazar kadromuzun kaleme aldığı özgün öyküleri, şiirleri, denemeleri, makaleleri, eleştirileri ve kişisel gezi yazılarını okurla buluşturuyoruz.</li>
<li><strong>Etkinlik Takvimi:</strong> Tiyatro oyunları, konserler, sergiler, söyleşiler, imza günleri ve festivaller için tarih, mekân ve resmi bilet/kaynak bilgisi içeren güncel bir ajanda sunuyoruz.</li>
<li><strong>Gezi &amp; Kültür Rehberleri ve 81 İl Ajandası:</strong> Antik kentlerden müze rotalarına uzanan derinlemesine gezi dosyaları ile her ilin öne çıkan kültür gündemini tek sayfada topluyoruz.</li>
</ul>
<h2>Yayın İlkelerimiz</h2>
<p>Seni de Bekleriz'de yanıltıcı başlıklar, manipülatif magazin içerikleri veya agresif reklam kirliliği yer almaz. Özgünlük, kaynak şeffaflığı ve okuma konforu her içeriğimizin temel ölçütüdür.</p>$$,
  updated_at = NOW()
WHERE slug = 'hakkimizda';

UPDATE public.pages
SET
  title = 'Kullanım Koşulları',
  meta_title = 'Kullanım Koşulları | Seni de Bekleriz',
  meta_description = 'Seni de Bekleriz web sitesi içerik kullanımı, telif hakları, etkinlik kaynak bağlantıları ve sorumluluk esasları.',
  content = $$<p><strong>Son Güncelleme:</strong> 14.12.2026</p>

<p><strong>Seni de Bekleriz</strong> ("Platform", "senidebekleriz.com") web sitesini ziyaret ederek veya içeriklere erişerek aşağıda yer alan Kullanım Koşullarını kabul etmiş sayılırsınız.</p>

<h2>1. Hizmetin Kapsamı ve Amacı</h2>
<p>Seni de Bekleriz; kültür-sanat haberleri, yazarların özgün köşe yazıları (öykü, şiir, deneme, eleştiri, makale, gezi yazısı), güncel etkinlik takvimi ve şehir/kültür rehberleri sunan bağımsız bir dijital yayın platformudur.</p>

<h2>2. Fikri Mülkiyet ve İçerik Kullanımı</h2>
<ul>
  <li>Platformda yayımlanan özgün köşe yazıları, derlemeler, tasarım ögeleri ve yazılım altyapısı Seni de Bekleriz'e ve ilgili yazarlara aittir; yürürlükteki telif hakları mevzuatı kapsamında korunmaktadır.</li>
  <li>Haber ve etkinlik içeriklerinde ilgili basın görselleri, açık lisanslı medya (Wikimedia Commons vb.) veya sanatçı/etkinlik kaynak görselleri editoryal bağlamda kullanılır.</li>
  <li>Kısa alıntılar yalnızca yazar adı, kaynak belirtilmesi ve ilgili sayfaya aktif bağlantı (link) verilmesi şartıyla yapılabilir; metinlerin tamamının izinsiz kopyalanması ve yeniden yayımlanması yasaktır.</li>
</ul>

<h2>3. Bilgi Doğruluğu ve Sorumluluk Sınırı</h2>
<p>Etkinlik takviminde yer alan tarih, saat, mekân, bilet ve ücretsiz katılım bilgileri resmi duyurular ile bilet/kültür kurumlarının paylaşımları esas alınarak hazırlanır. Programlarda oluşabilecek değişiklikler için katılım öncesinde ilgili kurum veya bilet sağlayıcısının resmi sayfasının kontrol edilmesi önerilir.</p>

<h2>4. Üçüncü Taraf Bağlantıları ve Reklamlar</h2>
<p>Haber, etkinlik ve yazar sayfalarından resmî bilet satış sitelerine, kültür kurumlarına, video platformlarına ve sosyal medya profillerine harici bağlantılar verilebilir. Harici sitelerin içerik ve gizlilik uygulamalarından platformumuz sorumlu değildir. Sitedeki reklam alanları yayıncı gelir modeli kapsamında Google AdSense aracılığıyla sunulabilir.</p>

<h2>5. Değişiklikler ve İletişim</h2>
<p>Seni de Bekleriz, işbu Kullanım Koşullarını güncelleme hakkını saklı tutar. Telif bildirimleri, düzeltme talepleri ve diğer hukuki bildirimler için <a href="mailto:iletisim@senidebekleriz.com">iletisim@senidebekleriz.com</a> adresinden bizimle iletişime geçebilirsiniz.</p>$$,
  updated_at = NOW()
WHERE slug = 'kullanim-kosullari';

UPDATE public.pages
SET
  title = 'Gizlilik Politikası',
  meta_title = 'Gizlilik Politikası ve Çerezler | Seni de Bekleriz',
  meta_description = 'Seni de Bekleriz gizlilik ilkeleri, çerez kullanımı, yerel tarayıcı tercihleri, Google AdSense ve KVKK bilgilendirme metni.',
  content = $$<p><strong>Son Güncelleme:</strong> 14.12.2026</p>

<p><strong>Seni de Bekleriz</strong> ("Platform", "senidebekleriz.com") olarak ziyaretçilerimizin gizliliğine ve kişisel verilerinin korunmasına önem veriyoruz. İşbu Gizlilik Politikası, 6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") ve güncel gizlilik standartları çerçevesinde sitemizde hangi verilerin hangi amaçlarla işlendiğini açıklar.</p>

<h2>1. Veri Sorumlusu</h2>
<p>KVKK uyarınca veri sorumlusu <strong>Seni de Bekleriz</strong> olup, teknik altyapı geliştirme iş ortağı <strong>Başka bi'Dünya</strong>'dır.</p>

<h2>2. İşlenen Veriler ve Tarayıcı Depolaması (LocalStorage)</h2>
<p>Platformumuz herkese açık bir okuma ve kültür ajandası sunar; okurlar için üyelik veya kayıt zorunluluğu bulunmaz. Ziyaretiniz sırasında aşağıdaki teknik ve tercih verileri işlenebilir:</p>
<ul>
  <li>Standart sunucu günlükleri ve trafik analizi (Google Analytics vb.) kapsamında anonimleştirilmiş ziyaret istatistikleri, tarayıcı/cihaz türü ve ziyaret edilen sayfalar,</li>
  <li>Kendi tercihinizle oluşturduğunuz <strong>Ajandam (Kaydedilenler)</strong> listesi ile <strong>tema (açık, sepya, koyu, yüksek kontrast), yazı boyutu, satır aralığı ve yazı tipi</strong> tercihleriniz (bu tercihler yalnızca kendi tarayıcınızın yerel depolama alanında / LocalStorage tutulur; kimlik verisi olarak sunucularımıza gönderilmez).</li>
</ul>

<h2>3. Çerezler, Google Analytics ve Google AdSense</h2>
<p>Platformumuzda ziyaretçi trafiğini anlamak ve yayıncı gelir modeli kapsamında reklam göstermek amacıyla çerezlerden yararlanılabilir.</p>
<ul>
  <li>Google dahil üçüncü taraf satıcılar, kullanıcıların sitemize veya diğer internet sitelerine yaptığı önceki ziyaretlere dayalı reklam sunmak için çerezler (<strong>DoubleClick DART</strong> vb.) kullanabilir.</li>
  <li>Kişiselleştirilmiş reklamcılık tercihlerinizi <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">Google Reklam Ayarları</a> sayfasından veya <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer">www.aboutads.info</a> üzerinden yönetebilir ya da devre dışı bırakabilirsiniz.</li>
  <li>Google'ın reklam ve analiz teknolojilerinde verileri nasıl işlediğine dair ayrıntılar için <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener noreferrer">Google Gizlilik ve Şartlar</a> sayfasını inceleyebilirsiniz.</li>
</ul>

<h2>4. Çerez Yönetimi</h2>
<p>Sitemizde ilk ziyaretinizde sunulan çerez bildiriminden onayınızı yönetebilir veya tarayıcı ayarlarınız üzerinden çerezleri dilediğiniz zaman silebilirsiniz.</p>

<h2>5. 6698 Sayılı KVKK Kapsamındaki Haklarınız</h2>
<p>KVKK'nın 11. maddesi uyarınca kişisel verilerinizin işlenip işlenmediğini öğrenme, işlenmişse bilgi talep etme, amacına uygun kullanılıp kullanılmadığını sorgulama ve eksik/yanlış işlenmiş verilerin düzeltilmesini isteme haklarına sahipsiniz.</p>

<h2>6. İletişim</h2>
<p>Gizlilik politikası ve veri talepleriniz için <a href="mailto:iletisim@senidebekleriz.com">iletisim@senidebekleriz.com</a> adresine yazabilirsiniz.</p>$$,
  updated_at = NOW()
WHERE slug = 'gizlilik-politikasi';

UPDATE public.pages
SET
  title = 'İletişim',
  meta_title = 'İletişim | Seni de Bekleriz',
  meta_description = 'Basın bültenleri, kültür-sanat duyuruları, yazar başvuruları ve düzeltme bildirimleri için Seni de Bekleriz iletişim kanalları.',
  content = $$<p>Kültür ve sanat haber bültenlerinizi, etkinlik duyurularınızı, köşe yazısı/yazarlık önerilerinizi ve sayfa düzeltme taleplerinizi Seni de Bekleriz yayın ekibine doğrudan iletebilirsiniz.</p>
<ul>
<li><strong>E-posta:</strong> <a href="mailto:iletisim@senidebekleriz.com">iletisim@senidebekleriz.com</a></li>
<li><strong>Konu Önerisi:</strong> [Basın Bülteni], [Etkinlik Duyurusu] veya [Düzeltme / Telif]</li>
</ul>
<p>İletilen tüm bültenler ve düzeltme bildirimleri yayın ekibimiz tarafından incelendikten sonra ilgili kategoride değerlendirilir.</p>$$,
  updated_at = NOW()
WHERE slug = 'iletisim';

UPDATE public.pages
SET
  title = 'Misyonumuz',
  meta_title = 'Misyonumuz | Seni de Bekleriz',
  meta_description = 'Seni de Bekleriz olarak misyonumuz; nitelikli kültür-sanat haberciliği, özgün edebiyat/düşünce yazıları ve güvenilir şehir ajandasıyla okurlara yol göstermektir.',
  content = $$<p>Misyonumuz; kültür, sanat ve edebiyat alanında gürültüden uzak, okuma zevkine önem veren ve okurlarına gerçek anlamda yol gösteren bağımsız bir dijital yayın sunmaktır.</p>
<h2>Temel İlkelerimiz</h2>
<ul>
<li><strong>Nitelikli Kültür Haberciliği:</strong> Arkeoloji, tarihi miras restorasyonları, müze sergileri, edebiyat ve sahne sanatları alanındaki gelişmeleri doğrulanmış ve özgün bir dille aktarmak.</li>
<li><strong>Özgün Kalemlere Alan Açmak:</strong> Köşe bölümümüzde yazarların öykülerini, şiirlerini, denemelerini, eleştirilerini ve gezi notlarını okurla sade ve erişilebilir bir okuma deneyimiyle buluşturmak.</li>
<li><strong>Yaşayan Kültür Rehberliği:</strong> Türkiye'nin dört bir yanındaki sergileri, tiyatroları, konserleri ve köklü tarih rotalarını düzenli bir takvim ve şehir rehberleriyle takip edilebilir kılmak.</li>
</ul>$$,
  updated_at = NOW()
WHERE slug = 'misyon';

UPDATE public.pages
SET
  title = 'Vizyonumuz',
  meta_title = 'Vizyonumuz | Seni de Bekleriz',
  meta_description = 'Vizyonumuz; kültür, sanat ve edebiyat alanında niş, güvenilir ve kalıcı bir dijital yayın kimliği inşa etmektir.',
  content = $$<p>Vizyonumuz; kültür, sanat ve edebiyat alanında aceleci gündemin peşinden koşmayan, niş, güvenilir ve okurun dönüp tekrar baktığı kalıcı bir dijital yayın olmaktır.</p>
<h2>Hedeflerimiz</h2>
<ul>
<li>Büyük şehirlerden Anadolu'nun yerel kültür duraklarına kadar sanat üretimini ve kültürel mirası özenle görünür kılmak.</li>
<li>Edebiyat, sinema, tarih ve gezi yazılarının hak ettiği sakin, dikkat dağıtmayan okuma ortamını sürekli geliştirmek.</li>
<li>Okurlarla yazarlar, kültür kurumları ve bağımsız sanat üreticileri arasında güvene dayalı bir buluşma zemini oluşturmak.</li>
</ul>$$,
  updated_at = NOW()
WHERE slug = 'vizyon';

COMMIT;
