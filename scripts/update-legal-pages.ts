/**
 * Idempotent update of the 4 live static legal & transparency pages in `public.pages`:
 *   - kullanim-kosullari (adds AI Editorial Transparency & Uyar-Kaldır section)
 *   - gizlilik-politikasi (adds KVKK m.11/m.13 news/data removal & form privacy section)
 *   - hakkimizda (adds Editorial Production Process & Transparency paragraph)
 *   - iletisim (points visitors directly to the online takedown/KVKK/contact form)
 *
 * Usage:
 *   npx tsx --env-file=.env.local scripts/update-legal-pages.ts
 */

import { supabaseAdmin } from "@/lib/supabase/admin";

const KULLANIM_KOSULLARI_HTML = `<p><strong>Son Güncelleme:</strong> 25.12.2026</p>

<p><strong>Seni de Bekleriz</strong> ("Platform", "senidebekleriz.com") web sitesini ziyaret ederek veya içeriklere erişerek aşağıda yer alan Kullanım Koşullarını kabul etmiş sayılırsınız.</p>

<h2>1. Hizmetin Kapsamı ve Amacı</h2>
<p>Seni de Bekleriz; kültür-sanat haberleri, yazarların özgün köşe yazıları (öykü, şiir, deneme, eleştiri, makale, gezi yazısı), güncel etkinlik takvimi ve şehir/kültür rehberleri sunan bağımsız bir dijital yayın platformudur.</p>

<h2>2. Fikri Mülkiyet ve İçerik Kullanımı</h2>
<ul>
  <li>Platformda yayımlanan özgün köşe yazıları, derlemeler, tasarım ögeleri ve yazılım altyapısı Seni de Bekleriz'e ve ilgili yazarlara aittir; yürürlükteki telif hakları mevzuatı kapsamında korunmaktadır.</li>
  <li>Haber ve etkinlik içeriklerinde ilgili basın görselleri, açık lisanslı medya (Wikimedia Commons vb.) veya sanatçı/etkinlik kaynak görselleri editoryal bağlamda kullanılır.</li>
  <li>Kısa alıntılar yalnızca yazar adı, kaynak belirtilmesi ve ilgili sayfaya aktif bağlantı (link) verilmesi şartıyla yapılabilir; metinlerin tamamının izinsiz kopyalanması ve yeniden yayımlanması yasaktır.</li>
</ul>

<h2>3. Yapay Zeka Destekli Editoryal Derleme, Kaynak Şeffaflığı ve Uyar-Kaldır</h2>
<p>Platformumuzda yer alan güncel kültür ve sanat haberleri ile etkinlik duyuruları; kamuya açık resmî basın bültenleri, kültür kurumlarının duyuruları ve güvenilir basın kaynaklarındaki temel bilgiler esas alınarak <strong>yapay zeka destekli yeniden yapılandırma ve insan editör denetimi</strong> süreçleriyle özgün Türkçe metinler halinde hazırlanmaktadır. Kaynak sitelerdeki özgün metinler veya ajans haberleri kelimesi kelimesine kopyalanmaz.</p>
<p>5846 sayılı Fikir ve Sanat Eserleri Kanunu (FSEK) ve 5651 sayılı Kanun kapsamındaki <strong>telif hakkı, kaynak atfı, düzeltme veya içerik kaldırma (uyar-kaldır)</strong> bildirimlerinizi ilgili sayfa bağlantısıyla birlikte doğrudan <a href="/sayfa/iletisim?konu=icerik-kaldirma#basvuru-formu">İçerik Kaldırma &amp; Telif Başvuru Formu</a> üzerinden iletebilirsiniz. İletilen talepler takip kodu ile kayıt altına alınır ve öncelikli olarak (hedef 24–72 saat içinde) incelenerek düzeltilir veya yayından kaldırılır.</p>

<h2>4. Bilgi Doğruluğu ve Sorumluluk Sınırı</h2>
<p>Etkinlik takviminde yer alan tarih, saat, mekân, bilet ve ücretsiz katılım bilgileri resmi duyurular ile bilet/kültür kurumlarının paylaşımları esas alınarak hazırlanır. Programlarda oluşabilecek değişiklikler için katılım öncesinde ilgili kurum veya bilet sağlayıcısının resmi sayfasının kontrol edilmesi önerilir.</p>

<h2>5. Üçüncü Taraf Bağlantıları ve Reklamlar</h2>
<p>Haber, etkinlik ve yazar sayfalarından resmî bilet satış sitelerine, kültür kurumlarına, video platformlarına ve sosyal medya profillerine harici bağlantılar verilebilir. Harici sitelerin içerik ve gizlilik uygulamalarından platformumuz sorumlu değildir. Sitedeki reklam alanları yayıncı gelir modeli kapsamında Google AdSense aracılığıyla sunulabilir.</p>

<h2>6. Değişiklikler ve İletişim</h2>
<p>Seni de Bekleriz, işbu Kullanım Koşullarını güncelleme hakkını saklı tutar. Telif bildirimleri, düzeltme talepleri, KVKK başvuruları ve diğer hukuki bildirimler için <a href="/sayfa/iletisim#basvuru-formu">çevrimiçi başvuru formunu</a> veya <a href="mailto:iletisim@senidebekleriz.com">iletisim@senidebekleriz.com</a> adresini kullanabilirsiniz.</p>`;

