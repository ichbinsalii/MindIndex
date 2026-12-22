# Session 5 exploratory checks: plan, written before any run

**Status.** Written 2026-12-22, committed and pushed before any seed below is used. Authorised by review S4 §8
(items 1–4, 7, 8). Development data only. **No result here can validate a method, and a pass supports
continued development only.** Results are added in marked sections after the runs; the plan text above
them is not changed.

## 1. Common rules

- **Limit:** each check at most 30 CPU-minutes of **process CPU time** (`process.cpuUsage()`, jest start-up
  included), split evenly over four shards. Sessions 2–4 recorded elapsed time and called it CPU time.
- **Balanced stopping:** one block is one replicate index across all cells of the check. A shard starts no
  block after 7.4 CPU-minutes. If a check stops early, its achieved size is reported and its operating
  characteristics are recomputed for that size before the verdict is stated.
- **Seeds:** `p6dev|check<k>|s5v1|<cell id>|<cell key>|<replicate>`, new for every check (Check 9 appends the
  design). No earlier run used these prefixes. Replicate 0 of the session 4 pattern `p6dev|remedy|` is not
  reused.
- **Records** are written once per block, never resumed or overwritten. The aggregation scripts
  (`docs/validation/phase6-calcs/aggregate_s5_check*.py`) are committed with this plan.
- **What was seen before writing this:** smoke runs of 2–12 blocks (`p6smoke|`) for cost and to see that the
  scripts run. Their aggregates were written to scratch files and not read. During unit testing the
  Satterthwaite df and integrated critical values of about two dozen smoke fits were printed; no
  error rate was.

**Why the sizes are larger than review S4 discussed.** P3R was reimplemented for all looks and domains of a
dataset at once (`tests/helpers/p6/fast.ts`). It reproduces all 10,732 P3R fits stored in Check 4 exactly
(every difference 0) and takes about 0.12 s for nine looks and four domains, against 1.46 s for three looks
before. The 30 CPU-minute limits are unchanged.

| Check | Content | Datasets | Expected process CPU |
|---|---|---|---|
| 5 | P3R calibration at the design null, nine looks | 4 cells × 2,000 | 16–22 min |
| 6 | flatQ policies: usefulness side | 8 cells × 1,000 | 16–22 min |
| 7 | R01 bias, OLS only | 2 cells × 20,000 | 8–11 min |
| 8 | Small-sample reference distributions | 4 cells × 1,600 | 18–24 min |
| 9 | Randomized-design feasibility | 19 configurations × 600 | 18–24 min |

They answer different questions with different cells. Check 6 uses Check 5's datasets for its safety side,
because review S4 asks for both policies on identical datasets.

## 2. Check 5: P3R at the design null (revised)

**Design.** Cells C02, C04, C06, C08 (ρ_x 0.9, β 0). All nine proposed inferential looks, 120 to 360.
Method P3R as in Check 4, without a flatQ refusal.

**Primary question.** Is the non-coverage of the unadjusted 95% interval below u = 0.075, with no evidence
that it exceeds a = 0.06, at looks 120, 240 and 360?

**24 comparisons:**
- 12 domain × look, pooled over the cells (exact binomial bounds, N = 8,000);
- 12 cell × look, pooled over the domains, with the dataset as the cluster. The pooled comparisons alone
  could hide one bad cell.

**Zones.** For each comparison, with one-sided 0.05 bounds:
- PASS: U < 0.075 and L ≤ 0.06;
- FAIL: the lower bound at 0.05/24 exceeds 0.06;
- INCONCLUSIVE otherwise, or if a cell has fewer than 80% of its planned datasets unrefused at that look.

**Overall rule.** PASS if all 24 pass. FAIL if any fails. Otherwise INCONCLUSIVE.

**Operating characteristics** (`check5_oc_s5.out`, dependence between looks and domains assumed):

| True rate, same in every cell | One comparison: P(PASS) | Whole check: PASS / INCONCLUSIVE / FAIL |
|---|---|---|
| 0.050 | 1.000 | 1.00 / 0 / 0 |
| 0.055 | 1.000 | 0.99 / 0.01 / 0 |
| 0.058 | — | 0.86 / 0.14 / 0 |
| 0.060 | 0.952 | 0.37 / 0.59 / 0.04 |
| 0.065 | 0.422 | 0 / 0.08 / 0.92 |
| 0.075 | 0.000 | 0 / 0 / 1.00 |

