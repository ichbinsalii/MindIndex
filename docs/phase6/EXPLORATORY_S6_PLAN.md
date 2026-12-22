# Phase 6 session 6: exploratory plan (written before the run)

**Status.** 2026-12-22. Synthetic data only. Exploratory. No confirmation seed, no target seed and **no new development seed** is opened.
Scope: review S5 §8.3 asks for a coherent primary analysis of the randomized design (estimate, test and interval from one
estimator). It proposes ordinary least squares.

## 1. Why one check is needed

- Review S5 is right that a GLS test next to an OLS estimate is not coherent: at day 120 they disagree in 115 and 93 of 600 datasets
  (`review_s5_checks.out` 5).
- Before accepting the price of OLS, I looked at why GLS loses the lag-1 meaning. With a **known** covariance (`a4_estimators_s6.out`,
  exact linear algebra, no simulated outcomes):
  - GLS returns 0.85 of the lag-1 effect at day 120 with carryover 0.5 (r 0.8, ψ 0.8). Check 9 measured 0.83. So the fixed two-sided weights
    explain most of the gap; estimated weights are not needed for it.
  - GLS compares each day with the days **after** it too. Those carry the older assignment's carryover.
  - **A forward-only filter does not have this problem.** Each outcome is reduced by its prediction from earlier outcomes, and the
    assignment itself is used unfiltered. An independent coin flip is independent of everything before it. The estimate keeps the lag-1
    meaning (1.007, MCSE 0.003), and its standard deviation is 0.191 against 0.225 (OLS) and 0.165 (GLS).
- This is covariate adjustment with pre-assignment outcomes, a standard idea (Lin 2013 for the general case; Bojinov & Shephard 2019 for
  time-series experiments). The application to this design is my derivation.
- Open: whether this holds with an **estimated** covariance, the generator's floor, rounding and exposure noise, and whether an interval that
  matches the test covers.

## 2. Check 11

**2.1 Question.** Does the forward-filtered estimator ("FWD") give a valid test, keep the lag-1 target under carryover, have an interval
with correct coverage, and more power than OLS?

**2.2 Design.** The recorded datasets of Check 9, regenerated from their labels: ten daily configurations without rebound, 600 datasets each,
days 60 and 120, the same 999 redraws. So every comparison with the recorded OLS and GLS results is paired. It is a **re-analysis**: it can
show properties of the estimators, and it adds no independent evidence for the Check 9 power figures.

**2.3 Quantities.** Code: `tests/helpers/p6/randomizedPrimary.ts`, `checks6.ts`; aggregation `aggregate_s6_check11.py`, both committed before
the run.
- Estimate: a'P(Fy) / a'P(Fa), assigned minus not assigned. F = I is OLS.
- Test: randomization test of the sharp null with the same statistic.
- Interval: inversion of that test over constant effects. An HC2 interval is shown next to it.
- **Target:** the sample-average lag-1 effect, −β × (mean reduction that an assignment would have caused on the analysed days) / 30. It is known per
  dataset from the exposure path without the assignment. It ignores clipping of the score at ±4.

**2.4 Expectations and rules, fixed now**

| # | Expectation | Rule |
|---|---|---|
| 0 | OLS estimates and p-values equal the Check 9 record | Any difference: stop, no result is read |
| 1 | Size near 0.05 for both | A configuration is flagged if its one-sided 0.05 lower bound exceeds 0.05. FWD fails if the pooled rate over the nine configurations without MNAR is flagged |
| 2 | FWD / target ≈ 1.00 with carryover 0.5 at day 120; GLS ≈ 0.83 | FWD keeps the target if its 95% interval lies inside 0.95–1.05 |
| 3 | FWD power about 0.80–0.85 against 0.73 (OLS) for "no video", β 0.40, day 120; about 0.35 against 0.28 at β 0.20; no gain at ψ 0.3 | Paired gain with one-sided 0.05 bounds |
| 4 | Coverage of the inverted intervals 0.94–0.96 | "Holds" if the lower bound is at least 0.92, "fails" if the upper bound is below 0.94, else undecided |

