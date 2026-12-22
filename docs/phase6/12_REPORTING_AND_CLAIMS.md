# Phase 6: descriptive reporting, abstention and the claim matrix (proposal v0.1)

> **Amended in session 10 (2026-12-22, review S9):** two references and wording (§3), index defect (§3), attempts and experiments (§6), conclusion text (§10). Record: `reviews/S9-response.md`.

**Status.** Session 9, 2026-12-22, for independent review. **Architecture on paper. Nothing is implemented, and every change of the app needs its own owner decision.** It builds on `compare-1.0.0` and the descriptive Insights of Phase 5 (D-057, branch `claude/phase5-w1`).
Labels: [F] code, [M] calculation (`corrections_s9.out` H), [D] derivation, [J] judgment, [U] unknown.

## 1. Principles

1. Say what was observed, with its conditions. Observations are always true and need no model.
2. Every step up the ladder in §2 needs its own evidence. A lower step never borrows words from a higher one.
3. If a condition fails, say which one. "Not enough data" is a result.
4. No statement about today is made from an average, and none about a period from one day.
5. Prefer a comparison people can check themselves over a model they must trust.

## 2. Six levels

| Level | Example | Needs | Today |
|---|---|---|---|
| 1 Observed score | "Median 312 ms from 14 of 15 signals; 1 missed" | A usable session | **Yes** |
| 2 Against your own reference | "Slower than on 12 of your 14 reference days" | 14 reference days on the same task version and phone | **Yes, as a rank** (§3) |
| 3 Recent change | "This week's median is 9 ms above last week's (5 and 6 days)" | Enough days in both periods, both numbers shown | **Yes, as a description** |
| 4 Larger than measurement variability | "More than two sessions of an unchanged person usually differ" | Session error with its interval, from P1-R, checked in P1-V | **No.** Unknown for every task |
| 5 Association | "Goes together with …" | A design and a method that pass a written validation | **No.** Closed in Phase 3, not reopened by Phase 6 |
| 6 Cause | "Because of …" | A randomized design for this person or a valid transfer from others | **No, and not planned** |

## 3. Level 2: rank instead of bands

**Now** [F]: z = (score − reference median) / scale, with labels at ±1. An unchanged person is "below usual" on 16 to 18% of the days per task; for the index the same words mean something else (`08` v0.2 §5). The scale can collapse to a floor, where one single answer decides (PSY-2).

**Proposal:** count on how many of the 14 reference days the score was better, equal or worse.

- **No scale, no floor, no normal distribution.** It works for coarse and for capped scores: at the ceiling it says "as on 9 of your 14 days".
- **Known meaning** [D]: if today is exchangeable with the reference days, it is worse than all 14 with probability at most 1/15 = 6.7%; with 30 reference days 3.2%.
- **The 1/15 is an average over possible references.** For one person with *their* frozen reference it can be much larger: even without any change, 5% of the references leave 19% or more of all later days below their lowest day [M]. So a rank never triggers a message.
- **Practice breaks it too** [M]: a rise of 0.5 SD after the reference puts a day above at least 11 of 14 days in 44% instead of 27% of the cases.
- **Two references for two questions** (review S9 §6):

| Reference | Question | Conceals |
|---|---|---|
| **Recent: the last 14 usable days, without today.** Default | How does today compare with lately? | Slow lasting change |
| **Dated: a fixed earlier period.** Only on the history screen, always with its dates | How does this compare with March? | Practice, unless said |

  Both only within the same task version, scoring version and phone.
- **Words:** no "usual range". The middle half leaves out about half of all ordinary days. Instead: "Middle half of your last 14 recorded results: 280 to 315 ms." / "Son 14 kaydının ortadaki yarısı: 280–315 ms." No colour, arrow or alert outside it.
- **Limit** [M]: slow waves in the real level break this. In an unfavourable example the 6.7% become 8%, 12% or 17% if 10, 30 or 50% of the daily variance is persistent. So "the lowest so far" is a fact about the list of days and **not** a signal of change.
- It is checkable by hand and needs no unit. The difference in the task's own unit stands beside it.
- **Price:** size is lost in the rank, steps are coarse, and a frozen reference grows old (practice). The date of the reference is shown.
- With four tasks "worst of 15" can still appear about 8 times a month in somebody unchanged. So it is stated quietly, without colour or notification.