One bad cell at 0.07 with the others at 0.05 gives FAIL with probability 0.97.

**Also reported:** refusals separately; the share of dataset resamples that give each overall verdict.

**Secondary, no pass or fail for the check:**
- *Adjusted tail* (nominal 0.00320, the tail the display rule uses) at each look. "Elevated" if the lower
  bound at 0.05/9 exceeds the nominal value.
- *Any false statement over the nine looks*, per dataset and per path, against the G4F limits
  (a 0.06, u 0.075). This is the first direct measurement of the sequence. It covers four design-null cells
  only, so it cannot pass G4F, and it does not qualify the display policy.

**Expectation.** Unadjusted: 0.050–0.060 at look 120 and 0.045–0.055 later; overall PASS with probability
about 0.75, the main risk being C04 at look 120. Adjusted tail at look 120: 1.2–2 times nominal, near nominal
from look 240. Any false statement: 0.03–0.07 per cell. flatQ is frequent (30–70%) in the ψ 0.3 cells at look
120.

## 3. Check 6: flatQ as a flag (A) or as a refusal (B)

**Design.** Paired on identical datasets.
- *Safety side:* the Check 5 datasets.
- *Usefulness side:* C17–C24 (all β 0.20 core cells), 1,000 datasets each. Truth: target run v0.2.

**Reported per policy:** conditional non-coverage with and without the flag **within** each cell; any false
statement per dataset; false statements per shown analysis; refusal frequency; correct directional statement
by day 360, at day 360, and number of looks with one.

**Rule.**
1. If A meets the family limits (U < 0.075 and L ≤ 0.06) in all four null cells, flatQ stays a recorded flag:
   the refusal is not needed for safety.
2. If A does not, B does, and B's relative loss of correct statements by day 360 (pooled over the eight
   cells) has a one-sided 95% upper bound of at most 20%, B is recommended.
3. Otherwise neither policy is recommended.

The 20% is my judgment [J]. A recommendation is for the next draft, not an adoption.

**Expectation.** Within a cell, flagged analyses miss more often at look 120 when ψ is 0.8 and not
noticeably when ψ is 0.3. B silences most early analyses at ψ 0.3 and loses more than 20% there. Most likely
outcome: rule 1 or rule 3.

## 4. Check 7: where R01's bias comes from (OLS only)

**Design.** R01 and C24 (the same cell with reporting error), 20,000 datasets each in 80 chunks of 250, looks 60,
90, 120, 180, 240, 360. Each dataset is generated once with its latent series. Twelve paired variants: exposure
true / reported before rounding / rounded; outcome before / after clipping and rounding; complete / MCAR. For each:
the mean OLS estimate before and after the refusal rules, and the pooled-moment target of the same
datasets.

**Rule at look 120, recorded data, after refusals, R01** (b = mean OLS − pooled target, e = its MCSE):
- |b| + 2e < 0.015: the session 4 value (+0.048) was mostly Monte Carlo noise;
- |b| − 2e > 0.010: a real finite-sample bias; the paired factor effects then say which step makes it;
- otherwise no conclusion.

**Expectation.** Noise: |b| < 0.005 in R01 at every look. In C24 mean OLS lies slightly **below** the pooled
target at early looks. Reason [D]: each dataset removes its own mean and trend from a persistent exposure, so
the true exposure loses variance and the reporting error does not. The pooled target does not remove
per-dataset means. This would be a mismatch between the target and what a single analysis estimates, and
grows with ρ_x.

## 5. Check 8: reference distribution of P3R in small samples

**Design.** The four Check 5 cells with new seeds, 1,600 datasets each, looks 60, 90, 120, 180, 360. Three
references on the same fits:
- **T0:** t(n − k), as now;
- **T1:** Satterthwaite-type, ν = 2/Var(log V̂), with Var(log V̂) = 2/(n − k) + g'H⁻¹g over the profile REML in
  (ψ, q). T0 where it is undefined (at a boundary of ψ or q, or no positive definite curvature);
- **T2:** the t(n − k) law averaged over the (ψ, q) grid with REML-likelihood weights. It needs no optimum, so
  boundaries and flat likelihoods are not special cases.

No conventional mixed-model df is used. The oracle SE of the same design separates two different faults: a
variance estimate that is too small on average (df cannot repair it) and one that is too variable.