const GIZLILIK_POLITIKASI_HTML = `<p><strong>Son Güncelleme:</strong> 25.12.2026</p>

<p><strong>Seni de Bekleriz</strong> ("Platform", "senidebekleriz.com") olarak ziyaretçilerimizin gizliliğine ve kişisel verilerinin korunmasına önem veriyoruz. İşbu Gizlilik Politikası, 6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") ve güncel gizlilik standartları çerçevesinde sitemizde hangi verilerin hangi amaçlarla işlendiğini açıklar.</p>

<h2>1. Veri Sorumlusu</h2>
<p>KVKK uyarınca veri sorumlusu <strong>Seni de Bekleriz</strong> olup, teknik altyapı geliştirme iş ortağı <strong>Başka bi'Dünya</strong>'dır.</p>

<h2>2. İşlenen Veriler ve Tarayıcı Depolaması (LocalStorage)</h2>
<p>Platformumuz herkese açık bir okuma ve kültür ajandası sunar; okurlar için üyelik veya kayıt zorunluluğu bulunmaz. Ziyaretiniz sırasında aşağıdaki teknik ve tercih verileri işlenebilir:</p>
<ul>
  <li>Standart sunucu günlükleri ve trafik analizi (Google Analytics vb.) kapsamında anonimleştirilmiş ziyaret istatistikleri, tarayıcı/cihaz türü ve ziyaret edilen sayfalar,</li>
  <li>Kendi tercihinizle oluşturduğunuz <strong>Ajandam / Okuma Listem</strong> kayıtları, okuma geçmişi ile <strong>tema (açık, sepya, koyu, yüksek kontrast), yazı boyutu, satır aralığı ve yazı tipi</strong> tercihleriniz (bu tercihler yalnızca kendi tarayıcınızın yerel depolama alanında / LocalStorage tutulur; kimlik verisi olarak sunucularımıza gönderilmez),</li>
  <li><a href="/sayfa/iletisim#basvuru-formu">İletişim, İçerik Kaldırma ve KVKK Başvuru Formu</a> aracılığıyla kendi rızanızla paylaştığınız ad-soyad, e-posta, isteğe bağlı telefon/kurum bilgisi, ilgili sayfa bağlantısı ve talep metni. Bu veriler yalnızca başvurunuzun değerlendirilmesi, gerekli editoryal/hukuki işlemin yapılması ve size yanıt verilmesi amacıyla işlenir; üçüncü kişilerle ticari amaçla paylaşılmaz ve kamuya açık hiçbir arayüzde gösterilmez.</li>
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

<h2>5. 6698 Sayılı KVKK Kapsamındaki Haklarınız ve İçerik / Veri Kaldırma Başvurusu</h2>
<p>KVKK'nın 11. maddesi uyarınca kişisel verilerinizin işlenip işlenmediğini öğrenme, işlenmişse bilgi talep etme, amacına uygun kullanılıp kullanılmadığını sorgulama, eksik/yanlış işlenmiş verilerin düzeltilmesini ve şartları oluştuğunda kişisel verilerinizin silinmesini, yok edilmesini veya anonimleştirilmesini isteme haklarına sahipsiniz.</p>
<p>Platformumuzda yayımlanan bir haber, etkinlik veya yazıda adınız ya da kişisel verileriniz yer alıyorsa ve bu verilerin <strong>düzeltilmesini, anonimleştirilmesini veya ilgili içeriğin yayından kaldırılmasını</strong> talep etmek istiyorsanız doğrudan <a href="/sayfa/iletisim?konu=kvkk#basvuru-formu">KVKK Başvuru Formu</a> üzerinden bize ulaşabilirsiniz. Başvurunuz benzersiz bir takip kodu ile kayıt altına alınır; öncelikli olarak (hedef 24–72 saat; KVKK m.13 uyarınca yasal olarak en geç <strong>30 gün</strong> içinde) sonuçlandırılarak tarafınıza e-posta ile bilgi verilir.</p>

<h2>6. İletişim</h2>
<p>Gizlilik politikası, içerik kaldırma ve kişisel veri talepleriniz için <a href="/sayfa/iletisim?konu=kvkk#basvuru-formu">çevrimiçi KVKK başvuru formunu</a> veya <a href="mailto:iletisim@senidebekleriz.com">iletisim@senidebekleriz.com</a> adresini kullanabilirsiniz.</p>`;

