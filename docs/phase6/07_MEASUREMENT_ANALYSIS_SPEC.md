# Phase 6: measurement analysis specification (draft v0.1)

**Status.** Session 7, 2026-12-22, after review S6 §8. **Paper only:** no data collection, no recruitment target, no change of tasks, scoring or the Phase 5 plan.
- It replaces §2 (first table), §3 and §4 of `06_MEASUREMENT_STRATEGY.md`, which is kept unchanged. The reliability study is still P1-R (`docs/PHASE4_TECHNICAL_PSYCHOMETRIC_AUDIT.md` §6.2) behind the gates of Phase 5.
- Labels: [M] calculation, [D] derivation, [J] judgment, [U] unknown, [L] source. Calculations: `measurement_design_s7.out`, `planning_s7.out`.

## 1. The main change

**The question "is r at least 0.7?" was the wrong one to put first.** It was mine in `06`, and review S6 kept it.
- r is the share of a persistent daily state in the variance of a daily score. It depends on a split that the data can only make under strong assumptions (§3).
- **The design does not need that split** [M]. In units of the within-person SD of the daily score the precision of the personal experiment is nearly the same for every r from 0.3 to 0.8 (OLS, day 120: 0.20 to 0.22, ψ up
  to 0.8). r only came in because the simulations define effects in units of the invisible state.
- What the design needs is observable with **one session a day**: the within-person SD of the daily score in its own unit, and how scores of neighbouring days are correlated.

## 2. Model

y = person mean + practice curve + S_d + C_d + e_dk (day d, session k)

| Part | Meaning |
|---|---|
| S | Daily state that persists (correlation ψ from one day to the next) |
| C | Shared by all sessions of one day and gone the next: a bad night, the setting, the phone. **Or a real state that lasts one day** |
| e | Error of one session: sampling of trials, plus moments of inattention |

Total variance = S + C + e. q = S / total (the r of the simulations). ICC of two sessions on one day = (S + C) / total.

## 3. What can be identified

| Data | Identified | Not identified |
|---|---|---|
| One session a day | SD of the daily score; its autocorrelations; q and ψ **if** S is AR(1) and ψ is clearly above 0 | C against e |
| Two sessions a day | also ICC and e | C against S, except through the shape over days |
| Two sessions a day, ψ near 0 | ICC and e | **S against C, by no analysis** [M]: the information matrix is singular |
| Split halves of one session | sampling error of trials | everything that a whole session shares |

- **Review S6 §8.2 is right that two same-day sessions do not identify the error correlation.** Request 5 of `06` §3 ("error correlation, reported") cannot be fulfilled as written. It is withdrawn.
- **The usual replicate analysis sets C = 0 and then reports the ICC as r.** With S 0.25 and C 0.25 it reports 0.50 for a true 0.25, with a narrow interval. This is transient error in the sense of Schmidt, Le & Ilies (2003) [L].
- Whether C is "error" or "state" is partly a question of definition, not of statistics. For the effect of yesterday's video on today's score C is noise either way.

## 4. How many people and days

Large-sample standard errors, normal and equal variances for everybody, own mean and practice slope per person [M]. **Lower bounds for planning, not recruitment targets.**

**q and ψ from one session a day.** People needed for a 95% half-width of 0.10 (q) and 0.15 (ψ):

| q | ψ | 30 days: q / ψ | 60 days: q / ψ | 90 days: q / ψ |
|---|---|---|---|---|
| 0.5 | 0.3 | 1,883 / 317 | 836 / 130 | 538 / 82 |
| 0.5 | 0.6 | 97 / 68 | 45 / 23 | 30 / 14 |
| 0.5 | 0.8 | 44 / 36 | 17 / 9 | 11 / 5 |
| 0.7 | 0.8 | 27 / 21 | 11 / 6 | 7 / 3 |

- If the state hardly persists, q cannot be had at a realistic size. Then it is not needed either: filtering gains nothing and only the SD counts.

**The formula of `06` §3 and of review S6 §8.2, SE = (1 − r²)/√k, fails when the state persists** [M]. It assumes independent days. The k that gives the correct standard error at r 0.5:

| People × consecutive days, two sessions each | Raw replicate days | k, state without persistence | k, ψ 0.8 |
|---|---|---|---|
| 30 × 7 | 210 | 171 | **1** |
| 20 × 10 | 200 | 176 | **4** |
| 10 × 20 | 200 | 189 | **27** |

