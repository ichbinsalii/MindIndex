# MINDINDEX — Küresel şirket olma yolu (Claude Code × Codex tartışması)

Tarih: 2026-12-15 · Durum: **sahip tarafından onaylandı (2026-12-15); Aşama A başlatılabilir.**

Yöntem: Claude Code ve Codex önce birbirini görmeden ayrı ayrı analiz yazdı (1. tur). Sonra Codex,
Claude'un görüşünü madde madde eleştirdi (2. tur); Claude yanıtladı (3. tur). Bu belge üç turun
özeti ve iki tarafın da imzalayabileceği ortak plandır. Hukuki ifadeler genel çerçevedir; hiçbiri
avukat görüşü değildir.

---

## 1. Bugünkü durum (iki taraf da hemfikir)

- **Güçlü:** test edilmiş saf puanlama motoru (score-1.3.0), kişisel referans yöntemi, şifreli yerel
  depolama, dört görev, deneyler, yaşam tarzı kaydı, hatırlatıcılar, EN/TR arayüz, PDF rapor,
  dürüst (teşhis koymayan) dil.
- **Kanıtlanmamış:** gerçek telefonlarda ölçüm güvenilirliği, bilimsel geçerlilik, insanların
  merak geçtikten sonra da kullanmaya devam edip etmediği, ödeme isteği, kullanıcı kazanma maliyeti.
- **Eksik:** hesap/senkronizasyon, abonelik, hukuki incelemeden geçmiş gizlilik metni, Android
  cihaz kontrolü, anadil incelemesinden geçmiş Türkçe metin.

> Codex: "Mühendislik temeli, ticari kanıtın önünde."
> Claude: "Küresel şirket özellikle değil, güvenle kazanılır."

## 2. Ortak tez

Rakipler dört görevi kopyalayabilir; hızlıca kopyalayamayacakları üç şey var:

1. **Bilimsel olarak güvenilir kişisel ölçüm** (yayımlanmış, kişi-içi güvenilirlik kanıtı),
2. **İşe yarayan davranış değişikliği aracı** (soru → referans dönem → küçük deney → sonuç → karar),
3. **Güvenilen gizlilik mimarisi** (GDPR, KVKK, ABD eyalet sağlık-gizlilik yasaları).

Özellik genişliğinden önce bu üçüne yatırım yapılır. **Her aşama, bir sonrakine geçmeyi haklı
çıkaran kanıtı üretmeden genişleme yok.**

## 3. Tartışma: nerede ayrıştık, nasıl uzlaştık