**Decision rule.** FWD is proposed as primary instead of OLS **only if all of these hold:**
1. rule 1 not failed;
2. rule 2 met;
3. coverage holds in every configuration except the MNAR one, at both days;
4. the lower bound of the gain is above 0 for "no video" at day 120 at both effect sizes, and the gain at β 0.40 is at least 0.05.

Otherwise OLS is primary, as the reviewer proposes. GLS is secondary in both cases.

**2.5 Budget and stopping.** Smoke timing: 0.13 CPU-s per dataset, so about 13 CPU-minutes. Four shards with a limit of 7 CPU-minutes each
(28 in total, start-up included). A run stops only between blocks. If it stops early, the blocks completed are reported with their number.

## 3. Not run in this session

- **Check 10** (family error of the display policies). The review ties it to the owner's decision to keep the passive engine, which is open.
- The target run v0.3, the passive pilot, the full A-4 grid, anything on confirmation seeds.

---

# Results (appended after the run; sections 1 to 3 above are unchanged)

Code commit of the run `913a709`. All 600 planned blocks completed, no shard stopped, **10.87 minutes of process CPU**. Outputs:
`aggregate_s6_check11.out`, post hoc work `posthoc_s6.out`.

| Rule | Result | Verdict |
|---|---|---|
| 0. Reproduction | 0 differences in 96,000 stored OLS estimates and p-values | met |
| 1. Size | Pooled over nine configurations: FWD 0.0512 (0.0016), OLS 0.0495 (0.0016). No configuration flagged | met |
| 2. Target under carryover, day 120 | FWD 0.976 [0.9500, 1.0021]. OLS 0.990 [0.960, 1.021]. GLS 0.828 [0.805, 0.851] | met, **with no margin** |
| 3. Gain over OLS, "no video", day 120 | β 0.20: +0.077, lower bound +0.048. β 0.40: +0.070, lower bound +0.044 | met |
| 4. Coverage | 0.943–0.958 for both estimators in all 20 configuration × day combinations, MNAR included | holds everywhere |

**Decision by the pre-written rule:** all four conditions hold, so **FWD is proposed as the primary analysis.**

**Read with these limits:**
- **Rule 2 was met by 0.00004.** A different set of 600 datasets could have failed it. With both effect domains together, which was not the rule, FWD is
  at 0.988 [0.967, 1.009] and GLS at 0.838 (post hoc).
- **FWD is slightly attenuated against OLS** on the same data: −1.4% [−2.1, −0.6] at day 120 and −3.0% [−4.1, −1.9] at day 60 (post hoc). A
  likely cause is that the weights are fitted to outcomes that contain the effect [H].
- **The gain depends on persistence.** At ψ 0.3 there is none (−0.010 at day 120). At day 60 it is about 0.05 at most, and at r 0.5
  it is negative there (−0.027).
- The power figures belong to the same datasets as Check 9. They are not a second confirmation of it.
- *Expectation 3* was right for β 0.40 (0.805) and β 0.20 (0.360).

| Power, primary domain, day 120 | OLS | FWD | GLS (sharp null only) |
|---|---|---|---|
| No video, β 0.20 | 0.283 | 0.360 | 0.442 |
| No video, β 0.40 | 0.735 | 0.805 | 0.872 |
| 30 minutes less, β 0.20 | 0.120 | 0.137 | 0.175 |
| 30 minutes less, β 0.40 | 0.275 | 0.362 | 0.465 |
| No video, β 0.40, adherence 70% | 0.427 | 0.490 | 0.602 |
| No video, β 0.40, carryover 0.5 | 0.698 | 0.797 | 0.792 |
| No video, β 0.40, ψ 0.3 | 0.707 | 0.697 | 0.715 |
| No video, β 0.40, r 0.5 | 0.517 | 0.568 | 0.585 |

**Deviation:** none in design, seeds, size or rules.