**The index has one more defect** (review S9 §9.2, confirmed in `scores.ts`): it accepts three tasks. With results 0, 0, 0 and +2 it is 105; if the first task is missing the next day and nothing else changes, it is 107.
The ±1 band labels, the shaded "usual range" and the caption "10 points is about one typical swing" would go. **The composite index gains nothing from this and stays experimental or is dropped** (AN-7) [J].

## 4. Averages

**A window changes the question.** The mean of seven days describes these seven days. It is no better thermometer for today.

| State share q, persistence ψ | Error of today's score as an estimate of today's lasting part | Error of the 7-day mean for the same thing | SE of the 7-day mean as an estimate of the long-run level | The same if days are wrongly taken as independent |
|---|---|---|---|---|
| 0, – | 1.00 | 0.38 | 0.38 | 0.38 |
| 0.5, 0.3 | 0.71 | 0.70 | 0.44 | 0.38 |
| 0.5, 0.8 | 0.71 | 0.57 | 0.63 | 0.38 |
| 0.7, 0.8 | 0.55 | **0.63** | 0.70 | 0.38 |

SDs of one daily score [M]. Which row applies to MindIndex is unknown.

- **Useful for:** "how was my week", comparison of two periods, less attention to single days.
- **Conceals:** one bad day, a change in the middle, which days are missing, weekdays against weekends.
- **Serial dependence:** a limit for the weekly mean computed as if days were independent is left by an unchanged person in 26% instead of 5% of the weeks (q 0.5, ψ 0.8). **No interval around a weekly mean is shown until the persistence is known.**
- **Rules:** median and not mean; number of days and missing days always beside it; at least 3 days as now [F] (an engineering value); calendar weeks and months, no sliding window that changes daily; the label names the period and never "you now".

| View | Content |
|---|---|
| Today | Levels 1 and 2 per task |
| Week | Median, lowest and highest day, days with a result, against the week before (level 3) |
| Month | Median per week as four or five points, days with a result, changes of phone or task version |
| Reference | Its 14 days, dates, median, middle half |

**Practice.** No adjusted scores. An adjustment needs a curve nobody has estimated and would turn an observation into a model. Instead: "early sessions often improve as the task becomes familiar", and the reference dates.

## 5. Uncertainty people can feel

1. **"One answer more or less would change this result by …"** Exact, personal, no assumption: for example 0.6 d′ in the 2-back or 1.3 per minute in the symbol task [M].
2. The spread of the 14 reference days as points, not as a band.
3. For reaction time the middle half of the single times.

No percentages of confidence, no "margin of error", no interval for the person's "true" value before P1-R.

## 6. States and abstention

| Condition | Shown | Withheld |
|---|---|---|
| Fewer than 14 reference days (from 7: provisional) | Raw results; "Establishing your baseline (9 of 14 days)" | Level 2 (provisional: marked), 3 |
| Session not usable | Which rule failed, neutral tone | Everything else for that session |
| Timing fair or poor, or many times flagged | Result with a note (reaction: no result if poor); the reason names the phone and never the person | Levels 2 and 3 for reaction time. **On the one phone tested this was every reaction session** |
| Missed signals in the reaction task | Their number beside the median (today only in the opened breakdown) | Level 2 if fewer than 12 of 15 were answered [J] |
| New phone, system version or task version | Marker; new series | Comparisons across the marker |
| Unusual hour, noise, interruption | Note | Nothing; the reader decides |
| Fewer than 3 days in a period | Number of days | Level 3 |
| Attempts without a usable result | Shown beside every period: "7 attempts, 5 usable, 1 unfinished, 1 not usable". Only surviving sessions make a history look better than it was | Nothing |
| Before/after experiments (7 to 28 days, no random order) | Plan, own notes, days followed | **Difference of test scores and "most days were above".** Practice of 0.1 units a day alone gives 1.4 units between two 14-day periods. Removal approved (D-P6-11) |
| Practice still visible (`settling`, `persisting`) | Note | Level 3 against the reference |
| Level 4 to 6 | — | Always, for now |