- Subtracting one per person (217 → 187, the review's correction) is the small part. Short runs of consecutive days are nearly useless for r if the state persists, because the person mean and the practice slope absorb it.
- Remedy: replicate days spread far apart, or runs of 60 days and more. **P1-R's plan has to be checked against this before anything is recruited.**

## 5. A daily score is not a change

Reliability of the difference between two days: r (1 − ψ^l) / (r (1 − ψ^l) + 1 − r) for days l apart [D]. The topic is that of Cranford et al. (2006) [L].

| r | ψ | Next day | 7 days | 30 days |
|---|---|---|---|---|
| 0.5 | 0.8 | **0.17** | 0.44 | 0.50 |
| 0.7 | 0.8 | 0.32 | 0.65 | 0.70 |
| 0.8 | 0.8 | **0.44** | 0.76 | 0.80 |
| 0.8 | 0.3 | 0.74 | 0.80 | 0.80 |

- Even with r 0.8 more than half of the variance of "today against yesterday" is error if the state persists. This matters for every view of the app that compares neighbouring days, not only for Phase 6.

## 6. More trials or more sessions

- Mean of two sessions with error correlation ρ: r₂ = 2r / (2r + (1 − r)(1 + ρ)) (review S6, reproduced).
- Factor by which the needed **days** fall with a second session a day, at r 0.5 [M]:

| ψ | ρ 0 | ρ 0.3 | ρ 0.5 |
|---|---|---|---|
| 0.3, OLS | 1.34 | 1.22 | 1.15 |
| 0.8, OLS / PRED | 1.38 / 1.52 | 1.24 / 1.31 | 1.16 / 1.20 |

- Doubling the daily burden never halves the days. With a shared daily part the gain is close to nothing.
- **Longer sessions remove only the sampling error of trials.** Split halves give that part, so they show the *largest possible* gain of a longer test before anybody builds one. This is the cheapest useful number of all.

## 7. Practice

- The trend columns assume log(1 + sessions). Before use it is compared with: exponential approach to a limit, a power curve, and a free curve over blocks of sessions. Per task, pooled over people, with individual size.
- A wrong curve leaves a slow residual that looks like a persistent state. It raises q and ψ. So the comparison comes **before** §4 is applied.

## 8. Requests to P1-R (replaces `06` §3)

| # | Quantity | Needs | Use |
|---|---|---|---|
| 1 | **Within-person SD of the daily score** per domain, own unit, after practice; its spread between people | one session a day | Smallest detectable effect (§9) |
| 2 | Autocorrelation of daily scores, lags 1 to 7 | runs of consecutive days | Filter or not; q and ψ if §3 allows |
| 3 | Sampling error of trials (split halves, corrected for length) | any session | Largest gain of longer sessions |
| 4 | ICC of two sessions on one day, **reported as ICC and not as r** | some double days, spread out | Upper bound of q |
| 5 | Sensitivity of q to C: share of C from 0 to half of S + C | no extra data | Honest range instead of a single number |
| 6 | Practice curve against the alternatives of §7 | all sessions | Before items 1 and 2 |
| 7 | Completion: rates, predictors (score and assignment of the day before), dropout, burden | all days | Bias bounds (`A4_DESIGN_SPEC_v0.4.md` §8) |
| 8 | Same measurement across devices, task forms and conditions | device and form recorded | A change of phone must not look like a change of state |
| 9 | Reliability of change (§5) | follows from 2 and 4 | What a daily comparison can carry |

## 9. Decision table (replaces `06` §4)

Written before any data exist. Level 0.01, OLS, 25% missing days.

| Finding for the primary domain | Consequence |
|---|---|
| Smallest effect that matters (owner, score units) ≥ 0.78 SD of the daily score | The 120-day design can reach 80% at level 0.01. Specify it further |
| Between 0.50 and 0.78 SD | 180 to 240 days, or lower the SD first. At 0.50 SD the 120-day design states a direction in about 36% of the people who have the effect |
| Below about 0.35 SD | **No personal experiment.** Even 240 days stay near 36% |
| Trial sampling is most of the SD | Longer or better sessions first |
| Trial sampling is a small part of the SD | Longer sessions do not help. Do not build them for this reason |
| Lag-1 autocorrelation below about 0.2 | OLS is enough |
| Completion depends on the assignment or on the previous score | No direction without bounds |

- **A cleared threshold does not authorise an experiment.** It allows a design to be written.
- The smallest effect that matters is a value judgment and comes from the owner **before** the SD is known. Otherwise it will be fitted to the result.

## 10. What can be done without people

1. Analysis code for items 1 to 5, checked on synthetic data with known values, including S = C and ψ = 0, where it must answer "not identified".
2. Item 3 on paper: sampling error of trials per task from the task specification.
3. A draft amendment of P1-R. It touches the Phase 4 and 5 plan and needs the owner.

None of this has been started.

## 11. Weak points

- Everything assumes normal errors with equal variance and an AR(1) state. Reaction times are neither, and people differ.
- Large-sample formulas are rough where they say "1 effective day". There the message is "useless", not the number.
- The 0.2 in §9 (autocorrelation) is a judgment. The rest of the table follows from `planning_s7.out` F.
- Reliability is not validity. Nothing here says that the tasks measure what matters in daily life.

## References

Schmidt, Le & Ilies (2003), 10.1037/1082-989X.8.2.206. Cranford et al. (2006), 10.1177/0146167206287721. Resolved in Crossref (`crossref_2026-12-22_s7.tsv`); full texts not read in this session.