**Rule.**
- A correction is *needed* if T0's adjusted tail at look 120 has a one-sided 95% lower bound above nominal.
- A reference *meets the rule* if at look 120 its adjusted tail has an upper bound below 1.5 × nominal, its
  unadjusted non-coverage is in [0.04, 0.06], and its median width at looks 180 and 360 is at most 5% above
  T0 in every cell.
- If T0 meets the rule and no correction is needed, T0 stays. A replacement would need its own fresh-seed
  check.

**Expectation.** T0's adjusted tail at look 120 is 1.2–2 times nominal. T1 is too conservative where it is
defined (the df printed in unit tests were 5–26) and often undefined at ψ 0.3. T2 lies between.

## 6. Check 9: randomized design

**Design.** `A4_DESIGN_SPEC_v0.1.md` §6: 19 configurations, 600 synthetic datasets each, horizons 60 and 120,
999 redraws.

**Reported:** size; achieved reduction; first stage; ITT mean against −β × achieved/30; power of OLS and GLS for
one pre-specified domain; Holm over four; the exposure-effect ratio.

**Rule.**
- If the test rejects more often than 0.05 at a one-sided 5% level in a sharp-null configuration without
  MNAR, the implementation is treated as broken and no power figure is used.
- *Planning reference [J]:* power 0.80 for one primary domain by day 120. It is not an owner decision.

**Expectation** (from `a4_precision_s5.out`, day 120, GLS): daily "30 less" 0.17 at β 0.20 and 0.50 at β 0.40;
daily "no video" 0.45 and 0.95; weekly "no video" 0.2 and 0.6. Weekly blocks at day 60 reject almost never
(the smallest exact p-value is 0.0625; only sampled redraws can go below 0.05). 70%
adherence cuts power at β 0.40 to about 0.75. Carryover does not bias daily assignment and helps weekly
blocks a little. The MNAR case rejects slightly too often or not visibly.

## 7. Commands

```bash
P6_S5=<check> P6_STAGE=p6dev P6_BLOCKS=<blocks> P6_SHARD=<k>/4 P6_CPU_MIN=7.4 \
P6_OUT=validation-runs/phase6/s5 P6_COMMIT=$(git rev-parse HEAD) \
npx jest tests/research/phase6/p6-checks-s5.test.ts --runInBand -t 'phase 6 s5 shard'
```

Blocks: check5 2000, check6 1000, check7 80, check8 1600, check9 600.

---

# Results (added after the runs; the plan above is unchanged)

**Run.** Code commit `1a91069`, 2026-12-22. All planned blocks were completed. No check reached its CPU limit, so the
operating characteristics stated in the plan apply. Before Check 5 the fast engine was run on the 699 stored Check 4
datasets: 10,732 fits, every difference 0 (`validation-runs/phase6/s5/regression-check4.json`).

| Check | Datasets | Process CPU, start-up included | Verdict by the pre-written rule |
|---|---|---|---|
| 5 | 8,000 | 17.7 min | **PASS** (24 of 24 comparisons) |
| 6 | 8,000 | 16.2 min | **Neither flatQ policy is recommended** |
| 7 | 40,000 | 9.0 min | R01's session 4 bias was mostly Monte Carlo noise |
| 8 | 6,400 | 15.8 min | t(n − k) stays; no replacement meets the rule |
| 9 | 11,400 | 19.9 min | Size holds. "No video" daily reaches 0.80 power at β 0.40, not at 0.20 |

Records: `validation-runs/phase6/s5/*.jsonl.gz`. Aggregates: `docs/validation/phase6-calcs/aggregate_s5_check5.out` to
`aggregate_s5_check9.out`. Post hoc work: `posthoc_s5.out`, `posthoc_s5b.out`.

## R1. Check 5

**Primary: PASS.** No analysis was refused at any look.

| Look | Four domains, pooled over cells | Four cells, pooled over domains |
|---|---|---|
| 120 | 0.051–0.055 | 0.049–**0.061** (C04, upper bound 0.065) |
| 240 | 0.046–0.051 | 0.044–0.055 |
| 360 | 0.045–0.047 | 0.044–0.051 |

Resampling whole datasets gives PASS in 0.962 of resamples, INCONCLUSIVE in 0.036, FAIL in 0.002.

**Secondary: the sequence does not keep its promise in C04.**
- *Adjusted tail, nominal 0.00320.* Look 120: 0.0046, 1.45 × nominal, elevated after the correction for nine looks.
  Looks 150 to 210: 1.15–1.23 ×, not established after correction. From look 240 on: 0.85–1.04 ×.
