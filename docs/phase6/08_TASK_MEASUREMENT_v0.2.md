# Phase 6: what do the four tasks measure, and how precisely? (v0.2)

> **Amended in session 10 (2026-12-22, review S9):** §2 is a reference model and no strict lower limit. Record: `reviews/S9-response.md`.

**Status.** Session 9, 2026-12-22, after review S8 §4, §7. **Replaces** `08_TASK_MEASUREMENT_PRECISION.md` (v0.1), which stays as a record; its §3 (longer tests) stays valid as a scenario, its §6 moved to `10_FIRST_DATA_PROTOCOL_v0.1.md`, its §7 to `09_EFFECT_PLAUSIBILITY_v0.2.md` §1.
Source of truth for the tasks: `src/core/assessment-engine/tasks/*.ts`, `src/core/scoring-engine/session-metrics.ts`, `baseline.ts`, `scores.ts` on this branch. **Paper only.**
Labels: [F] read in the code, [M] calculation (`corrections_s9.out`, `measurement_s8.out`), [D] derivation, [L] literature **about other tasks or samples**, [J] judgment, [U] unknown. "True" rates and response times are illustrative. **MindIndex has measured none of them.**

## 1. Result in short

1. **For MindIndex itself every psychometric property is unknown:** reliability within a person, reliability of change, sensitivity to ordinary days, validity. Calculations give a reference value of the error under independent trials, and the literature is about other tasks.
2. **Two single sessions of an unchanged person can differ a lot** through trial sampling alone: 1.3 to 1.6 units of d′, 31 to 78 ms, 8 correct answers per minute in 95 of 100 pairs [M].
3. **Changes are seen badly, improvements near the ceiling hardly at all** [M].
4. **On the only phone tested so far, the reaction task has not given one valid result** (Phase 5, F-S4A-1). §3.
5. **A new finding: missed signals do not enter the reaction score** [F]. §3.
6. The names promise more than the tasks can claim. "Sustained attention" is about 80 seconds of go/no-go, "working memory" is one 2-back block [F][J].

## 2. Error of one session from trial sampling (corrected)

Reference model: independent trials. Positive dependence, form, device and setting add to it; some forms of negative dependence would reduce it. It is no strict lower limit.

| Task, daily form | Illustrative person | SD of the score | 95% of unchanged pairs differ by at most | Full form |
|---|---|---|---|---|
| Attention, 48 go + 12 no-go, d′ | hits 0.97, false alarms 0.10 | 0.51 | 1.39 | 1.21 |
| | 0.99, 0.10 | 0.48 | 1.35 | 1.19 |
| | 0.99, 0.30 | 0.46 | 1.27 | 1.06 |
| 2-back, 8 targets + 18, d′ | 0.95, 0.05 | 0.49 | 1.45 | 1.32 |
| | 0.85, 0.10 | 0.58 | 1.60 | 1.35 |
| | 0.70, 0.15 | 0.58 | 1.60 | 1.19 |
| Reaction, median of 15 | ex-Gaussian 250 / 25 / 30 ms | 11 ms | 31 ms | 22 ms [normal approximation] |
| | 290 / 40 / 100 ms | 28 ms | 78 ms | 55 ms [normal approximation] |
| Symbol match, 45 s | 1.6 s per answer, 95% correct | 2.8 per min | 8.0 per min (6 answers) | 5.5 per min [normal approximation] |

- Sensitivity to real changes: `STATISTICAL_CORRECTIONS_S9.md` §4. Example: a loss of one whole d′ unit is noticed in 17 to 25% of the pairs.
- A longer form helps d′ less than √2, because the correction for perfect scores shrinks with the number of trials.
- Rebalancing attention to 36 / 21 lowers the quantile by 5 to 17%, 2-back to 11 / 15 by 1 to 4%. It also weakens the habit of responding on which the task rests. Not recommended for precision alone [J].

## 3. Reaction time: two problems before any psychometrics

**Timing flags** (already recorded in Phase 5: `docs/release/S4A_FINDING_RT_TIMING.md`, branch `claude/phase5-w1`; read, not re-analysed)
- On the one phone tested, a Galaxy S23 FE, all four reaction sessions were invalid: 3 to 8 valid times of 15 or 20. 46% of the reaction trials carried `timing_unstable`.
- Whether these times are wrong or the flag is too strict is unknown. The measurement with a camera is deferred (D-065), which is **no pass**.
- Accuracy scores do not depend on the flag. The response window depends on the same unknown screen delay.
- Even a session that just stays valid loses precision: with 9 of 15 times the median scatters about 1.3 times as much [M].
- **Consequence:** without this measurement a reaction study cannot start, and today's app cannot promise a reaction result on every phone. My earlier documents of Phase 6 did not say so.

