# A-4: randomized personal experiment, design specification v0.3 (DRAFT)

**Status.** Session 6, 2026-12-22, after review S5. Versions 0.1 and 0.2 are kept unchanged; **this version replaces them.**
Synthetic data only. **No human-participant experiment and no full A-4 grid is authorised. Nothing is wired into the product.**

**Evidence labels:** [E] exploratory simulation, [M] exact or numerical, [D] derivation, [L] verified source, [H] hypothesis, [J] judgment,
[U] unknown.

## 1. Design

- **Assignment:** every day, independently, with probability 0.5: "skip short videos today" (A = 1) or "a normal day" (A = 0). The whole
  sequence and its generator seed are fixed before the start.
- **Outcome:** the score of the next day in **one primary domain**, chosen before the start. The other domains are secondary (Holm).
- **One analysis day**, fixed before the start. No interim looks in this version.
- Blocks stay a sensitivity design. The primary analysis below is **not** valid for the lag-1 effect in blocks, because assignments within a
  block are not independent.

## 2. Sign convention (corrects a confirmed defect of v0.1 §3)

- **ITT = E[Y_t | A_{t−1} = 1] − E[Y_t | A_{t−1} = 0]**, assigned minus not assigned. v0.1 wrote the reverse.
- **Achieved reduction = E[X | A = 0] − E[X | A = 1]**, in minutes, positive when the assignment lowers the exposure.

Audit of every use:

| Place | Sign used | Verdict |
|---|---|---|
| v0.1 §3, formula | not assigned minus assigned | **Wrong.** Corrected here |
| v0.1 §5, v0.2 §1, "coefficient of A_{t−1}" | assigned minus not assigned | Right, and contradicts the formula in v0.1 |
| `randomized.ts`, `randomizedPrimary.ts` | assigned minus not assigned; first stage the same (negative) | Right; now stated in the headers |
| `checks5.ts`, `runA4` "achieved" | A = 0 minus A = 1 | Right, as defined above |
| `aggregate_s5_check9.py`, target −β × achieved / 30 and direction rule "estimate < 0" | assigned minus not assigned | Right for β > 0 |
| Exposure-effect ratio: ITT / first stage | both negative, ratio positive | Right |
| Randomization test | two-sided, sign-free | Not affected |

No recorded number changes. In the simulation a positive β means that more video goes with a **higher** score. That sign is arbitrary, and the
product wording must work in both directions.

## 3. Four different targets

| Target | Meaning | Which analysis addresses it |
|---|---|---|
| **Sharp null** | No assignment changed any score on any day | Randomization test with **any** statistic, GLS included. Rejecting it says "some effect somewhere", not which one |
| **Average lag-1 effect of the assignment** (primary) | Mean over the analysed days of the change in the next day's score caused by that day's assignment, older assignments as the design drew them | Forward-filtered estimate, or OLS |
| **Lag-1 effect of the exposure** | The same per minute of video | Needs the exclusion restriction. Secondary, never the headline |
| **Sustained policy** | Always skipping against never skipping | **Not identified** by daily coin flips when effects last or accumulate |

- GLS is not an estimate of the second row when older assignments matter. It returns 0.83 of it at day 120 with carryover 0.5 [E].
- **Why [M]:** with a *known* covariance GLS already returns 0.85 (`a4_estimators_s6.out`). It compares each day with later days too, and those carry
  this assignment's carryover. Estimated weights explain at most the small remainder. This resolves the open decomposition in review S5 §8.2.

## 4. Primary analysis: one estimator, its own test, its own interval

Review S5 asks for one coherent analysis and proposes OLS. I agree with the requirement. For the estimator I propose a third option that was
not on the table.

**Forward-filtered estimator (FWD).** Code: `tests/helpers/p6/randomizedPrimary.ts`.
1. Fit the working covariance (state plus noise) to the outcomes **without** the assignment.
2. Replace each outcome by its difference from the prediction made from **earlier** outcomes only. Filter the trend columns in the same way.
3. Estimate τ̂ = a′P(Fy) / a′P(Fa), with the assignment itself as the instrument.
4. *Test:* redraw the assignment sequence 999 times and use the same statistic.
5. *Interval:* all constant effects that this test does not reject. It excludes 0 exactly when p ≤ 0.05.

**Properties**

| Property | FWD | OLS | GLS |
|---|---|---|---|
| Exact test of the sharp null | yes [D] | yes | yes |
| Keeps the lag-1 target with carryover, day 120 [E] | 0.976 [0.950, 1.002] | 0.990 [0.960, 1.021] | **0.828** |
| Coverage of the matching interval [E] | 0.943–0.958 | 0.943–0.957 | not defined |
| Power, "no video", β 0.20 / 0.40, day 120 [E] | 0.36 / 0.81 | 0.28 / 0.74 | 0.44 / 0.87 |
| Needs a fitted working covariance | yes | no | yes |

