# Kullanıcıların geri dönmesi: öneri (Claude Code × Codex, 2026-12-15)

Durum: **Yalnızca öneri. Sahip değerlendirene kadar uygulamaya hiçbir şey eklenmeyecek.**

## Nasıl karar verildi

1. **Birinci tur:** Codex ve Claude bağımsız görüş yazdı.
2. **İkinci tur:** Claude, Codex'in listesine kendi farklarını yazdı, Codex yanıtladı.
3. **Sonuç:** Aşağıdaki sıra ikisinin ortak kararı.

## İlke

İnsanlar baskıyla değil, cevabını gerçekten merak ettikleri bir soru için geri gelmeli.

Bildirimler ikinci planda kalır. Bunlar hiç kullanılmaz:
- seri (streak) ve seriyi kaybetme cezası;
- rozet;
- sıralama tablosu;
- suçluluk ya da korku dili;
- "puanın düştü" uyarısı;
- yapay "kilit açma" ödülü;
- zorunlu hesap;
- izleme yazılımı.

Zaten yapılmış olanlar (Dilim 1) bu listede yok, çünkü onlar ürünün temeli:
- ilk haftada anlamlı sonuç;
- kısa günlük kayıt.

## Önerilen beş mekanizma (öncelik sırasıyla)

| # | Mekanizma | Kullanıcının yaşadığı | Boyut |
|---|---|---|---|
| 1 | **Tamamlanan hafta özeti** | Pazartesi, geçen haftanın özetini görür. Başlangıç dönemindeyse ilerlemesini görür. Hatırlatma ve Bugün ekranı aynı haftayı açar. | S |
| 2 | **Tarihli kişisel soru** | Merak ettiği bir soruyu seçer, örneğin "uyku ve odak". "Kayıt sürerse yaklaşık 22 Aralık civarında bakılabilir" gibi bir tarih görür. Tarih, gerçek kayıtlara göre yeniden hesaplanır. Geri sayım yok, söz yok. | M |
| 3 | **Düzenli hatırlatmalar** | Bütün türler dahil günde en fazla bir bildirim gelir. O gün yapılmış bir şey için hatırlatma gelmez. 7 gün duraklatılabilir. Uzun süre girilmese de hatırlatmalar artmaz, ısrarcılaşmaz. | M |
| 4 | **Deney bitiş anı** | İsteğe bağlı bir bildirim gelir. Bitiş ekranında üç seçenek vardır: sürdür, tekrarla, bırak. "Yeterli kanıt yok" da geçerli bir sonuçtur. | M |
| 5 | **Aradan sonra yumuşak dönüş** | 14 günden uzun aradan sonra sade bir karşılama ve tek bir sonraki adım görür. "Kaçırdıkların" baskısı yok. | S |

Ertelenenler:
- ana ekran widget'ı;
- dışarıdan ölçüm (gönüllü beta grubu). Bu, onay ekranı ve hukuki inceleme gerektirir; sahibin kararıdır.

## Codex'in eklediği riskler

- **Pazartesi zamanlaması:**
  - Cihazın yerel pazartesisi kullanılır.
  - Yaz saati ve saat dilimi değişiklikleri hesaba katılır.
  - Bildirim belirli tarihli haftayı açar, "bu haftayı" değil.
- **Boş hafta:** Özetlenecek bir şey yoksa bildirim gönderilmez, uygulamada sakin bir boş ekran gösterilir.
- **Kilit ekranı gizliliği:**
  - Bildirim metni geneldir ve ayarlanabilir.
  - Puan ya da yaşam tarzı ayrıntısı içermez.
  - Bir düşüş ima etmez.
- **Çakışma:** Günde en fazla bir bildirim kuralı, deney bitiş bildirimini de kapsar.

## Nasıl ölçülür (izleme yazılımı olmadan)

- Geri dönüş, cihazda zaten var olan oturum ve kayıt tarihlerinden hesaplanır. Örnek veriler ve alıştırmalar hariç tutulur.
- Bunu yalnızca kullanıcının kendisi, "Verilerin" ekranında görür.
- Dışarıya hiçbir şey gönderilmez.

## Mevcut bir kusur

Haftalık hatırlatma (pazar 19:00) içinde bulunulan haftayı açıyor, Bugün ekranındaki bağlantı ise geçen haftayı.

Bu düzeltme de hatırlatma davranışını değiştirdiği için 1. madde ile birlikte sahibin onayını bekliyor.

## Sahibin kararı

Her madde ayrı ayrı onaylanabilir. Codex ve Claude, önce 1. maddenin onaylanmasını öneriyor.