**Missed signals** (new)
- A signal without an answer within 1.5 s has no response time. It is left out of the median **and** out of `lapse_count`, which counts only valid times above 500 ms [F: `session-metrics.ts`, `scoreReaction`].
- **Example** [D]: 6 of 15 signals missed and 9 answered at the usual speed. The session is valid (9 ≥ 8 and 60%), the score is the usual one and the lapse count can be 0.
- The most severe lapses therefore do not change the score. The raw trials keep them (`miss`), and the opened breakdown of a session shows their number.
- I found no mention of it in the Phase 4 audit or in the reviews. How often it happens is unknown.
- **No change made.** Options for a later decision: show the number beside the score (no scoring change); count a miss as slower than every answer in the median; use the mean of 1/RT with 0 for a miss, which includes misses without a special rule. The protocol compares them (`10` §5).

## 4. Evidence by domain

### Reaction time (`reaction_time`)

| Aspect | Assessment |
|---|---|
| Intended construct | Speed of a simple response; alertness |
| Established paradigm | Psychomotor vigilance test: 10 min, or 3 to 5 min short forms, intervals 2 to 10 s [L] |
| Differences | 15 signals, under a minute; intervals 1 to 4 s; touch screen; median instead of speed and lapses [F] |
| Trial sampling | §2 [M] |
| Ceiling, floor | None for the median. Lapses above 500 ms have a floor: 99%, 69% or 12% of sessions without any, by person type [M] |
| Practice | Small in the literature on similar tests [L]; here [U] |
| Speed against accuracy | Fast guessing gives false starts; more than 30% invalidate [F] |
| Fatigue | Too short to show a decline within the task [J]; position in the battery not varied [F] |
| Device, rendering | **Critical, the score is a time.** Touch latency 50 to 200 ms, differs by device; Android and iOS users were slower than Windows users by 0.21 to 0.56 SD, compared between people (Passell et al. 2021) [L]. The measurement on real phones is open; 46% of the trials were flagged on the one phone tested (§3) |
| Form equivalence | Intervals drawn freely; adds an estimated 2 to 7 ms (v0.1 §2) [M] |
| Trial dependence | Lapses come in clusters and slow drift is common [L]; then the error is larger than §2 |
| Reliability within a person, of change | [U] |
| Ordinary daily fluctuation | [U]. Strong states: 3-minute phone versions react to 35 to 38 h without sleep [L] |
| Construct validity | [U] for this version. Basner & Dinges (2011) advise against median and mean as primary measures of alertness [L] |
| Ecological validity | [U] |
| Not identifiable | Slower person, slower phone or other grip, from scores alone |

### Attention (`sustained_attention`, go/no-go)

| Aspect | Assessment |
|---|---|
| Intended construct | Sustained attention and withholding a response. The 60 trials mostly measure the second (PSY-7) |
| Established paradigm | SART, continuous performance tests, gradual-onset task (10% no-go, 5 min in Castelo et al. 2025) [L] |
| Differences | 20% no-go, never twice in a row, never in the first two trials; 0.8 s window; about 80 s [F] |
| Trial sampling | §2 [M]; one false alarm moves d′ by up to 0.57 (PSY-2) |
| Ceiling, floor | Ceiling 4.09. Improvement near it is seen in 5% of the pairs [M] |
| Practice | Shift of strategy between speed and errors likely [J]; size [U] |
| Speed against accuracy | **Not controlled.** d′ ignores speed; a careful day and an attentive day look alike. Median go time is stored [F] |
| Fatigue | No decline measurable in 80 s [J] |
| Device, rendering | Little for d′; more near the 0.8 s limit |
| Form equivalence | Counts fixed, order random. "Never twice in a row" lets a person know that a go follows a no-go [F] |
| Trial dependence | Likely; 0.05 between trials raises the quantile from 1.39 to 1.77 [M] |
| Reliability within a person, of change | [U]. *Between* people a laboratory go/no-go reached ICC 0.76 for false alarms (Hedge et al. 2018) [L]. That is another quantity |
| Ordinary daily fluctuation | [U] |
| Construct validity | [U] |
| Ecological validity | [U] |
| Not identifiable | Attention, caution and motivation from d′ alone |

### Working memory (`working_memory_nback`, 2-back)

| Aspect | Assessment |
|---|---|
| Intended construct | Holding and updating information |
| Established paradigm | n-back in blocks of several loads; span tasks as reference [L] |
| Differences | One load, 26 letters, 8 targets, no contrast with 0- or 1-back; near-misses (lures) uncontrolled (PSY-5) [F] |
| Trial sampling | §2; the coarsest of the four [M] |
| Ceiling, floor | Ceiling 3.53; up to 26% perfect sessions; improvement near it is seen in 4% of the pairs [M] |
| Practice | **Strong in the literature:** a control group without any intervention went from 815 to 731 ms in four weeks (He et al. 2020) [L] |
| Speed against accuracy | Not controlled; hit time is stored [F] |
| Fatigue | [U] |
| Device, rendering | Little |
| Form equivalence | Lures vary; the first two letters can repeat practice letters (PSY-11) |
| Trial dependence | Built in: one forgotten letter affects several trials [D] |
| Reliability within a person, of change | [U] here. Related phone task, one occasion: 0.41 (Sliwinski et al. 2018) [L] |
| Ordinary daily fluctuation | 203 adults: no reliable within-person effect of sleep quality, stress, affect or activity (2026) [L] |
| Construct validity | Weak for n-back in general: "not a useful measure of individual differences" in working memory, partly for lack of reliability (Jaeggi et al. 2010) [L]. Within a person [U] |
| Ecological validity | [U] |
| Not identifiable | Memory, recognition of familiarity and strategy, with a single load |

