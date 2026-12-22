# Phase 6: how precisely can one MindIndex session measure? (draft v0.1)

> **Superseded on 2026-12-22 (session 9) by `08_TASK_MEASUREMENT_v0.2.md`; corrections in `STATISTICAL_CORRECTIONS_S9.md`.** The text below is unchanged and kept as a record. It contains known errors (d′ "MDC95", §4 label, §6 items 1 and 4).

**Status.** Session 8, 2026-12-22, after review S7 §11 B. **Paper only:** no data from people, no change of tasks, scoring or app. It extends `07_MEASUREMENT_ANALYSIS_SPEC.md` (§10 item 2) and `docs/PHASE4_TECHNICAL_PSYCHOMETRIC_AUDIT.md` §1.
Labels: [M] exact enumeration or numerical integration (`measurement_s8.out`), [L] source, [J] judgment, [U] unknown. "True" rates and response times are **illustrative**: MindIndex has measured none of them.

## 1. Result in short

1. **Trial sampling alone makes single sessions coarse** [M]. Two sessions of the same unchanged person differ by up to about 1.7 to 2.4 units of d′, 31 to 78 ms of reaction time or 8 correct answers per minute in 95 of 100 cases.
2. **Longer sessions help the daily display. They do not rescue the personal experiment** [M, scenario]. The full forms (twice the time) save 15 to 19% of the days, an endless test 29 to 40%. The needed effect of 0.78 SD falls to 0.60 to 0.66 at best.
3. **True day-to-day change may be small.** 101 younger and 103 older adults did nine tasks on 100 days. Systematic day-to-day variability was "reliable but small"; good and bad days were largely faster fluctuations (Schmiedek et al. 2013) [L, abstract].
4. **The cheapest improvement is averaging over days in the display**, not a longer test.

## 2. Error of one session from trial sampling

"Noise" is in units of the true value. **MDC95** is the difference between two single sessions that trial sampling alone exceeds in 5% of the pairs. It is a **lower limit** for the real one: state changes within a day, form differences and device error come on top.

| Task, daily form | Illustrative person | SD of the score | Noise in true units | MDC95 | Full form: MDC95 |
|---|---|---|---|---|---|
| Attention, 48 go + 12 no-go, d′ | hits 0.97, false alarms 0.10 | 0.51 | 0.63 | 1.75 | 1.25 |
| | 0.99, 0.10 | 0.48 | 0.76 | 2.10 | 1.49 |
| 2-back, 8 targets + 18, d′ | 0.85, 0.10 | 0.58 | 0.69 | 1.90 | 1.40 |
| | 0.95, 0.05 | 0.49 | **0.86** | **2.39** | 1.77 |
| Reaction, median of 15 | ex-Gaussian 250 / 25 / 30 ms | 11 ms | 11 ms | 31 ms | 22 ms |
| | 290 / 40 / 100 ms | 28 ms | 28 ms | 78 ms | 55 ms |
| Symbol match, 45 s | 1.6 s per answer, 95% correct | 2.8 per min | — | 7.8 per min | 5.5 per min |

- **The better the person, the worse the d′ tasks measure.** At 0.95 / 0.05 a perfect 2-back session has probability 0.26, and a change of the true d′ by 1 moves the average score by only 0.57.
- **Rebalancing inside the same time gains little:** attention with 36 go and 21 no-go lowers the noise by 8 to 13%, 2-back with 11 targets by 2 to 5%. More no-go trials also weaken the habit of responding, on which the task rests. Not recommended for precision alone [J].
- **Reaction:** the mean of 1/RT is 14 to 23% more precise than the median for a shift of all responses, and 19 to 23% for a longer slow tail [M]. Basner & Dinges (2011) compared ten measures of the 10-minute reaction test
  under sleep loss. Speed (1/RT) and lapses were the most sensitive. They write that mean and median RT "should be **avoided** as primary measures of alertness" [L, abstract]. **Our primary measure is the median.** The Phase 4 audit called it "reasonable"
  (§1.4) and did not know this source. Mean speed is therefore a candidate for the reliability study, on the same raw trials. It is a scoring change and needs its own decision.