Withholding is stated in one sentence and never as a fault of the person.

## 7. What can be useful and engaging without overclaiming [J]

1. **Your own log with context:** how did this week look, with sleep, hour and setting beside it, without a verdict.
2. **Inside a result:** which signals were missed, speed at the start and the end, slips after no-go signals. The breakdown that exists already is a good base.
3. **Fair conditions:** "Your reference days were mostly at 9 to 11. Today was 22:40."
4. **Own questions as experiments without a verdict:** two groups of days side by side, with the fixed sentence that it tests nothing.
5. **Learning:** short explanations why results vary, what one answer changes, what the tests cannot show.
6. **Milestones for taking part and never for scores.**

What no calculation can say: whether people come back for this. That is a question for product research with its own approval.

## 8. Claim matrix

Status: **A** allowed as a description, **C** conditional on future validation, **X** excluded.

| # | Statement | Measurement | Data needed | Assumptions | Evidence | Uncertainty | Known limits | Shown when | Withheld when | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Today's result and counts | Trials of one session | 1 usable session | Clock works | Code, tests | One-answer step | Phone latency inside times | Session usable | Rule of validity fails | **A** |
| 2 | Rank among the reference days | Daily score | 14 days, same version and phone | None for the count itself | [D] | 1/15 if exchangeable | Coarse; old reference | 14 days | §6 | **A** |
| 3 | Difference to the reference in task units | Same | Same | None | Arithmetic | Step size, spread of the days | Practice | Same | Same | **A** |
| 4 | Week's median and range | Daily scores | ≥ 3 days | None | Arithmetic | Number of days | Missing days, weekdays | ≥ 3 days | Fewer | **A** |
| 5 | This week against last week | Same | ≥ 3 days each | None | Arithmetic | Both numbers of days | Ordinary variation is unknown | Both ≥ 3 | Marker between them | **A** |
| 6 | Two groups of days (`compare-1.0.0`) | Score and own log | ≥ 7 days each | None for the description | D-057 | Quartiles | Confounding, order within a day, choice of the question | Both ≥ 7 | Fewer | **A** |
| 7 | Conditions differ from usual (hour, phone) | Metadata | Reference hours, phone | Clock, device id | Code | — | Setting is self-reported | Differs | Unknown | **A** |
| 8 | Results improved over the first weeks | Session number | ≥ 14 days | — | PSY-6 | — | Practice and change look alike | Trend rule of the baseline | — | **A**, with "practice is a common reason" |
| 9 | Change beyond measurement variability | Daily scores | Session error of the task | No change between repeats | None yet | MDC95 with interval | [U] | After P1-V | Now | **C** |
| 10 | Trend of the level over months | Weekly medians | ≥ 90 days | Practice flat, same phone | None yet | Persistence | Drift of phone or form | After P1-R | Now | **C** |
| 11 | Exposure goes together with scores | Score, log | — | No hidden cause | Negative (Phases 1 to 6) | — | §2 of `11` | — | Always | **X** |
| 12 | Exposure causes a change | — | Randomisation | — | None for this product | — | `09` v0.2 | — | Always | **X** |
| 13 | Cognitive ability, brain health, illness, decline, comparison with others | — | — | — | None | — | Guardrails in AGENTS.md | — | Always | **X** |

## 9. Wording

