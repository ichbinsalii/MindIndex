# Ürün iyileştirme planı (Claude Code × Codex, 2026-12-15)

Durum: Claude ve Codex'in ortak kararı; Dilim 1 sahip tarafından onaylandı ve yapıldı (2026-12-15). Aşama A'nın (GLOBAL_STRATEGY.md)
yanında yürür, onun yerine geçmez.

## Nasıl karar verildi

1. İki ajan uygulamayı birbirinden bağımsız inceledi.
   - **Claude:** Uygulamayı web'de, ölçüm başlangıcının ortasındaki kişisel verilerle gezdi ve kodu okudu.
   - **Codex:** Kaynak koddan, ilk 30 gününü yaşayan bir kullanıcının gözüyle değerlendirdi.
2. Claude, Codex'in iki iddiasını kodda doğruladı:
   - Tek görev "pratik" çalışmaları günlük karşılaştırmaya giriyor. `variantFor()` çalışma
     biçimine bakmıyor; `buildAnalytics` yalnızca görev ve varyanta göre süzüyor.
   - Ruh hâli ve enerji ilerleme çubuğunu ilerletiyor, ama erken gözlem çiftlerinde
     (`LIFESTYLE_PAIRS`) yer almıyorlar.
3. İkinci turda Codex, Claude'un bulgularına yanıt verdi ve iki ajan tek bir listede birleşti.

**Ortak teşhis:** Uygulama her gün çok şey istiyor, ama özellikle ilk iki haftada geri
verdiği az. Ölçüm felsefesi sağlam, günlük deneyim zayıf.

**Başarı ölçütü:** Yedinci günün sonunda kullanıcı şunları anlamış olmalı:
- neyi ölçtüğünü,
- hangi sonuçların sayıldığını,
- ne öğrendiğini,
- yarın neden geri dönmeye değdiğini.

## Dilim 1 — Güven ve ilk hafta

| # | İş | Boyut | Kim | Bitti sayılması için |
|---|---|---|---|---|
| 1 | Örnek veri modundan çıkışta boş ekran hatası | S | Claude | "Kendi verilerime dön" dendikten sonra karşılama ekranı yeniden yüklemeden görünür. Hareket azaltma (Reduce Motion) açıkken de çalışır. |
| 2 | Pratik çalışmalarının ayrılması | M | Codex + Claude | Tek görev çalışmaları başlangıç ölçüsüne, karşılaştırmaya ve eğilimlere hiç girmez. Bu bir puanlama sürümü değişikliğidir (`score-1.5.0`). Eski kayıtlar silinmez, yeni kurala göre yeniden hesaplanır. Ekranda açıklanır. |
| 3 | Başlangıç dönemi deneyimi | M | Claude | Bugün ekranı ve sonuç ekranı dört boş "—" satırı göstermez. Bunun yerine neyin kullanılabilir ölçüldüğünü, ne kaldığını ve karşılaştırmanın ne zaman başlayacağını anlatır. Erken ya da geçici puan gösterilmez. |
| 4 | Kısa günlük kayıt | M | Claude | Dört ana alan vardır: uyku, kısa video, ekran süresi, odak. Diğerleri "Daha fazla" altındadır. Ruh hâli ve enerji iki kez sorulmaz. "Dünküyle aynı" seçeneği yalnızca açıkça seçilince ve onayla çalışır. |

**Dilim 1 durumu (2026-12-15):**
- **1 — Hata değil.** Yeniden denendi. Sayfanın içeriği tamamen görünür ve en üstteydi, kaydırınca da göründü. Sorun önizleme tarayıcısının ekranı yeniden çizmemesiydi. Uygulama kodu değiştirilmedi; simülatör kontrolünde yeniden bakılacak.
- **2 — Bitti** (a41473e, `score-1.5.0`).
- **3 ve 4 — Bitti** (4fd4cc3).

## Dilim 2 — Kişiye uygunluk ve işe yarar geri bildirim

| # | İş | Boyut | Kim | Bitti sayılması için |
|---|---|---|---|---|
| 5 | Soruya özel hazırlık durumu | M | Codex + Claude | İlerleme, seçilen soru için uygun eşli günleri sayar ve eksik veriyi adıyla söyler ("7 günün 4'ünde hem uyku hem odak var"). Veri yokken bir sonraki adımı önerir. |
| 6 | Anlamlı karşılama (onboarding) | M | Claude | Seçilen hedef, önerilen soruyu ve kayıt önceliklerini görünür biçimde belirler. Hiçbir yerde kullanılmayan sorular kaldırılır. |
| 7 | Olgun yaşam tarzı içgörüleri | M | Claude | Zaten yazılmış olan `analyzeAssociationsWithLifestyle` ekrana gelir. Örneklem büyüklüğü, belirsizlik ve anlaşılır boş durumlarla gösterilir. |
| 8 | Aradan sonra dönüş | S | Codex + Claude | 14 günden uzun bir aradan sonra nötr bir not çıkar. Puanı değiştirmez, ölçümü sıfırlamaz, suçlayıcı dil kullanmaz. 14 gün bilimsel bir sınır değil, ilk görüntüleme eşiğidir. |

## Bilinçli olarak yapılmayacaklar

- **Alışkanlıkları sessizce önceden doldurmak:** Tekrarlanan varsayılan değerler sahte örüntü üretebilir. Codex'in itirazı haklı bulundu.
- **Yalnızca etkinliği sayan genel ilerleme çubukları.**
- **Kullanılmayan anket soruları.**
- **Belirsiz bir puanlama davranışını sonradan "açıklayarak" mazur göstermek:** Pratik çalışmalarında kural değiştirilecek.
- Ek bilişsel görevler, yapay zekâ yorumları, rozetler, seriler (streak), etkileşim bildirimleri, zorunlu hesap.

## Ertelenenler

- Geriye dönük (önceki günler için) kayıt.
- Genişletilmiş deney raporu: "sürdür / tekrarla / bırak" kararı.
- Bugün ekranının baştan tasarımı.
- İlk açılışta "Verilerimi geri yükle" seçeneği.

Bunlar Dilim 1 ve 2'den sonra yeniden değerlendirilecek.

## Paralel yürüyen yayın şartları (kod dışı)

- Gerçek telefonda zamanlama doğrulaması.
- Türkçe metinlerin anadil düzeyinde okunması. Codex'in notu: "görev / test / oturum / tur" sözcükleri karışık kullanılıyor.
- Erişilebilirlik kontrolü: büyük yazı boyutu ve ekran okuyucu.