- **Why it keeps the target [D].** The coin flip of day t − 1 is independent of everything observed before it. Subtracting a prediction from
  earlier outcomes therefore removes noise and cannot remove or import an effect of that flip. This is covariate adjustment with
  pre-assignment outcomes: general theory in Lin (2013) [L], randomization inference for time series in Bojinov & Shephard (2019) [L]. The
  application here is my derivation and needs review.
- **Its price.** It is slightly attenuated (1.4% against OLS at day 120, 3.0% at day 60), needs a covariance fit, and gains nothing when the
  daily state hardly persists (ψ 0.3).
- **Status of the choice.** It met the rule written before Check 11. One of the four conditions was met without any margin.
- **OLS is the reference analysis** and is always reported next to it. If the reviewer prefers OLS as primary, the loss is 0.07–0.08 of power at day
  120 and nothing else changes.
- **GLS** is a secondary test of the sharp null. It gives no displayed estimate.
- The interval is approximate for effects other than 0: weights are not refitted, and a constant effect is assumed.

## 5. When a result may be shown

- **The level of the test is a reliability decision, not a habit.** Let w be the share of users for whom the assignment has no effect. The share of
  shown directions that are wrong is about w·a / (w·a + (1 − w)·power). For "no video", day 120, FWD [M from E]:

| | β 0.20, level 0.05 | β 0.20, level 0.01 | β 0.40, level 0.05 | β 0.40, level 0.01 |
|---|---|---|---|---|
| Power | 0.36 | 0.16 | 0.81 | 0.62 |
| Wrong among shown, w = 0.5 | 12% | 6% | 6% | 2% |
| Wrong among shown, w = 0.8 | **36%** | **20%** | **20%** | 6% |

- **Proposal [J]:** always show the interval. Show the directional sentence only at p ≤ 0.01. This has to be decided before any human use.
- Wording for either direction: "In your experiment, your [domain] scores were **higher / lower** on days following a day when you were **asked to skip**
  short videos." The earlier wording ("after a day without short video") described the exposure and not the assignment, and is withdrawn.
- Unclear result: "This experiment could not show a difference." It is not evidence that there is none.
- Never: "short video lowers your [domain]", or any statement about a permanent change of habit.

## 6. Missing scores (corrects v0.2 §5 row 6)

- **What was simulated.** In the MNAR configuration the chance of a missing test depends on the exposure of the day before **and** on the person's state.
  The assignment changes that exposure. So an **indirect** path from the assignment to missingness was already present. Size held (0.049–0.057) [E].
- **What was not simulated:** a **direct** path, for example skipping the test because the assignment was annoying.
- **Size of the problem [D], first order:** bias ≈ s · Δm · V. Here s is the log-odds change of missingness per unit of the state, Δm the difference in the
  missing share between assigned and other days, and V the covariance of the score with that state. With s 0.6, V 0.5 and a 10-point difference it is
  about 0.03 SD, against effects of 0.3–0.6 SD. It grows with s and Δm, and neither is known for real users [U].
- **Safeguard:** completion is an outcome without missing values. The same randomization test on "test completed the next day" is exact and is reported
  first. It is weak: over 120 days a 10-point difference is about 1.3 standard errors. So a clean result does not prove that the path is absent, and a
  bound over plausible s and Δm belongs next to the estimate.

## 7. Feasibility after the revision

- With a coherent analysis, one domain, daily "no video" days, perfect adherence, r 0.8 and ψ 0.8, day 120 gives 0.36 at β 0.20 and 0.81
  [0.77, 0.84] at β 0.40. Whether 0.80 is reached is undecided. v0.2 quoted the GLS figures (0.44 and 0.87), which belong to the sharp null only.
- "30 minutes less" reaches 0.14 and 0.36. **It is not worth building at these effect sizes** [J].
- With 70% adherence it is 0.49 at β 0.40, with r 0.5 it is 0.57.
- Which effect sizes, reliability and persistence real users have is [U].

## 8. Open

| # | Question | Who |
|---|---|---|
| 1 | Is "no short video on random days for 120 days" acceptable? | owner |
| 2 | FWD or OLS as primary | reviewer |
| 3 | Level 0.01 for the directional sentence | owner, reviewer |
| 4 | Before any larger grid: a configuration with a direct assignment → missing path, and low reliability together with low adherence | reviewer |
| 5 | Adherence that depends on the state, expectancy, dropout, seasonal change, safety, consent, ethics | not covered by any simulation here |

## References

- Bojinov & Shephard (2019), 10.1080/01621459.2018.1527225. Lin (2013), 10.1214/12-AOAS583. Both resolved in Crossref
  (`crossref_2026-12-22_s6.tsv`).
