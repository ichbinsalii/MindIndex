# Phase 6: analysis protocol for the first real data (draft v0.1)

> **Amended in session 10 (2026-12-22, review S9):** count model estimands (§4), score choice and symbol match (§5), validation limit (§6), precision formula and P1-V size (§8). Still a draft, not frozen. Record: `reviews/S9-response.md`.

**Status.** Session 9, 2026-12-22, for independent review. **Not frozen, not approved, no data collected, no recruitment.** It specifies the *analysis* of the study P1-R (`docs/PHASE4_TECHNICAL_PSYCHOMETRIC_AUDIT.md` §6.2, `docs/RESEARCH_PROTOCOL.md` §3) and replaces `08` v0.1 §6 and the list in `07` §8.
**Order fixed by the audit §6.1:** device timing → balanced task forms (Version A) → P1-R → choice of scoring (Version B) → independent check (P1-V). Nothing here shortens it.
Labels: [F] code, [M] calculation (`corrections_s9.out`), [D] derivation, [P] planning, [J] judgment, [U] unknown.

## 1. Questions and the decisions behind them

| # | Question | Decision it informs |
|---|---|---|
| Q1 | How far apart are two scores of a person who has not changed? | Whether the app may ever say "more than measurement noise", and from which size on |
| Q2 | How much do daily scores vary beyond that? | Whether a daily result says anything, or only averages do |
| Q3 | Which score per task separates days best at the same trials? | Version B of the scoring |
| Q4 | How long does practice last? | Length of familiarisation and age of the reference |
| Q5 | Do phone, form, hour or setting move scores as much as people do? | When a comparison has to be withheld |

Validity (does the score mean what its name says?) is **not** answered here. It needs reference tests (`RESEARCH_PROTOCOL.md` §3.5).

## 2. Constructs

Neutral working names. The construct is what the study may claim; the everyday name comes later, if at all.

| Task | Measured quantity | Not claimed |
|---|---|---|
| Reaction | Time to respond to a simple visual signal on this phone, and how often a signal is missed | Vigilance over minutes |
| Attention | Telling go from no-go signals at a fast pace, for about 80 s | Sustained attention over long periods |
| 2-back | Recognising repeats two letters back, at one load | Working-memory capacity |
| Symbol match | Correct yes/no comparisons with a key per minute | General processing speed |

**Is one bad day error or signal?** For "how did today go" a day that is bad and gone tomorrow is **signal**. For "what is my level" it is **noise**. Every result is therefore reported for both targets. No single reliability serves both.

## 3. Trials, sessions, exclusions

Fixed before data are seen. Technical reasons only, never the score.

| Rule | Value | Source |
|---|---|---|
| Trials left out | Practice; interrupted; unstable timing (time only, the answer counts); below 100 ms (time only) | [F] as implemented |
| **Missed signals in the reaction task** | Kept, as "slower than 1.5 s" | **New**, `08` v0.2 §3 |
| Session not usable | Not completed; poor timing in the reaction task; the implemented minimum numbers (8 valid times and 60%; 20 go and 5 no-go; 5 targets and 10 others; 10 symbol answers) | [F] |
| Low performance | **Never** a reason for exclusion. Near-chance symbol sessions are flagged and analysed with and without | [J], audit PSY-3 |
| Abandoned sessions | Counted. The repeat is flagged (PSY-8) | [J] |
| **Selection by validity** | Attempts, unfinished and invalid sessions are reported per person and week, and compared with ratings and hour. If bad days fail the rules more often, every average is too good | Review S9 |
| Sensitivity analysis | All results once more with all completed sessions | [J] |

The minimum numbers are the app's present ones. The study tests them, it does not presuppose them.

## 4. Models

**Reaction, symbol match, 1/RT** (per task): score = person + practice curve(session number) + form + hour + day + session within day + trial error.
**Attention and 2-back:** hits and false alarms as **binomial counts**, on the probit scale, with the same terms. The difference of the two probits is d′, without the correction for perfect scores and without a separate estimate of its sampling variance. This replaces the subtraction of `08` v0.1, which is biased by up to 2.8 (`STATISTICAL_CORRECTIONS_S9.md` §6).