### Processing speed (`symbol_match`)

| Aspect | Assessment |
|---|---|
| Intended construct | Speed of simple comparison under time pressure |
| Established paradigm | Digit symbol and symbol digit tests, 90 to 120 s [L] |
| Differences | Yes/no judgment with two buttons instead of writing or choosing among nine digits; 45 s; new key in every session [F] |
| Trial sampling | §2 [M]; steps of 1.33 per minute |
| Ceiling, floor | None expected |
| Practice | Learning the new key inside every block, plus getting used to the task across days (PSY-5, PSY-6) |
| Speed against accuracy | **Fast guessing is rewarded** (PSY-3): random tapping gives about 60 per minute |
| Fatigue | [U] |
| Device, rendering | Each trial contains rendering and touch latency, about 27 trials |
| Form equivalence | Share of matches is a coin flip per trial (PSY-5) |
| Trial dependence | [U] |
| Reliability within a person, of change | [U] here. Related phone task, one occasion: 0.53 [L]; averages over a week reach 0.98 *between* people (Nicosia et al. 2023, older adults) [L] |
| Ordinary daily fluctuation | 30 more minutes awake at night: 14 ms on about 3.2 s, older adults [L]. In daily life the speed score of a symbol test captured differences within and between 49 people best among the scores tried (Daniëls et al. 2020) [L] |
| Construct validity | [U] for this version; the family is well supported between people [L] |
| Ecological validity | [U] |
| Not identifiable | Speed, caution and guessing from one number |

**Three points for all four**
- **Between is not within.** High agreement between people (ICC 0.76, 0.98) says that people are ranked stably. It says nothing about whether *one person's* Tuesday differs from their Monday. Hedge et al. (2018) show the reverse trap: robust tasks can rank people badly.
- **A good average is no good day.** The 0.98 belongs to about 21 sessions of a week.
- **Best candidate for daily tracking on present evidence: processing speed** [J], if guessing is corrected. It has no ceiling, the finest scale of the four and the best figures of related tests. **Weakest: 2-back.**

## 5. What the app's labels do today

- **Per task** (result screen): "Below your usual" starts 1 scale unit below the reference. With a perfectly known reference an unchanged person sees it on 16% of the days per task. **With a reference of 14 sessions it is at least about 18%** (calculated for mean and SD; the app's median and MAD are less precise) [M]. In 30 days with four tasks that is about 20 labels "below" and as many "above" without any change.
- **Index** (Today, Week): the same limit of 1 is applied to the *mean* of the four tasks. That is another rule: "below" then appears on 2%, 7%, 10% or 16% of the days if the tasks correlate 0, 0.3, 0.5 or 1 within a person [M]. So one wording has two meanings, and the second depends on an unknown.
- **"10 points is about one typical day-to-day swing" does not hold for the index.** The swing is 5.0, 6.9, 7.9 or 10 points for the same four correlations [M]. The caption is right only if all four tasks move together completely. The audit had asked to remove it (AN-7).
- The shaded "usual range" covers about two thirds of ordinary days, not nearly all of them.
- The scale floors (10 ms, d′ 0.15, 1 per minute) are far below trial sampling (11 to 28 ms, 0.46 to 0.58, 2.7 to 3.1).
- A simpler comparison without these problems is proposed in `12_REPORTING_AND_CLAIMS.md` §3.
- **Correction:** `08` v0.1 §4 gave the 16% as "the label of the app" without separating task and index.

## 6. Weak points

- §4 is a focused reading and no systematic review. Many cells rest on one study.
- Several entries are judgments about likely behaviour ([J]); only data can replace them.
- §2 assumes independent trials and known rates. Both errors make the real scatter larger.

## References

Passell et al. (2021), 10.3758/s13428-021-01597-3. Hedge, Powell & Sumner (2018), 10.3758/s13428-017-0935-1. Jaeggi et al. (2010), 10.1080/09658211003702171, abstract. Nicosia et al. (2023), 10.1017/s135561772200042x. Daniëls et al. (2020), 10.1016/j.invent.2019.100300. Grant et al. (2017), 10.3758/s13428-016-0763-8.
Brunet et al. (2017), 10.3758/s13428-016-0802-5. He et al. (2020), 10.1371/journal.pone.0228756. Basner & Dinges (2011), 10.1093/sleep/34.5.581, abstract. Others as in v0.1. Bibliographic data: `crossref_2026-12-22_s9.tsv`, `crossref_2026-12-22_s8.tsv`.
