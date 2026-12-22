import { guideEn } from './en';
import type { GuideContent } from './types';

/**
 * Turkish guide content. Same ids, evidence levels and references as `guideEn`; the
 * reference list is shared so citations stay identical across languages.
 */
export const guideTr: GuideContent = {
  domains: {
    reaction: {
      domain: 'reaction',
      intro: 'Bir işarete ne kadar hızlı yanıt verdiğini gösterir.',
      measures:
        'Önceden kestiremeyeceğin bir beklemenin ardından basit bir işaret belirdiğinde ne kadar hızlı dokunduğun. Sonucun, bir oturumdaki geçerli yanıtlarının medyanıdır.',
      doesNotMeasure:
        'Zekâyı, sağlığı ya da genel yeteneği ölçmez. Bu görevi, bu telefonda, kendi önceki oturumlarınla karşılaştırarak yansıtır.',
      factors: [
        {
          id: 'reaction-sleep',
          title: 'Uyku kaybı',
          body: 'Pek çok laboratuvar çalışmasında kısa ya da uykusuz geçen bir gece, basit tepkileri tutarlı biçimde yavaşlattı. Bu en çok ara sıra gelen çok yavaş dokunuşlarda görülür; art arda birkaç kısa gece de birikir.',
          evidence: 'strong',
          refs: ['lim2010', 'vandongen2003', 'basner2011'],
          relatedVariable: 'sleepHours',
        },
        {
          id: 'reaction-time-of-day',
          title: 'Günün saati',
          body: 'Uyanıklık gün içinde iner çıkar ve araştırmalar tepki hızının da buna eşlik ettiğini gösteriyor. Ne kadar değiştiği, sabahçı mı akşamcı mı olduğuna da bağlı.',
          evidence: 'moderate',
          refs: ['schmidt2007', 'blatter2007'],
        },
        {
          id: 'reaction-caffeine',
          title: 'Kafein',
          body: 'Araştırmalarda ölçülü miktarda kafein bir süre için tepkileri hızlandırma ve uyanıklığı artırma eğilimindeydi. Günün geç saatlerinde alınan kafein ise o gece daha kısa ve daha hafif uykuyla ilişkiliydi.',
          evidence: 'moderate',
          refs: ['mclellan2016', 'gardiner2023'],

        },
        {
          id: 'reaction-alcohol',
          title: 'Önceki akşam alkol',
          body: 'Yoğun alkol alınan bir gecenin ertesi gününe bakan çalışmalar, kandaki alkol sıfıra yaklaşmışken daha yavaş psikomotor hız buldu. Çalışma sayısı az ve sonuçlar değişken.',
          evidence: 'limited',
          refs: ['gunn2018'],
        },
        {
          id: 'reaction-illness',
          title: 'Soğuk algınlığı ve benzeri hastalıklar',
          body: 'Katılımcıları sağlıklıyken ve soğuk algınlığı sırasında test eden bir çalışmada, hasta oldukları dönemde tepkiler daha yavaştı. Tek bir çalışma olduğu için bunu kesin bir kural değil, bir ipucu olarak gör.',
          evidence: 'limited',
          refs: ['smith2012'],
        },
        {
          id: 'reaction-practice',
          title: 'Alıştırma ve aşinalık',
          body: 'Bir hız görevini tekrarlamak, özellikle ilk oturumlarda, insanları biraz hızlandırma eğilimindedir. Bunun gibi basit görevlerde bu kazanç genellikle daha karmaşık görevlerdekinden küçüktür.',
          evidence: 'strong',
          refs: ['scharfenBlum2018', 'bartels2010'],
        },
      ],
      actions: [
        {
          id: 'reaction-protect-sleep',
          title: 'Uykunu koru',
          body: 'Çoğu gece yeterince uyumayı hedefle. Bir çalışmada iki hafta boyunca her gece yatakta dört ya da altı saat geçirmek, giderek yavaşlayan tepkilere dönüştü ve katılımcılar bunun ne kadar yansıdığını hafife aldı.',
          evidence: 'moderate',
          refs: ['vandongen2003', 'lim2010'],
          experimentKind: 'consistent_sleep',
        },
        {
          id: 'reaction-consistent-time',
          title: 'Her gün benzer saatte ölç',
          body: 'Hız gün içinde değiştiği için yaklaşık aynı saatte ölçüm yapmak, oturumlarını birbiriyle karşılaştırmayı kolaylaştırır.',
          evidence: 'moderate',
          refs: ['schmidt2007', 'blatter2007'],
        },
        {
          id: 'reaction-late-screens',
          title: 'Yatmadan önce ekranı azalt',
          body: 'Kontrollü bir çalışmada yatmadan önce ışık yayan bir ekrandan okumak, basılı kitap okumaya göre uykuya dalmayı uzattı ve ertesi sabah uyanıklığı azalttı.',
          evidence: 'limited',
          refs: ['chang2015'],
          experimentKind: 'less_late_screen',
        },
        {
          id: 'reaction-move',
          title: 'Gün içinde hareket et',
          body: 'Tek seferlik bir egzersizin ardından görev performansı ortalamada biraz daha iyiydi, ancak fark küçüktü. Düzenli egzersizin bu tür görevleri aylar içinde iyileştirip iyileştirmediği hâlâ tartışmalı.',
          evidence: 'mixed',
          refs: ['chang2012', 'ludyga2020', 'ciria2023'],
        },
      ],
      weakEvidence:
        'Tepki süresi oyunları seni o oyunlarda hızlandırır, ama bunun günlük hayata taşındığına dair kanıt az. Bu rehber takviye ya da "odak" ürünleri önermiyor.',
    },

    attention: {
      domain: 'attention',
      intro: 'Hedefleri diğer işaretlerden ne kadar iyi ayırt ettiğini gösterir.',
      measures:
        'Sık gelen dairelere yanıt vermeyi sürdürürken daha seyrek gelen karolarda kendini ne kadar iyi tuttuğun. Uygulama hata sayısını gösterir. Gün karşılaştırmaları ise ikisini ayırt etmeyi yalnızca daha sık ya da daha seyrek dokunmaktan ayıran bir puan (d′) kullanır.',
      doesNotMeasure:
        'Günlük hayatta ne kadar dikkatli olduğunu ölçmez ve hiçbir durum hakkında bilgi vermez. Bu görevi kendi önceki oturumlarınla karşılaştırarak yansıtır.',
      factors: [
        {
          id: 'attention-sleep',
          title: 'Uyku kaybı',
          body: 'İki büyük meta-analiz, hem uykusuz geçen bir gecenin hem de art arda kısa gecelerin sürekli dikkat performansını düşürdüğünü buldu. Bu, alandaki en tutarlı bulgulardan biri.',
          evidence: 'strong',
          refs: ['lim2010', 'lowe2017'],
          relatedVariable: 'sleepHours',
        },
        {
          id: 'attention-time-of-day',
          title: 'Günün saati',
          body: 'Araştırmalarda dikkat görevleri, iç saate göre değişen görevler arasında. En iyi saat kişiden kişiye değişir; bunda sabahçı ya da akşamcı olmanın da payı var.',
          evidence: 'moderate',
          refs: ['schmidt2007'],
        },
        {
          id: 'attention-tiredness',
          title: 'Yorgun hissetmek',
          body: 'Seyrek olayları beklemek emek ister ve araştırmalarda performans süre uzadıkça düşme eğilimindedir. Oturuma zaten yorgun başlamak bu emeğe daha az yer bırakabilir.',
          evidence: 'limited',
          refs: ['warm2008'],
          relatedVariable: 'fatigue',
        },
        {
          id: 'attention-notifications',
          title: 'Bildirimler ve bölünmeler',
          body: 'Bir deneyde dikkat görevi sırasında bir telefon bildirimini duymak ya da hissetmek, telefona dokunmadan bile performansı düşürdü.',
          evidence: 'limited',
          refs: ['stothart2015'],
        },
        {
          id: 'attention-hydration',
          title: 'Belirgin susuzluk',
          body: 'Bir meta-analizde dikkat görevleri susuzluktan en çok etkilenen görevler arasındaydı; bu özellikle vücut ağırlığının yaklaşık %2’sinden fazlası kadar sıvı kaybedildiğinde, örneğin yoğun terlemeden sonra görüldü.',
          evidence: 'moderate',
          refs: ['wittbrodt2018'],
        },
        {
          id: 'attention-alcohol',
          title: 'Önceki akşam alkol',
          body: 'Yoğun alkol alınan bir gecenin ertesi gününe bakan çalışmalar, kandaki alkol sıfıra yaklaşmışken daha düşük sürekli dikkat buldu. Çalışmalar az ve tahminler geniş bir aralıkta.',
          evidence: 'moderate',
          refs: ['gunn2018'],
        },
      ],
      actions: [
        {
          id: 'attention-protect-sleep',
          title: 'Uykunu koru',
          body: 'Yeterince uyumak, araştırmalarda görülen uyku kaybı etkilerinden kaçınmanın en doğrudan yolu. Art arda kısa geceler birikme eğilimindedir.',
          evidence: 'moderate',
          refs: ['lowe2017', 'vandongen2003'],
          experimentKind: 'consistent_sleep',
        },
        {
          id: 'attention-silence',
          title: 'Bildirimleri sustur, tek işe odaklan',
          body: 'Oturum sırasında ve istersen odaklı çalışırken telefonu sessize al. Bir çalışmada yalnızca bildirimler bile dikkat görevini böldü.',
          evidence: 'limited',
          refs: ['stothart2015'],
          experimentKind: 'focused_work',
        },
        {
          id: 'attention-consistent-time',
          title: 'Her gün benzer saatte ölç',
          body: 'Dikkat iç saatle birlikte değişir; düzenli bir ölçüm saati günleri karşılaştırmayı daha adil kılar.',
          evidence: 'moderate',
          refs: ['schmidt2007', 'blatter2007'],
        },
        {
          id: 'attention-pause',
          title: 'Uzun odaklanmadan sonra kısa ara ver',
          body: 'Bir meta-analizde kısa aralar insanların kendini daha az yorgun hissetmesine tutarlı biçimde yardım etti. Görev performansına katkısı ise küçük ve tutarsızdı; bunu bir çözüm değil, bir rahatlama olarak gör.',
          evidence: 'mixed',
          refs: ['albulescu2022', 'ariga2011'],
        },
      ],
      weakEvidence:
        'Dikkat oyunlarıyla çalışmak o oyunlardaki sonuçları iyileştirir, ama günlük dikkate taşındığına dair kanıt şimdilik zayıf. Bu rehber takviye ya da "odak" ürünleri önermiyor.',
    },

    working_memory: {
      domain: 'working_memory',
      intro: 'İki adım önceki harfi ne kadar iyi tanıdığını gösterir.',
      measures:
        'Dizi akarken bir harfin iki adım önce gösterilenle aynı olduğunu ne kadar iyi fark ettiğin. Uygulama hata sayısını gösterir. Gün karşılaştırmaları ise yakalanan eşleşmelerle yanlış alarmları birlikte hesaba katan bir puan (d′) kullanır.',
      doesNotMeasure:
        'Genel belleği, zekâyı ya da herhangi bir durumu ölçmez. Bu 2-geri görevini kendi önceki oturumlarınla karşılaştırarak yansıtır.',
      factors: [
        {
          id: 'wm-sleep',
          title: 'Uyku kaybı',
          body: 'Uykusuzluk çalışmalarının bir meta-analizinde çalışma belleği görevleri, uykusuz bir geceden sonra orta düzeyde düşüş gösterdi. Art arda kısa geceler de benzer görevlerde performansı düşürdü.',
          evidence: 'moderate',
          refs: ['lim2010', 'lowe2017'],
          relatedVariable: 'sleepHours',
        },
        {
          id: 'wm-stress',
          title: 'Anlık stres',
          body: 'Bir meta-analiz, testten kısa süre önce yaşanan stresli bir deneyimin çalışma belleği performansını düşürme eğiliminde olduğunu buldu. Bunun büyüklüğü çalışmalar ve gruplar arasında değişti.',
          evidence: 'moderate',
          refs: ['shields2016'],
          relatedVariable: 'stress',
        },
        {
          id: 'wm-time-of-day',
          title: 'Günün saati',
          body: 'Bilgiyi akılda tutup güncellemeyi gerektiren görevler araştırmalarda iç saate göre değişiyor. Senin en iyi saatin başkasınınkinden farklı olabilir.',
          evidence: 'moderate',
          refs: ['schmidt2007'],
        },
        {
          id: 'wm-phone',
          title: 'Yakındaki bir telefon',
          body: 'Bir meta-analiz, telefon yalnızca yakında dururken çalışma belleği puanlarında küçük bir düşüş buldu, diğer ölçümlerde ise istatistiksel olarak anlamlı bir fark bulmadı. Çalışmalar çoğunlukla küçük olduğu için bulgu belirsiz.',
          evidence: 'mixed',
          refs: ['parry2024'],
        },
        {
          id: 'wm-alcohol',
          title: 'Önceki akşam alkol',
          body: 'Yoğun alkol alınan bir gecenin ertesi gününe bakan çalışmalar, daha düşük kısa süreli bellek performansı buldu. Çalışma sayısı az ve tahminler geniş bir aralıkta.',
          evidence: 'limited',
          refs: ['gunn2018'],
        },
        {
          id: 'wm-practice',
          title: 'Alıştırma ve aşinalık',
          body: 'Bir çalışma belleği görevini tekrarlamak, o görevdeki ve bazen yakından ilişkili görevlerdeki sonuçları tutarlı biçimde iyileştirir. İlk dönemdeki artışlar çoğu zaman bellekteki bir değişimden çok göreve alışmaktan gelir.',
          evidence: 'strong',
          refs: ['simons2016', 'melbyLervag2016', 'scharfen2018'],
        },
      ],
      actions: [
        {
          id: 'wm-protect-sleep',
          title: 'Uykunu koru',
          body: 'Yeterince uyumak, araştırmalarda bu tür görevlerde görülen uyku kaybı etkilerinden kaçınmanı sağlar.',
          evidence: 'moderate',
          refs: ['lim2010', 'lowe2017'],
          experimentKind: 'consistent_sleep',
        },
        {
          id: 'wm-phone-away',
          title: 'Telefon sessizde ve gözden uzak',
          body: 'Bildirimleri susturmak bilinen bir bölünmeyi ortadan kaldırır. Telefonu gözden uzak tutmanın bir maliyeti yok, ama yalnızca orada durmasının önemli olduğuna dair kanıtlar karışık.',
          evidence: 'mixed',
          refs: ['stothart2015', 'parry2024'],
          experimentKind: 'focused_work',
        },
        {
          id: 'wm-consistent-time',
          title: 'Her gün benzer saatte ölç',
          body: 'Düzenli bir ölçüm saati, iç saatin kendi iniş çıkışlarının sonuçlarına karışmasını önler.',
          evidence: 'moderate',
          refs: ['schmidt2007', 'blatter2007'],
        },
        {
          id: 'wm-move',
          title: 'Gün içinde hareket et',
          body: 'Tek seferlik bir egzersizin ardından görev performansı ortalamada biraz daha iyiydi. Düzenli egzersizin bu tür görevleri aylar içinde iyileştirdiğine dair kanıtlar karışık.',
          evidence: 'mixed',
          refs: ['chang2012', 'ludyga2020', 'ciria2023'],
        },
      ],
      weakEvidence:
        'Çalışma belleği antrenmanı çalışılan görevi iyileştirir, ama büyük bir meta-analiz akıl yürütme, okuma ya da aritmetiğe ikna edici bir aktarım bulmadı. Bu rehber takviye ya da "odak" ürünleri önermiyor.',
    },

    processing_speed: {
      domain: 'processing_speed',
      intro: 'Dakikada kaç doğru eşleştirme kararı verdiğini gösterir.',
      measures:
        'Dakikada kaç sembol–rakam çiftinin anahtarla eşleşip eşleşmediğini doğru değerlendirdiğin. Görsel arama, hızlı karar ve dokunmayı bir arada içerir.',
      doesNotMeasure:
        'Zekâyı ya da genel olarak ne kadar hızlı düşündüğünü ölçmez ve hiçbir durum hakkında bilgi vermez. Bu görevi kendi önceki oturumlarınla karşılaştırarak yansıtır.',
      factors: [
        {
          id: 'ps-sleep',
          title: 'Uyku kaybı',
          body: 'Araştırmalarda uykusuz bir geceden sonra sembol–rakam türü görevlerde hız düştü, ama basit dikkat görevlerindekinden daha az. Bu görevlerde doğruluk pek değişmedi.',
          evidence: 'moderate',
          refs: ['lim2010'],
          relatedVariable: 'sleepHours',
        },
        {
          id: 'ps-practice',
          title: 'Alıştırma ve aşinalık',
          body: 'Hız görevleri tekrarla hızlanır; bunun gibi karmaşık görevlerde basit tepki görevlerinden daha çok. Bir meta-analizde kazanımlar dördüncü oturumda bile durulmamıştı.',
          evidence: 'strong',
          refs: ['scharfenBlum2018', 'bartels2010'],
        },
        {
          id: 'ps-time-of-day',
          title: 'Günün saati',
          body: 'Süreli pek çok görevde performans iç saatle birlikte değişir ve en iyi saat kişiden kişiye farklıdır.',
          evidence: 'moderate',
          refs: ['schmidt2007', 'blatter2007'],
        },
        {
          id: 'ps-illness',
          title: 'Soğuk algınlığı ve benzeri hastalıklar',
          body: 'Bir çalışmada soğuk algınlığı olan kişiler, sağlıklı oldukları zamana göre tepki süresi testlerinde ve yeni bilgiyi almada daha yavaştı. Bu tek bir çalışma.',
          evidence: 'limited',
          refs: ['smith2012'],
        },
        {
          id: 'ps-alcohol',
          title: 'Önceki akşam alkol',
          body: 'Yoğun alkol alınan bir gecenin ertesi gününe bakan çalışmalar daha yavaş psikomotor hız buldu. Çalışma sayısı az ve sonuçlar değişken.',
          evidence: 'limited',
          refs: ['gunn2018'],
        },
      ],
      actions: [
        {
          id: 'ps-protect-sleep',
          title: 'Uykunu koru',
          body: 'Yeterince uyumak, araştırmalarda uyku kaybından sonra görülen yavaşlamadan kaçınmanı sağlar.',
          evidence: 'moderate',
          refs: ['lim2010', 'vandongen2003'],
          experimentKind: 'consistent_sleep',
        },
        {
          id: 'ps-consistent-time',
          title: 'Her gün benzer saatte ölç',
          body: 'Düzenli bir ölçüm saati oturumlarını karşılaştırmayı kolaylaştırır.',
          evidence: 'moderate',
          refs: ['schmidt2007', 'blatter2007'],
        },
        {
          id: 'ps-quiet',
          title: 'Sessiz bir yerde, telefon sessizde',
          body: 'Bir çalışmada bildirimler zorlu bir görevde performansı böldü. Sakin bir an, oturumlarını birbirine daha çok benzetir.',
          evidence: 'limited',
          refs: ['stothart2015'],
          experimentKind: 'focused_work',
        },
        {
          id: 'ps-move',
          title: 'Gün içinde hareket et',
          body: 'Tek seferlik bir egzersizin ardından görev performansı ortalamada biraz daha iyiydi. Uzun vadeli kazanımlara dair kanıtlar karışık.',
          evidence: 'mixed',
          refs: ['chang2012', 'ludyga2020', 'ciria2023'],
        },
      ],
      weakEvidence:
        'Hız oyunları seni o oyunlarda hızlandırır, ama günlük işlere taşındığına dair kanıt az. Bu rehber takviye ya da "odak" ürünleri önermiyor.',
    },
  },

  cards: [
    {
      id: 'one-day',
      title: 'Tek bir gün neden az şey söyler',
      body: 'Kişi başına 100 günlük oturumun yapıldığı bir çalışmada gerçek iyi ve kötü günler küçüktü; değişimin çoğu andan ana oluyordu. Çok sayıda kısa oturumun ortalaması, tek bir oturumdan çok daha istikrarlı bir tablo verir.',
      refs: ['schmiedek2013', 'sliwinski2018'],
    },
    {
      id: 'baseline',
      title: 'Kişisel referans düzeyi nedir',
      body: 'Kişisel referans düzeyin, ilk oturumlarının ortasıdır; başlangıçta puanlar hızla yükseldiği için ilk alıştırma oturumu dışarıda bırakılır. İçgörüler’deki gün karşılaştırmalarının sıfır noktasıdır. Yalnızca kendi oturumlarından oluşur, başkalarınınkinden asla.',
      refs: ['bartels2010', 'leys2013'],
    },
    {
      id: 'practice',
      title: 'Alıştırma etkisi',
      body: 'Tekrarlanan testlerde puanlar, yalnızca görev tanıdık hâle geldiği için bir süre yükselme eğilimindedir. Başlarda yükselen bir çizgi beklenen bir şeydir ve tek başına yetenekte bir değişim anlamına gelmez.',
      refs: ['scharfen2018', 'scharfenBlum2018', 'bartels2010'],
    },
    {
      id: 'sleep-reaction',
      title: 'Uyku ve tepki süresi',
      body: 'Basit tepki görevleri, uykuya en duyarlı ölçümler arasındadır. Kısa geceler çoğunlukla ara sıra gelen çok yavaş yanıtlar ekler ve insanlar bunun ne kadar yansıdığını hafife alma eğilimindedir.',
      refs: ['lim2010', 'basner2011', 'vandongen2003'],
    },
    {
      id: 'time-of-day',
      title: 'Günün saati',
      body: 'Dikkat, bellek ve hız görevlerindeki performans iç saatle birlikte değişir; sabahçılar ve akşamcılar farklı saatlerde zirve yapar. Her gün benzer saatte ölçmek, ölçüm saatinden kaynaklanan değişkenliği azaltabilir.',
      refs: ['schmidt2007', 'blatter2007'],
    },
    {
      id: 'associations',
      title: 'İlişki, neden-sonuç değildir',
      body: 'Bir alışkanlıkla sonuçların arasındaki bir örüntü iki yönde de işleyebilir ya da ikisi de başka bir şeye eşlik ediyor olabilir. Medya kullanımı ve dikkat üzerine geniş araştırmalarda bile yön hâlâ belirsiz.',
      refs: ['uncapher2018', 'parryLeRoux2021'],
    },
    {
      id: 'brain-games',
      title: 'Beyin oyunları neden nadiren aktarılır',
      body: 'Bir görevi çalışmak o görevi ve bazen yakından ilişkili görevleri tutarlı biçimde iyileştirir. Derlemeler, kazanımların farklı görevlere ya da günlük hayata ulaştığına dair az kanıt buluyor; bu uygulamanın eğitmek yerine izlemesinin nedeni bu.',
      refs: ['simons2016', 'melbyLervag2016'],
    },
    {
      id: 'screens-attention',
      title: 'Ekranlar, çoklu görev ve dikkat',
      body: 'Aynı anda birçok medyayı birlikte kullananlar dikkat görevlerinde bazen daha düşük sonuç alıyor, ama pek çok çalışma fark bulmuyor ve toplu ilişki küçük. Hangisinin önce geldiği bilinmiyor; yakında duran bir telefon da yalnızca küçük ve belirsiz bir fark gösterdi.',
      refs: ['uncapher2018', 'parryLeRoux2021', 'parry2024'],
    },
  ],

  references: guideEn.references,
};