- **Estimands of the count model:** (1) extra variation between *sessions* beyond binomial counts; (2) the part of it shared by sessions of the same day. Each for hits and false alarms, **with their correlation**: equal shifts in both are a change of response style, and only opposite shifts change d′.
- **Smallest hierarchy:** person, practice, form, session; "day" only where repeated sessions exist. Weak identification is expected. Every variance is reported with its interval and under at least two priors or bounds; if the answer moves with the prior, the result is "not identified".
- **It cannot tell apart** real daily change, clusters of inattentive trials, form difficulty and strategy with 8 targets or 12 no-go trials a day.
- **Within-session error:** odd against even trials (balanced for no-go and targets), corrected for length; and blocks of consecutive trials. If blocks disagree more than odd/even halves, trials are dependent, and the block value counts.
- **Repeated sessions:** a second battery 60 to 120 minutes later on pre-set days, spread over the whole period and not in a row (`07` §4). They give the error of a session **if** the person is unchanged in between. Hour and tiredness are confounded with that, and are reported as such.
- **Dependence:** days in the model as AR(1) and, for comparison, unstructured for lags 1 to 7. All intervals treat **people** as the independent units (person-level resampling or a random-effects model, fixed in the registration).
- **Practice curve:** four candidates: none, log(session), exponential approach, free steps by blocks of five sessions. Choice by prediction of *left-out people*, not by fit. If two are within one standard error, the simpler one. The result under all four is reported. The reference may start only where the free steps are flat within the stated precision.
- **Device and system:** model, system version, refresh rate and timing quality as terms *between* people, which cannot be separated from the people. Only the crossover part (two phones, balanced order, same day) identifies a device shift.
- **Missing sessions:** share by weekday, day number, previous score and previous missed session. If the previous score predicts missing, all averages are given with bounds, not only with a model.
- **Flagged times:** if A1 does not settle whether the flag is right, every reaction result is reported with and without flagged times. A median of 8 instead of 15 times is no small detail (`08` v0.2 §3).
- **Uncertainty of variance parts:** intervals by person-level resampling. A part whose interval reaches zero is reported as "not shown" and never rounded to zero.

## 5. Candidate scores, same raw trials

| Task | Present score | Candidates | Why |
|---|---|---|---|
| Reaction | Median of valid times | (a) median with misses counted as slowest; (b) **mean of 1/RT, a miss counts 0**; (c) number of lapses including misses; (d) trimmed mean, only if (b) fails on outliers | (a) can hide misses: 9 answers at 300 ms and 6 misses still give 300 ms. (b) uses every trial, includes misses without a special rule (here 2.0 instead of 3.3 per second, so it mixes speed and answering) and was 14 to 23% more precise in the calculated examples [M]. (c) has a floor: up to 99% of the sessions with zero [M], so it is a description and no primary score |
| Attention, 2-back | d′ | Probit difference from the count model; hits and false alarms side by side; median time of correct answers as a companion | Ceiling; speed is ignored today |
| Symbol match | Correct per minute | (correct − wrong) per minute **together with** its validity rule; balanced accuracy and share of "match" answers beside it | Guessing (PSY-3). 90 coin flips in 45 s are kept in 54% of the cases by the present rule (errors ≤ 50%) and then show 64.6 correct per minute, more than an honest example (35.6). With the difference they show 9.3 instead of 0: the rule, not the score, causes the rest. An error limit of 40% would keep 3.6% [M] |

**Conditions first:** the score can be explained, resists the known artefacts (posture, phone, guessing, missed signals) and has evidence for its construct. A stable nuisance is repeatable too.
**Then chosen by:** the share of variance between days that is not session error, on data of people not used for the choice, then confirmed in P1-V. **Not** by the largest group difference or the lowest p-value.
A score must also keep its meaning: if a candidate is more precise and people cannot understand it, both facts are reported and the owner decides.

## 6. What is reported, and when a change may be named

