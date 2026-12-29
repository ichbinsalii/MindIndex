<!-- TASLAK. Hukuki inceleme yapılmadı (KVKK / GDPR). Yayımlamadan önce bir avukata okutun.
     [köşeli parantez] içindeki alanları doldurun. Metin, sürüm 0.1.0'ın kodda doğrulanan
     davranışını anlatır; uygulama değiştikçe güncellenmelidir. -->

# MINDINDEX Gizlilik Politikası

Yürürlük tarihi: [GG.AA.YYYY] · Sürüm: 0.1.0

MINDINDEX, kısa bilişsel görevlerdeki performansını **kendi referans düzeyine göre** takip etmeni
sağlayan bir uygulamadır. Tıbbi bir cihaz değildir; teşhis koymaz, IQ veya beyin sağlığı ölçmez.

## Kısaca

- Hesap yok. Uygulama sunucumuza ya da başka bir yere **hiçbir veri göndermez**.
- Verilerin yalnızca senin cihazında, şifreli bir veritabanında durur.
- Reklam, izleme, analitik ya da üçüncü taraf SDK'sı yoktur. Verilerin satılmaz, paylaşılmaz.
- Verilerini istediğin zaman dışa aktarabilir ya da tamamen silebilirsin. Bunlar ücretsizdir.

## Cihazında saklanan veriler

| Veri | Örnek | Neden |
|---|---|---|
| Görev yanıtları | Her denemedeki uyaran, yanıt, tepki süresi, doğru/yanlış | Puanı ve ölçüm kalitesini hesaplamak |
| Oturum bilgisi | Tarih ve saat, görev sürümü, kesintiler, zamanlama kalitesi | Trendler ve "bu ölçüm güvenilir mi" kontrolü |
| Cihaz bilgisi | Platform, işletim sistemi sürümü, cihaz modeli, rastgele kurulum kimliği | Cihaz değişince ölçümlerin kaymasını fark etmek |
| Test öncesi kontrol | Odak ve ortam (isteğe bağlı) | Sonucun yanında bağlam notu göstermek |
| Günlük kayıtlar | Uyku, stres, ekran ve video süresi vb. (isteğe bağlı, kendi beyanın) | Kendi verindeki keşifsel ilişkileri göstermek |
| Değişiklik işaretleri ve tercihler | İşaretlediğin alışkanlıklar ve günleri (eski sürümlerin planları dâhil), dil, tema, hatırlatıcı saati | Uygulamanın çalışması |

Bu veriler SQLCipher ile şifrelenmiş bir veritabanında tutulur. Anahtar cihazda üretilir ve iOS
Anahtar Zinciri / Android Keystore'da saklanır. Şifreleme; kilidi açık, ele geçirilmiş veya
rootlanmış bir cihaza karşı koruma sağlamaz.

**Toplamadıklarımız:** ad, e-posta, telefon, konum, kişiler, reklam kimliği, mikrofon, kamera,
başka uygulamaların içeriği.

## Bildirimler

Günlük hatırlatıcıyı açarsan, bildirim **cihazında yerel olarak** planlanır. Bunun için bir sunucu
kullanılmaz. Hatırlatıcıyı Profil'den ya da sistem ayarlarından kapatabilirsin.

## Dışa aktarma ve silme

- **Dışa aktarma:** Profil → "Verilerimi dışa aktar", tüm verilerini bir JSON dosyası olarak
  oluşturur ve paylaşım ekranını açar. Dosyanın nereye gideceğini sen seçersin. Dosya şifrelenmemiştir.
- **Silme:** Profil → "Bu cihazdaki tüm verileri sil" oturumlarını, kayıtlarını, işaretlerini,
  profilini, onay kayıtlarını ve tercihlerini uygulamadan siler. Uygulama, çalışmaya devam
  edebilmek için boş ve şifreli veritabanını ve onu koruyan cihaz anahtarını tutar;
  anahtar silinmez. Bu, uygulamadaki kayıtların silinmesidir; her kopyanın geri dönüşsüz yok edildiğinin
  garantisi değildir. Dışa aktardığın dosyalar ve cihaz yedekleri (iCloud / Google) bundan
  etkilenmez; silinen kayıtların şifreli izlerinin veritabanı dosyasında kalıp kalmadığı ölçülmedi.
- Uygulamayı kaldırmak, veritabanı dahil uygulamanın dosyalarını cihazından siler. Dışa aktarılan
  dosyaları ve cihaz yedeklerini silmez; iOS'ta anahtar Anahtar Zinciri'nde kalabilir, orada
  hiçbir şeyi açmaz.
- Verilerinin sunucuda bir kopyasını tutmuyoruz; bu yüzden bizim tarafımızda onları geri
  getirebilecek bir şey yok.
- Cihaz yedeklerine (iCloud / Google) dahil olup olmadığı işletim sistemi ayarlarına bağlıdır.

## Örnek veriler

"Örnek verileri göster" seçeneği etiketli, uydurma bir veri seti yükler. Bu veriler senin
verilerinle karışmaz ve dışa aktarmaya dahil edilmez.

## Çocuklar

MINDINDEX [16] yaşın altındaki kişilere yönelik değildir.

## Hakların

Verilerin yalnızca cihazında bulunduğu için erişim, düzeltme, taşıma ve silme haklarını doğrudan
uygulama içinden kullanabilirsin. Sorular için: [iletişim e-postası].

## Değişiklikler

Hesap, bulut senkronizasyonu, analitik veya hata raporlama gibi bir özellik eklenirse bu politika
**önceden** güncellenir ve ilgili özellik ayrı, açık bir onay olmadan çalışmaz.

Veri sorumlusu: [ad / unvan, adres]
