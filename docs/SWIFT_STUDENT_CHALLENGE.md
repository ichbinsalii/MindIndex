# Swift Student Challenge 2027 — 10 haftalık plan

Hazırlanma: 2026-12-18. Kurallar aynı gün Apple'ın resmi sayfalarından okundu
(developer.apple.com/swift-student-challenge, /policy, /eligibility). Göndermeden önce
kuralları bir kez daha oku: Apple değiştirebilir.

## Hedef

**28 Şubat 2027, 23:59 PST'den (Türkiye saatiyle 1 Mart 10:59) önce, kendi yazdığın küçük bir
SwiftUI uygulamasını göndermek.** Hedef gönderim tarihi **20 Şubat**. Son hafta yalnızca yedek.

## Kurallar (özet)

| Kural | Bizim için anlamı |
|---|---|
| Başvuru 8–28 Şubat 2027 | Portal 8 Şubat'ta açılır. Kişi başı **tek** başvuru. |
| Xcode uygulaması ya da Swift Playground uygulaması, ZIP, en fazla 500 MB | Bir **App Playground** (`.swiftpm`) öneriyorum: küçük, Mac ve iPad'de açılır. |
| Xcode 27 veya Swift Playground 4.7 ya da sonrası | Mac'te Xcode 27.2 var. ✅ |
| 3 dakikada deneyimlenebilmeli | Akışı saatle ölç. Jüri 3 dakikadan fazlasını görmeyebilir. |
| İnternet olmadan çalışmalı, her şey ZIP'in içinde | Örnek veriler uygulamaya gömülü. Ağ çağrısı yok. |
| Tüm içerik İngilizce | Uygulama ve kompozisyonlar İngilizce. |
| Giriş ekranı yok, jüriyi izleyen analiz kodu yok | Hesap, giriş, takip yok. |
| **Tamamen senin tarafından, bireysel olarak yapılmış olmalı** | Kodu sen yazarsın. Mevcut React Native uygulamasından kod kopyalanmaz. |
| Yapay zekâ yalnızca belirli işlerde yardım için, **tamamı beyan edilerek** | Her yardımı `AI_LOG.md` dosyasına not ederiz. |
| Kompozisyon cevaplarını sen yazmalısın | Ben fikir verebilirim; cümleleri sen kurarsın. |
| Üçüncü taraf açık kaynak kod veya görsel: kaynak ve neden kullanıldığı belirtilmeli | Mümkünse hiç kullanma; yalnızca Apple çerçeveleri (SwiftUI, Swift Charts). |
| Uygunluk: kayıtlı öğrenci, tam zamanlı geliştirici olarak çalışmıyor | Ders programı ya da öğrenci belgesi (PDF/PNG/JPEG) ve dekanlığın iletişim bilgisi. |
| Ücretsiz Apple geliştirici hesabı yeterli | Ücretli üyelik **gerekmiyor**. Kazananlara bir yıllık üyelik veriliyor. |

## Uygulama fikri: "Baseline" (çalışma adı)

MINDINDEX'in özü üç dakikada: **kendini başkalarıyla değil, kendinle kıyasla.**

| Süre | Ekran | Ne olur |
|---|---|---|
| ~20 sn | Giriş | Çoğu "beyin" uygulaması seni başkalarıyla kıyaslıyor. Bu uygulama seni dünkü halinle kıyaslıyor. Teşhis yok. |
| ~75 sn | Görev | Basit tepki süresi: daire belirince dokun. 12–15 deneme, rastgele bekleme süresi. Erken dokunma ayrıca sayılır. |
| ~45 sn | Sonuç | Bugünkü ortanca tepki süren, gömülü 14 günlük örnek verinin üstünde (Swift Charts). "Olağan aralığın" bandı (ortanca ± ölçek). Eksik günler boşluk olarak görünür, doldurulmaz. Dil: "olağan aralığında / üstünde / altında". "İyi" ya da "kötü" yok. |
| ~30 sn | Neden böyle? | Veriler cihazda kalır. Bu bir teşhis değil. Tek bir gün bir şey söylemez. |

**Teknik değer (jürinin "technical accomplishment" kriteri):**
- Zamanlama: `ContinuousClock` ile ölçüm, rastgele bekleme, erken basışı yakalama.
- Kendi yazdığın istatistik: ortanca, MAD (ortanca mutlak sapma), göreli puan.
- Swift Charts ile bant ve boşluk gösteren grafik.
- Erişilebilirlik: VoiceOver etiketleri, Dynamic Type, Reduce Motion, dokunsal geri bildirim.

**Zaman kalırsa:** ikinci görev (go/no-go), açık ve koyu tema, sonucun sesli okunması.
**Kapsam dışı:** veritabanı, hesap, bildirim, ağ, birden fazla dil.

## Haftalık plan