- **Foreperiods drawn at random** add 2 to 7 ms if reaction time falls by 10 to 30 ms per second of waiting [M]. A fixed set in random order removes that for free (PSY-5).

## 3. What a longer test can gain

- Within-person reliability of one occasion on a phone: symbol search 0.53 (12 trials), dot memory 0.50 (2 trials), n-back 0.41 (12 trials) (Sliwinski et al. 2018) [L]. Scaled to our trial numbers: symbol match 0.71, 2-back 0.60 [M].
- **A scenario, not an estimate for MindIndex.** Other tasks, other scores, five occasions a day. Their "occasion" variance contains changes within hours, which do not help a question about the next day. So the true share for daily use is probably **lower** [J].

| | Symbol match | 2-back |
|---|---|---|
| Share that is not trial sampling, daily / full form | 0.71 / 0.83 | 0.60 / 0.74 |
| Days saved by the full form, by an endless test | 15%, 29% | 19%, 40% |
| Smallest detectable effect in 120 days, level 0.01: now → full → endless | 0.78 → 0.72 → 0.66 | 0.78 → 0.70 → 0.60 |

Unit: SD of today's daily score. **Precision of the tests is not what decides about the personal experiment.** The size of the effect is (`09_EFFECT_PLAUSIBILITY.md`).

## 4. What the daily view shows today

- The label "below usual" starts at one scale unit below the reference (`scores.ts`). **For a person in whom nothing changes this happens on about 16% of the days in one domain, and on about half of the days in at least one of four domains** [M] (normal scores, scale and
  median known exactly, independent domains). With a reference of 14 sessions the scale itself is uncertain.
- The scale floors are far below trial sampling: 10 ms against 11 to 28; d′ 0.15 against 0.46 to 0.58; symbol match 1 against 2.7 to 3.1 per minute. If the robust scale of a very even reference falls to the floor, one or two single answers decide about the label (PSY-2).
- **A mean over 7 days has 0.38 of the error of one day** if errors are independent [M]. Going from one day to a week gains more than doubling the test (0.71).
- For research and for a later product decision, four statements have to be kept apart (review S7 §5.4): today's score; a recent average; a change larger than measurement error; a reason for the change. Each needs more evidence than the one before.
- **No change of the app is proposed here.** It would be a scoring or display change and needs the owner.

## 5. Evidence matrix

| | Reaction | Attention (go/no-go) | Working memory (2-back) | Processing speed (symbol match) |
|---|---|---|---|---|
| Error from trial sampling | §2 [M] | §2 [M] | §2 [M] | §2 [M] |
| Ceiling / floor | No ceiling; 1.5 s window | **Ceiling** of d′ at 4.09 [M] | **Ceiling** at 3.53, perfect sessions up to 26% [M] | None seen; fast guessing is rewarded (PSY-3) |
| Practice | Small expected [U] | Strategy: speed against errors [U] | Strategy learning [U] | New key every session: learning inside every block (PSY-5) |
| Device timing | **Critical**: score is a time; protocol never run (PSY-4) | Little for d′; window of 0.8 s | Little | Little; trial pace includes rendering |
| Reliability of a day against another day | [U] | [U] | [U]; related tasks 0.41 to 0.50 [L] | [U]; related task 0.53 [L] |
| Known to react to a strong state change | Yes: sleep loss, 10-minute test [L] | Complex attention: smaller [L] | Smaller than simple attention [L] | Smaller [L] |
| Known to react to a normal day | [U] | [U] | No reliable within-person effect of sleep quality, stress, affect or activity in 203 adults (2026, ambulatory working memory) [L] | +30 min awake at night: 14 ms on about 3.2 s, older adults [L] |
| Validity of **this** implementation | [U] | [U] | [U] | [U] |

