# A-4: randomized personal experiment, design specification v0.1 (DRAFT)

**Status.** Written in session 5 (2026-12-22) before the feasibility benchmark (Check 9) was run.
Research on synthetic data only. **No human-participant experiment is authorised, and nothing here is
wired into the product.** The full A-4 grid is not authorised.

**Evidence labels:** [F] repository fact, [M] exact or numerical implication, [D] my derivation,
[J] engineering judgment, [H] hypothesis, [U] unknown.

It resolves the two issues of review S4 §6 (achieved versus assigned reduction; weekly blocks versus
daily assignment) and answers the nine points listed there.

## 1. What the design can and cannot show

- It shows the effect of **being assigned** a low-exposure day on the next day's score of the same
  person, in the period of the experiment. That is the ITT effect.
- It does not show the effect of the exposure itself without further assumptions (§3), the effect of a
  sustained change of habit, or anything about other people.
- The wording "the effect of short video on you" is therefore not supported by the ITT result.

## 2. Assignment mechanism (issue B)

**The inconsistency.** Documents 02 (E6, Proposition 8) and 04 (R1 row) describe weekly blocks. The code and
the v0.1 grid use independent daily assignment. Both cannot be "the design".

| Design | Assignment | Redraw used by the test |
|---|---|---|
| **Daily (reference)** | A_t ~ Bernoulli(0.5), independent, every day | The same |
| Paired blocks of b days | Consecutive pairs of blocks; one block of each pair is assigned, random order | The same |

**Decision [J]: daily assignment is the reference design. Blocks are a sensitivity** for the case that
carryover lasts more than a day.
- With oracle covariance, weekly blocks raise the GLS standard error by 12–63% against daily assignment
  at 60 and 120 days, because a block contrast competes with the slowly moving state [M]
  (`a4_precision_s5.out`).
- The randomization test redraws the whole sequence from the mechanism that produced it. The v0.1
  prototype redrew days independently whatever the design. It is kept for the record and not used.
- With weekly blocks a 60-day experiment has at most 2^5 = 32 different sequences, so the smallest
  attainable two-sided p-value is 1/16 = 0.0625 with full enumeration. **A 60-day weekly-block experiment
  cannot reach 0.05** [M], except by the randomness of sampled redraws. At 120 days there are 2^9 = 512.

## 3. Estimands (issue A)

- **ITT(contrast) = E[Y_t | A_{t−1} = 0] − E[Y_t | A_{t−1} = 1]**, reported as the coefficient of A_{t−1} given the
  trend columns. It includes the floor at zero, imperfect adherence, clipping of the score and the
  observation mechanism. **It is not β × nominal minutes.**
- **Achieved reduction**, perfect adherence, generator's exposure distribution (mean 45.97 min) [M]:

| Assigned day | Nominal | Achieved |
|---|---|---|
| "30 minutes less" | 30 | 24.78 |
| "60 minutes less" | 60 | 39.76 |
| "No short video" | all | 45.97 |

- **Exposure-effect ratio (R2):** ITT divided by the first stage on recorded exposure. It needs the exclusion
  restriction (the assignment acts only through the exposure), which cannot be tested here. It is
  secondary, always labelled as needing that assumption, and never shown when the first stage is weak.
- **Per-assignment and sustained effects differ** when the exposure acts for more than a day. Daily
  assignment estimates the lag-1 part. Blocks mix the lags.

## 4. Precision before any simulation [M]

`a4_precision_s5.out`: oracle covariance, 25% missing outcomes, normal approximation, one primary domain,
two-sided 0.05. Ranges are over r 0.5 / 0.8 and ψ 0.3 / 0.8.

| GLS power, daily assignment | Day 60, β 0.20 | Day 120, β 0.20 | Day 120, β 0.40 | Day 360, β 0.20 |
|---|---|---|---|---|
| "30 minutes less" | 0.07–0.11 | 0.09–0.17 | 0.20–0.52 | 0.16–0.42 |
| "No short video" | 0.11–0.25 | 0.18–0.46 | 0.54–0.96 | 0.44–0.90 |

- **Randomization does not make the data informative by itself.** The "30 minutes less" design at β 0.20
  has at most a 17% chance of a detection in four months. My statement in protocol v0.2 §10 ("designs that
  raise information") was untested and is wrong for that design.
- What raises power: a larger contrast, daily rather than weekly assignment, GLS weights when the state
  persists, one pre-specified domain with one analysis, more days, higher reliability.
- For 80% power with one primary domain and "no video" days, the effect per 30 minutes must be at least
  0.30–0.55 at day 120 and 0.17–0.31 at day 360. Whether effects of that size exist in users is [U].

## 5. Analysis

1. Outcome rows: every day with a score and a known assignment for the day before. Columns 1, log(1 + d),
   d/100, A_{t−1}.
2. **Statistic:** GLS coefficient of A_{t−1}. The working covariance (state + noise) is fitted by REML to the
   outcomes **without the assignment**. Under the sharp null the outcomes do not depend on A, so the weights
   are the same in every redraw.
3. **Reference:** 999 redraws of the full sequence, p = (1 + #{|S*| ≥ |S|}) / 1000. The test is exact under
   the sharp null whatever the true error process, including a wrong working covariance [D]. OLS is
   reported next to it.
4. **Exactness needs** that the assignment does not change who is observed. If a video-free day makes a
   test more or less likely the next day, the test is not valid. Check 9 includes one such case.
5. **One primary domain and one analysis day, fixed before the start.** The other domains are secondary with
   Holm. Interim looks are not part of v0.1. They would need their own error spending.
6. **First stage:** coefficient of A on recorded exposure, with its F statistic. R2 is withheld when F < 10
   [J, the conventional rule of thumb].
7. The interval comes from inverting the test over a grid of constant effects. Not implemented yet.

## 6. Feasibility benchmark (Check 9)

Base: ψ 0.8, r 0.8, ρ_x 0.9, reporting-error ratio 0.2, MCAR, 120 days with horizons 60 and 120.
19 configurations (`CHECK9_CELLS` in `tests/helpers/p6/checks5.ts`):

| Block | Configurations |
|---|---|
| Size, β 0 | daily "30 less"; weekly "no video"; daily "60 less" with MNAR (the violation in §5.4) |
| Design × effect | daily 30 / weekly 30 / daily none / 3-day none / weekly none, at β 0.20 and 0.40 |
| Sensitivity at β 0.40 | 70% adherence; carryover 0.5 (daily and weekly); 30% rebound the next day; ψ 0.3; r 0.5 |

Plan, expectations and reading rules: `EXPLORATORY_S5_PLAN.md` §6.

## 7. Not covered in v0.1

- Adherence that depends on the person's state, expectancy (the person knows the assignment), learning to
  game the test, seasonal change, and dropping out of the experiment.
- Expectancy cannot be removed by any analysis. A self-experiment is unblinded.
- Safety, consent, burden and ethics of asking a user to abstain. These need their own review before any
  human-participant work.