Hafta içi günde yaklaşık 1–1,5 saat, hafta sonu 3–4 saat. **Ocak'taki final haftalarını
takvime göre kaydır.** Sınav haftasında plan yarıya iner; 26 Ocak–7 Şubat arası tampon görevi
görür.

| Hafta | Tarih | Odak | Hafta sonunda elinde olan |
|---|---|---|---|
| 1 | 18–27 Ara | Swift temelleri: değişken, tip, fonksiyon, dizi, struct, optional | Playground'da ortanca ve ortalama hesaplayan kendi fonksiyonların |
| 2 | 28 Ara–3 Oca | SwiftUI temelleri: View, `@State`, butonlar, listeler, gezinme | Üç ekran arasında geçen boş bir uygulama |
| 3 | 4–10 Oca | Tasarım (kâğıtta) ve proje iskeleti: App Playground oluşturma, ekran akışı | Giriş, Görev, Sonuç, Neden ekranlarının taslak hali |
| 4 | 11–17 Oca | Tepki süresi görevi: zamanlayıcı, rastgele bekleme, erken basış. **14 Ocak: Apple hazırlık oturumu** | Çalışan, 12 denemelik görev |
| 5 | 18–24 Oca | İstatistik (ortanca, MAD, göreli puan) ve gömülü örnek veri. Swift Charts | Bugünün sonucunu örnek haftayla gösteren grafik |
| 6 | 25–31 Oca | Metinler (İngilizce, sakin, teşhissiz), Neden ekranı. İlk tam 3 dakikalık akış | Baştan sona çalışan ilk sürüm |
| 7 | 1–7 Şub | Erişilebilirlik ve cilalama. 2–3 arkadaşa saatle denet. **4 Şubat: ikinci hazırlık oturumu** | 3 dakikanın altında, internetsiz çalışan sürüm |
| 8 | 8–14 Şub | **Özellik dondurma.** Yalnızca hata düzeltme. Kompozisyon taslakları (portal açıldı) | Kompozisyonların ilk hali |
| 9 | 15–21 Şub | Kompozisyonların son hali, `AI_LOG.md`'den beyan metni, ZIP'i temiz bir Mac hesabında açıp deneme. **Hedef: 20 Şubat'ta gönder** | Gönderilmiş başvuru |
| 10 | 22–28 Şub | Yedek hafta. Yalnızca bir şey ters giderse kullanılır | — |

## Öğrenme kaynakları (ücretsiz)

Önce Apple'ınkiler; adları ya da adresleri değişmiş olabilir:
- **Swift Playgrounds** uygulamasındaki "Get Started with Code" ve "Keep Going with Apps".
- Apple **Develop in Swift Tutorials**: developer.apple.com/tutorials
- Apple **SwiftUI Tutorials**: developer.apple.com/tutorials/swiftui
- **Swift Charts** belgeleri: developer.apple.com/documentation/charts
- Apple dışı ve isteğe bağlı: Paul Hudson'ın "100 Days of SwiftUI" (hackingwithswift.com).

## Nasıl çalışacağız

- **Kodu sen yazarsın.** Ben kavramı anlatırım, küçük alıştırmalar veririm, yazdığın kodu
  incelerim ve takıldığında soru sorarak yol gösteririm. Uygulama kodunu senin yerine yazmam.
- Açıklama için küçük bir örnek kod gösterirsem, onu kopyalamak yerine anlayıp kendin yazarsın.
  Yine de `AI_LOG.md`'ye not edilir.
- **`AI_LOG.md`**: tarih, hangi konuda yardım alındığı, ne öğrenildiği. Başvurudaki beyanın
  kaynağı bu dosya olacak.
- Proje MINDEX deposundan **ayrı** bir klasörde durur (örneğin `~/Developer/Baseline`) ve
  kendi git geçmişi olur. O geçmiş, işi senin yaptığının da kanıtı.
- Kompozisyon cevaplarını sen yazarsın. Ben yalnızca yapı ve netlik konusunda geri bildirim veririm.

## Gönderim kontrol listesi

- [ ] Ücretsiz Apple geliştirici hesabı (developer.apple.com, kendi Apple hesabınla)
- [ ] Güncel ders programı veya öğrenci belgesi: adın, okulun adı ve geçerlilik tarihleri görünür
- [ ] Dekanlığın veya bölüm başkanlığının iletişim bilgisi
- [ ] Uygulama: İngilizce, internetsiz, girişsiz, 3 dakikanın altında, Xcode 27 ile derleniyor
- [ ] ZIP en fazla 500 MB; başka bir Mac hesabında açılıp çalıştığı denendi
- [ ] Yapay zekâ kullanımı beyanı (`AI_LOG.md`'den)
- [ ] Üçüncü taraf içerik varsa kaynağı ve nedeni yazıldı
- [ ] Kompozisyon cevapları senin tarafından, İngilizce yazıldı
- [ ] 20 Şubat'ta gönderildi; onay e-postası saklandı