- *Any false statement over the nine looks, per dataset:*

| C02 | C04 | C06 | C08 | Pooled |
|---|---|---|---|---|
| 0.0635 [0.055, 0.073] | **0.0760 [0.067, 0.087]** | 0.0485 [0.041, 0.057] | 0.0550 [0.047, 0.064] | 0.0607 [0.056, 0.065] |

  C04 is in the FAIL zone of the G4F limits (lower bound above 0.06). The pooled rate is inside the PASS zone.
  G4F pools within a family, so **a pooled G4F would have passed while one cell fails.** This was not a gate run.
- No equivalence statement was shown in 8,000 datasets.

**Against the expectation.** As expected for the unadjusted interval and the tail. Any false statement was expected at
0.03–0.07; C04 is above that range.

## R2. Check 6

- *Rule 1 fails:* policy A does not meet the limits in C04.
- *Rule 2 fails:* policy B meets the limits in all four cells (0.004, 0.043, 0.009, 0.048), but its relative loss of correct
  statements is 0.40, upper bound 0.42, against a limit of 0.20.
- *Rule 3 applies:* **no policy is recommended.** flatQ stays a recorded flag, because that is the status quo, not because it
  was shown to be safe.
- *Within a cell* flagged analyses miss more often: C04 at look 120, 0.086 against 0.039; C08, 0.131 against 0.048. In C02 and
  C06, 0.054 against 0.027. So the session 4 association was not only an imbalance between cells.
- *Why the refusal is a poor tool:* at ψ 0.3 it silences 67–88% of all analyses, where non-coverage with the flag is about
  nominal.

**Measured usefulness (policy A), β 0.20, θ_E3 about 0.16.** Correct direction in one effect domain by day 360: 0.079–0.232 in
the eight core cells, mean 0.143. At day 360: 0.036–0.163. The session 4 projection said 0.06–0.23.

**Against the expectation.** Rule 3 was one of the two expected outcomes. The effect of the flag at ψ 0.3 was expected to be
"not noticeable" and is about a factor of two; that expectation was wrong.

## R3. Check 7

- **R01, look 120, after refusals:** bias −0.0030 (MCSE 0.0013), so |b| + 2e = 0.0056 < 0.015: mostly Monte Carlo noise.
- The session 4 values lie 2.4 (look 60) and 2.9 (look 120) of their own MCSE above the new mean. That is unusual for one
  number and less so for the largest of many. No code difference was found: the same datasets give the same estimates in the
  new engine. **Chance is the best available explanation; it is not proven.**
- **A real, small mismatch between the pooled target and one user's expected estimate** exists, as predicted for C24:

| Look | R01, no reporting error | C24, reporting error |
|---|---|---|
| 60 | −0.0080 (0.0024) | −0.0348 (0.0020) |
| 120 | −0.0030 (0.0013) | −0.0165 (0.0010) |
| 240 | −0.0017 (0.0007) | −0.0086 (0.0005) |
| 360 | −0.0010 (0.0005) | −0.0054 (0.0004) |

  - In C24 it comes from the reporting error (−0.0175 at look 120), as derived in the plan. Rounding adds −0.0007 and −0.0029
    in the two cells. Clipping, MCAR and refusals add nothing measurable.
  - It is 10% of θ_E3 at look 120 and 0.07 of a standard error, so it hardly affects coverage. It pulls estimates **towards
    zero**: safe for direction statements, unsafe for equivalence statements.
- *Against the expectation:* the prediction |b| < 0.005 in R01 "at every look" failed at looks 60 and 90 (−0.0080, −0.0054).

## R4. Check 8

| Look 120 | Adjusted tail (nominal 0.00320) | Upper bound, limit 0.0048 | Unadjusted 95% | Largest width ratio at looks 180 and 360, limit 1.05 | Meets the rule |
|---|---|---|---|---|---|
| T0: t(n − k) | 0.00383 (0.00039) | 0.00447 | 0.0526 | 1 | yes |
| T1: Satterthwaite-type | 0.00254 | 0.00305 | 0.0454 | 1.141 | no, too wide |
| T2: integrated over (ψ, q) | 0.00270 | 0.00323 | 0.0549 | 1.059 | no, narrowly |

- **The rule says a correction is not shown to be needed.** The margin is thin: the lower bound is 0.00319 and the nominal
  value 0.00320.
