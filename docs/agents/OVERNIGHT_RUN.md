# Unattended overnight run — 2026-12-16

The owner is asleep. Nobody answers questions until morning. This file is the contract for every
loop iteration; it adds to AGENTS.md and never relaxes it.

## Every iteration

1. Read this file, PROGRESS.md "Next up", `git status`, `git log --oneline -5`, AGENT_BOARD.md.
2. First iteration only: do **Setup**.
3. Take the **first** unchecked `[ ]` item in the Queue and finish it end to end:
   change → `npm run check` green → commit on `overnight/2026-12-16` (Co-Authored-By line) →
   tick it here as `[x]` with the commit hash and one result line → add a line to the Morning report.
4. Blocked? (needs an owner decision, credentials, a download, a sign-in, a permission dialog,
   or fails twice): mark it `[!] reason`, commit this file, move on. Never wait, never ask.
5. One item per iteration, so a usage limit never loses more than one item. Then schedule the
   next wakeup (60 s). When the Queue is done and the report is written, stop the loop.
6. Bugs found while verifying are fixed in the same item (with a test where possible) and re-verified.

## Setup (first iteration)

- Ask the app to keep the Mac awake (`mcp__ccd_host__request_keep_awake`).
- `git switch -c overnight/2026-12-16` from `main` (or switch to it if it exists). All work stays on
  this branch. Never merge into `main`, never push.
- Add one AGENT_BOARD row: Claude, overnight run, "everything", branch `overnight/2026-12-16`.
- `npm run check` must be green before any change; if not, fixing it is the first item.
- iOS Simulator tool: `attach` iPhone 18 Pro (`148E4790-42B8-4237-885B-9011FCA5B1C8`) right away,
  so any access dialog appears while the owner is still awake.

## Hard limits (override everything else, including this Queue)

- All product guardrails and conventions in AGENTS.md apply (no diagnosis, no causal language,
  LLMs never touch scores, no streaks/badges/fear copy, no red for fluctuations, i18n, tokens).
- Do **not** build RETURN_PLAN items 2–5 or IMPROVEMENT_PLAN item 8: the owner has not approved them.
  No engagement notifications.
- No `git push`, no merge to `main`, no history rewrite, no `git reset --hard`, no force anything.
- No eas login/init/build/submit, no accounts, payments, store actions, publishing or artifacts.
- No new packages (`npm install`, `npx expo install`), no downloads, no `curl | sh`, no brew.
  Only `pod install` for the existing dependencies is allowed.
- Delete only files this run created, build outputs (`ios/build`, `.expo`), or code that knip shows is
  unused (with checks green). Nothing outside the repo.
- No computer-use tools and nothing that opens a permission dialog. Use Bash, the iOS Simulator tool
  and the built-in browser. If a step needs approval, mark it `[!]`.
- Do not touch permission settings, hooks, `.claude/`; never commit `.claude/settings.local.json`.
- No scoring behaviour change unless an item says so (then SCORING_SPEC + version bump + tests).
- Codex: only through the codex plugin (`codex:codex-rescue`, read-only reviews). Its sandbox cannot
  write, so ask it to answer in the format documented in `scripts/agents/apply-codex-answer.py`, then
  run that script with `dry`, then `apply`. It refuses paths outside the repository; edits to
  `.github/`, `scripts/`, `.claude/` or the package manifests need `--allow-protected` after review. Give writing-heavy items to Codex to save Claude usage.
  Requests are never delegated back and forth.
- Screenshots that show a bug or its fix go to `docs/agents/overnight-shots/` (at most 15, not committed).
- At the end: `xcrun simctl shutdown all`, stop every dev server this run started.

## Queue (in this order; if usage runs short, skip D, then C)