const HAKKIMIZDA_HTML = `<p><strong>Seni de Bekleriz</strong>; kültür ve sanat haberlerini, yazarların kaleminden özgün köşe yazılarını, güncel etkinlik takvimini ve Türkiye'nin dört bir yanından kültür-gezi rehberlerini bir araya getiren bağımsız bir dijital kültür medyasıdır.</p>
<p>Gündelik magazin gürültüsünün ve tıklama odaklı haberciliğin uzağında; arkeolojiye, edebiyata, sinemaya, tiyatroya, müzelere ve şehir hafızasına odaklanan nitelikli içerikler üretmeyi ve okurlara yol göstermeyi amaçlıyoruz.</p>
<h2>Neler Yayınlıyoruz?</h2>
<ul>
<li><strong>Kültür &amp; Sanat Haberleri:</strong> Arkeolojik kazılar, tarihi miras restorasyonları, müze ve galeri açılışları, edebiyat gündemi ve festival gelişmelerini doğrulanmış kaynaklarla aktarıyoruz.</li>
<li><strong>Köşe:</strong> Yazar kadromuzun kaleme aldığı özgün öyküleri, şiirleri, denemeleri, makaleleri, eleştirileri ve kişisel gezi yazılarını okurla buluşturuyoruz.</li>
<li><strong>Etkinlik Takvimi:</strong> Tiyatro oyunları, konserler, sergiler, söyleşiler, imza günleri ve festivaller için tarih, mekân ve resmi bilet/kaynak bilgisi içeren güncel bir ajanda sunuyoruz.</li>
<li><strong>Gezi &amp; Kültür Rehberleri ve 81 İl Ajandası:</strong> Antik kentlerden müze rotalarına uzanan derinlemesine gezi dosyaları ile her ilin öne çıkan kültür gündemini tek sayfada topluyoruz.</li>
</ul>
<h2>Editoryal Üretim Sürecimiz ve Şeffaflık</h2>
<p>Güncel kültür ve sanat haberleri ile etkinlik duyuruları hazırlanırken; kamuya açık resmî basın bültenleri ve güvenilir basın kaynaklarındaki temel olgular <strong>yapay zeka destekli editoryal derleme ve insan editör denetimi</strong> süreçleriyle özgünleştirilerek yayımlanır. Köşe yazıları ise tamamen ilgili yazarların kendi kaleminden çıkar.</p>
<h2>Yayın İlkelerimiz</h2>
<p>Seni de Bekleriz'de yanıltıcı başlıklar, manipülatif magazin içerikleri veya agresif reklam kirliliği yer almaz. Özgünlük, kaynak şeffaflığı ve okuma konforu her içeriğimizin temel ölçütüdür. Bir içerikle ilgili düzeltme, telif/uyar-kaldır veya 6698 sayılı KVKK kapsamındaki taleplerinizi <a href="/sayfa/iletisim#basvuru-formu">çevrimiçi başvuru formumuzdan</a> bize kolayca iletebilirsiniz.</p>`;

const ILETISIM_HTML = `<p>Kültür ve sanat haber bültenlerinizi, etkinlik duyurularınızı, köşe yazısı/yazarlık önerilerinizi, <strong>düzeltme veya içerik kaldırma (uyar-kaldır)</strong> bildirimlerinizi ve <strong>6698 sayılı KVKK</strong> kapsamındaki kişisel veri taleplerinizi aşağıdaki çevrimiçi başvuru formu üzerinden doğrudan yayın ekibimize iletebilirsiniz.</p>
<ul>
<li><strong>E-posta:</strong> <a href="mailto:iletisim@senidebekleriz.com">iletisim@senidebekleriz.com</a></li>
<li><strong>Öncelikli Talepler:</strong> İçerik kaldırma (telif / uyar-kaldır) ve KVKK başvuruları takip kodu ile öncelikli olarak incelenir.</li>
</ul>
<p>Form üzerinden gönderilen her başvuru size özel bir <strong>takip kodu (SDB-...)</strong> ile kayıt altına alınır ve doğrudan yayın yönetim panelimize düşer.</p>`;

async function main() {
  const updates = [
    { slug: "kullanim-kosullari", content: KULLANIM_KOSULLARI_HTML },
    { slug: "gizlilik-politikasi", content: GIZLILIK_POLITIKASI_HTML },
    { slug: "hakkimizda", content: HAKKIMIZDA_HTML },
    { slug: "iletisim", content: ILETISIM_HTML },
  ];

  const nowIso = new Date().toISOString();

  for (const item of updates) {
    const { data, error } = await supabaseAdmin
      .from("pages")
      .update({
        content: item.content,
        updated_at: nowIso,
      })
      .eq("slug", item.slug)
      .select("slug, title, updated_at")
      .single();

    if (error || !data) {
      throw new Error(`Failed updating ${item.slug}: ${error?.message || "not found"}`);
    }

    console.log(`Updated: ${data.slug} (${data.title}) — ${item.content.length} chars`);
  }
}

main().catch((err) => {
  console.error("update-legal-pages failed:", err);
  process.exit(1);
});