| Quantity | Estimate | Meaning |
|---|---|---|
| Prediction range | Quantiles of the difference of two daily scores, by distance (1, 7, 30 days) | What is ordinary for unchanged *patterns*. Needs no split of error and state |
| SEM and MDC95 | From repeated sessions; MDC95 = 1.96 √2 SEM, and beside it the empirical 95% quantile of the differences of pairs | What error alone rarely exceeds |
| Reliability of change at lag l | Variance of true differences over variance of observed differences | Follows from the two above; with limits if C and S are not separable |
| **Smallest meaningful change** | **Not from this study** | Needs an outside criterion |

- **A changed person or a changed measurement?** A change counts as a possible change of the person only if phone, system version, task version, hour (within 4 h) and timing quality are unchanged. Otherwise it is reported as "measurement conditions changed".
- **Is the score sensitive to real changes?** The study can show that days differ by more than error. It cannot show that these differences follow alertness or fatigue, because nothing outside the test says so. Ratings are recorded as a description and are no proof. A real test needs a planned change with a known direction (`RESEARCH_PROTOCOL.md` §3.6) and its own ethics review.
- **Known artefacts are looked for by name:** phone change, form, hour, flagged times, missed signals, fast guessing, abandoned first tries.
- **Rule for the app, written before the data:** a sentence of level 4 (`12` §2) is allowed for a task only if (1) the upper limit of the interval for the MDC95 is known and used, not its estimate; (2) the share of unchanged pairs beyond it is **certified** in P1-V against the *same* limit that the app uses (§8, not 5% for one and 0.83% for the other); (3) the number of looks per month is part of the calculation: at 5% per look, four domains and 30 days give 6 false flags a month [M].
- **Withheld** if a condition of §3 fails, the reference has fewer than 14 days, practice is not flat, the device changed, or the estimate for the task is "not shown".

## 7. Analyses, evidence, resources

"Supportive" and "unfavourable" refer to the planned use and are no pass marks for the product.

| Analysis | Decision | Supportive | Unfavourable | Inconclusive | Needs |
|---|---|---|---|---|---|
| A1 Timing on real phones (R2, R2-S of Phase 5; **deferred, D-065**) | May reaction times be compared at all? Is the flag right? | The criteria of finding F-S4A-1 §8 on each device class | The criteria fail, or times and flags disagree: no reaction part in the study | Too few readable trials or devices | A second phone filming at 240 frames per second, manual coding, **no participants**; approval of the criteria |
| A2 Session error (Q1) | How much a single day may be stressed in the app (level 4 is not planned, §8) | MDC95 known within ±20% and smaller than the usual differences between days 30 apart | MDC95 as large as the whole prediction range | Interval wider than that | Repeated sessions, consent, ethics |
| A3 Variation beyond error (Q2) | Daily view or weekly view | Lower limit above 0 and variance share at least equal to the error | Interval includes 0 with a small upper limit: show periods, not days | Interval includes 0 with a large upper limit | Same data |
| A4 Score comparison (Q3) | Version B | One candidate better in left-out people *and* in P1-V | Present score as good: keep it | Order changes between resamples | Same data, no extra burden |
| A5 Practice (Q4) | Length of familiarisation | Flat steps within 6 sessions | Improvement continues past 20: no fixed reference for this task | Curves differ between people beyond description | At least 40 to 60 days per person |
| A6 Device, form, hour (Q5) | Withholding rules | Effects small against the session error | Device shift above the session error: new reference after every change | Crossover part too small | Two phones per person in a subgroup |
| A7 Completion | Everything | Missing days unrelated to scores | Missing after bad days | — | All data |

**On thresholds.** The old proposal "ICC with lower limit ≥ 0.70" (SCORING_SPEC §9.8) is **not** adopted as a general bar.
- ICC between people is the wrong quantity for one person's days.
- A share of 0.5 is poor for "today against yesterday" and good enough for a 14-day average. With persistence it is poor for both (`07` §5).
- So the requirement is tied to the sentence: the tolerated number of false statements per month sets the limit, the limit sets what can still be noticed. For two sessions, error only, four tasks, 30 days [M, J]:

