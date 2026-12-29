# Store listing and release checklist (draft)

Nothing here is submitted. Creating developer accounts, paying fees and submitting are owner
decisions. Copy follows the product guardrails: no diagnosis, IQ, brain-health or causal claims,
no fear or streak language. Character limits are checked by `scripts/check-store-copy.py`.

## App Store (iOS)

| Field | Limit | English | Türkçe |
|---|---|---|---|
| Name | 30 | MINDINDEX | MINDINDEX |
| Subtitle | 30 | Track your own baseline | Kendi referansına göre takip |
| Promotional text | 170 | Short daily tasks for reaction, attention, working memory and processing speed, compared only with your own earlier results. Private, on-device, no account. | Tepki, dikkat, çalışma belleği ve işlem hızı için kısa günlük görevler. Yalnızca kendi önceki sonuçlarınla karşılaştırılır. Cihazında kalır, hesap gerekmez. |
| Keywords | 100 bytes | reaction time,attention,working memory,focus,cognitive,self tracking,n-back,routine,journal | tepki süresi,dikkat,çalışma belleği,odak,bilişsel,takip,günlük,rutin |
| Category | | Primary: Health & Fitness · Secondary: Productivity (owner decision) | |
| Age rating | | 4+ questionnaire answers: all "None" | |

### Description — English

MINDINDEX is a quiet way to see how your performance on a few short tasks moves from day to day —
beside your own earlier results, never compared with other people.

A daily check-in takes about four minutes:
• Reaction — how quickly you respond
• Attention — responding to the right signal and holding back on the wrong one
• Working memory — keeping recent items in mind
• Processing speed — matching symbols quickly

Each task has its own result in its own unit: milliseconds, correct answers per minute, or mistakes.
There is no total score. After about a week you also see where your earlier results lie. Days you skip stay as gaps; nothing is filled in.

Optionally log sleep, stress or screen time and see which patterns tend to go together in your own
data — shown as associations with their limits, not as causes. Mark the day
you change a habit and see your log before and after it side by side, and read an evidence-graded guide on what tends to affect each kind of task.

Private by design: no account, no ads, no tracking. Your data stays on your phone in an encrypted
database. Export or delete it any time, free.

MINDINDEX is not a medical device. It does not diagnose any condition or measure intelligence or
brain health.

### Açıklama — Türkçe

MINDINDEX, birkaç kısa görevdeki performansının günden güne nasıl değiştiğini sakin bir şekilde
görmeni sağlar. Karşılaştırma yalnızca kendi önceki sonuçlarınla yapılır, başkalarıyla asla.

Günlük ölçüm yaklaşık dört dakika sürer:
• Tepki — ne kadar hızlı yanıt verdiğin
• Dikkat — doğru işarete yanıt verip yanlış olanda durabilmek
• Çalışma belleği — son gördüklerini akılda tutmak
• İşlem hızı — sembolleri hızlıca eşleştirmek

Her görevin kendi biriminde bir sonucu vardır: milisaniye, dakikadaki doğru sayısı ya da hata sayısı.
Toplam puan yoktur. Yaklaşık bir haftadan sonra önceki sonuçlarının nerede olduğunu da görürsün.
Ölçüm yapmadığın günler boşluk olarak kalır; hiçbir şey uydurulmaz.

İstersen uyku, stres ya da ekran süresini kaydedip kendi verinde hangi örüntülerin birlikte
görüldüğüne bakabilirsin. Bunlar neden olarak değil, sınırlarıyla birlikte ilişki olarak gösterilir.
Bir alışkanlığını değiştirdiğin günü işaretleyip kayıtlarının öncesini ve sonrasını yan yana görebilir, her görevi neyin etkileyebileceğine dair kanıt düzeyi
belirtilmiş bir rehber okuyabilirsin.

Gizlilik temel ilke: hesap yok, reklam yok, izleme yok. Verilerin telefonunda şifreli bir
veritabanında durur. İstediğin zaman ücretsiz dışa aktarabilir ya da silebilirsin.

MINDINDEX tıbbi bir cihaz değildir. Herhangi bir durumu teşhis etmez, zekâ ya da beyin sağlığı ölçmez.

### App Privacy (nutrition label)

"Data Not Collected" — true for 0.1.0: no network requests, no SDKs that transmit data
(verified by code search 2026-12-14). Re-answer before adding analytics, crash reporting or sync.

### Review notes (for Apple)

No account or login. All data is local. Profile → "Show sample data" loads a labelled demo data set
so reviewers can see trends, insights and the guide without a week of check-ins. The app shows task
performance relative to the user's own baseline and makes no medical or diagnostic claim.

## Google Play

- Short description (80): see `check-store-copy.py` → EN "Short daily tasks, beside your own earlier results only. Private, on-device." / TR "Kısa günlük görevler, yalnızca kendi sonuçlarının yanında. Cihazında kalır."
- Full description: same as above.
- Data safety: "No data collected", "No data shared". Data encrypted at rest; user can request
  deletion in app.
- Content rating questionnaire: no violence, user content, gambling or location.
- Target audience: 18+ (avoids Families policy); owner decision.

## Release checklist

- [ ] Developer accounts (Apple 99 USD/year, Google 25 USD one-time) — owner
- [ ] Real-device timing check passes (`DEVICE_TIMING_PROTOCOL.md`)
- [ ] Privacy policy reviewed by a lawyer, contact and controller filled in, hosted at a public URL
- [ ] Turkish copy (app + guide) read by a native speaker
- [ ] Screenshots, 6.9" iPhone: the existing set ([`screenshots/`](screenshots/README.md)) shows the
      former MindIndex number and must be taken again (D-067)
- [ ] Screenshots, Android phone, plus English onboarding frames
- [x] Preview and production profiles configured with remote build numbering ([owner guide](BUILD.md))
- [ ] Owner links EAS project and verifies store identifiers and signing credentials
- [ ] Install and smoke-test iOS Simulator preview and Android preview APK
- [ ] Create App Store Connect record and verify installation through internal TestFlight
- [ ] Create Play Console app, upload first AAB manually and verify internal tester access
- [ ] TestFlight / Play closed testing with 5–10 people for 1–2 weeks
- [ ] Accessibility pass with VoiceOver / TalkBack and largest Dynamic Type
- [ ] Native Expo SQLite check of serialized writes (D-045, PR #10): on an iOS and an Android
      release build with SQLCipher, and on the web preview, run a demo reseed, a backup restore and
      a wipe while a log edit or session save is in flight. Confirm that both writes keep their data,
      that a failed reseed rolls back only demo rows, and that nothing logs "cannot start a
      transaction within a transaction". So far this is tested only with node:sqlite (tests/unit/demo/seedDemo.test.ts).
- [x] App icon, adaptive icon, light/dark splash (2026-12-14)
- [x] Unmeasured "verbal fluency" goal removed from onboarding
- [x] Dead analytics switch hidden until an SDK exists
