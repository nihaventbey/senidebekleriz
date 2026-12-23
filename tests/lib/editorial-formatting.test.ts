import { describe, expect, it } from "vitest";
import { assessNewsDraft, polishMarkdown } from "@/lib/ai/editorial";

describe("editorial formatting preservation & quality checks", () => {
  it("preserves semantic HTML strong, em, and blockquote as Markdown while converting quotes", () => {
    const raw =
      `<p>Sergide <strong>1.200 yıllık</strong> <em>Anadolu Mozaiği</em> tanıtıldı.</p>` +
      `<blockquote><p>"Bu çalışma mirasın korunması açısından kritik bir eşiktir."</p></blockquote>` +
      `<p>Detaylı bilgi: [Müze](https://example.com/a"b) ve \`const x = "y"\`.</p>`;

    const polished = polishMarkdown(raw, "Yeni Mozaik Sergisi");
    expect(polished).toContain("**1.200 yıllık**");
    expect(polished).toContain("*Anadolu Mozaiği*");
    expect(polished).toContain("> “Bu çalışma mirasın korunması açısından kritik bir eşiktir.”");
    expect(polished).toContain("`const x = \"y\"`");
    expect(polished).toContain('[Müze](https://example.com/a"b)');
  });

  it("flags flat_typography and wall_of_text on long unformatted news drafts", () => {
    const sentence =
      "İstanbul'da düzenlenen kültür ve sanat programında yeni sergiler, paneller ve belgesel gösterimleri ziyaretçilerle buluştu. ";
    const wall = sentence.repeat(7).trim(); // > 800 chars single paragraph
    const filler = sentence.repeat(5).trim();
    const content = [
      filler,
      "## Programın Yeni Dönem Kapsamı",
      wall,
      "## Ziyaret Takvimi ve Salon Bilgileri",
      filler,
    ].join("\n\n");

    const report = assessNewsDraft(
      {
        title: "İstanbul Kültür Programında Yeni Sergi ve Paneller Başladı",
        summary:
          "İstanbul'da düzenlenen kültür ve sanat programı kapsamında yeni sergiler, paneller ve belgesel gösterimleri ziyaretçilere açıldı.",
        content,
      },
      { minWords: 150 }
    );

    const codes = report.issues.map((i) => i.code);
    expect(codes).toContain("flat_typography");
    expect(codes).toContain("wall_of_text");
  });

  it("does not flag flat_typography when bold/italic/blockquote are present in airy paragraphs", () => {
    const p1 =
      "İstanbul'da düzenlenen **2026 Kültür Programı** kapsamında yeni sergiler ve paneller sanatseverlerle buluştu. Program özellikle genç araştırmacıların çalışmalarını görünür kılmayı hedefliyor.";
    const p2 =
      "Küratör ekibi seçkide *Anadolu'da Bellek* ve *Taşın Sessizliği* başlıklı iki ana bölüme yer verdi. Her iki bölüm de arşiv belgeleri ile çağdaş yerleştirmeleri bir araya getiriyor.";
    const p3 =
      "Toplam **42 sanatçı** tarafından hazırlanan yapıtlar üç farklı salonda sergileniyor. Açılış gününde düzenlenen söyleşide küratörler sergileme yöntemini ve mekân seçimini aktardı.";
    const p4 =
      "> “Bu seçki yalnızca geçmişi hatırlatmakla kalmıyor, bugünün görsel diline yeni bir soru yöneltiyor.”";
    const p5 =
      "Kapsamlı arşiv bölümünde **1960–1990 dönemi** afişleri, katalogları ve fotoğraf serileri de kronolojik bir sırayla incelenebiliyor. Ziyaretçiler rehberli turlara hafta sonları katılabiliyor.";
    const p6 =
      "Kültür ve Turizm Bakanlığı desteğiyle hazırlanan program boyunca **12 belgesel gösterimi** ve altı açık oturum gerçekleştirilecek. Etkinlik takvimi her ayın ilk haftasında güncellenerek duyuruluyor.";
    const p7 =
      "Mekânın ana galerisinde yer alan *Işık ve Gölge* yerleştirmesi ise özellikle mimarlık öğrencilerinin ilgisini çekiyor. Çalışma boyunca ses tasarımı ve doğal ışık birlikte kurgulanarak sergi deneyimi derinleştiriliyor.";
    const p8 =
      "Sergi **15 Ocak 2027** tarihine kadar pazartesi günleri hariç her gün ziyaret edilebilecek. Kayıt gerektiren atölye ve panel oturumları için kontenjan bilgileri kurum tarafından önceden paylaşılıyor.";

    const content = [
      p1,
      "## Seçkinin İki Ana Bölümü",
      p2,
      p3,
      p4,
      "## Arşiv Belgeleri ve Belgesel Gösterimleri",
      p5,
      p6,
      p7,
      p8,
    ].join("\n\n");

    const report = assessNewsDraft(
      {
        title: "İstanbul Kültür Programında Yeni Sergi ve Paneller Başladı",
        summary:
          "İstanbul'da 42 sanatçının katılımıyla hazırlanan 2026 Kültür Programı, arşiv sergileri ve belgesel gösterimleriyle kapılarını açtı.",
        content,
      },
      { minWords: 150 }
    );

    const codes = report.issues.map((i) => i.code);
    expect(codes).not.toContain("flat_typography");
    expect(codes).not.toContain("wall_of_text");
    expect(report.passed).toBe(true);
  });
});