### A. Native verification — none of this has run on iOS yet
- [x] A1 (setup commit) `cd ios && pod install` (expo-application was removed). Metro in the background
  (`npx expo start --port 8081`, reuse it if running). Build and launch:
  `LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 CI=1 npx expo run:ios --no-bundler --device 148E4790-42B8-4237-885B-9011FCA5B1C8`.
  Result: pods installed, build + install OK; the first open timed out while the simulator was still
  booting (8 GB Mac). After one simulator reboot `simctl launch` worked and the JS bundle loaded; the
  app then stayed on the launch mark (checked in A2).
- [x] A2 Storage: fresh install opens the encrypted DB and migration v6 runs; an experiment's
  if-then plan and set-up steps survive an app relaunch.
  Result: the existing install's DB file is encrypted (no `SQLite format 3` header) and opens; a new
  "More reading" experiment with the example if-then plan, one set-up step ticked on creation and one
  more on the experiment screen kept all three after `simctl terminate` + relaunch (v6 columns work).
  Not done: a true fresh install (uninstalling would delete simulator app data outside the repo).
  Seen: every tap takes 2-5 s to show on this 8 GB Mac with a debug build (not judged as an app bug).
- [x] A3 Onboarding in EN and TR: no blank screen (the web "repaint" suspicion). Demo mode → "back to
  my data" shows onboarding without a reload. Turkish İ not clipped.
  Result: onboarding renders natively in EN and TR (all 8 TR steps walked); no blank screen. With demo on,
  /onboarding shows the demo notice and "Kendi verilerime dön" turns demo off and shows step 1 at once.
  İ in serif titles ("İlk oturumuna hazır mısın?") and body text keeps its dot, not clipped. Left the app
  in Turkish. Seen: a dev-only LogBox "Open debugger to view warnings" toast (Metro log not readable here).
- [x] A4 Weekly review (D-037): turn the weekly reminder on; confirm in the simulator log that one
  dated request for Monday 09:00 exists and the old Sunday one is gone; an empty week schedules none.
  Tap routing with `xcrun simctl push` and a payload carrying the same data: warm start, cold start
  (terminate first), and with demo mode on. Each opens the dated completed week.
  Result: switching "Haftalık özet" on (no iOS permission prompt; already granted) left exactly one pending
  request in the simulator's UserNotifications store: id `mindindex.weekly-summary`, non-repeating, fires
  Mon 21 Dec 09:00 (request 00:48:05 + 461515 s), data `{route:'/week', start:'2026-12-14'}`; no Sunday
  repeating request (the store was empty before, so "old one gone" could not be shown on this device).
  Empty week -> none: only covered by unit tests (this data has activity in the week of 14 Dec).
  `simctl push` with `body:{route:'/week',start:'2026-12-07'}`: warm start, cold start (terminated first)
  and demo on each opened "7 Aralık haftası" (7-13 Ara); in demo it shows demo data with the badge.
  Weekly reminder left on; demo turned back off.