| # | Konu | Claude (1. tur) | Codex (2. tur) | Uzlaşma |
|---|---|---|---|---|
| 1 | Hesap + senkronizasyon | İlk 3 ayda | Talep görülünce | **Veri modeli ve şifreli yedek tasarımı şimdi; hesap/senk. ticari lansmanla (Aşama C), isteğe bağlı.** Claude'un eki: Aşama A'da *dosyadan geri yükleme* (mevcut JSON dışa aktarmanın tersi) — telefon değişiminde veri kaybını ucuza önler. Kayıt asla zorunlu değil. |
| 2 | Pazar | TR + bir İngilizce pazar | Tek kontrollü pazar | **İki dilde araştırma grubu, tek ülkede ticari lansman.** Hangi ülke önce: sahip kararı (Codex, kurucunun ağı oradaysa Türkiye'yi öneriyor). |
| 3 | Otomatik veri (Health, Ekran Süresi, kullanım erişimi) | Manuel kaydın ana çözümü | Erken; önce bırakma nedenini ölç | **Önce teknik/izin/mağaza fizibilitesi; sıra: uyku → toplam ekran süresi → uygulama kategorisi.** Veri telefonda işlenir, ayrıntılı uygulama geçmişi tutulmaz, manuel seçenek kalır, "veri yok" ile "sıfır" ayrılır. Puanları asla etkilemez. |
| 4 | Araştırma platformu | 9–18 ayda ikinci gelir motoru | Bu zamanlamada dikkat dağıtır | **Üniversite iş birlikleri hemen (kontrollü araştırma sürümüyle); ticari platform ancak birkaç grup aynı şeyi isteyip en az ikisi satın alma niyeti gösterirse.** |
| 5 | İşverenler | Yalnızca toplu, minimum grup boyutlu rapor | Tamamen kaçın | **Codex'in sınırı kabul: kurum erişimi satın alabilir, performans bilgisi alamaz — toplu panel de yok.** Üniversiteler gönüllü öğrenci erişimini aynı kuralla destekleyebilir. |
| 6 | Uçtan uca şifreleme vs sunucu özellikleri | Soru | İkisi ayrı sınırlarla olur | **Ham veri ve sonuçlar uçtan uca şifreli; puanlama, trend, deney ve PDF telefonda; yapay zekâ açıklaması yalnızca açık izinle, en aza indirilmiş özetle.** Önce kurtarma anahtarı ve cihaz kaybı tasarımı. |
| 7 | Eksik / fazla ağırlık | — | Marka tescili acil; SOC 2 belgesi kurumsal satışa kadar bekler; 3–4 yeni dil 9 ayda fazla; refah riski | **Hepsi kabul.** Özellikle: sık ölçümün kaygı ya da kompulsif kontrol yaratıp yaratmadığı, elde tutma kadar önemli bir başarı ölçütü. |

## 4. Ortak plan haritası

| Aşama | Süre (tahmini) | Öncelikler | Geçiş kapısı (bir sonrakine geçme koşulu) |
|---|---|---|---|
| **A · Temel** | 0–3 ay | Gerçek iOS/Android'de zamanlama ölçümü; şifreli depolama kurtarma; deney döngüsünün tamamlanması; dosyadan geri yükleme; **marka araştırması**; gizlilik metninin hukuki incelemesi + DPIA; etik kurul başvurusu; senk./şifreleme tasarımı; iki dilde kullanılabilirlik testi (30–50 kişi). | Teknik olarak güvenilir çalışma, anlaşılır sonuçlar, onaylı pilot protokolü, çözülmemiş kritik gizlilik sorunu yok. |
| **B · Pilot** | 3–6 ay | İki dilde boylamsal pilot (örneklem büyüklüğü bir araştırmacıyla belirlenir; Codex tahmini 150–300), alıştırma etkisi modeli, güvenilirlik analizi, entegrasyon fizibilitesi, fiyat araştırması, refah (kaygı) ölçümü. | Önceden tanımlanmış güvenilirlik eşikleri tutar (tutmayan metrik gösterilmez). Kullanıcılar gönüllü olarak deney tamamlar ve geri döner. |
| **C · Tek ülkede lansman** | 6–12 ay | Sahip onayıyla ticari lansman, abonelik, isteğe bağlı şifreli senkronizasyon, en değerli kanıtlanmış entegrasyon, güvenlik incelemesi, destek süreci. | Sürdürülebilir elde tutma, makul ücretli dönüşüm, yönetilebilir destek maliyeti, doğrulanmış silme ve kurtarma. |
| **D · İkinci pazar** | 12–18 ay | İkinci ülkede lansman, bağımsız geçerlilik yayını, seçici yerelleştirme, üniversite ortaklıkları. | Pazarlar arası tekrarlanabilir kullanım ve ölçüm kalitesi, makul kullanıcı kazanma ekonomisi. |
| **E · Ölçeklenme** | 18–36 ay | Kanıta dayalı uluslararası genişleme, kurum destekli abonelikler, olası araştırma platformu, SOC 2 gibi kurumsal güvence. | Kanıtlanmış kurumsal talep, yeterli ekip kapasitesi, korunmuş kullanıcı güveni. |

Süreler takvim değil tahmindir; kapı açılmadan bir sonraki aşamaya geçilmez.

## 5. Ana başarı ölçütü

**Aktif kullanıcıların anlamlı bir deneyi tamamlayıp bir yenisi için geri dönme oranı** — ve buna
eşlik eden refah ölçütü: kullanıcıların ölçümden kaygı duymaması. Ham puanlar ürün analitiğine asla
girmez.

## 6. Yapmayacaklarımız (iki taraf)

- Teşhis, "beyin sağlığı", IQ, nedensellik iddiası; pazarlamada da.
- İşverene ya da kuruma bireysel veya toplu performans bilgisi vermek; sigorta ortaklığı; veri satışı;
  reklam izleyicileri.
- Kayıt zorunluluğu; gizlilik, dışa aktarma ve silmeyi ücretli yapmak; seri cezası, sıralama tablosu.
- Güvenilirlik eşiğini geçmeyen bir metriği göstermek.
- Yapay zekânın puan hesaplaması ya da değiştirmesi.
- Kapı açılmadan yeni pazara ya da yeni ürüne (araştırma platformu, tıbbi ürün) geçmek.

## 7. Yalnızca sahibin verebileceği kararlar

1. İlk ticari ülke (Türkiye mi, belirli bir İngilizce pazar mı) ve ilk hedef kitle.
2. MINDINDEX kalıcı olarak tüketici sağlıklı-yaşam ürünü mü kalacak, yoksa ileride ayrı, düzenlenmiş
   (tıbbi) bir ürün düşünülecek mi?
3. Ticarileşmeden önce doğrulamaya ne kadar süre/bütçe ayrılacak; öz kaynak mı, yatırım mı?
4. Yalnızca yerel (hesapsız) kullanım kalıcı bir söz mü?
5. Kanıt zayıfsa ticari açıdan çekici bir özelliği kaldırmaya hazır mısın?
6. Bir psikometri/bilişsel bilim danışmanı ve gizlilik avukatıyla çalışmaya ne zaman başlanacak?
7. Daha önceden bekleyen: CHANGE_LOOP_PLAN §7'deki beş karar (Android kullanım erişimi dahil) ve
   şifre anahtarı kaybolduğunda "boş depolamayla başla" çıkışı.

## 8. Aşama A'da kodla yapılabilecek ilk işler (onay sonrası, öneri)

| İş | Kim | Not |
|---|---|---|
| Dosyadan geri yükleme (JSON içe aktarma, doğrulama, çakışma kuralı) | Claude | Uygulama, ekran, depolama |
| Deney döngüsünün tamamlanması (CHANGE_LOOP aşama 1 ve 4) | Claude + Codex | Ekran Claude, saf mantık Codex |
| Senk. uyumlu veri modeli ve şifreli yedek tasarımı (belge) | Codex | Önce tasarım, kod yok |
| Cihaz zamanlama ölçüm aracı ve protokolü | Codex (saf analiz) + Claude (ölçüm ekranı) | Gerçek telefon gerekir |
| Güvenilirlik eşiklerinin ön tanımı (SCORING_SPEC) | Codex | Danışmanla gözden geçirilir |
| Etik başvuru / pilot protokolü taslağı | Claude | RESEARCH_PROTOCOL.md üzerinden; araştırmacı onaylar |

Marka araştırması, hukuki inceleme, etik kurul ve danışman seçimi kod işi değildir; sahip yürütür.