The four rows marked [U] in every column are the real gap. No calculation closes them.

## 6. Analysis specification for the first real data

One session a day is enough for items 1 to 4. All on stored raw trials, per domain.

1. **Sampling variance of each session,** from its own trials: for d′ by the formula of the corrected rates, for the median and 1/RT by resampling trials inside the session, for symbol match from the variance of the trial times.
2. **Daily SD:** residual SD after the practice curve (`07` §7), per person; then its distribution over people. Interval by blocks of days, not by single days.
3. **State variance = daily variance − average sampling variance.** If the result is ≤ 0, report "no change between days beyond trial sampling could be shown". That is a possible and publishable result.
4. **MDC95 of the whole pipeline** = 1.96 √2 × SD of the differences that are not explained by practice, on days close together; compared with §2.
5. **Reliability of change** for lags of 1, 7 and 30 days (`07` §5), with the limits of identification from `07` §3.
6. **Definition of the construct first.** A bad night that lasts one day is a real change and not an error, if the app wants to show today's performance. It is noise for the question about yesterday's video. One number cannot serve both (review S7 §5.3).
7. **Standardise with an untreated reference period,** never with the days of the experiment, and with a lowest admissible scale.

## 7. Replaces the decision table of `07` §9

Review S7 §6.2 is right: the table left a gap between 0.35 and 0.50 SD and promised too much at 180 to 240 days. Chance to state the correct direction, OLS, level 0.01, 25% missing [M]:

| True effect (SD of the daily score) | 60 days | 90 | 120 | 180 | 240 |
|---|---|---|---|---|---|
| 0.10 | 0.01 | 0.01 | 0.02 | 0.02 | 0.03 |
| 0.20 | 0.02 | 0.03 | 0.04 | 0.07 | 0.10 |
| 0.30 | 0.04 | 0.07 | 0.10 | 0.18 | 0.26 |
| 0.40 | 0.08 | 0.13 | 0.21 | 0.36 | 0.50 |
| 0.50 | 0.13 | 0.23 | 0.35 | 0.57 | 0.74 |
| 0.60 | 0.20 | 0.36 | 0.52 | 0.77 | 0.90 |
| 0.80 | 0.39 | 0.64 | 0.82 | 0.97 | 1.00 |

Planning values, not validated operating characteristics. Known covariance, normal errors, uncertainty of the daily SD not included.

**Correction to `07` §4** (review S7 §5.2) [M]: "k = 1, 4, 27" holds when the persistence ψ is estimated together with r. With ψ known, k is 50, 67 and 97. So the replicate days are not empty. The short design is **weakly identified for r**, and informative about same-day agreement and session noise.

## 8. What cannot be known without people

True rates and response times; daily SD; share of real change; practice curves; whether the labels match anything a person notices; validity; effect of phone, posture, time of day and interruptions; completion. **Every figure in §2 to §4 changes when these are known.**
The timing protocol (PSY-4) needs a phone and no participants, and is still open.

## 9. Weak points

- Independent trials assumed. Lapses come in clusters, which makes the real error **larger**.
- §3 borrows reliability from other tasks. The direction of the error is a judgment.
- §4 assumes independent domains and a normal score. d′ is neither continuous nor symmetric.
- An endless test is a limit and not a design: fatigue and dropout grow with length.

## References

Sliwinski et al. (2018; online 2016), 10.1177/1073191116643164, full text read in part. Schmiedek, Lövdén & Lindenberger (2013), 10.1177/0956797613479611, abstract. Basner & Dinges (2011), 10.1093/sleep/34.5.581, abstract. Lim & Dinges (2010), 10.1037/a0018883, abstract.
Buxton et al. (2026), 10.1016/j.sleh.2025.11.010, results read. "Modeling determinants of working memory fluctuations in everyday life" (2026), 10.1177/20552076261512399, abstract and introduction. All in `crossref_2026-12-22_s8.tsv`.