- [x] A5 Backup: export works; the restore screen's native file picker opens and cancels cleanly.
  If a file cannot be fed to the picker without a dialog, mark the rest `[!]`.
  Result: Profile -> "Ham verileri dışa aktar (JSON)" opens the iOS share sheet with a 31 KB JSON file;
  tapping outside closes it with no error. Bug fixed: the file name used the UTC date (at 00:54 local on
  16 Dec it said 2026-12-15); it now uses the local date like the PDF report. Restore -> "Dosya seç" opens
  the Files picker; X cancels back to the start state with no error. Feeding a real file to the picker
  was not attempted (the simulator's Files is empty; parsing and preview are covered by unit tests and B2).
- [x] A6 PDF export renders and the share sheet opens (then cancel).
  Result: Profile -> "Raporu dışa aktar (PDF)" renders in about 10 s on this simulator, then the share sheet
  shows `mindindex-report-2026-12-16` (local date), PDF, 61 KB, with a thumbnail of a page with a heading
  and tables. Tapping outside closes it with no error. The full-page preview did not open from the
  thumbnail, so the page content was only seen as a thumbnail (content is covered by buildReport tests).
- [x] A7 Light and dark appearance; Geist and Instrument Serif load natively.
  Result: Açık / Koyu switch at once (status bar content flips too); Sistem follows the simulator's
  light/dark change live. Today and Profile read well in both, with no stray hard-coded colours seen.
  Instrument Serif renders natively on titles and figures (Profil, İyi akşamlar, Haftan, 111) and Geist on
  body text, which differs visibly from the SF status bar. "İyi akşamlar" at 01:00 is intended
  (greetingKey: before 05:00 = evening). Left on Koyu as found; simulator appearance back to light.
- [x] A8 Dynamic Type: `xcrun simctl ui <UDID> content_size accessibility-extra-extra-extra-large`, then
  check Today, a task run, result, lifestyle log, week, restore, experiments. Fix clipped or overlapping
  text (no fixed heights). Set it back to `large`.
  Result: at accessibility-extra-extra-extra-large two bugs fixed. (1) Screen titles (Instrument Serif)
  scaled without a cap, so "İyi akşamlar" filled the screen and broke mid-word ("akşam / lar"): new
  `fontScaleCap` caps title/cover/statement at 1.5× (figures stay 1.3×, Geist text uncapped) + test.
  (2) Stepper value "Kaydedilmedi" broke mid-word between − and +: now one line that shrinks to fit
  (min 0.5×). Also the reaction-time demo boxes use minHeight instead of a fixed 120 pt. Checked after the
  fix: Today, week, restore, experiments, lifestyle log, task detail; nothing clipped, buttons grow with
  their text. Not checked at this size: an active task run and a result screen (no scored run yet; the
  runs are slow to drive on this simulator). Content size set back to `large`.
- [!] A9 One full daily run through the UI → result → Today updates. A single-task practice run
  shows the practice note and does not count.
  Blocked (daily run): taps on this 8 GB Mac reach the simulator 1–5 s late, while the response windows
  are 1.5 s and a daily run has 100+ timed trials over four tasks, so a UI-driven run would only record
  misses and false starts (not a real check of result → Today). Needs a manual run on a device or a fast
  simulator. Done (single-task practice): Tepki practice run started from the UI and left untouched; the
  result shows the practice note ("Alıştırma turu… hiç sayılmaz"), the task as "Puanlanmadı" (too few
  valid trials) and Today still says 0 / 8 gün. That practiceNote and tasks.singleBody still say
  "başlangıç ölçüne" (left for B4). One practice session was added to the simulator data.

### B. Quality
- [x] B1 `npm run lint:unused`: remove truly dead exports and types (~38 + ~43), keep what tests use.
  Result: Codex wrote the patch (read-only), applied with apply-codex-answer.py (60 edits, dry run clean).
  80 of 82 knip findings gone: `export` dropped where a symbol is still used in its file, unused
  re-exports removed from the scoring-engine/statistics barrels, four dead declarations deleted
  (`duration` token, `__setDictionary`, `formatTime`, `DEFAULT_EVENING`). Left on purpose: two exports in
  scripts/agents/resolve-claude-bin.mjs (bridge tooling). No scoring values changed. Lint warning that
  followed (REMINDER_ROUTES only used as a type) fixed with a plain union type. Lint clean, 469 tests.
- [x] B2 Screen tests if missing: /week (empty, logs-only, calibrating, scored) and /restore
  (invalid file, preview, demo refusal).
  Result: Codex wrote tests/screens/week.test.tsx (5) and restore.test.tsx (4); all passed first run.
  Finding: /restore has no demo-mode refusal. It rejects files with demo records, allows a personal
  backup in demo mode and switches demo off after restoring. Tests cover that; owner decision whether
  restore should refuse while demo mode is on.
- [x] B3 Accessibility pass in code: role + label on every interactive element, 44 pt targets,
  Reduce Motion respected.
  Result: Codex patch, applied with the applier (30 edits in 15 files, dry run clean). Switch role/state +
  hitSlop on Toggle, radio semantics in DailyCheckIn and new experiment, loading feedback on Button/States,
  44 pt minimums on About and Lifestyle controls, localized labels for the language options and the
  attention fixation cross (en + tr), and Reduce Motion now disables screen transitions in the guide and
  experiments stacks. No task timing or scoring change. 478 tests, lint clean. Not re-checked on the simulator.
- [x] B4 Turkish terminology (görev / test / oturum / tur): Codex proposes a glossary and the edits;
  apply them; keep the glossary in `docs/TR_GLOSSARY.md`. Never change the meaning of guide text.
  Result: Codex's glossary answer applied (24 replacements in src/i18n/tr.ts + docs/TR_GLOSSARY.md):
  "test" -> "görev"/"ölçüm" for app tasks, "başlangıç ölçüsü/düzeyi" -> "referans düzeyi" (incl. the practice
  note seen in A9), recalibrate -> "Referans düzeyini yeniden oluştur". Medical disclaimers ("tıbbi bir
  test değildir"), "test edilmiş örüntüler" and all guide.* text left unchanged. 478 tests. Long labels
  not re-checked at large Dynamic Type on the simulator.

### C. Phase A (approved)
- [x] C1 Reliability thresholds section in SCORING_SPEC (Codex drafts). Documentation only; if it
  would change scores, stop at the document and list it for the owner.
  Result: SCORING_SPEC §9.8 added (Codex draft): table of every threshold already in code with its source,
  plus "evidence still needed". Documents existing behaviour under score-1.5.0; no score change, no version bump.
- [x] C2 Pilot protocol draft `docs/PILOT_PROTOCOL.md`, marked "draft, needs owner and legal review".
  No recruiting, no contact with anyone.
  Result: docs/PILOT_PROTOCOL.md (191 lines, Codex draft) headed "Draft — needs owner and legal review";
  forbids recruitment/contact until owner, legal, independent and ethics approval; no diagnosis, no norms,
  no causal conclusions.
- [x] C3 Device timing tool (dev-only screen) following `docs/release/DEVICE_TIMING_PROTOCOL.md`;
  check it on the simulator and say that simulator timing is not device timing.
  Result: Codex wrote src/core/timing/timingProtocol.ts (+13 unit tests), dev-only route /dev/timing
  (Redirect when !__DEV__, no release navigation) and a screen test; en + tr strings (tr demo wording fixed
  to "örnek veri modu"). Missing timing stays missing; first five full batteries per installation count as
  normal runs (no power-mode metadata is stored); frame stability is left to manual review. Simulator: the
  screen opens and shows the fixed note that simulator/web timing is not device timing. The app was found in
  English / Light / demo mode (not changed by this run), so only the demo branch was seen. 497 tests.

### D. Slice 2, IMPROVEMENT_PLAN items 5–7 only (each its own commit; the owner may drop any)
- [x] D1 Item 7: lifestyle insights from `analyzeAssociationsWithLifestyle`, with n, uncertainty,
  empty states, association-only wording.
  Result: Codex patch (28 edits). Insights opts into the combined analysis (lifestyle-only dates included,
  no src/core change); each finding shows paired days, ρ, q and a fixed limitations line; incomplete
  comparisons show their own remaining days; empty state without logs; demo badge kept. +10 tests (507).
  Seen on the simulator with demo data (Turkish). Owner note: Today/Guide/PDF still use the domain-only
  family, so q values can differ between Insights and those screens.
- [x] D2 Item 5: question-specific readiness.
  Result: one Codex answer for D2+D3 (52 edits; one stray character in an anchor fixed before applying).
  The pinned question shows paired days vs minimum, days still needed, which input is missing (task
  score, habit log, both, or on different days) and the variation state; no new statistics.
- [x] D3 Item 6: onboarding goal sets the suggested question; remove unused questions.
  Result: goal -> suggested question (focus/digital: video, performance: stress, routine: sleep), shown in
  onboarding, Insights and lifestyle when nothing is pinned; never overwrites a pin; off in demo. The
  onboarding habits estimates step (stored/exported only, used nowhere) was removed, so onboarding is 7
  steps; saving no longer overwrites an existing profile. All four research questions are kept (tests use
  them). 524 tests, lint clean. Not checked on the simulator. Owner: confirm removing the habits step.

### E. Wrap-up (always last, even if items above are blocked)
- [x] E1 `npm run check`, `npm run lint`, `npx expo-doctor`; simulator shut down; dev servers stopped;
  board row removed; PROGRESS.md and CHANGELOG.md updated on the branch.
  Result: 524 tests, lint clean, expo-doctor 20/20. Simulator shut down. The only dev server (Metro on 8081,
  started 23:54 before this run) was left running. Board row removed; PROGRESS.md session + Next up and
  CHANGELOG.md updated.
- [x] E2 Morning report below, **in Turkish**: done items with hashes, bugs found and fixed, blocked
  items and why, decisions for the owner, and how to review
  (`git log --oneline main..overnight/2026-12-16`, `git diff --stat main...overnight/2026-12-16`).
  Then stop the loop.

## Morning report

### Özet
Gece çalışması bitti. Kuyruktaki 23 maddenin 22'si tamam; 1 madde (A9'un günlük ölçüm kısmı) takıldı.
Dal: `overnight/2026-12-16` (main'e birleştirilmedi, push yapılmadı). 18 commit, 74 dosya. Son durum:
524 test geçiyor, lint temiz, expo-doctor 20/20. Kodun çoğunu Codex (salt okunur) yazdı; Claude her yamayı
önce deneme modunda, sonra gerçekten uyguladı, testleri çalıştırdı ve commit etti.

### Biten maddeler
- A1 `2d4fba4` iOS derleme ve açılış · A2 `d1039fd` şifreli depolama · A3 `bc26934` onboarding EN/TR, örnek
  veriden çıkış · A4 `82219cc` haftalık özet bildirimi ve dokunma yönlendirmesi · A5 `ca84972` JSON dışa
  aktarma ve geri yükleme seçicisi · A6 `2f48d88` PDF raporu · A7 `953b7cc` açık/koyu/sistem görünümü ve
  yazı tipleri · A8 `50d3d01` en büyük yazı boyutu · A9 `dd2b2ab` alıştırma turu (kısmen, aşağıya bak)
- B1 `d22257d` ölü kod temizliği · B2 `69a3921` Haftan/Geri yükle ekran testleri · B3 `2b097fd`
  erişilebilirlik · B4 `b652aec` Türkçe terimler ve docs/TR_GLOSSARY.md
- C1+C2 `f7b71cd` SCORING_SPEC §9.8 ve docs/PILOT_PROTOCOL.md taslağı · C3 `37b220a` /dev/timing ekranı
- D1 `ac6e707` İçgörüler'de yaşam tarzı ilişkileri · D2+D3 `7179953` soruya özel hazırlık, hedefe göre
  önerilen soru · E1 `8defb33` son kontroller

### Bulunan ve düzeltilen hatalar
1. JSON dışa aktarma dosyası UTC tarihiyle adlandırılıyordu; gece yarısından sonra bir gün gerideydi (A5).
2. En büyük yazı boyutunda ekran başlıkları sınırsız büyüyüp kelimeyi ortadan bölüyordu ("akşam / lar") (A8).
3. "Kaydedilmedi" değeri eksi/artı düğmeleri arasında ortadan bölünüyordu (A8).
4. Tepki görevinin tanıtım kutuları sabit yükseklikteydi (A8).
5. Ölü kod temizliğinden sonra çıkan lint uyarısı (B1); Türkçe "demo modu" yazımı "örnek veri modu" yapıldı (C3).

### Takılan madde
- A9, tam günlük ölçüm: bu 8 GB Mac'te dokunuşlar simülatöre 1–5 sn geç ulaşıyor; görevlerin yanıt penceresi
  1,5 sn. Arayüzden yapılan bir ölçüm yalnızca kaçırılmış deneme kaydederdi. Telefonda elle denenmeli.
  Tekli alıştırma turu ise doğru çalışıyor (alıştırma notu görünüyor, Bugün ekranı değişmiyor).

### Senin kararını bekleyenler
1. Onboarding'deki alışkanlık tahmini adımı kaldırıldı (hiçbir yerde kullanılmıyordu, D3). Kalsın mı?
2. Örnek veri modundayken kişisel yedek geri yüklenebiliyor ve sonrasında örnek veri modu kapanıyor; yalnızca
   örnek kayıt içeren dosya reddediliyor (B2). Örnek veri modunda geri yükleme tamamen reddedilsin mi?
3. İçgörüler yeni birleşik ilişki hesabını, Bugün/Rehber/PDF eski hesabı kullanıyor; aynı ilişkinin q değeri
   ekranlar arasında farklı çıkabilir (D1). Hepsi aynı hesaba geçsin mi?
4. Örnek veri modunda haftalık bildirime dokununca haftanın örnek verisi açılıyor (A4). Böyle kalsın mı?
5. "Bu cihazdaki tüm verileri sil" satırı uyarı rengi (amber) kullanıyor; AGENTS.md uyarı rengini teknik
   sorunlara ayırıyor.
6. StorageGate: şifre anahtarı kaybolursa ne olacağı hâlâ karar bekliyor (yayından önce kapanmalı).

### Ne doğrulanmadı
- Gerçek telefonda hiçbir şey; temiz kurulum; tam günlük ölçüm akışı; etkin görev ve sonuç ekranı en büyük
  yazı boyutunda; B3, B4, D2/D3 değişiklikleri simülatörde.
- Simülatör zamanlaması cihaz zamanlaması değildir; zamanlama için yayın sürümü + gerçek iPhone gerekir.

### Bırakılan durum
- Simülatör kapatıldı. 8081'deki Metro sunucusu bu çalışmadan önce açılmıştı, açık bırakıldı.
- Simülatörde test verisi: "More reading" deneyi, bir alıştırma oturumu, haftalık hatırlatıcı açık. Gece
  boyunca uygulama dili/teması/örnek veri ayarı bu çalışma dışında değiştirildi (senin denemelerin olabilir).

### Önerilen sıradaki adım
Yeni özellik yerine: yayın sürümünü kendi iPhone'unda bir hafta kullan, DEVICE_TIMING_PROTOCOL.md'yi uygula,
yukarıdaki kararları ver, sonra dalı main'e birleştirmeyi düşün.

### Nasıl incelenir
```bash
git log --oneline main..overnight/2026-12-16
git diff --stat main...overnight/2026-12-16
```

### Madde notları
- A1: pod install, iOS derlemesi ve kurulum başarılı; ilk açılış simülatör açılırken zaman aşımına uğradı,
  simülatör bir kez yeniden başlatılınca uygulama açıldı ve JS paketi yüklendi.
- A2: şifreli DB açılıyor; deneyin if-then planı ve kurulum adımları uygulama kapatılıp açılınca korunuyor.
  Temiz kurulum denenmedi (simülatördeki uygulama verisini silmek gerekirdi).
- A3: onboarding iOS'ta EN ve TR'de boş ekran olmadan açılıyor; örnek veri → "Kendi verilerime dön" yeniden
  yükleme olmadan onboarding'i gösteriyor; Türkçe İ kesilmiyor. Geliştirici modunda bir LogBox uyarısı görüldü.
- A4: haftalık özet açılınca tek bir tarihli istek (21 Ara Pzt 09:00, 14 Ara haftası) kuruluyor, Pazar tekrarı yok.
  Bildirime dokunma sıcak, soğuk başlangıçta ve örnek veri modunda tarihli haftayı açıyor. Boş hafta yalnızca
  birim testleriyle doğrulandı.
- A5: JSON dışa aktarma paylaşım sayfasını açıyor ve iptal temiz. Hata düzeltildi: dosya adı UTC tarihini
  kullanıyordu (gece yarısından sonra bir gün geride); artık yerel tarih. Geri yükleme seçicisi açılıp iptal
  ediliyor; gerçek bir dosya seçiciye verilmedi.
- A6: PDF raporu yaklaşık 10 sn'de oluşuyor; paylaşım sayfası yerel tarihli 61 KB'lık PDF'i gösteriyor, iptal
  temiz. Sayfa içeriği yalnızca küçük önizlemede görüldü.
- A7: açık, koyu ve sistem görünümü doğru çalışıyor; Instrument Serif ve Geist iOS'ta yükleniyor.
- A8: en büyük yazı boyutunda iki hata düzeltildi: ekran başlıkları sınırsız büyüyüp kelimeyi ortadan bölüyordu
  (artık en çok 1,5 kat); "Kaydedilmedi" değeri eksi/artı düğmeleri arasında bölünüyordu (artık tek satır,
  sığmazsa küçülür). Etkin görev ve sonuç ekranı bu boyutta denenmedi.
- A9 [!]: tam günlük ölçüm arayüzden yapılamadı: dokunuşlar 1–5 sn gecikiyor, yanıt penceresi 1,5 sn. Telefonda
  elle denenmeli. Tekli alıştırma turu doğru: alıştırma notu görünüyor, Bugün ekranı değişmiyor (0 / 8 gün).
- B1: kullanılmayan dışa aktarımlar temizlendi (knip bulgularının 80/82'si; kalan ikisi bilerek bırakılan köprü
  betiği). Yamayı Codex yazdı, ben uyguladım ve doğruladım. Puanlama değerleri değişmedi.
- B2: Haftan (5) ve Geri yükle (4) ekran testleri eklendi (Codex yazdı). Karar: örnek veri modunda geri yükleme
  reddedilmiyor, yalnızca örnek kayıt içeren dosya reddediliyor.
- B3: erişilebilirlik düzeltmeleri (Codex yazdı): anahtar rolleri, radyo düğmesi anlamları, 44 pt hedefler,
  dil ve odak artısı etiketleri, Hareketi Azalt açıkken ekran geçişleri kapalı. Simülatörde yeniden bakılmadı.
- B4: Türkçe terimler tek tipe getirildi ("referans düzeyi", görevler için "görev/ölçüm"); sözlük
  docs/TR_GLOSSARY.md'de. Rehber metinlerine ve tıbbi uyarılara dokunulmadı.
- C1/C2: SCORING_SPEC'e güvenilirlik eşikleri bölümü (§9.8, yalnızca mevcut kuralların belgesi) ve
  docs/PILOT_PROTOCOL.md taslağı (sahip ve hukuk incelemesi gerekli; kimseyle iletişim yok) eklendi.
- C3: yalnızca geliştirici modunda açılan /dev/timing ekranı (Codex yazdı); simülatör zamanlamasının cihaz
  zamanlaması olmadığı ekranda yazıyor. Gerçek ölçüm için yayın sürümü ve gerçek telefon gerekli.
  Not: uygulama İngilizce, açık tema ve örnek veri modunda bulundu; bu ayarları bu çalışma değiştirmedi.
- D1: İçgörüler'de günlük kayıt ilişkileri (Codex yazdı): eşleşen gün sayısı, ρ, q ve "neden-sonuç göstermez"
  notu; eksik karşılaştırmalarda kalan gün sayısı. Karar: Bugün/Rehber/PDF eski hesap ailesini kullanıyor,
  q değerleri ekranlar arasında farklı olabilir.
- D2/D3: seçili soru için hazırlık durumu (kaç eşleşen gün, hangi veri eksik) ve onboarding hedefine göre önerilen
  soru (Codex yazdı). Onboarding'deki hiçbir yerde kullanılmayan alışkanlık tahmini adımı kaldırıldı;
  onayını bekliyor. Simülatörde bakılmadı.
