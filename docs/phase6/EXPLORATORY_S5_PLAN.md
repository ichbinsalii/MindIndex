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