| Level | Appropriate, English | Appropriate, Turkish | Not appropriate |
|---|---|---|---|
| 1 | "Median 312 ms. You answered 14 of 15 signals." | "Ortanca 312 ms. 15 işaretin 14'üne yanıt verdin." | "Your brain was fast today." / "Beynin bugün hızlıydı." |
| 1 | "One answer more or less would change this result by about 0.6." | "Bir yanıt eksik ya da fazla olsaydı sonuç yaklaşık 0,6 değişirdi." | "Accuracy: ±3%." / "Doğruluk payı: ±%3." |
| 2 | "Slower than on 12 of your 14 reference days." | "14 referans gününün 12'sinden daha yavaş." | "Your attention is weakened." / "Dikkatin zayıfladı." |
| 2 | "The lowest result among your 15 days so far. This happens now and then without any change." | "Şimdiye kadarki 15 günün en düşük sonucu. Hiçbir şey değişmeden de ara sıra olur." | "Warning: unusual drop." / "Dikkat: olağandışı düşüş." |
| 3 | "This week's median: 318 ms from 5 days. Last week: 309 ms from 6 days." | "Bu haftanın ortancası: 5 günden 318 ms. Geçen hafta: 6 günden 309 ms." | "You are getting slower." / "Giderek yavaşlıyorsun." |
| 4 | "We cannot yet say whether a difference of this size is more than ordinary measurement variation." | "Bu büyüklükteki bir farkın olağan ölçüm oynaklığını aşıp aşmadığını henüz söyleyemiyoruz." | "Significant change detected." / "Anlamlı değişim saptandı." |
| 5 | "On 9 days with 60 minutes or more of short videos the median was 2 points lower than on 11 days with less than 30. This compares your own days. It does not test whether the difference is real, whether it will continue, or what caused it." | "60 dakika ve üzeri kısa video izlediğin 9 günde ortanca, 30 dakikanın altındaki 11 güne göre 2 puan daha düşüktü. Bu yalnızca kendi günlerini karşılaştırır. Farkın gerçek olup olmadığını, sürüp sürmeyeceğini ya da nedenini sınamaz." | "Short videos lower your attention." / "Kısa videolar dikkatini düşürüyor." |
| Withheld | "9 of 14 reference days so far. Comparisons start after that." | "Şu ana kadar 14 referans gününün 9'u tamamlandı. Karşılaştırmalar bundan sonra başlar." | "Keep going or lose your progress!" / "Devam et, yoksa ilerlemen silinir!" |
| Phone changed | "New phone since 3 March. Times from different phones are not compared." | "3 Mart'tan beri yeni telefon. Farklı telefonların süreleri karşılaştırılmaz." | (saying nothing) |
| Practice | "Many people improve in the first weeks because the task becomes familiar." | "İlk haftalarda sonuçlar çoğu kişide göreve alışıldığı için iyileşir." | "Your memory improved by 12%." / "Hafızan %12 gelişti." |

## 10. The candidate conclusion of review S8 §10

**Judgment: justified in substance, too weak in one place and too strong in another.** *Optional improvement.*
- Too weak: "small effects" lets a reader think that large ones could be stated today. No directional statement has been validated at any size.
- Too strong: "appropriately qualified changes over time" sounds as if changes can already be qualified. Beyond description that needs the session error, which is unknown.
- Missing: that it speaks about individuals and passive or 120-day designs, that validity of the tasks is open, and that absence of proof is no proof of absence.

**Proposed text (wording of review S9 §14, adopted):**

> Under the MindIndex tasks, observation schedules and evidence examined so far, no studied method has demonstrated sufficiently reliable individual-level directional inference about the next-day cognitive consequences of habitual exposures.
>
> Passive causal effects are not identified under the available observation design without additional defensible assumptions. The proposed 120-day randomized design has limited power for small individual effects, and the effect sizes required by its planning scenarios have not been established by directly comparable studies.
>
> The currently defensible product scope is descriptive reporting of technically usable observed task performance and comparable historical observations. The measurement reliability, responsiveness and construct validity of the implemented tasks remain to be established.
>
> Directional exposure-effect claims remain excluded until an independently validated design supports them.

It is a proposal for a research conclusion and closes nothing.

## 11. Weak points

- The rank is simple and still a comparison: people may read "worst of 15" as bad news. Only a test with readers can show it.
- "12 of 15 answered", "3 days" and "14 days" are judgments or inherited engineering values.
- The persistence examples in §3 and §4 are models, not MindIndex data.
- Turkish wording was written by an agent and needs a native reader's eye.
