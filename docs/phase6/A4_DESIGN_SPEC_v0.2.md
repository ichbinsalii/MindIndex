# A-4: randomized personal experiment, design specification v0.2 (DRAFT)

**Status.** Session 5, 2026-12-22, after the feasibility benchmark. Version 0.1 is kept unchanged as the plan of that benchmark.
Synthetic data only. **No human-participant experiment and no full A-4 grid is authorised. Nothing is wired into the product.**

Sections 1 to 3 of v0.1 (what the design shows, assignment mechanism, estimands) stay valid except where stated below.
Results: `EXPLORATORY_S5_PLAN.md` R5, `aggregate_s5_check9.out`, `posthoc_s5b.out` F and G.

**Evidence labels:** [E] exploratory simulation, [M] exact or numerical, [D] derivation, [H] hypothesis, [J] judgment, [U] unknown.

## 1. Answers to the nine points of review S4 §6

| Point | Answer |
|---|---|
| ITT estimand and achieved reduction | ITT = coefficient of A_{t−1} given the trend. Achieved reduction 24.6–25.4 min for "30 less", 45–47.5 for "no video" [E] |
| Daily versus blocks | Daily assignment is the reference. Weekly blocks cut power by a half or more [E], and a 60-day weekly design cannot reach 0.05 with full enumeration [M] |
| Power at 60 and 120 days | §2 |
| Imperfect adherence | 70% adherence: power 0.60 instead of 0.87 at β 0.40 [E] |
| Carryover | Test stays valid. The GLS estimate does not keep the lag-1 target (§3) [E] |
| Missing outcomes | 25% MCAR in all runs. The MNAR case shows no visible inflation, but only one mechanism was tried [E] |
| Weak first stage | "30 less" has F < 10 in 33–42% of runs at day 60 and 10–17% at day 120; "no video" in at most 4%, but 34% at day 60 with 70% adherence [E] |
| Multiplicity across domains | One primary domain. Holm over four costs 0.05–0.29 of power at day 120 [E] |
| Assignment versus exposure | §4 wording |

## 2. What the design can detect

Power, one pre-specified primary domain, two-sided 0.05, GLS randomization test, r 0.8, ψ 0.8, ρ_x 0.9, 600 datasets each
(MCSE at most 0.02) [E]:

| Design | β 0.20, day 60 / 120 | β 0.40, day 60 / 120 |
|---|---|---|
| Daily, 30 minutes less | 0.08 / 0.18 | 0.26 / 0.47 |
| **Daily, no short video** | 0.25 / **0.44** | 0.59 / **0.87** |
| 3-day blocks, no short video | 0.17 / 0.34 | 0.47 / 0.76 |
| Weekly blocks, no short video | 0.00 / 0.13 | 0.01 / 0.44 |

**Reading.**
- With β 0.40 a "no video" day changes the next score by about 0.6 SD of the state. The design finds that in four months. With β 0.20
  (about 0.3 SD) it does so in fewer than half of the cases.
- **Compared with the passive engine in the same simulated world** (β 0.20):

| Engine | Question | Error allowance | Chance of a correct direction |
|---|---|---|---|
| Passive, C24 | association, one domain | 0.05 over four domains and nine looks | 0.08 by day 360 |
| Randomized "30 less" | effect of assignment, one domain | the domain at 0.05/4, one analysis | 0.07 at day 120 |
| Randomized "no video" | effect of assignment, one domain | the domain at 0.05/4, one analysis | 0.25 at day 120 |
| Randomized "no video" | effect of assignment, one domain | one pre-specified domain at 0.05 | 0.44 at day 120 |

  The gain comes from the larger contrast, from one pre-specified question and from one analysis. It does not come from randomization
  itself: "30 less" is no better than the passive engine reaches later. Randomization gives the right to say "assignment", which the
  passive engine never has.
- The simulated world is favourable: r 0.8, perfect adherence, no dropout, no expectancy, a constant effect. r 0.5 gives 0.59 and
  70% adherence 0.60 at β 0.40. Both together were not run.
- **Which effect sizes real users have is [U].** That decides whether this design is useful, and no simulation can answer it.

## 3. Changes to the analysis

1. **The test and the estimate are separated.**
   - *Test:* GLS statistic with 999 redraws, as in v0.1. Size holds in every configuration.
   - *Estimate:* **OLS coefficient of A_{t−1}.** With carryover and daily assignment GLS returns 0.83 of the lag-1 effect and OLS 0.99
     (paired difference 0.100, MCSE 0.006). In weekly "no video" blocks without carryover GLS is 4–19% too small.
   - A likely cause of the second point is that the weights are fitted to outcomes that contain the effect [H]. Weights from a fit that
     includes A would not make the redraws exact.
   - Price: the shown estimate has a standard deviation about 15–40% larger than GLS in the daily designs at ψ 0.8, and test and estimate can
     disagree in rare cases.
2. **With blocks and carryover OLS does not estimate the lag-1 effect either** (1.39 of it in weekly blocks with carryover 0.5). It
   estimates a mixture that includes the sustained part. The estimand must be named by design.
3. The interval must come from inverting a test whose statistic matches the estimate. Not implemented. The OLS randomization test is the
   natural choice; its power is 0.74 against 0.87 for "no video" at β 0.40.
4. R2 (exposure-effect ratio) stays secondary. The median ratio is 1.0–1.1 β without carryover, because reporting error at zero true
   exposure makes the recorded first stage smaller than the achieved one (about 10% for "no video").

## 4. Wording that the design supports

- Supported after a positive test: "In your experiment, your [domain] scores were higher on days after a day without short video."
- Needs the ITT label: "being asked to skip short video". Not supported: "short video lowers your [domain]".
- A negative or unclear result: "This experiment could not show a difference." It is not evidence of no difference.

## 5. Open before a full grid

| # | Question | Who |
|---|---|---|
| 1 | Is "no short video on random days for 120 days" acceptable as a product experience? If only "30 minutes less" is, the design is not worth building at β ≤ 0.20 | owner |
| 2 | Which domain is primary, and may the user choose it? A choice made before the start is valid | owner, reviewer |
| 3 | Longer experiments or pooled repeated experiments: at day 360, "no video", the oracle calculation gives 0.44–0.90 at β 0.20 [M] | reviewer |
| 4 | Better outcome information per day. r 0.5 against 0.8 costs 0.29 of power at β 0.40 [E], so the measurement layer is worth more to this design than a more complex analysis [J] | reviewer |
| 5 | Pairs of days with one assigned day each, instead of independent coin flips. It balances the design, and its effect on power is not measured | reviewer |
| 6 | MNAR driven by the assignment itself: the test is not valid then, and it was not simulated | reviewer |

**Not covered,** as in v0.1 §7: state-dependent adherence, expectancy, seasonal change, dropout, safety, consent and ethics.