- **Check 5 at the same look says the tail is elevated.** Both checks together (post hoc): 246 of 57,600 = 0.00427, 1.34 ×
  nominal, 90% interval 1.19–1.48 ×. I read this as a real excess of about a third at look 120 that vanishes by look 240. The
  verdict of the rule stands.
- *Where it comes from:* the variance estimate is right on average (mean ratio to the oracle 1.01–1.08) and too variable: its
  spread at look 120 corresponds to 10–22 degrees of freedom, against 61 residual ones.
- The Satterthwaite formula is undefined in 27–57% of the look 120 fits, mostly because ψ or q sits at a boundary.

## R5. Check 9

- **Size.** No sharp-null configuration exceeds 0.05. Of 76 comparisons at a one-sided 5% level one is above (0.064, OLS, rebound
  configuration), fewer than chance gives. The MNAR configuration shows no visible inflation (0.053 and 0.048 at day 120).
- **Power for one pre-specified domain at day 120, GLS** (MCSE at most 0.02):

| Design | β 0.20 | β 0.40 | β 0.40, Holm over four domains |
|---|---|---|---|
| Daily, 30 minutes less | 0.18 | 0.47 | 0.27 |
| Daily, no video | 0.44 | **0.87** | 0.80 |
| 3-day blocks, no video | 0.34 | 0.76 | 0.58 |
| Weekly blocks, no video | 0.13 | 0.44 | 0.16 |

- **Sensitivity of "daily, no video" at β 0.40:** 70% adherence 0.60; carryover 0.79; rebound 0.93; ψ 0.3 0.72; r 0.5 0.59.
- **Day 60 is too short:** 0.59 at best at β 0.40 without rebound, 0.25 at β 0.20.
- **Achieved reduction:** 24.6–25.4 minutes for "30 less" and 45–47.5 for "no video", as derived.
- **Post hoc: GLS and OLS do not estimate the same quantity here either.**
  - With carryover and daily assignment GLS gives 0.83 of the lag-1 target and OLS 0.99.
  - In weekly "no video" blocks without carryover GLS is 4–19% below the target and OLS is not. A likely reason is that the
    weights are fitted to outcomes that contain the effect, so part of a week-long contrast is taken for the slow state [H].
  - The test stays valid under the sharp null. The **estimate** shown to a person should therefore not be the GLS
    coefficient by default.
- *Against the expectation:* power of "no video" daily was expected at 0.95 and is 0.87; weekly 0.2 and 0.6, measured 0.13 and
  0.44; 70% adherence 0.75, measured 0.60. The analytic values used the oracle covariance and were too optimistic.

## R6. Post hoc analyses that change the plan

**Why nine looks make more false statements than promised** (`posthoc_s5.out` A).
- The boundary assumes information proportional to days: 0.33 of the final information at look 120. Measured: 0.24–0.32, and
  the estimates at different looks are less correlated than assumed (0.45–0.49 between looks 120 and 360, assumed 0.58).
- With exact normal margins this alone raises the per-path rate from 0.0125 to 0.0136–0.0140. The rest is the elevated tail at the
  early looks.

**What would repair it** (`posthoc_s5b.out` E; chosen and judged on the same data, so optimistic):

| First look | c | Worst null cell | Correct by day 360, relative to now |
|---|---|---|---|
| 120 | 2.948 (now) | 0.076 | 1.00 |
| 120 | 3.10 | 0.052 | 0.78 |
| 180 | 2.866 (nominal for seven looks) | 0.067 | 1.08 |
| 180 | 2.948 | 0.053 | 0.95 |

Starting at day 180 with c = 2.95 costs about 5% of the usefulness. The flatQ refusal costs 40%.

**How reliable is a displayed statement?** (`posthoc_s5.out` C).
- Controlling the family error does not make displayed statements reliable when power is low. In the β 0.20 cells, with two
  effect and two null domains, 2–18% of displayed statements are wrong.
- If 90% of a person's habit–domain pairs had no association, 16–66% of the displayed statements would be wrong, depending on the
  cell. The true share is unknown.
- G5 looks only at effect domains, where wrong signs are rare (at most 1.4% of datasets with a display). **It cannot see this
  problem.**

## R7. Deviations

None in design, seeds, sizes or rules. One formatting change was made to `aggregate_s5_check5.py` after the run (plain numbers
instead of `np.float64(...)` in the refusal lines); no computed value changed.