| Level per look | Limit | False flags per month | A real change of 2 / 3 / 4 session errors is flagged in |
|---|---|---|---|
| 5% | 2.77 SEM | 6 | 29% / 56% / 81% |
| 1% | 3.64 SEM | 1.2 | 12% / 32% / 60% |
| 0.83% | 3.73 SEM | 1 | 11% / 30% / 58% |

- **For a daily message to one person I propose the third row** [J]: one false flag a month is already noticeable to somebody unchanged. The price is that most real changes of single days stay unmentioned. If that is too little, the answer is comparing *periods*, not a looser limit.

## 8. Size [P]

- **SEM.** Relative standard error of a pooled SEM ≈ ½ √(2(1 + c²)/(P m) + c²/P) for P people, m pairs each, c = how much error variances differ between people [D]:

| People × pairs | c = 0 | c = 0.5 | c = 1 |
|---|---|---|---|
| 20 × 12 | 4.6% | 7.6% | 12.9% |
| 30 × 6 | 5.3% | 7.5% | 11.8% |
| 30 × 12 | 3.7% | 6.2% | 10.5% |
| 60 × 6 | 3.7% | 5.3% | 8.3% |

  **More people beat more pairs** as soon as people differ. ±20% (95%) at c = 1 needs at least 33 people with 12 pairs or 41 with 6, under these favourable assumptions.
- The audit's figure "50 pairs give 10%" holds only if everybody has the same error (c = 0).
- **SD of one person's daily score:** 14 days give a relative standard error of 20 to 22%, 30 days 13 to 16%, 60 days 9 to 12% [M]. A reference of 14 days is therefore a rough ruler.
- Persistence of the state needs far more (`07` §4). It is reported if the data allow, and is no aim.
- Selection of scores and P1-V need **separate people**.
- **What P1-V can certify** [M, `corrections_s10.out` B]. Unit: one pair per person, because pairs of one person are not independent. One-sided 95% exact bound:

| Limit per look | Fewest people (no exceedance at all) | People for an 80% chance to pass if the true rate is half the limit |
|---|---|---|
| 5% | 59 | about 386 |
| 1% | 299 | about 1,950 |
| 0.83% (one false flag a month) | 358 | about 2,340 |

  A method whose true rate *equals* the limit passes in 5% of the studies only, so the smallest numbers are no plan. More pairs per person help only as far as people resemble each other.
- **For whom?** A pooled limit protects the average and not each person: with 5% for the pooled error, people with half the error variance exceed it in 0.56% and people with 1.5 times in 10.95% of the looks [M]. Possible targets: the average person; a stated share of people below a stated rate; a limit per person. The third needs many repeated sessions from each user.
- **Consequence** [J]: a daily "more than measurement noise" sentence for one person is out of reach for a study of realistic size. **P1-R should be planned for precision (SEM, spread between people, best score) and not for certifying level 4.** Level 4 stays closed.
- These are precision calculations under normal errors and no recruitment target.

## 9. What these data cannot show

- Whether a shared daily deviation is a real state or an error of that day (C against S), without strong assumptions.
- Validity, everyday relevance, or a smallest meaningful change.
- Causes of any change. No exposure is part of this protocol.
- Individual error for people with few repeated sessions. Only the spread over people is estimable.
- Behaviour of people who would not join a study, and of phones that are not in it.

## 10. Before anything starts

Ethics review, consent, data protection, owner approval, registration, completed device check, Version A forms. **None of this is requested now.**
What can be prepared without people and without new approval of principle: the analysis code on constructed examples with known answers, including cases that must return "not shown". It needs an authorised session (synthetic data).

## 11. Weak points

- 60 to 120 minutes between repeats is a guess. Shorter adds memory and fatigue, longer adds change.
- The count model assumes equal difficulty of trials. With 12 no-go trials and 8 targets a day it can hardly show the daily variation of *one* person; it needs all people together, and it may still answer "not shown".
- "At least equal to the error" in A3 and "±20%" in A2 are judgments. They were set before any data, and they can be changed only before data are seen.
- Pre-set repeat days ask more of people than ordinary use, so the sample will be more motivated than users.
